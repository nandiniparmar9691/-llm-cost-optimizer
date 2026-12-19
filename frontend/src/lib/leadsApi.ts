import type {
  LeadErrorResponse,
  LeadSubmitPayload,
  LeadSubmitResponse,
} from "../types/lead.ts";

const API_BASE_URL =
  (
    import.meta as { env?: { VITE_API_BASE_URL?: string } }
  ).env?.VITE_API_BASE_URL?.replace(/\/$/, "") ?? "";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export class LeadApiError extends Error {
  readonly code: string;
  readonly statusCode: number;

  constructor(message: string, code = "LEAD_SUBMIT_FAILED", statusCode = 500) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
  }
}

export function validateLeadFormInput(input: {
  email: string;
  companyName: string;
  role: string;
}): string | null {
  const email = input.email.trim();
  if (!email) {
    return "Please enter your email address.";
  }
  if (email.length > 254 || !EMAIL_REGEX.test(email)) {
    return "Please enter a valid email address.";
  }
  if (input.companyName.trim().length > 120) {
    return "Company name must be 120 characters or fewer.";
  }
  if (input.role.trim().length > 80) {
    return "Role must be 80 characters or fewer.";
  }
  return null;
}

export async function submitLead(
  payload: LeadSubmitPayload
): Promise<LeadSubmitResponse> {
  const endpoint = `${API_BASE_URL}/api/leads`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(12_000),
      body: JSON.stringify(payload),
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError")
    ) {
      throw new LeadApiError(
        "The request timed out. Please try again in a moment.",
        "LEAD_TIMEOUT",
        504
      );
    }
    throw new LeadApiError(
      "Could not reach the backend server. Make sure the backend is running and try again.",
      "NETWORK_ERROR",
      0
    );
  }

  if (!response.ok) {
    let message = `Unable to save your request (HTTP ${response.status}).`;
    let code = "LEAD_SUBMIT_FAILED";

    try {
      const errorPayload = (await response.json()) as LeadErrorResponse;
      if (errorPayload?.error) message = errorPayload.error;
      if (errorPayload?.code) code = errorPayload.code;
    } catch {
      // Ignore non-JSON error body
    }

    throw new LeadApiError(message, code, response.status);
  }

  const data = (await response.json()) as LeadSubmitResponse;
  if (!data || data.ok !== true) {
    throw new LeadApiError(
      "Unexpected response from server while saving your request.",
      "INVALID_RESPONSE",
      502
    );
  }

  return data;
}
