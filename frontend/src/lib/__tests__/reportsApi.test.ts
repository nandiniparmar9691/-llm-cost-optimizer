import assert from "node:assert/strict";
import test from "node:test";
import { resolveApiBaseUrl } from "../apiConfig.ts";
import { analyzeWorkloads } from "../costEngine.ts";
import {
  ReportApiError,
  clearReportCacheForTests,
  fetchPublicReport,
  getOrCreatePublicReport,
} from "../reportsApi.ts";

test("1. getOrCreatePublicReport deduplicates identical analysis snapshots and strips private fields", async () => {
  clearReportCacheForTests();
  const prevFetch = globalThis.fetch;
  let postCount = 0;

  const analysis = analyzeWorkloads([
    {
      id: "w-1",
      name: "Support Bot",
      provider: "openai",
      modelId: "gpt-6.3-astra",
      monthlyRequests: "40000",
      avgInputTokens: "1500",
      avgOutputTokens: "500",
      taskType: "chat",
      qualityRequirement: "good-enough",
      repeatedPrefixPercent: "30",
      batchWaitPercent: "0",
    },
  ]);

  globalThis.fetch = async (_url, init) => {
    postCount += 1;
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    assert.equal(body.email, undefined);
    assert.equal(body.companyName, undefined);
    return new Response(
      JSON.stringify({
        ok: true,
        slug: "abc123def45",
        reportUrl: "http://localhost:5173/reports/abc123def45",
        ogImageUrl: "http://localhost:3001/api/reports/abc123def45/og.png",
        report: {
          slug: "abc123def45",
          createdAt: "2026-12-19T15:00:00.000Z",
          pricingLastUpdated: "2026-12-19",
          ...analysis,
        },
      }),
      { status: 201, headers: { "Content-Type": "application/json" } }
    );
  };

  try {
    const [first, second] = await Promise.all([
      getOrCreatePublicReport(analysis, "2026-12-19"),
      getOrCreatePublicReport(analysis, "2026-12-19"),
    ]);
    assert.equal(postCount, 1);
    assert.equal(first.slug, "abc123def45");
    assert.equal(second.reportUrl, first.reportUrl);
  } finally {
    globalThis.fetch = prevFetch;
    clearReportCacheForTests();
  }
});

test("2. fetchPublicReport loads valid shared reports and handles 404 cleanly", async () => {
  const prevFetch = globalThis.fetch;

  try {
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          ok: true,
          reportUrl: "http://localhost:5173/reports/abc123def45",
          ogImageUrl: "http://localhost:3001/api/reports/abc123def45/og.png",
          report: {
            slug: "abc123def45",
            createdAt: "2026-12-19T15:00:00.000Z",
            pricingLastUpdated: "2026-12-19",
            totalCurrentMonthlyCost: 1280,
            totalOptimizedMonthlyCost: 300,
            totalMonthlySavings: 980,
            totalAnnualSavings: 11760,
            savingsPercentage: 76.56,
            savingsByLever: {
              downgrade: 800,
              caching: 80,
              batch: 0,
              routing: 50,
              meterline: 50,
            },
            workloads: [],
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );

    const loaded = await fetchPublicReport("abc123def45");
    assert.equal(loaded.report.slug, "abc123def45");
    assert.equal(loaded.report.totalMonthlySavings, 980);

    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({ ok: false, code: "REPORT_NOT_FOUND", error: "Not found" }),
        { status: 404, headers: { "Content-Type": "application/json" } }
      );

    await assert.rejects(
      () => fetchPublicReport("missing999"),
      (err: unknown) => {
        assert.ok(err instanceof ReportApiError);
        assert.equal(err.statusCode, 404);
        assert.equal(err.code, "REPORT_NOT_FOUND");
        return true;
      }
    );
  } finally {
    globalThis.fetch = prevFetch;
  }
});

test("3. resolveApiBaseUrl supports both VITE_API_BASE_URL and VITE_API_URL cleanly", () => {
  assert.equal(resolveApiBaseUrl({}), "");
  assert.equal(
    resolveApiBaseUrl({ VITE_API_URL: " https://llm-cost-optimizer-c25r.onrender.com/ " }),
    "https://llm-cost-optimizer-c25r.onrender.com"
  );
  assert.equal(
    resolveApiBaseUrl({ VITE_API_BASE_URL: "https://api.example.com///" }),
    "https://api.example.com"
  );
  assert.equal(
    resolveApiBaseUrl({
      VITE_API_BASE_URL: "https://primary.example.com/",
      VITE_API_URL: "https://secondary.example.com/",
    }),
    "https://primary.example.com"
  );
});
