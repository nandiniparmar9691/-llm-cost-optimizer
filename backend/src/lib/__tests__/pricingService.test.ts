import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import test from "node:test";
import { HYBRID_MODEL_CONFIGS, HYBRID_PROVIDER_CONFIGS } from "../../config/pricingConfig.ts";
import { createApp } from "../../index.ts";
import {
  PricingService,
  parseOpenRouterModel,
  parseOpenRouterResponse,
  parsePerTokenPriceToPer1M,
} from "../../services/pricingService.ts";

function makeOpenRouterMockPayload(overrides: Record<string, { prompt: string; completion: string }> = {}) {
  const models = [
    {
      id: "openai/gpt-6.3-astra",
      name: "OpenAI: GPT-6.3 Astra",
      context_length: 400000,
      pricing: overrides["openai/gpt-6.3-astra"] ?? {
        prompt: "0.000008",
        completion: "0.00004",
        input_cache_read: "0.0000004",
      },
    },
    {
      id: "openai/gpt-6.2-sol",
      name: "OpenAI: GPT-6.2 Sol",
      pricing: overrides["openai/gpt-6.2-sol"] ?? {
        prompt: "0.000002",
        completion: "0.00001",
      },
    },
    {
      id: "openai/gpt-6-luna",
      name: "OpenAI: GPT-6 Luna",
      pricing: overrides["openai/gpt-6-luna"] ?? {
        prompt: "0.0000001",
        completion: "0.0000005",
      },
    },
    {
      id: "anthropic/claude-opus-5.5",
      name: "Anthropic: Claude Opus 5.5",
      pricing: { prompt: "0.000004", completion: "0.00002" },
    },
    {
      id: "anthropic/claude-sonnet-5.5",
      name: "Anthropic: Claude Sonnet 5.5",
      pricing: { prompt: "0.000002", completion: "0.00001" },
    },
    {
      id: "anthropic/claude-haiku-5.5",
      name: "Anthropic: Claude Haiku 5.5",
      pricing: { prompt: "0.0000001", completion: "0.0000005" },
    },
    {
      id: "google/gemini-3.1-pro-preview",
      name: "Google: Gemini 3.1 Pro Preview",
      pricing: { prompt: "0.000002", completion: "0.000012" },
    },
    {
      id: "google/gemini-3.6-flash",
      name: "Google: Gemini 3.6 Flash",
      pricing: { prompt: "0.00000075", completion: "0.00000375" },
    },
    {
      id: "google/gemini-3.5-flash-lite",
      name: "Google: Gemini 3.5 Flash Lite",
      pricing: { prompt: "0.0000003", completion: "0.0000025" },
    },
    {
      id: "mistralai/mistral-large-4-0",
      name: "Mistral: Mistral Large 4",
      pricing: { prompt: "0.0000007", completion: "0.0000021" },
    },
    {
      id: "mistralai/mistral-small-2603",
      name: "Mistral: Mistral Small 4",
      pricing: { prompt: "0.00000015", completion: "0.0000006" },
    },
    {
      id: "mistralai/ministral-3b-2512",
      name: "Mistral: Ministral 3 3B 2512",
      pricing: {
        prompt: "0.0000001",
        completion: "0.0000001",
        input_cache_read: "0.00000001",
      },
    },
    {
      id: "deepseek/deepseek-v4-pro-0813",
      name: "DeepSeek: DeepSeek V4 Pro 0813",
      pricing: {
        prompt: "0.00000066",
        completion: "0.00000198",
        overrides: [
          {
            utc_days: ["monday"],
            utc_start: 100,
            utc_end: 400,
            prompt: "0.00000132",
            completion: "0.00000396",
          },
        ],
      },
    },
    {
      id: "deepseek/deepseek-v4.1-flash-1017:tee",
      name: "DeepSeek: DeepSeek V4.1 Flash 1017 (TEE)",
      pricing: { prompt: "0.0000003", completion: "0.0000012" },
    },
    {
      id: "meta-llama/llama-4-maverick",
      name: "Meta: Llama 4 Maverick",
      pricing: { prompt: "0.00000035", completion: "0.000001" },
    },
    {
      id: "meta-llama/llama-3.3-70b-instruct",
      name: "Meta: Llama 3.3 70B Instruct",
      pricing: { prompt: "0.00000059", completion: "0.00000079" },
    },
    {
      id: "meta-llama/llama-3.1-8b-instruct",
      name: "Meta: Llama 3.1 8B Instruct",
      pricing: { prompt: "0.00000005", completion: "0.00000008" },
    },
  ];

  return { data: models };
}

