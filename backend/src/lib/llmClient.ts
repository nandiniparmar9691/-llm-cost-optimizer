import {
  INTAKE_SYSTEM_PROMPT,
  buildIntakeUserPrompt,
} from "./intakePrompt.ts";
import { parseAndValidateIntakeJson } from "./intakeSchema.ts";
import type { IntakeParseResponse } from "../types/intake.ts";

export class IntakeServiceError extends Error {
  readonly statusCode: number;
  readonly code: "AI_UNAVAILABLE" | "AI_TIMEOUT" | "AI_INVALID_OUTPUT" | "AI_REQUEST_FAILED";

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

async function callGeminiApi(
  description: string,
  apiKey: string,
  model: string
): Promise<{ rawText: string; modelUsed: string }> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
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
        responseMimeType: "application/json",
      },
    }),
  });

  if (!response.ok) {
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
  };
  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new IntakeServiceError(
      "LLM provider returned an empty response.",
      502,
      "AI_INVALID_OUTPUT"
    );
  }

  return { rawText, modelUsed: model };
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

export async function parseWorkloadDescription(
  description: string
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
      const geminiModel = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
      llmOutput = await callGeminiApi(description, geminiKey, geminiModel);
    } else {
      const openaiModel = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
      llmOutput = await callOpenAiApi(description, openaiKey!, openaiModel);
    }
  } catch (error) {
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
