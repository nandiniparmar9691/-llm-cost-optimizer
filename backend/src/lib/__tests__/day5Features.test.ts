import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import test from "node:test";
import { createApp } from "../../index.ts";
import { createRateLimiter } from "../../middleware/rateLimit.ts";
import { EmailService } from "../../services/emailService.ts";
import {
  LeadService,
  LeadValidationError,
  type LeadRepository,
  validateAndNormalizeLeadInput,
} from "../../services/leadService.ts";
import {
  DailyBudgetExceededError,
  LlmBudgetService,
  type BudgetReserveResult,
  type LlmBudgetStore,
} from "../../services/llmBudgetService.ts";
import { parseWorkloadDescription } from "../llmClient.ts";
import type { LeadInsertResult, LeadSubmissionInput } from "../../types/lead.ts";

class InMemoryLeadRepository implements LeadRepository {
  readonly rows: LeadSubmissionInput[] = [];

  async insertLead(lead: LeadSubmissionInput): Promise<LeadInsertResult> {
    const exists = this.rows.some((r) => r.email === lead.email);
    if (exists) {
      return { status: "duplicate", id: null, createdAt: null };
    }
    this.rows.push(lead);
    return {
      status: "inserted",
      id: `lead-${this.rows.length}`,
      createdAt: new Date().toISOString(),
    };
  }
}

class InMemoryBudgetStore implements LlmBudgetStore {
  readonly days = new Map<
    string,
    {
      estimatedCostUsd: number;
      reservedCostUsd: number;
      requestCount: number;
      inputTokens: number;
      outputTokens: number;
    }
  >();

  async reserve(params: {
    usageDate: string;
    estimatedCostUsd: number;
    dailyLimitUsd: number;
  }): Promise<BudgetReserveResult> {
    const row = this.days.get(params.usageDate) ?? {
      estimatedCostUsd: 0,
      reservedCostUsd: 0,
      requestCount: 0,
      inputTokens: 0,
      outputTokens: 0,
    };

    if (
      row.estimatedCostUsd + row.reservedCostUsd + params.estimatedCostUsd >
      params.dailyLimitUsd
    ) {
      return {
        allowed: false,
        estimatedCostUsd: row.estimatedCostUsd,
        reservedCostUsd: row.reservedCostUsd,
        requestCount: row.requestCount,
      };
    }

    row.reservedCostUsd += params.estimatedCostUsd;
    row.requestCount += 1;
    this.days.set(params.usageDate, row);

    return {
      allowed: true,
      estimatedCostUsd: row.estimatedCostUsd,
      reservedCostUsd: row.reservedCostUsd,
      requestCount: row.requestCount,
    };
  }

  async finalize(params: {
    usageDate: string;
    reservedCostUsd: number;
    actualCostUsd: number;
    inputTokens: number;
    outputTokens: number;
  }): Promise<void> {
    const row = this.days.get(params.usageDate);
    if (!row) return;
    row.reservedCostUsd = Math.max(0, row.reservedCostUsd - params.reservedCostUsd);
    row.estimatedCostUsd += params.actualCostUsd;
    row.inputTokens += params.inputTokens;
    row.outputTokens += params.outputTokens;
  }
}

