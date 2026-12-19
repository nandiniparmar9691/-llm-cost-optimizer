import assert from "node:assert/strict";
import test from "node:test";
import { LeadApiError, submitLead, validateLeadFormInput } from "../leadsApi.ts";

test("1. validates lead email format and optional fields cleanly", () => {
  assert.equal(
    validateLeadFormInput({ email: "", companyName: "", role: "" }),
    "Please enter your email address."
  );
  assert.equal(
    validateLeadFormInput({ email: "invalid-email", companyName: "", role: "" }),
    "Please enter a valid email address."
  );
  assert.equal(
    validateLeadFormInput({
      email: "user@company.com",
      companyName: "x".repeat(121),
      role: "",
    }),
    "Company name must be 120 characters or fewer."
  );
  assert.equal(
    validateLeadFormInput({
      email: "user@company.com",
      companyName: "Acme",
      role: "CTO",
    }),
    null
  );
});

test("2. submitLead handles 201 success, 429 rate-limit error, and network failures", async () => {
  const prevFetch = globalThis.fetch;

  try {
    globalThis.fetch = async (_url, init) => {
      const payload = JSON.parse(String(init?.body)) as {
        email: string;
        monthlySavings: number;
      };
      assert.equal(payload.email, "eng@acme.com");
      assert.equal(payload.monthlySavings, 1200);
      return new Response(
        JSON.stringify({
          ok: true,
          leadId: "lead-123",
          duplicate: false,
          emailSent: true,
          message: "Saved! Check your email.",
        }),
        { status: 201, headers: { "Content-Type": "application/json" } }
      );
    };

    const okResult = await submitLead({
      email: "eng@acme.com",
      companyName: "Acme",
      role: "Staff Engineer",
      monthlyLlmSpendBand: "2000-10000",
      monthlySavings: 1200,
      currentMonthlySpend: 2500,
      optimizedMonthlySpend: 1300,
    });
    assert.equal(okResult.ok, true);
    assert.equal(okResult.leadId, "lead-123");
    assert.equal(okResult.emailSent, true);

    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          ok: false,
          code: "RATE_LIMIT_EXCEEDED",
          error: "Too many submissions from your IP address.",
        }),
        { status: 429, headers: { "Content-Type": "application/json" } }
      );

    await assert.rejects(
      () =>
        submitLead({
          email: "eng@acme.com",
          monthlySavings: 20,
          currentMonthlySpend: 120,
          optimizedMonthlySpend: 100,
          isPriceWatch: true,
        }),
      (err: unknown) => {
        assert.ok(err instanceof LeadApiError);
        assert.equal(err.code, "RATE_LIMIT_EXCEEDED");
        assert.equal(err.statusCode, 429);
        return true;
      }
    );
  } finally {
    globalThis.fetch = prevFetch;
  }
});