test("1. converts per-token OpenRouter pricing accurately and extracts provider, ID, name, and peak overrides", () => {
  assert.equal(parsePerTokenPriceToPer1M("0.000008"), 8);
  assert.equal(parsePerTokenPriceToPer1M("0.000000105"), 0.105);
  assert.equal(parsePerTokenPriceToPer1M("0.000000075"), 0.075);
  assert.equal(parsePerTokenPriceToPer1M(0), 0);

  const deepseekModel = parseOpenRouterModel({
    id: "deepseek/deepseek-v4-pro-0813",
    name: "DeepSeek: DeepSeek V4 Pro 0813",
    context_length: 1000000,
    pricing: {
      prompt: "0.00000066",
      completion: "0.00000198",
      overrides: [
        { min_prompt_tokens: 272000, prompt: "0.000009", completion: "0.000018" },
        { utc_start: 100, utc_end: 400, prompt: "0.00000132", completion: "0.00000396" },
      ],
    },
  });

  assert.ok(deepseekModel);
  assert.equal(deepseekModel.provider, "deepseek");
  assert.equal(deepseekModel.inputPer1M, 0.66);
  assert.equal(deepseekModel.outputPer1M, 1.98);
  // Ignores min_prompt_tokens long-context override and takes UTC peak window rate
  assert.equal(deepseekModel.peakInputPer1M, 1.32);
  assert.equal(deepseekModel.peakOutputPer1M, 3.96);
});

test("2. validates pricing data and rejects missing, negative, NaN, or malformed entries", () => {
  assert.equal(parsePerTokenPriceToPer1M("-1"), null);
  assert.equal(parsePerTokenPriceToPer1M("NaN"), null);
  assert.equal(parsePerTokenPriceToPer1M(""), null);
  assert.equal(parsePerTokenPriceToPer1M(null), null);
  assert.equal(parsePerTokenPriceToPer1M(Infinity), null);

  // Missing completion field
  assert.equal(
    parseOpenRouterModel({
      id: "openai/broken",
      name: "Broken Model",
      pricing: { prompt: "0.000001" },
    }),
    null
  );

  // Negative sentinel pricing (e.g. openrouter/auto)
  assert.equal(
    parseOpenRouterModel({
      id: "openrouter/auto",
      name: "Auto Router",
      pricing: { prompt: "-1", completion: "-1" },
    }),
    null
  );

  assert.throws(
    () => parseOpenRouterResponse({ data: "not-an-array" }),
    /missing a valid data array/
  );
  assert.throws(
    () =>
      parseOpenRouterResponse({
        data: [{ id: "openrouter/auto", name: "Auto", pricing: { prompt: "-1", completion: "-1" } }],
      }),
    /zero valid priced models/
  );
});

