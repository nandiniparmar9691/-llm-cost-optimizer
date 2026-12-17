import type { ModelPricingRecord } from "../types/cost.ts";
import type { TaskType } from "../types/workload.ts";

export const METERLINE_COMMITTED_DISCOUNT_RATE = 0.2;

/**
 * Documented conservative assumption for the share of requests (%) in a workload
 * that are simple enough to route from a larger model to a smaller suitable model.
 */
export const DEFAULT_ROUTING_PERCENT_BY_TASK: Readonly<
  Record<TaskType, number>
> = {
  chat: 35,
  classification: 40,
  summarisation: 25,
  "code-generation": 20,
  "rag-qa": 30,
  agentic: 15,
};

export const MODEL_PRICING_CATALOG: readonly ModelPricingRecord[] = [
  // OpenAI — https://openai.com/api/pricing/ (Checked 2026-12-17)
  {
    providerId: "openai",
    providerName: "OpenAI",
    modelId: "gpt-6.3-astra",
    modelName: "GPT-6.3 Astra",
    tier: "flagship",
    inputPer1M: 8.0,
    outputPer1M: 40.0,
    cachedInputPer1M: 0.4,
    batchInputPer1M: 4.0,
    batchOutputPer1M: 20.0,
    suitableTasks: [
      "chat",
      "classification",
      "summarisation",
      "code-generation",
      "rag-qa",
      "agentic",
    ],
    tierEvidence:
      "OpenAI flagship frontier tier for complex reasoning, software engineering, and long-horizon agent workflows.",
    pricingSourceUrl: "https://openai.com/api/pricing/",
    lastChecked: "2026-12-17",
  },
  {
    providerId: "openai",
    providerName: "OpenAI",
    modelId: "gpt-6.2-sol",
    modelName: "GPT-6.2 Sol",
    tier: "mid-tier",
    inputPer1M: 2.0,
    outputPer1M: 10.0,
    cachedInputPer1M: 0.1,
    batchInputPer1M: 1.0,
    batchOutputPer1M: 5.0,
    suitableTasks: [
      "chat",
      "classification",
      "summarisation",
      "code-generation",
      "rag-qa",
      "agentic",
    ],
    tierEvidence:
      "OpenAI mid-tier production workhorse delivering near-flagship coding and instruction following at 4x lower cost.",
    pricingSourceUrl: "https://openai.com/api/pricing/",
    lastChecked: "2026-12-17",
  },
  {
    providerId: "openai",
    providerName: "OpenAI",
    modelId: "gpt-6-luna",
    modelName: "GPT-6 Luna",
    tier: "smallest",
    inputPer1M: 0.1,
    outputPer1M: 0.5,
    cachedInputPer1M: 0.01,
    batchInputPer1M: 0.05,
    batchOutputPer1M: 0.25,
    suitableTasks: ["chat", "classification", "summarisation", "rag-qa"],
    tierEvidence:
      "OpenAI economy tier built for high-volume classification, extraction, summarisation, and simple chat.",
    pricingSourceUrl: "https://openai.com/api/pricing/",
    lastChecked: "2026-12-17",
  },

  // Anthropic — https://platform.claude.com/docs/en/about-claude/pricing (Checked 2026-12-17)
  {
    providerId: "anthropic",
    providerName: "Anthropic",
    modelId: "claude-opus-5-5",
    modelName: "Claude Opus 5.5",
    tier: "flagship",
    inputPer1M: 4.0,
    outputPer1M: 20.0,
    cachedInputPer1M: 0.2,
    batchInputPer1M: 2.0,
    batchOutputPer1M: 10.0,
    suitableTasks: [
      "chat",
      "classification",
      "summarisation",
      "code-generation",
      "rag-qa",
      "agentic",
    ],
    tierEvidence:
      "Anthropic flagship tier for heavy knowledge synthesis, complex coding, and deep multi-step reasoning.",
    pricingSourceUrl:
      "https://platform.claude.com/docs/en/about-claude/pricing",
    lastChecked: "2026-12-17",
  },
  {
    providerId: "anthropic",
    providerName: "Anthropic",
    modelId: "claude-sonnet-5-5",
    modelName: "Claude Sonnet 5.5",
    tier: "mid-tier",
    inputPer1M: 2.0,
    outputPer1M: 10.0,
    cachedInputPer1M: 0.1,
    batchInputPer1M: 1.0,
    batchOutputPer1M: 5.0,
    suitableTasks: [
      "chat",
      "classification",
      "summarisation",
      "code-generation",
      "rag-qa",
      "agentic",
    ],
    tierEvidence:
      "Anthropic balanced tier recommended for everyday coding, bug-fixing, tool use, and structured workflows.",
    pricingSourceUrl:
      "https://platform.claude.com/docs/en/about-claude/pricing",
    lastChecked: "2026-12-17",
  },
  {
    providerId: "anthropic",
    providerName: "Anthropic",
    modelId: "claude-haiku-5-5",
    modelName: "Claude Haiku 5.5",
    tier: "smallest",
    inputPer1M: 0.1,
    outputPer1M: 0.5,
    cachedInputPer1M: 0.01,
    batchInputPer1M: 0.05,
    batchOutputPer1M: 0.25,
    suitableTasks: ["chat", "classification", "summarisation", "rag-qa"],
    tierEvidence:
      "Anthropic small low-latency model (<=100k token tier) built for support chat, classification, and summarisation.",
    pricingSourceUrl:
      "https://platform.claude.com/docs/en/about-claude/pricing",
    lastChecked: "2026-12-17",
  },

  // Google Gemini — https://ai.google.dev/gemini-api/docs/pricing (Checked 2026-12-17)
  {
    providerId: "google-gemini",
    providerName: "Google Gemini",
    modelId: "gemini-3-pro-preview",
    modelName: "Gemini 3 Pro Preview",
    tier: "flagship",
    inputPer1M: 2.0,
    outputPer1M: 12.0,
    cachedInputPer1M: 0.2,
    batchInputPer1M: 1.0,
    batchOutputPer1M: 6.0,
    suitableTasks: [
      "chat",
      "classification",
      "summarisation",
      "code-generation",
      "rag-qa",
      "agentic",
    ],
    tierEvidence:
      "Google Gemini flagship Pro tier for advanced multimodal reasoning, coding, and long-context analysis.",
    pricingSourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    lastChecked: "2026-12-17",
  },
  {
    providerId: "google-gemini",
    providerName: "Google Gemini",
    modelId: "gemini-3.6-flash",
    modelName: "Gemini 3.6 Flash",
    tier: "mid-tier",
    inputPer1M: 0.75,
    outputPer1M: 3.75,
    cachedInputPer1M: 0.075,
    batchInputPer1M: 0.375,
    batchOutputPer1M: 1.875,
    suitableTasks: [
      "chat",
      "classification",
      "summarisation",
      "code-generation",
      "rag-qa",
      "agentic",
    ],
    tierEvidence:
      "Official Gemini 3.6 Flash docs document strong multi-step agentic, coding, and RAG performance with lower latency.",
    pricingSourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    lastChecked: "2026-12-17",
    pricingNote: "Uses official Paid Tier rates active through Dec 31, 2026.",
  },
  {
    providerId: "google-gemini",
    providerName: "Google Gemini",
    modelId: "gemini-3.5-flash-lite",
    modelName: "Gemini 3.5 Flash-Lite",
    tier: "smallest",
    inputPer1M: 0.3,
    outputPer1M: 2.5,
    cachedInputPer1M: 0.03,
    batchInputPer1M: 0.15,
    batchOutputPer1M: 1.25,
    suitableTasks: ["chat", "classification", "summarisation", "rag-qa"],
    tierEvidence:
      "Google Gemini budget tier optimized for high-volume data extraction, translation, and classification.",
    pricingSourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    lastChecked: "2026-12-17",
  },

  // Mistral — https://mistral.ai/pricing (Checked 2026-12-17)
  {
    providerId: "mistral",
    providerName: "Mistral",
    modelId: "mistral-large-4",
    modelName: "Mistral Large 4",
    tier: "flagship",
    inputPer1M: 0.7,
    outputPer1M: 2.1,
    cachedInputPer1M: 0.07,
    batchInputPer1M: 0.35,
    batchOutputPer1M: 1.05,
    suitableTasks: [
      "chat",
      "classification",
      "summarisation",
      "code-generation",
      "rag-qa",
      "agentic",
    ],
    tierEvidence:
      "Mistral flagship frontier model with 1M context built for complex reasoning, coding, and agentic tasks.",
    pricingSourceUrl: "https://mistral.ai/pricing",
    lastChecked: "2026-12-18",
  },
  {
    providerId: "mistral",
    providerName: "Mistral",
    modelId: "mistral-small-2603",
    modelName: "Mistral Small 4",
    tier: "mid-tier",
    inputPer1M: 0.15,
    outputPer1M: 0.6,
    cachedInputPer1M: 0.015,
    batchInputPer1M: 0.075,
    batchOutputPer1M: 0.3,
    suitableTasks: [
      "chat",
      "classification",
      "summarisation",
      "code-generation",
      "rag-qa",
    ],
    tierEvidence:
      "Mistral Small 4 mid-tier model for instruction following, coding, and cost-efficient production workloads.",
    pricingSourceUrl: "https://mistral.ai/pricing",
    lastChecked: "2026-12-17",
  },
  {
    providerId: "mistral",
    providerName: "Mistral",
    modelId: "ministral-3-3b",
    modelName: "Ministral 3 3B",
    tier: "smallest",
    inputPer1M: 0.1,
    outputPer1M: 0.1,
    cachedInputPer1M: null,
    batchInputPer1M: 0.05,
    batchOutputPer1M: 0.05,
    suitableTasks: ["classification", "summarisation"],
    tierEvidence:
      "Compact 3B edge model suited for straightforward classification and short summarisation; not recommended for complex coding or agents.",
    pricingSourceUrl: "https://mistral.ai/pricing",
    lastChecked: "2026-12-17",
    pricingNote:
      "Official pricing does not list cached input rates for Ministral 3 3B; caching is marked unavailable.",
  },

  // DeepSeek — https://api-docs.deepseek.com/quick_start/pricing (Checked 2026-12-17)
  {
    providerId: "deepseek",
    providerName: "DeepSeek",
    modelId: "deepseek-v4-pro",
    modelName: "DeepSeek-V4 Pro",
    tier: "flagship",
    inputPer1M: 1.32,
    outputPer1M: 3.96,
    cachedInputPer1M: 0.044,
    batchInputPer1M: null,
    batchOutputPer1M: null,
    suitableTasks: [
      "chat",
      "classification",
      "summarisation",
      "code-generation",
      "rag-qa",
      "agentic",
    ],
    tierEvidence:
      "DeepSeek flagship reasoning model (peak rate) competing on software engineering, math, and multi-step reasoning.",
    pricingSourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    lastChecked: "2026-12-17",
    pricingNote:
      "DeepSeek uses peak/off-peak pricing instead of a native 24-hour Batch API, so 24h batch pricing is unavailable.",
  },
  {
    providerId: "deepseek",
    providerName: "DeepSeek",
    modelId: "deepseek-flash",
    modelName: "DeepSeek-V4.1 Flash",
    tier: "mid-tier",
    inputPer1M: 0.3,
    outputPer1M: 1.2,
    cachedInputPer1M: 0.006,
    batchInputPer1M: null,
    batchOutputPer1M: null,
    suitableTasks: [
      "chat",
      "classification",
      "summarisation",
      "code-generation",
      "rag-qa",
      "agentic",
    ],
    tierEvidence:
      "DeepSeek balanced everyday workhorse (peak rate) supporting tool-calling, coding, and 1M context.",
    pricingSourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    lastChecked: "2026-12-17",
    pricingNote:
      "DeepSeek uses peak/off-peak pricing instead of a native 24-hour Batch API, so 24h batch pricing is unavailable.",
  },
  {
    providerId: "deepseek",
    providerName: "DeepSeek",
    modelId: "deepseek-r1-distill-qwen-7b",
    modelName: "DeepSeek-R1 Distill Qwen 7B",
    tier: "smallest",
    inputPer1M: 0.1,
    outputPer1M: 0.2,
    cachedInputPer1M: null,
    batchInputPer1M: null,
    batchOutputPer1M: null,
    suitableTasks: ["classification", "summarisation"],
    tierEvidence:
      "7B open-weight distilled model hosted via serverless inference gateways; best kept to simpler classification or summary tasks.",
    pricingSourceUrl: "https://openrouter.ai/models",
    lastChecked: "2026-12-17",
    pricingNote:
      "Standard serverless open-weight hosting does not guarantee prompt caching or 24h batch discounts.",
  },

  // Hosted Open-Weight (Groq / Together) — https://groq.com/pricing (Checked 2026-12-17)
  {
    providerId: "open-weight",
    providerName: "Hosted Open-Weight (Groq / Together)",
    modelId: "meta-llama/llama-4-maverick-17b-128e-instruct",
    modelName: "Llama 4 Maverick 17B (128E)",
    tier: "flagship",
    inputPer1M: 0.35,
    outputPer1M: 1.0,
    cachedInputPer1M: 0.17,
    batchInputPer1M: null,
    batchOutputPer1M: null,
    suitableTasks: [
      "chat",
      "classification",
      "summarisation",
      "code-generation",
      "rag-qa",
      "agentic",
    ],
    tierEvidence:
      "Meta Llama 4 MoE flagship (17B active / 128 experts) hosted via serverless open-weight providers for coding, multi-turn chat, and reasoning.",
    pricingSourceUrl: "https://openrouter.ai/meta-llama/llama-4-maverick",
    lastChecked: "2026-12-18",
    pricingNote:
      "Groq/Together deprecated serverless Llama 4 Maverick; OpenRouter serverless pricing applies and 24h Batch API is unavailable.",
  },
  {
    providerId: "open-weight",
    providerName: "Hosted Open-Weight (Groq / Together)",
    modelId: "llama-3.3-70b-versatile",
    modelName: "Llama 3.3 70B Versatile",
    tier: "mid-tier",
    inputPer1M: 0.59,
    outputPer1M: 0.79,
    cachedInputPer1M: 0.295,
    batchInputPer1M: 0.295,
    batchOutputPer1M: 0.395,
    suitableTasks: [
      "chat",
      "classification",
      "summarisation",
      "code-generation",
      "rag-qa",
    ],
    tierEvidence:
      "Dense 70B open-weight model on Groq suited for general text generation, RAG, and mid-complexity coding.",
    pricingSourceUrl: "https://groq.com/pricing",
    lastChecked: "2026-12-17",
  },
  {
    providerId: "open-weight",
    providerName: "Hosted Open-Weight (Groq / Together)",
    modelId: "llama-3.1-8b-instant",
    modelName: "Llama 3.1 8B Instant",
    tier: "smallest",
    inputPer1M: 0.05,
    outputPer1M: 0.08,
    cachedInputPer1M: 0.025,
    batchInputPer1M: 0.025,
    batchOutputPer1M: 0.04,
    suitableTasks: ["chat", "classification", "summarisation", "rag-qa"],
    tierEvidence:
      "Ultra-fast 8B open-weight model on Groq ideal for classification, lightweight chat, and high-throughput routing.",
    pricingSourceUrl: "https://groq.com/pricing",
    lastChecked: "2026-12-17",
  },
];

export function getModelPricing(
  modelId: string,
  catalog: readonly ModelPricingRecord[] = MODEL_PRICING_CATALOG
): ModelPricingRecord | undefined {
  return catalog.find((record) => record.modelId === modelId);
}
