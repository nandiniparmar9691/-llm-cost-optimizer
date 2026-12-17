# AI Intake Prompts & Schema (`PROMPTS.md`)

This file documents the exact system prompt, user prompt template, output JSON schema, design reasoning, and failed prompt attempts for the Plain-English AI Intake feature (`backend/src/lib/intakePrompt.ts` and `backend/src/lib/intakeSchema.ts`).

---

## 1. System Prompt (`INTAKE_SYSTEM_PROMPT`)

```text
You convert plain-English descriptions of LLM API workloads into strict JSON for the LLM Cost Optimizer calculator.

RULES:
1. Return ONLY valid JSON matching the schema below. Do not wrap in markdown code fences.
2. Extract every distinct AI workload described (for example, a support bot and a nightly ticket tagger are 2 workloads).
3. Use ONLY these exact enum values:
   - provider: "openai" | "anthropic" | "google-gemini" | "mistral" | "deepseek" | "open-weight" | null
   - modelId:
     * openai: "gpt-6.3-astra" (flagship / GPT-4-class), "gpt-6.2-sol" (mid-tier), "gpt-6-luna" (smallest/mini)
     * anthropic: "claude-opus-5-5" (flagship), "claude-sonnet-5-5" (mid-tier), "claude-haiku-5-5" (smallest)
     * google-gemini: "gemini-3-pro-preview" (flagship), "gemini-3.6-flash" (mid-tier), "gemini-3.5-flash-lite" (smallest)
     * mistral: "mistral-large-4" (flagship), "mistral-small-2603" (mid-tier), "ministral-3-3b" (smallest)
     * deepseek: "deepseek-v4-pro" (flagship), "deepseek-flash" (mid-tier), "deepseek-r1-distill-qwen-7b" (smallest)
     * open-weight: "meta-llama/llama-4-maverick-17b-128e-instruct" (flagship), "llama-3.3-70b-versatile" (mid-tier), "llama-3.1-8b-instant" (smallest)
     * or null if no model is mentioned or implied.
   - taskType: "chat" | "classification" | "summarisation" | "code-generation" | "rag-qa" | "agentic" | null
   - qualityRequirement: "must-stay-frontier" | "good-enough" | "cheapest-that-works" | null
4. NEVER invent missing numbers. If monthlyRequests, avgInputTokens, avgOutputTokens, repeatedPrefixPercent, or batchWaitPercent are not mentioned or clearly implied by the text, return null for that field.
5. If you infer a value indirectly (for example, mapping "GPT-4o" or "GPT-4-class" to "gpt-6.3-astra", or inferring taskType "chat" from "support bot", or inferring "nightly job" -> batchWaitPercent 100), list that field name in "inferredFields" and provide a short explanation in "inferenceNotes".
6. Always output this exact JSON shape:
{
  "workloads": [
    {
      "name": "string or null",
      "provider": "provider enum or null",
      "modelId": "modelId enum or null",
      "monthlyRequests": "number or null",
      "avgInputTokens": "number or null",
      "avgOutputTokens": "number or null",
      "taskType": "taskType enum or null",
      "qualityRequirement": "qualityRequirement enum or null",
      "repeatedPrefixPercent": "number 0-100 or null",
      "batchWaitPercent": "number 0-100 or null",
      "inferredFields": ["array of field names"],
      "inferenceNotes": {
        "fieldName": "short explanation of why this value was inferred"
      }
    }
  ]
}
```

## 2. User Prompt Template

```text
Extract structured workload data from this user description:

"""
<user description>
"""
```

---

## 3. Output JSON Schema & Server-Side Validation

After the LLM returns JSON, `parseAndValidateIntakeJson` in `backend/src/lib/intakeSchema.ts` enforces:
- JSON object with a non-empty `workloads` array (maximum 10 items).
- `provider` must match one of the 6 catalog IDs; otherwise cleared with a warning.
- `modelId` must belong to the chosen `provider`; otherwise cleared with a warning.
- `monthlyRequests` must be `> 0`; `avgInputTokens` and `avgOutputTokens` must be `>= 0`.
- `repeatedPrefixPercent` and `batchWaitPercent` must be within `0..100`.
- `inferredFields` only keeps valid field names that are actually populated.
- `missingFields` is computed deterministically on the backend for any empty required field (`provider`, `modelId`, `monthlyRequests`, `avgInputTokens`, `avgOutputTokens`, `taskType`, `qualityRequirement`).

---

## 4. Reasoning Behind Prompt Design

- **Strict enum list inside the prompt:** Giving the exact `provider`, `modelId`, `taskType`, and `qualityRequirement` strings prevents the LLM from returning display names like `"OpenAI"` or `"GPT-4o"` that would fail frontend `<Select>` binding.
- **Explicit anti-hallucination rule (`NEVER invent missing numbers`):** Users often omit average token lengths in casual descriptions (e.g., `"nightly job that tags 200k tickets"`). Returning `null` lets the UI flag those fields as `Missing` so the user fills real numbers instead of trusting made-up token guesses.
- **Provenance via `inferredFields` + `inferenceNotes`:** Separating directly stated values from inferred ones builds user trust during the mandatory review step before cost calculation.

---

## 5. Earlier / Failed Prompt Attempts

1. **Attempt 1 (No explicit enum IDs):** Early prompt asked for `"provider name and model name"` without listing exact IDs. The model returned free-text names (`"GPT-4o"`, `"Claude 3.5 Sonnet"`, `"Classification"`), causing mismatches with our strict TypeScript enums. Fixed by listing every allowed enum value and ID mapping directly in Rule 3.
2. **Attempt 2 (Allowing default token guesses):** Asking the model to `"estimate reasonable token counts if omitted"` caused it to invent `1000` input tokens silently without telling the user. Fixed by adding Rule 4 (`return null`) and computing `missingFields` deterministically on the backend.
