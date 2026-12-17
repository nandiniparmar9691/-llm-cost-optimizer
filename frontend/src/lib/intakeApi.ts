import type {
  IntakeErrorResponse,
  IntakeParseResponse,
} from "@/types/intake";

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL as string | undefined
)?.replace(/\/$/, "") ?? "";

export class IntakeApiError extends Error {
  readonly code: string;
  readonly fallbackToManual: boolean;

  constructor(message: string, code = "AI_REQUEST_FAILED", fallbackToManual = true) {
    super(message);
    this.code = code;
    this.fallbackToManual = fallbackToManual;
  }
}

export async function parsePlainEnglishWorkload(
  description: string
): Promise<IntakeParseResponse> {
  const endpoint = `${API_BASE_URL}/api/intake/parse`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({ description }),
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError")
    ) {
      throw new IntakeApiError(
        "The AI parser timed out. You can try again or enter your workload manually below.",
        "AI_TIMEOUT"
      );
    }
    throw new IntakeApiError(
      "Could not reach the backend AI parser. You can continue using the manual workload form below.",
      "NETWORK_ERROR"
    );
  }

  if (!response.ok) {
    let message = `AI intake failed (HTTP ${response.status}). Please continue with the manual form below.`;
    let code = "AI_REQUEST_FAILED";
    let fallbackToManual = true;

    try {
      const payload = (await response.json()) as IntakeErrorResponse;
      if (payload?.error) message = payload.error;
      if (payload?.code) code = payload.code;
      if (payload?.fallbackToManual !== undefined) {
        fallbackToManual = payload.fallbackToManual;
      }
    } catch {
      // Non-JSON error response; keep default fallback message
    }

    throw new IntakeApiError(message, code, fallbackToManual);
  }

  const data = (await response.json()) as IntakeParseResponse;
  if (!data || !Array.isArray(data.workloads) || data.workloads.length === 0) {
    throw new IntakeApiError(
      "AI intake returned an unexpected response. Please enter your workload manually below.",
      "AI_INVALID_OUTPUT"
    );
  }

  return data;
}