test("1. validates lead email, optional fields, spend figures, and unsafe report URLs", () => {
  const valid = validateAndNormalizeLeadInput({
    email: "  Founder@Example.COM ",
    companyName: "  Acme AI  ",
    role: "CTO",
    monthlyLlmSpendBand: "2000-10000",
    monthlySavings: 1240.556,
    currentMonthlySpend: 3000,
    optimizedMonthlySpend: 1759.44,
    isPriceWatch: false,
  });

  assert.equal(valid.email, "founder@example.com");
  assert.equal(valid.companyName, "Acme AI");
  assert.equal(valid.role, "CTO");
  assert.equal(valid.monthlyLlmSpendBand, "2000-10000");
  assert.equal(valid.monthlySavings, 1240.56);

  assert.throws(
    () =>
      validateAndNormalizeLeadInput({
        email: "",
        monthlySavings: 100,
        currentMonthlySpend: 500,
        optimizedMonthlySpend: 400,
      }),
    LeadValidationError
  );

  assert.throws(
    () =>
      validateAndNormalizeLeadInput({
        email: "not-an-email",
        monthlySavings: 100,
        currentMonthlySpend: 500,
        optimizedMonthlySpend: 400,
      }),
    LeadValidationError
  );

  assert.throws(
    () =>
      validateAndNormalizeLeadInput({
        email: "user@example.com",
        monthlySavings: -10,
        currentMonthlySpend: 500,
        optimizedMonthlySpend: 400,
      }),
    LeadValidationError
  );

  assert.throws(
    () =>
      validateAndNormalizeLeadInput({
        email: "user@example.com",
        monthlySavings: 100,
        currentMonthlySpend: 500,
        optimizedMonthlySpend: 400,
        reportUrl: "javascript:alert(1)",
      }),
    LeadValidationError
  );
});

