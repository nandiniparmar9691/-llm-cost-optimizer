import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import test from "node:test";
import { createApp } from "../../index.ts";
import { generateReportOgPng } from "../ogImage.ts";
import {
  EmailService,
  buildLeadEmailContent,
} from "../../services/emailService.ts";
import {
  ReportService,
  ReportStorageError,
  type ReportRepository,
} from "../../services/reportService.ts";
import type {
  CreatePublicReportInput,
  PublicReportData,
} from "../../types/report.ts";

class InMemoryReportRepository implements ReportRepository {
  private readonly records = new Map<string, PublicReportData>();

  async insertReport(
    slug: string,
    payload: CreatePublicReportInput
  ): Promise<PublicReportData> {
    const record: PublicReportData = {
      slug,
      createdAt: "2026-12-19T15:00:00.000Z",
      pricingLastUpdated: payload.pricingLastUpdated,
      totalCurrentMonthlyCost: payload.totalCurrentMonthlyCost,
      totalOptimizedMonthlyCost: payload.totalOptimizedMonthlyCost,
      totalMonthlySavings: payload.totalMonthlySavings,
      totalAnnualSavings: payload.totalAnnualSavings,
      savingsPercentage: payload.savingsPercentage,
      savingsByLever: payload.savingsByLever,
      workloads: payload.workloads,
    };
    this.records.set(slug, record);
    return record;
  }

  async findReportBySlug(slug: string): Promise<PublicReportData | null> {
    return this.records.get(slug) ?? null;
  }
}

function makeReportPayload(overrides: {
  monthlySavings?: number;
  currentCost?: number;
  optimizedCost?: number;
  workloadName?: string;
} = {}) {
  const currentCost = overrides.currentCost ?? 2000;
  const optimizedCost = overrides.optimizedCost ?? 800;
  const monthlySavings = overrides.monthlySavings ?? currentCost - optimizedCost;
  const savingsPercentage = (monthlySavings / currentCost) * 100;

  return {
    totalCurrentMonthlyCost: currentCost,
    totalOptimizedMonthlyCost: optimizedCost,
    totalMonthlySavings: monthlySavings,
    totalAnnualSavings: monthlySavings * 12,
    savingsPercentage,
    savingsByLever: {
      downgrade: monthlySavings * 0.5,
      caching: monthlySavings * 0.25,
      batch: 0,
      routing: monthlySavings * 0.15,
      meterline: monthlySavings * 0.1,
    },
    pricingLastUpdated: "2026-12-19T00:00:00.000Z",
    workloads: [
      {
        workloadId: "w-1",
        workloadName: overrides.workloadName ?? "Customer Support Bot",
        taskType: "chat",
        qualityRequirement: "good-enough",
        monthlyRequests: 40000,
        monthlyInputTokens: 60000000,
        monthlyOutputTokens: 20000000,
        currentProviderId: "openai",
        currentProviderName: "OpenAI",
        currentModelId: "gpt-6.3-astra",
        currentModelName: "GPT-6.3 Astra",
        currentTier: "flagship",
        currentInputCost: 480,
        currentOutputCost: 800,
        currentMonthlyCost: currentCost,
        recommendedProviderId: "mistral",
        recommendedProviderName: "Mistral",
        recommendedModelId: "mistral-small-2603",
        recommendedModelName: "Mistral Small 4",
        recommendedTier: "mid-tier",
        costAfterDowngrade: currentCost - monthlySavings * 0.5,
        costAfterCaching: currentCost - monthlySavings * 0.75,
        costAfterBatch: currentCost - monthlySavings * 0.75,
        costAfterRouting: currentCost - monthlySavings * 0.9,
        optimizedMonthlyCost: optimizedCost,
        monthlySavings,
        annualSavings: monthlySavings * 12,
        savingsPercentage,
        downgrade: {
          status: "applied",
          savings: monthlySavings * 0.5,
          explanation: "Switched to mid-tier model.",
        },
        caching: {
          status: "applied",
          savings: monthlySavings * 0.25,
          explanation: "Applied prompt caching.",
        },
        batch: {
          status: "not-applicable",
          savings: 0,
          explanation: "0% batchable.",
        },
        routing: {
          status: "applied",
          savings: monthlySavings * 0.15,
          primaryModelId: "mistral-small-2603",
          primaryModelName: "Mistral Small 4",
          primaryTrafficPercent: 65,
          routedModelId: "llama-3.1-8b-instant",
          routedModelName: "Llama 3.1 8B Instant",
          routedTrafficPercent: 35,
          explanation: "Routed 35% of simple queries.",
        },
        meterline: {
          status: "applied",
          discountRate: 0.2,
          eligibleListPriceCost: (monthlySavings * 0.1) / 0.2,
          savings: monthlySavings * 0.1,
          explanation: "20% Meterline committed discount.",
        },
        recommendationSummary: "Use Mistral Small 4 with caching and routing.",
        topModelOptions: [
          {
            providerId: "mistral",
            providerName: "Mistral",
            modelId: "mistral-small-2603",
            modelName: "Mistral Small 4",
            tier: "mid-tier",
            monthlyListCost: 21,
            advantages: "Prompt caching + 24h Batch API.",
            tradeOff: "Mid-tier model.",
          },
        ],
      },
    ],
  };
}

