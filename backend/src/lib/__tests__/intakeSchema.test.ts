import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import test from "node:test";
import { createApp } from "../../index.ts";
import { parseAndValidateIntakeJson } from "../intakeSchema.ts";
import {
  IntakeServiceError,
  normalizeGeminiModel,
  parseWorkloadDescription,
} from "../llmClient.ts";

test("1. validates well-formed LLM JSON with multiple workloads and inferred fields", () => {
  const raw = JSON.stringify({
    workloads: [
      {
        name: "Support Chatbot",
        provider: "openai",
        modelId: "gpt-6.3-astra",
        monthlyRequests: 40000,
        avgInputTokens: 1000,
        avgOutputTokens: 500,
        taskType: "chat",
        qualityRequirement: "good-enough",
        repeatedPrefixPercent: 40,
        batchWaitPercent: null,
        inferredFields: ["modelId", "qualityRequirement", "repeatedPrefixPercent"],
        inferenceNotes: {
          modelId: "Mapped GPT-4o mention to OpenAI flagship GPT-6.3 Astra.",
          qualityRequirement: "Defaulted support chat to Good Enough Is Fine.",
          repeatedPrefixPercent: "Long system prompt estimated at 40% repeated prefix.",
        },
      },
      {
        name: "Nightly Ticket Tagger",
        provider: null,
        modelId: null,
        monthlyRequests: 200000,
        avgInputTokens: null,
        avgOutputTokens: null,
        taskType: "classification",
        qualityRequirement: "cheapest-that-works",
        repeatedPrefixPercent: null,
        batchWaitPercent: 100,
        inferredFields: ["taskType", "batchWaitPercent"],
        inferenceNotes: {
          taskType: "Ticket tagging maps to classification.",
          batchWaitPercent: "Nightly job can wait 24 hours.",
        },
      },
    ],
  });

  const result = parseAndValidateIntakeJson(raw);
  assert.equal(result.length, 2);

  const first = result[0];
  assert.ok(first);
  assert.equal(first.provider, "openai");
  assert.equal(first.modelId, "gpt-6.3-astra");
  assert.equal(first.monthlyRequests, "40000");
  assert.deepEqual(first.inferredFields, [
    "modelId",
    "qualityRequirement",
    "repeatedPrefixPercent",
  ]);
  assert.deepEqual(first.missingFields, []);

  const second = result[1];
  assert.ok(second);
  assert.equal(second.batchWaitPercent, "100");
  assert.deepEqual(second.missingFields, [
    "provider",
    "modelId",
    "avgInputTokens",
    "avgOutputTokens",
  ]);
});

test("2. rejects non-JSON or empty workload array responses", () => {
  assert.throws(
    () => parseAndValidateIntakeJson("Here is your answer without JSON"),
    /not valid JSON/
  );
  assert.throws(
    () => parseAndValidateIntakeJson(JSON.stringify({ workloads: [] })),
    /non-empty workloads array/
  );
});

test("3. strips invalid model/provider combos and out-of-range numbers without inventing values", () => {
  const raw = JSON.stringify({
    workloads: [
      {
        name: "Broken Values",
        provider: "openai",
        modelId: "claude-opus-5-5",
        monthlyRequests: -50,
        avgInputTokens: 500,
        avgOutputTokens: -10,
        taskType: "unknown-task",
        qualityRequirement: "good-enough",
        repeatedPrefixPercent: 150,
        batchWaitPercent: 20,
        inferredFields: ["modelId", "avgInputTokens"],
        inferenceNotes: {
          modelId: "Should be dropped because modelId was invalid.",
        },
      },
    ],
  });

  const [item] = parseAndValidateIntakeJson(raw);
  assert.ok(item);
  assert.equal(item.provider, "openai");
  assert.equal(item.modelId, "");
  assert.equal(item.monthlyRequests, "");
  assert.equal(item.avgInputTokens, "500");
  assert.equal(item.avgOutputTokens, "");
  assert.equal(item.taskType, "");
  assert.equal(item.repeatedPrefixPercent, "");
  assert.equal(item.batchWaitPercent, "20");
  assert.ok(item.warnings.length >= 4);
  assert.deepEqual(item.inferredFields, ["avgInputTokens"]);
  assert.ok(item.missingFields.includes("modelId"));
  assert.ok(item.missingFields.includes("monthlyRequests"));
  assert.ok(item.missingFields.includes("avgOutputTokens"));
  assert.ok(item.missingFields.includes("taskType"));
});

