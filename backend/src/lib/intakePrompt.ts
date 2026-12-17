export const INTAKE_SYSTEM_PROMPT = `You convert plain-English descriptions of LLM API workloads into strict JSON for the LLM Cost Optimizer calculator.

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
}`;

export function buildIntakeUserPrompt(description: string): string {
  return `Extract structured workload data from this user description:\n\n"""\n${description.trim()}\n"""`;
}