test("1. creates distinct shareable reports and never exposes private lead info or accidental emails", async () => {
  let seq = 0;
  const repo = new InMemoryReportRepository();
  const reportService = new ReportService({
    repository: repo,
    slugGenerator: () => `rpt_${++seq}abcxyz`,
  });

  const app = createApp({ reportService });
  const server = app.listen(0);
  const address = server.address() as AddressInfo;

  try {
    // Include private lead fields & accidental email inside workloadName to verify stripping
    const payload1 = {
      ...makeReportPayload({
        currentCost: 2000,
        optimizedCost: 800,
        monthlySavings: 1200,
        workloadName: "Support Bot for secret@privatecorp.com",
      }),
      email: "founder@privatecorp.com",
      companyName: "Secret Corp LLC",
      role: "CEO",
      monthlyLlmSpendBand: "10000-50000",
    };

    const payload2 = makeReportPayload({
      currentCost: 500,
      optimizedCost: 200,
      monthlySavings: 300,
    });

    const createRes1 = await fetch(`http://127.0.0.1:${address.port}/api/reports`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload1),
    });
    assert.equal(createRes1.status, 201);
    const created1 = (await createRes1.json()) as {
      slug: string;
      reportUrl: string;
      ogImageUrl: string;
    };

    const createRes2 = await fetch(`http://127.0.0.1:${address.port}/api/reports`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload2),
    });
    assert.equal(createRes2.status, 201);
    const created2 = (await createRes2.json()) as {
      slug: string;
      reportUrl: string;
    };

    assert.notEqual(created1.slug, created2.slug);
    assert.notEqual(created1.reportUrl, created2.reportUrl);

    // Fetch public report 1 without login
    const getRes1 = await fetch(
      `http://127.0.0.1:${address.port}/api/reports/${created1.slug}`
    );
    assert.equal(getRes1.status, 200);
    const bodyText1 = await getRes1.text();
    assert.equal(bodyText1.includes("founder@privatecorp.com"), false);
    assert.equal(bodyText1.includes("Secret Corp LLC"), false);
    assert.equal(bodyText1.includes("secret@privatecorp.com"), false);

    const parsed1 = JSON.parse(bodyText1) as {
      report: PublicReportData & Record<string, unknown>;
    };
    assert.equal(parsed1.report.totalMonthlySavings, 1200);
    assert.equal(parsed1.report.email, undefined);
    assert.equal(parsed1.report.companyName, undefined);
    assert.equal(parsed1.report.workloads[0]?.workloadName, "Support Bot for [redacted]");

    // Unknown slug returns 404
    const notFoundRes = await fetch(
      `http://127.0.0.1:${address.port}/api/reports/doesnotexist123`
    );
    assert.equal(notFoundRes.status, 404);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test("2. generates distinct 1200x630 PNG Open Graph images and crawler metadata for each report", async () => {
  const pngA = generateReportOgPng({
    totalCurrentMonthlyCost: 2000,
    totalOptimizedMonthlyCost: 800,
    totalMonthlySavings: 1200,
    totalAnnualSavings: 14400,
    savingsPercentage: 60,
    workloadCount: 2,
  });

  const pngB = generateReportOgPng({
    totalCurrentMonthlyCost: 500,
    totalOptimizedMonthlyCost: 350,
    totalMonthlySavings: 150,
    totalAnnualSavings: 1800,
    savingsPercentage: 30,
    workloadCount: 1,
  });

  // Valid PNG signature + IHDR dimensions 1200x630
  assert.deepEqual(
    Array.from(pngA.subarray(0, 8)),
    [137, 80, 78, 71, 13, 10, 26, 10]
  );
  assert.equal(pngA.readUInt32BE(16), 1200);
  assert.equal(pngA.readUInt32BE(20), 630);
  assert.equal(Buffer.compare(pngA, pngB) !== 0, true);

  let seq = 0;
  const repo = new InMemoryReportRepository();
  const reportService = new ReportService({
    repository: repo,
    slugGenerator: () => `ogtest_${++seq}xyz`,
  });
  const app = createApp({ reportService });
  const server = app.listen(0);
  const address = server.address() as AddressInfo;

  try {
    const resCreate = await fetch(`http://127.0.0.1:${address.port}/api/reports`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        makeReportPayload({
          currentCost: 2400,
          optimizedCost: 900,
          monthlySavings: 1500,
        })
      ),
    });
    const created = (await resCreate.json()) as { slug: string };

    // Crawler request to /reports/:slug returns full OG and Twitter Card metadata
    const crawlerRes = await fetch(
      `http://127.0.0.1:${address.port}/reports/${created.slug}`,
      { headers: { "User-Agent": "Twitterbot/1.0" } }
    );
    assert.equal(crawlerRes.status, 200);
    const html = await crawlerRes.text();
    assert.ok(html.includes('property="og:title"'));
    assert.ok(html.includes("$1,500.00/mo"));
    assert.ok(html.includes('property="og:description"'));
    assert.ok(html.includes('property="og:image"'));
    assert.ok(html.includes(`/api/reports/${created.slug}/og.png`));
    assert.ok(html.includes('property="og:url"'));
    assert.ok(html.includes('property="og:type" content="website"'));
    assert.ok(html.includes('name="twitter:card" content="summary_large_image"'));
    assert.ok(html.includes('name="twitter:title"'));
    assert.ok(html.includes('name="twitter:image"'));

    // Fetch dynamic PNG endpoint
    const imgRes = await fetch(
      `http://127.0.0.1:${address.port}/api/reports/${created.slug}/og.png`
    );
    assert.equal(imgRes.status, 200);
    assert.equal(imgRes.headers.get("content-type"), "image/png");
    const imgBuf = Buffer.from(await imgRes.arrayBuffer());
    assert.equal(imgBuf.readUInt32BE(16), 1200);
    assert.equal(imgBuf.readUInt32BE(20), 630);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test("3. Day 5 email template uses real saved report URL when present and never invents one when null", () => {
  const withReport = buildLeadEmailContent(
    {
      email: "alex@acme.dev",
      companyName: "Acme",
      role: "CTO",
      monthlyLlmSpendBand: "2000-10000",
      monthlySavings: 900,
      currentMonthlySpend: 2000,
      optimizedMonthlySpend: 1100,
      reportUrl: "https://meterline-demo.example.com/reports/r9x8k7m2",
      isPriceWatch: false,
    },
    "https://meterline-demo.example.com"
  );
  assert.ok(
    withReport.html.includes("https://meterline-demo.example.com/reports/r9x8k7m2")
  );
  assert.ok(
    withReport.text.includes("https://meterline-demo.example.com/reports/r9x8k7m2")
  );

  const withoutReport = buildLeadEmailContent(
    {
      email: "alex@acme.dev",
      companyName: null,
      role: null,
      monthlyLlmSpendBand: null,
      monthlySavings: 900,
      currentMonthlySpend: 2000,
      optimizedMonthlySpend: 1100,
      reportUrl: null,
      isPriceWatch: false,
    },
    "https://meterline-demo.example.com"
  );
  assert.equal(withoutReport.html.includes("/reports/"), false);
  assert.equal(withoutReport.html.includes("/results"), false);
});

test("4. returns dev-safe details on ReportStorageError only outside production and handles Resend API errors safely", async () => {
  const failingRepo: ReportRepository = {
    async insertReport() {
      throw new ReportStorageError(
        "Unable to save or retrieve the shareable report right now.",
        "Supabase PostgREST could not find table 'public.reports' in schema cache (PGRST205)."
      );
    },
    async findReportBySlug() {
      return null;
    },
  };

  const app = createApp({
    reportService: new ReportService({ repository: failingRepo }),
  });
  const server = app.listen(0);
  const address = server.address() as AddressInfo;
  const prevNodeEnv = process.env.NODE_ENV;

  try {
    process.env.NODE_ENV = "development";
    const devRes = await fetch(`http://127.0.0.1:${address.port}/api/reports`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(makeReportPayload()),
    });
    assert.equal(devRes.status, 503);
    const devBody = (await devRes.json()) as {
      code: string;
      details?: string;
    };
    assert.equal(devBody.code, "REPORT_STORAGE_FAILED");
    assert.ok(devBody.details?.includes("PGRST205"));

    process.env.NODE_ENV = "production";
    const prodRes = await fetch(`http://127.0.0.1:${address.port}/api/reports`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(makeReportPayload()),
    });
    assert.equal(prodRes.status, 503);
    const prodBody = (await prodRes.json()) as { details?: string };
    assert.equal(prodBody.details, undefined);

    const errMailer = new EmailService({
      apiKey: "re_test_key",
      fromEmail: "noreply@meterline.example.com",
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            name: "validation_error",
            message: "Domain not verified for sender user@secret.example.com",
          }),
          { status: 403 }
        ),
    });
    const sendResult = await errMailer.sendLeadConfirmationEmail({
      email: "user@example.com",
      companyName: null,
      role: null,
      monthlyLlmSpendBand: null,
      monthlySavings: 100,
      currentMonthlySpend: 500,
      optimizedMonthlySpend: 400,
      reportUrl: "https://meterline-demo.example.com/reports/abc12345",
      isPriceWatch: false,
    });
    assert.equal(sendResult.sent, false);
  } finally {
    process.env.NODE_ENV = prevNodeEnv;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test("5. strips trailing slash on FRONTEND_ORIGIN CORS and ignores placeholder BACKEND_PUBLIC_URL", async () => {
  const prevOrigin = process.env.FRONTEND_ORIGIN;
  const prevBackendUrl = process.env.BACKEND_PUBLIC_URL;
  process.env.FRONTEND_ORIGIN = "https://llm-cost-optimizer-mauve.vercel.app/";
  process.env.BACKEND_PUBLIC_URL = "https://your-backend.onrender.com";

  const repo = new InMemoryReportRepository();
  const app = createApp({
    reportService: new ReportService({
      repository: repo,
      slugGenerator: () => "cors_test_123",
    }),
  });
  const server = app.listen(0);
  const address = server.address() as AddressInfo;

  try {
    const res = await fetch(`http://127.0.0.1:${address.port}/api/reports`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://llm-cost-optimizer-mauve.vercel.app",
      },
      body: JSON.stringify(makeReportPayload()),
    });
    assert.equal(res.status, 201);
    assert.equal(
      res.headers.get("access-control-allow-origin"),
      "https://llm-cost-optimizer-mauve.vercel.app"
    );
    const body = (await res.json()) as { reportUrl: string; ogImageUrl: string };
    assert.equal(
      body.reportUrl,
      "https://llm-cost-optimizer-mauve.vercel.app/reports/cors_test_123"
    );
    assert.equal(
      body.ogImageUrl,
      `http://127.0.0.1:${address.port}/api/reports/cors_test_123/og.png`
    );
  } finally {
    if (prevOrigin !== undefined) process.env.FRONTEND_ORIGIN = prevOrigin;
    else delete process.env.FRONTEND_ORIGIN;
    if (prevBackendUrl !== undefined) process.env.BACKEND_PUBLIC_URL = prevBackendUrl;
    else delete process.env.BACKEND_PUBLIC_URL;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