test("4. throws AI_UNAVAILABLE when no backend LLM API key is configured (no fake AI)", async () => {
  const prevGemini = process.env.GEMINI_API_KEY;
  const prevOpenAi = process.env.OPENAI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  delete process.env.OPENAI_API_KEY;

  try {
    await assert.rejects(
      () => parseWorkloadDescription("We run 40k support chats a month on GPT-4o."),
      (error: unknown) => {
        assert.ok(error instanceof IntakeServiceError);
        assert.equal(error.code, "AI_UNAVAILABLE");
        assert.equal(error.statusCode, 503);
        return true;
      }
    );
  } finally {
    if (prevGemini !== undefined) process.env.GEMINI_API_KEY = prevGemini;
    if (prevOpenAi !== undefined) process.env.OPENAI_API_KEY = prevOpenAi;
  }
});

test("5. handles LLM timeout and invalid JSON responses safely without inventing data", async () => {
  const prevGemini = process.env.GEMINI_API_KEY;
  const prevOpenAi = process.env.OPENAI_API_KEY;
  const prevFetch = globalThis.fetch;

  process.env.OPENAI_API_KEY = "test-openai-key";
  delete process.env.GEMINI_API_KEY;

  try {
    globalThis.fetch = async () => {
      const err = new Error("Timed out");
      err.name = "TimeoutError";
      throw err;
    };

    await assert.rejects(
      () => parseWorkloadDescription("We run 40k support chats a month on GPT-4o."),
      (error: unknown) => {
        assert.ok(error instanceof IntakeServiceError);
        assert.equal(error.code, "AI_TIMEOUT");
        assert.equal(error.statusCode, 504);
        return true;
      }
    );

    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          choices: [{ message: { content: "not valid json {{" } }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );

    await assert.rejects(
      () => parseWorkloadDescription("We run 40k support chats a month on GPT-4o."),
      (error: unknown) => {
        assert.ok(error instanceof IntakeServiceError);
        assert.equal(error.code, "AI_INVALID_OUTPUT");
        assert.equal(error.statusCode, 502);
        return true;
      }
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

test("6. POST /api/intake/parse validates short input and returns manual fallback when AI unavailable", async () => {
  const prevGemini = process.env.GEMINI_API_KEY;
  const prevOpenAi = process.env.OPENAI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  delete process.env.OPENAI_API_KEY;

  const app = createApp();
  const server = app.listen(0);
  const address = server.address() as AddressInfo;

  try {
    const shortRes = await fetch(`http://127.0.0.1:${address.port}/api/intake/parse`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ description: "short" }),
    });
    assert.equal(shortRes.status, 400);
    const shortBody = (await shortRes.json()) as { code: string; fallbackToManual: boolean };
    assert.equal(shortBody.code, "INVALID_INPUT");
    assert.equal(shortBody.fallbackToManual, true);

    const unavailableRes = await fetch(`http://127.0.0.1:${address.port}/api/intake/parse`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        description: "We run 40,000 support chat requests monthly on GPT-4o.",
      }),
    });
    assert.equal(unavailableRes.status, 503);
    const unavailableBody = (await unavailableRes.json()) as {
      code: string;
      fallbackToManual: boolean;
    };
    assert.equal(unavailableBody.code, "AI_UNAVAILABLE");
    assert.equal(unavailableBody.fallbackToManual, true);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (prevGemini !== undefined) process.env.GEMINI_API_KEY = prevGemini;
    if (prevOpenAi !== undefined) process.env.OPENAI_API_KEY = prevOpenAi;
  }
});