test("2. POST /api/leads inserts lead, handles duplicates, and retains lead if Resend email fails", async () => {
  const repo = new InMemoryLeadRepository();
  let emailAttempts = 0;
  let shouldFailEmail = false;

  const emailService = new EmailService({
    apiKey: "re_test_key",
    fromEmail: "reports@meterline.example.com",
    frontendOrigin: "http://localhost:5173",
    fetchImpl: async (_url, init) => {
      emailAttempts += 1;
      const body = JSON.parse(String(init?.body)) as {
        to: string[];
        html: string;
      };
      assert.equal(body.to[0], "alex@acme.dev");
      assert.ok(body.html.includes("http://localhost:5173/reports/abc123xyz"));
      if (shouldFailEmail) {
        return new Response("Resend error", { status: 500 });
      }
      return new Response(JSON.stringify({ id: "email-1" }), { status: 200 });
    },
  });

  const leadService = new LeadService({ repository: repo, emailService });
  const app = createApp({ leadService });
  const server = app.listen(0);
  const address = server.address() as AddressInfo;

  try {
    // Valid submission with email success and real shareable report URL
    const res1 = await fetch(`http://127.0.0.1:${address.port}/api/leads`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "alex@acme.dev",
        companyName: "Acme",
        role: "VP Eng",
        monthlyLlmSpendBand: "500-2000",
        monthlySavings: 600,
        currentMonthlySpend: 1500,
        optimizedMonthlySpend: 900,
        reportUrl: "http://localhost:5173/reports/abc123xyz",
      }),
    });
    assert.equal(res1.status, 201);
    const body1 = (await res1.json()) as {
      ok: boolean;
      duplicate: boolean;
      emailSent: boolean;
      leadId: string;
    };
    assert.equal(body1.ok, true);
    assert.equal(body1.duplicate, false);
    assert.equal(body1.emailSent, true);
    assert.equal(body1.leadId, "lead-1");
    assert.equal(emailAttempts, 1);

    // Duplicate email -> 200, no duplicate insert, no duplicate email
    const resDup = await fetch(`http://127.0.0.1:${address.port}/api/leads`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "ALEX@acme.dev",
        monthlySavings: 600,
        currentMonthlySpend: 1500,
        optimizedMonthlySpend: 900,
      }),
    });
    assert.equal(resDup.status, 200);
    const bodyDup = (await resDup.json()) as {
      duplicate: boolean;
      emailSent: boolean;
    };
    assert.equal(bodyDup.duplicate, true);
    assert.equal(bodyDup.emailSent, false);
    assert.equal(repo.rows.length, 1);
    assert.equal(emailAttempts, 1);

    // Email failure -> lead is STILL retained in DB and API returns 201 with emailSent: false
    shouldFailEmail = true;
    const resFailEmail = await fetch(`http://127.0.0.1:${address.port}/api/leads`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "sam@startup.io",
        monthlySavings: 20,
        currentMonthlySpend: 120,
        optimizedMonthlySpend: 100,
        isPriceWatch: true,
      }),
    });
    assert.equal(resFailEmail.status, 201);
    const bodyFailEmail = (await resFailEmail.json()) as {
      ok: boolean;
      emailSent: boolean;
      leadId: string;
    };
    assert.equal(bodyFailEmail.ok, true);
    assert.equal(bodyFailEmail.emailSent, false);
    assert.equal(repo.rows.length, 2);
    assert.equal(repo.rows[1]?.isPriceWatch, true);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test("3. enforces IP rate limiting (HTTP 429) on both /api/leads and /api/intake/parse and ignores untrusted forwarded headers", async () => {
  const repo = new InMemoryLeadRepository();
  const leadService = new LeadService({
    repository: repo,
    emailService: new EmailService({ apiKey: "", fromEmail: "" }),
  });

  const leadsRateLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 2,
    message: "Too many lead submissions",
  });
  const intakeRateLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 2,
    message: "Too many intake requests",
  });

  const app = createApp({ leadService, leadsRateLimiter, intakeRateLimiter });
  const server = app.listen(0);
  const address = server.address() as AddressInfo;

  try {
    for (let i = 0; i < 2; i += 1) {
      const okRes = await fetch(`http://127.0.0.1:${address.port}/api/leads`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Forwarded-For": `203.0.113.${i + 10}`,
        },
        body: JSON.stringify({
          email: `lead${i}@example.com`,
          monthlySavings: 100,
          currentMonthlySpend: 400,
          optimizedMonthlySpend: 300,
        }),
      });
      assert.equal(okRes.status, 201);
    }

    // 3rd request even with spoofed X-Forwarded-For must hit HTTP 429
    const blockedLeadRes = await fetch(`http://127.0.0.1:${address.port}/api/leads`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Forwarded-For": "198.51.100.99",
      },
      body: JSON.stringify({
        email: "lead3@example.com",
        monthlySavings: 100,
        currentMonthlySpend: 400,
        optimizedMonthlySpend: 300,
      }),
    });
    assert.equal(blockedLeadRes.status, 429);
    const blockedLeadBody = (await blockedLeadRes.json()) as { code: string };
    assert.equal(blockedLeadBody.code, "RATE_LIMIT_EXCEEDED");

    // Intake endpoint: 2 allowed (validation error 400 counts against IP limit), 3rd returns 429
    for (let i = 0; i < 2; i += 1) {
      const res = await fetch(`http://127.0.0.1:${address.port}/api/intake/parse`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: "x".repeat(2001) }),
      });
      assert.equal(res.status, 400);
      const body = (await res.json()) as { code: string };
      assert.equal(body.code, "INPUT_TOO_LONG");
    }

    const blockedIntakeRes = await fetch(
      `http://127.0.0.1:${address.port}/api/intake/parse`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description: "We run 40k support chats a month on GPT-4o.",
        }),
      }
    );
    assert.equal(blockedIntakeRes.status, 429);
    const blockedIntakeBody = (await blockedIntakeRes.json()) as {
      code: string;
      fallbackToManual: boolean;
    };
    assert.equal(blockedIntakeBody.code, "RATE_LIMIT_EXCEEDED");
    assert.equal(blockedIntakeBody.fallbackToManual, true);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test("4. enforces hard $5/day Gemini spending cap with persistence, concurrent protection, rollover, and conservative failure tracking", async () => {
  const prevGemini = process.env.GEMINI_API_KEY;
  const prevOpenAi = process.env.OPENAI_API_KEY;
  const prevFetch = globalThis.fetch;

  process.env.GEMINI_API_KEY = "test-gemini-key";
  delete process.env.OPENAI_API_KEY;

  let nowMs = Date.UTC(2026, 11, 19, 12, 0, 0);
  const store = new InMemoryBudgetStore();
  // Cap is $5.00; pre-seed $4.994 spent so only one conservative flash reservation (~$0.0056) fits!
  store.days.set("2026-12-19", {
    estimatedCostUsd: 4.994,
    reservedCostUsd: 0,
    requestCount: 100,
    inputTokens: 100_000,
    outputTokens: 50_000,
  });

  const budgetService = new LlmBudgetService({
    store,
    dailyLimitUsd: 5.0,
    now: () => nowMs,
  });

  let geminiCalls = 0;
  globalThis.fetch = async () => {
    geminiCalls += 1;
    await new Promise((r) => setTimeout(r, 15));
    return new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    workloads: [
                      {
                        name: "Support Bot",
                        provider: "openai",
                        modelId: "gpt-6.3-astra",
                        monthlyRequests: 40000,
                        avgInputTokens: 1000,
                        avgOutputTokens: 500,
                        taskType: "chat",
                        qualityRequirement: "good-enough",
                        repeatedPrefixPercent: null,
                        batchWaitPercent: null,
                        inferredFields: [],
                        inferenceNotes: {},
                      },
                    ],
                  }),
                },
              ],
            },
          },
        ],
        usageMetadata: {
          promptTokenCount: 1000,
          candidatesTokenCount: 400,
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  };

  try {
    // Launch 4 concurrent requests when budget only allows 1 -> only 1 may pass, 3 must reject with 429!
    const outcomes = await Promise.allSettled([
      parseWorkloadDescription("We run 40k support chats monthly on GPT-4o.", {
        budgetService,
      }),
      parseWorkloadDescription("We run 40k support chats monthly on GPT-4o.", {
        budgetService,
      }),
      parseWorkloadDescription("We run 40k support chats monthly on GPT-4o.", {
        budgetService,
      }),
      parseWorkloadDescription("We run 40k support chats monthly on GPT-4o.", {
        budgetService,
      }),
    ]);

    const fulfilled = outcomes.filter((o) => o.status === "fulfilled");
    const rejected = outcomes.filter((o) => o.status === "rejected");

    assert.equal(fulfilled.length, 1);
    assert.equal(rejected.length, 3);
    assert.equal(geminiCalls, 1);

    for (const item of rejected) {
      const err = item.reason as { code?: string; statusCode?: number };
      assert.equal(err.code, "AI_DAILY_BUDGET_EXCEEDED");
      assert.equal(err.statusCode, 429);
    }

    // Verify next UTC day rolls over cleanly to a fresh $5 budget
    nowMs = Date.UTC(2026, 11, 20, 0, 1, 0);
    const nextDayResult = await parseWorkloadDescription(
      "We run 40k support chats monthly on GPT-4o.",
      { budgetService }
    );
    assert.equal(nextDayResult.workloads.length, 1);
    assert.equal(geminiCalls, 2);

    // Failed Gemini request still finalizes conservative usage against the budget
    globalThis.fetch = async () => new Response("error", { status: 500 });
    await assert.rejects(() =>
      parseWorkloadDescription("We run 40k support chats monthly on GPT-4o.", {
        budgetService,
      })
    );
    const day2Usage = store.days.get("2026-12-20");
    assert.ok(day2Usage);
    assert.equal(day2Usage.reservedCostUsd, 0);
    assert.ok(day2Usage.estimatedCostUsd > 0.005);

    // Direct reserve check when exhausted throws DailyBudgetExceededError
    await assert.rejects(
      () =>
        new LlmBudgetService({
          store,
          dailyLimitUsd: 0.001,
          now: () => nowMs,
        }).reserveForGemini(500, "gemini-2.5-flash"),
      DailyBudgetExceededError
    );
  } finally {
    globalThis.fetch = prevFetch;
    if (prevGemini !== undefined) {
      process.env.GEMINI_API_KEY = prevGemini;
    } else {
      delete process.env.GEMINI_API_KEY;
    }
    if (prevOpenAi !== undefined) {
      process.env.OPENAI_API_KEY = prevOpenAi;
    } else {
      delete process.env.OPENAI_API_KEY;
    }
  }
});
