import {
  BudgetTrackingUnavailableError,
  DailyBudgetExceededError,
  GEMINI_MAX_OUTPUT_TOKENS,
  LlmBudgetService,
  llmBudgetService as defaultBudgetService,
  type GeminiTokenUsage,
} from "../services/llmBudgetService.ts";
import {
  INTAKE_SYSTEM_PROMPT,
  buildIntakeUserPrompt,
} from "./intakePrompt.ts";
import { parseAndValidateIntakeJson } from "./intakeSchema.ts";
import type { IntakeParseResponse } from "../types/intake.ts";

export class IntakeServiceError extends Error {
  readonly statusCode: number;
  readonly code:
    | "AI_UNAVAILABLE"
    | "AI_TIMEOUT"
    | "AI_INVALID_OUTPUT"
    | "AI_REQUEST_FAILED"
    | "AI_DAILY_BUDGET_EXCEEDED"
    | "AI_BUDGET_UNAVAILABLE";

  constructor(
    message: string,
    statusCode: number,
    code: IntakeServiceError["code"]
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

const REQUEST_TIMEOUT_MS = 12_000;
const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const DEPRECATED_GEMINI_MODELS: Readonly<Record<string, string>> = {
  "gemini-2.5-flash": "gemini-3.5-flash-lite",
};

interface GeminiCallResult {
  rawText: string;
  modelUsed: string;
  usage: GeminiTokenUsage | null;
}

export function normalizeGeminiModel(rawModel?: string): string {
  const cleaned = rawModel
    ?.trim()
    .replace(/^['"]|['"]$/g, "")
    .replace(/^models\//i, "")
    .trim();
  return cleaned || DEFAULT_GEMINI_MODEL;
}

function redactSecrets(text: string): string {
  return text
    .replace(/([?&]key=)[^&\s]+/gi, "$1[redacted]")
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, "[redacted]")
    .replace(/sk-[0-9A-Za-z_-]{16,}/g, "[redacted]");
}

async function readSafeProviderError(response: Response): Promise<string> {
  try {
    const raw = await response.text();
    if (!raw) return "";
    try {
      const parsed = JSON.parse(raw) as {
        error?: { status?: unknown; message?: unknown };
      };
      const status =
        typeof parsed.error?.status === "string" ? parsed.error.status : "";
      const message =
        typeof parsed.error?.message === "string" ? parsed.error.message : "";
      const combined = [status, message].filter(Boolean).join(": ");
      if (combined) {
        return redactSecrets(combined).slice(0, 300);
      }
    } catch {
      // Fall back to sanitized raw snippet if provider error body is non-JSON
    }
    return redactSecrets(raw).slice(0, 200);
  } catch {
    return "";
  }
}

async function sendGeminiGenerateRequest(
  description: string,
  apiKey: string,
  model: string
): Promise<Response> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  return fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: INTAKE_SYSTEM_PROMPT }],
      },
      contents: [
        {
          role: "user",
          parts: [{ text: buildIntakeUserPrompt(description) }],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: GEMINI_MAX_OUTPUT_TOKENS,
        responseMimeType: "application/json",
      },
    }),
  });
}

async function callGeminiApi(
  description: string,
  apiKey: string,
  rawModel: string
): Promise<GeminiCallResult> {
  let activeModel = normalizeGeminiModel(rawModel);
  let response = await sendGeminiGenerateRequest(description, apiKey, activeModel);

  if (!response.ok) {
    const firstDetail = await readSafeProviderError(response);
    const replacementModel = DEPRECATED_GEMINI_MODELS[activeModel];
    if (response.status === 404 && replacementModel) {
      console.warn(
        `[LlmClient] Gemini model '${activeModel}' returned HTTP 404 (${firstDetail || "NOT_FOUND"}). Retrying with '${replacementModel}'. Update GEMINI_MODEL=${replacementModel} in backend/.env.`
      );
      activeModel = replacementModel;
      response = await sendGeminiGenerateRequest(description, apiKey, activeModel);
    } else {
      console.error(
        `[LlmClient] Gemini API request failed (model=${activeModel}, HTTP ${response.status}${firstDetail ? `, ${firstDetail}` : ""}).`
      );
      throw new IntakeServiceError(
        `Upstream LLM provider returned HTTP ${response.status}.`,
        502,
        "AI_REQUEST_FAILED"
      );
    }
  }

  if (!response.ok) {
    const retryDetail = await readSafeProviderError(response);
    console.error(
      `[LlmClient] Gemini API request failed (model=${activeModel}, HTTP ${response.status}${retryDetail ? `, ${retryDetail}` : ""}).`
    );
    throw new IntakeServiceError(
      `Upstream LLM provider returned HTTP ${response.status}.`,
      502,
      "AI_REQUEST_FAILED"
    );
  }

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
    usageMetadata?: {
      promptTokenCount?: unknown;
      candidatesTokenCount?: unknown;
    };
  };

  const promptTokens = Number(data.usageMetadata?.promptTokenCount);
  const candidatesTokens = Number(data.usageMetadata?.candidatesTokenCount);
  const usage: GeminiTokenUsage | null =
    Number.isFinite(promptTokens) &&
    promptTokens >= 0 &&
    Number.isFinite(candidatesTokens) &&
    candidatesTokens >= 0
      ? { inputTokens: promptTokens, outputTokens: candidatesTokens }
      : null;

  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    const err = new IntakeServiceError(
      "LLM provider returned an empty response.",
      502,
      "AI_INVALID_OUTPUT"
    );
    throw Object.assign(err, { usage });
  }

  return { rawText, modelUsed: activeModel, usage };
}