test("7. normalizes Gemini models, sends API key via header, and retries deprecated gemini-2.5-flash 404 onto gemini-3.5-flash-lite", async () => {
  assert.equal(normalizeGeminiModel("  models/gemini-3.5-flash-lite "), "gemini-3.5-flash-lite");
  assert.equal(normalizeGeminiModel('"gemini-3.6-flash"'), "gemini-3.6-flash");
  assert.equal(normalizeGeminiModel(""), "gemini-3.5-flash-lite");

  const prevGemini = process.env.GEMINI_API_KEY;
  const prevModel = process.env.GEMINI_MODEL;
  const prevOpenAi = process.env.OPENAI_API_KEY;
  const prevFetch = globalThis.fetch;

  process.env.GEMINI_API_KEY = "test-gemini-header-key";
  process.env.GEMINI_MODEL = "gemini-2.5-flash";
  delete process.env.OPENAI_API_KEY;

  const calledUrls: string[] = [];
  const sentHeaders: Record<string, string>[] = [];

  globalThis.fetch = async (input, init) => {
    const url = String(input);
    calledUrls.push(url);
    sentHeaders.push((init?.headers as Record<string, string>) ?? {});

    if (url.includes("/models/gemini-2.5-flash:generateContent")) {
      return new Response(
        JSON.stringify({
          error: {
            code: 404,
            status: "NOT_FOUND",
            message: "This model models/gemini-2.5-flash is no longer available to new users.",
          },
        }),
        { status: 404, headers: { "Content-Type": "application/json" } }
      );
    }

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
                        inferredFields: ["provider", "modelId", "taskType"],
                        inferenceNotes: { modelId: "Mapped GPT-4o" },
                      },
                    ],
                  }),
                },
              ],
            },
          },
        ],
        usageMetadata: { promptTokenCount: 500, candidatesTokenCount: 150 },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  };

  try {
    const fakeBudget = {
      async reserveForGemini() {
        return {
          usageDate: "2026-12-20",
          model: "gemini-2.5-flash",
          reservedCostUsd: 0.01,
          estimatedInputTokens: 500,
        };
      },
      async finalizeForGemini() {},
    };

    const result = await parseWorkloadDescription(
      "We run 40k customer support chats per month on GPT-4o.",
      { budgetService: fakeBudget as never }
    );

    assert.equal(calledUrls.length, 2);
    assert.ok(calledUrls[0]?.endsWith("/models/gemini-2.5-flash:generateContent"));
    assert.ok(calledUrls[1]?.endsWith("/models/gemini-3.5-flash-lite:generateContent"));
    assert.equal(calledUrls[0]?.includes("test-gemini-header-key"), false);
    assert.equal(sentHeaders[0]?.["x-goog-api-key"], "test-gemini-header-key");
    assert.equal(result.modelUsed, "gemini-3.5-flash-lite");
    assert.equal(result.workloads.length, 1);

    // Non-alias invalid model still throws 502 AI_REQUEST_FAILED
    process.env.GEMINI_MODEL = "nonexistent-model";
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({ error: { code: 404, status: "NOT_FOUND", message: "Model not found" } }),
        { status: 404 }
      );
    await assert.rejects(
      () =>
        parseWorkloadDescription("We run 40k customer support chats.", {
          budgetService: fakeBudget as never,
        }),
      (err: unknown) =>
        err instanceof IntakeServiceError &&
        err.code === "AI_REQUEST_FAILED" &&
        err.statusCode === 502
    );
  } finally {
    globalThis.fetch = prevFetch;
    if (prevGemini !== undefined) process.env.GEMINI_API_KEY = prevGemini;
    else delete process.env.GEMINI_API_KEY;
    if (prevModel !== undefined) process.env.GEMINI_MODEL = prevModel;
    else delete process.env.GEMINI_MODEL;
    if (prevOpenAi !== undefined) process.env.OPENAI_API_KEY = prevOpenAi;
    else delete process.env.OPENAI_API_KEY;
  }
});