test("3. covers all 6 required providers with 3 tiers each and preserves hybrid config when caching/batch unavailable", async () => {
  assert.equal(HYBRID_PROVIDER_CONFIGS.length, 6);
  assert.equal(HYBRID_MODEL_CONFIGS.length, 18);

  const service = new PricingService({
    fetchImpl: async () =>
      new Response(JSON.stringify(makeOpenRouterMockPayload()), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
  });

  const result = await service.getPricing();
  assert.equal(result.ok, true);
  assert.equal(result.stale, false);
  assert.equal(result.metadata.source, "openrouter");
  assert.equal(result.providers.length, 6);
  assert.equal(result.models.length, 18);
  assert.equal(result.metadata.openRouterMatchedCount, 17);

  for (const provider of result.providers) {
    assert.equal(provider.models.length, 3);
    const tiers = new Set(provider.models.map((m) => m.tier));
    assert.deepEqual(tiers, new Set(["flagship", "mid-tier", "smallest"]));
  }

  // Ministral 3 3B must NOT invent caching even though OpenRouter lists input_cache_read
  const ministral = result.models.find((m) => m.modelId === "ministral-3-3b");
  assert.ok(ministral);
  assert.equal(ministral.cachingAvailable, false);
  assert.equal(ministral.cachedInputPer1M, null);

  // DeepSeek V4 Pro must mark 24h batch unavailable and keep UTC peak rate
  const deepseekPro = result.models.find((m) => m.modelId === "deepseek-v4-pro");
  assert.ok(deepseekPro);
  assert.equal(deepseekPro.inputPer1M, 1.32);
  assert.equal(deepseekPro.outputPer1M, 3.96);
  assert.equal(deepseekPro.batchAvailable, false);
  assert.equal(deepseekPro.batchInputPer1M, null);

  // Unlisted model falls back cleanly to verified static price
  const r1Distill = result.models.find(
    (m) => m.modelId === "deepseek-r1-distill-qwen-7b"
  );
  assert.ok(r1Distill);
  assert.equal(r1Distill.priceSource, "verified-fallback");
  assert.equal(r1Distill.inputPer1M, 0.1);
  assert.equal(r1Distill.outputPer1M, 0.2);
});

test("4. caches pricing in memory, deduplicates concurrent calls, and refreshes after TTL expires", async () => {
  let nowMs = 1_700_000_000_000;
  let fetchCount = 0;
  let astraPrompt = "0.000008";

  const service = new PricingService({
    cacheTtlMs: 60_000,
    now: () => nowMs,
    fetchImpl: async () => {
      fetchCount += 1;
      return new Response(
        JSON.stringify(
          makeOpenRouterMockPayload({
            "openai/gpt-6.3-astra": { prompt: astraPrompt, completion: "0.00004" },
          })
        ),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    },
  });

  // Concurrent requests share a single OpenRouter API call
  const [first, second] = await Promise.all([
    service.getPricing(),
    service.getPricing(),
  ]);
  assert.equal(fetchCount, 1);
  assert.equal(first.metadata.source, "openrouter");
  assert.equal(second.metadata.source, "openrouter");

  // Subsequent request within TTL uses cache without fetching
  nowMs += 30_000;
  const cached = await service.getPricing();
  assert.equal(fetchCount, 1);
  assert.equal(cached.metadata.source, "cache");
  assert.equal(cached.stale, false);

  // After TTL expires, refreshes from OpenRouter with updated live price
  nowMs += 31_000;
  astraPrompt = "0.000006";
  const refreshed = await service.getPricing();
  assert.equal(fetchCount, 2);
  assert.equal(refreshed.metadata.source, "openrouter");
  const updatedAstra = refreshed.models.find((m) => m.modelId === "gpt-6.3-astra");
  assert.equal(updatedAstra?.inputPer1M, 6);
});

test("5. handles OpenRouter API failures and timeouts without overwriting verified prices", async () => {
  let nowMs = 1_700_000_000_000;
  let shouldFail = false;

  const service = new PricingService({
    cacheTtlMs: 60_000,
    retryCooldownMs: 10_000,
    now: () => nowMs,
    fetchImpl: async () => {
      if (shouldFail) {
        const timeoutErr = new Error("Request timed out");
        timeoutErr.name = "TimeoutError";
        throw timeoutErr;
      }
      return new Response(
        JSON.stringify(
          makeOpenRouterMockPayload({
            "openai/gpt-6.3-astra": { prompt: "0.000007", completion: "0.000035" },
          })
        ),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    },
  });

  // Initial live fetch succeeds at $7/$35
  const initial = await service.getPricing();
  assert.equal(initial.stale, false);
  assert.equal(
    initial.models.find((m) => m.modelId === "gpt-6.3-astra")?.inputPer1M,
    7
  );

  // TTL expires and OpenRouter times out -> keeps last verified live price ($7/$35) and marks stale
  nowMs += 65_000;
  shouldFail = true;
  const staleLive = await service.getPricing();
  assert.equal(staleLive.stale, true);
  assert.equal(staleLive.metadata.stale, true);
  assert.equal(staleLive.metadata.source, "cache");
  assert.match(staleLive.metadata.staleReason ?? "", /timed out/i);
  assert.equal(
    staleLive.models.find((m) => m.modelId === "gpt-6.3-astra")?.inputPer1M,
    7
  );

  // Cold-start failure falls back to verified baseline pricing with stale: true
  const coldFailService = new PricingService({
    fetchImpl: async () => new Response("upstream error", { status: 503 }),
  });
  const coldFallback = await coldFailService.getPricing();
  assert.equal(coldFallback.stale, true);
  assert.equal(coldFallback.metadata.source, "verified-fallback");
  assert.equal(coldFallback.models.length, 18);
  assert.equal(
    coldFallback.models.find((m) => m.modelId === "gpt-6.3-astra")?.inputPer1M,
    8
  );
});

test("6. never replaces verified prices with invalid API prices (e.g. $0 or negative per-model)", async () => {
  const service = new PricingService({
    fetchImpl: async () =>
      new Response(
        JSON.stringify(
          makeOpenRouterMockPayload({
            "openai/gpt-6.3-astra": { prompt: "0", completion: "0" },
            "openai/gpt-6.2-sol": { prompt: "-5", completion: "0.00001" },
          })
        ),
        { status: 200, headers: { "Content-Type": "application/json" } }
      ),
  });

  const result = await service.getPricing();
  const astra = result.models.find((m) => m.modelId === "gpt-6.3-astra");
  const sol = result.models.find((m) => m.modelId === "gpt-6.2-sol");

  assert.equal(astra?.priceSource, "verified-fallback");
  assert.equal(astra?.inputPer1M, 8);
  assert.equal(astra?.outputPer1M, 40);

  assert.equal(sol?.priceSource, "verified-fallback");
  assert.equal(sol?.inputPer1M, 2);
  assert.equal(sol?.outputPer1M, 10);
});

test("7. GET /api/pricing endpoint returns complete pricing payload with zero secrets exposed", async () => {
  const service = new PricingService({
    apiKey: "sk-or-secret-test-key",
    fetchImpl: async (_url, init) => {
      const headers = init?.headers as Record<string, string> | undefined;
      assert.equal(headers?.Authorization, "Bearer sk-or-secret-test-key");
      return new Response(JSON.stringify(makeOpenRouterMockPayload()), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });

  const app = createApp({ pricingService: service });
  const server = app.listen(0);
  const address = server.address() as AddressInfo;

  try {
    const response = await fetch(`http://127.0.0.1:${address.port}/api/pricing`);
    assert.equal(response.status, 200);
    const bodyText = await response.text();
    assert.equal(bodyText.includes("sk-or-secret-test-key"), false);

    const payload = JSON.parse(bodyText) as {
      ok: boolean;
      providers: Array<{ id: string; officialPricingUrl: string; models: unknown[] }>;
      models: Array<{
        modelId: string;
        tier: string;
        suitableTasks: string[];
        inputPer1M: number;
        outputPer1M: number;
        cachingAvailable: boolean;
        batchAvailable: boolean;
        pricingSourceUrl: string;
      }>;
      lastUpdated: string;
      stale: boolean;
    };

    assert.equal(payload.ok, true);
    assert.equal(payload.stale, false);
    assert.ok(payload.lastUpdated.length > 0);
    assert.equal(payload.providers.length, 6);
    assert.equal(payload.models.length, 18);
    assert.ok(
      payload.models.every(
        (m) =>
          m.inputPer1M > 0 &&
          m.outputPer1M > 0 &&
          Array.isArray(m.suitableTasks) &&
          m.suitableTasks.length > 0 &&
          typeof m.cachingAvailable === "boolean" &&
          typeof m.batchAvailable === "boolean" &&
          m.pricingSourceUrl.startsWith("https://")
      )
    );
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