async function callOpenAiApi(
  description: string,
  apiKey: string,
  model: string
): Promise<{ rawText: string; modelUsed: string }> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    body: JSON.stringify({
      model,
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: INTAKE_SYSTEM_PROMPT },
        { role: "user", content: buildIntakeUserPrompt(description) },
      ],
    }),
  });

  if (!response.ok) {
    const detail = await readSafeProviderError(response);
    console.error(
      `[LlmClient] OpenAI API request failed (model=${model}, HTTP ${response.status}${detail ? `, ${detail}` : ""}).`
    );
    throw new IntakeServiceError(
      `Upstream LLM provider returned HTTP ${response.status}.`,
      502,
      "AI_REQUEST_FAILED"
    );
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const rawText = data.choices?.[0]?.message?.content;
  if (!rawText) {
    throw new IntakeServiceError(
      "LLM provider returned an empty response.",
      502,
      "AI_INVALID_OUTPUT"
    );
  }

  return { rawText, modelUsed: model };
}

export interface ParseWorkloadOptions {
  budgetService?: LlmBudgetService;
}

export async function parseWorkloadDescription(
  description: string,
  options: ParseWorkloadOptions = {}
): Promise<IntakeParseResponse> {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();

  if (!geminiKey && !openaiKey) {
    throw new IntakeServiceError(
      "AI intake is currently unavailable because no backend LLM API key is configured. Please use the manual workload form below.",
      503,
      "AI_UNAVAILABLE"
    );
  }

  let llmOutput: { rawText: string; modelUsed: string };
  try {
    if (geminiKey) {
      const geminiModel = normalizeGeminiModel(process.env.GEMINI_MODEL);
      const budgetService = options.budgetService ?? defaultBudgetService;
      const userPrompt = buildIntakeUserPrompt(description);
      const totalChars = INTAKE_SYSTEM_PROMPT.length + userPrompt.length;

      const reservation = await budgetService.reserveForGemini(
        totalChars,
        geminiModel
      );

      let recordedUsage: GeminiTokenUsage | null = null;
      try {
        const result = await callGeminiApi(description, geminiKey, geminiModel);
        recordedUsage = result.usage;
        llmOutput = { rawText: result.rawText, modelUsed: result.modelUsed };
      } catch (err) {
        if (
          typeof err === "object" &&
          err !== null &&
          "usage" in err &&
          (err as { usage?: GeminiTokenUsage | null }).usage
        ) {
          recordedUsage = (err as { usage: GeminiTokenUsage }).usage;
        }
        throw err;
      } finally {
        await budgetService.finalizeForGemini(reservation, recordedUsage);
      }
    } else {
      const openaiModel = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
      llmOutput = await callOpenAiApi(description, openaiKey!, openaiModel);
    }
  } catch (error) {
    if (error instanceof DailyBudgetExceededError) {
      throw new IntakeServiceError(
        error.message,
        error.statusCode,
        "AI_DAILY_BUDGET_EXCEEDED"
      );
    }
    if (error instanceof BudgetTrackingUnavailableError) {
      throw new IntakeServiceError(
        error.message,
        error.statusCode,
        "AI_BUDGET_UNAVAILABLE"
      );
    }
    if (error instanceof IntakeServiceError) {
      throw error;
    }
    if (
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError")
    ) {
      throw new IntakeServiceError(
        "The AI parser timed out. Please try again or continue with the manual workload form.",
        504,
        "AI_TIMEOUT"
      );
    }
    throw new IntakeServiceError(
      "Unable to reach the AI intake service. Please continue with the manual workload form.",
      502,
      "AI_REQUEST_FAILED"
    );
  }

  try {
    const workloads = parseAndValidateIntakeJson(llmOutput.rawText);
    return {
      workloads,
      modelUsed: llmOutput.modelUsed,
    };
  } catch (error) {
    const detail =
      error instanceof Error ? error.message : "Invalid structured output.";
    throw new IntakeServiceError(
      `AI returned invalid structured data (${detail}). Please use the manual workload form below.`,
      502,
      "AI_INVALID_OUTPUT"
    );
  }
}
