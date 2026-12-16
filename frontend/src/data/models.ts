import type {
  ModelOption,
  ProviderConfig,
  ProviderId,
  QualityRequirementOption,
  TaskTypeOption,
  WorkloadInput,
} from "@/types/workload";

export const PROVIDERS: readonly ProviderConfig[] = [
  {
    id: "openai",
    name: "OpenAI",
    description: "GPT-6 flagship, balanced, and high-volume API models",
    models: [
      {
        id: "gpt-6.3-astra",
        name: "GPT-6.3 Astra",
        tier: "flagship",
        tierLabel: "Flagship",
        summary: "Complex reasoning, coding, and multi-step agents",
      },
      {
        id: "gpt-6.2-sol",
        name: "GPT-6.2 Sol",
        tier: "mid-tier",
        tierLabel: "Mid-tier",
        summary: "Balanced everyday intelligence and production cost",
      },
      {
        id: "gpt-6-luna",
        name: "GPT-6 Luna",
        tier: "smallest",
        tierLabel: "Smallest / Budget",
        summary: "Low-latency, high-volume economy model",
      },
    ],
  },
  {
    id: "anthropic",
    name: "Anthropic",
    description: "Claude Opus, Sonnet, and Haiku model tiers",
    models: [
      {
        id: "claude-opus-5-5",
        name: "Claude Opus 5.5",
        tier: "flagship",
        tierLabel: "Flagship",
        summary: "Deep reasoning, heavy analysis, and complex coding",
      },
      {
        id: "claude-sonnet-5-5",
        name: "Claude Sonnet 5.5",
        tier: "mid-tier",
        tierLabel: "Mid-tier",
        summary: "Strong speed-to-intelligence balance for daily workloads",
      },
      {
        id: "claude-haiku-5-5",
        name: "Claude Haiku 5.5",
        tier: "smallest",
        tierLabel: "Smallest / Budget",
        summary: "Fast, low-cost model for support, tagging, and routing",
      },
    ],
  },
  {
    id: "google-gemini",
    name: "Google Gemini",
    description: "Gemini Pro, Flash, and Flash-Lite developer models",
    models: [
      {
        id: "gemini-3-pro-preview",
        name: "Gemini 3 Pro Preview",
        tier: "flagship",
        tierLabel: "Flagship",
        summary: "Advanced multimodal reasoning and complex workflows",
      },
      {
        id: "gemini-3.6-flash",
        name: "Gemini 3.6 Flash",
        tier: "mid-tier",
        tierLabel: "Mid-tier",
        summary: "Fast general-purpose coding and multi-step execution",
      },
      {
        id: "gemini-3.5-flash-lite",
        name: "Gemini 3.5 Flash-Lite",
        tier: "smallest",
        tierLabel: "Smallest / Budget",
        summary: "High-throughput budget tier for extraction and classification",
      },
    ],
  },
  {
    id: "mistral",
    name: "Mistral",
    description: "Mistral Large, Small, and edge-friendly Ministral models",
    models: [
      {
        id: "mistral-large-4",
        name: "Mistral Large 4",
        tier: "flagship",
        tierLabel: "Flagship",
        summary: "Frontier-class reasoning, coding, and long context",
      },
      {
        id: "mistral-small-2603",
        name: "Mistral Small 4",
        tier: "mid-tier",
        tierLabel: "Mid-tier",
        summary: "Efficient instruction following at lower latency",
      },
      {
        id: "ministral-3-3b",
        name: "Ministral 3 3B",
        tier: "smallest",
        tierLabel: "Smallest / Budget",
        summary: "Compact low-cost model for lightweight tasks",
      },
    ],
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    description: "DeepSeek V4 Pro, Flash, and distilled reasoning models",
    models: [
      {
        id: "deepseek-v4-pro",
        name: "DeepSeek-V4 Pro",
        tier: "flagship",
        tierLabel: "Flagship",
        summary: "Heavy-duty reasoning, math, and software engineering",
      },
      {
        id: "deepseek-flash",
        name: "DeepSeek-V4.1 Flash",
        tier: "mid-tier",
        tierLabel: "Mid-tier",
        summary: "Balanced everyday model with 1M context and caching",
      },
      {
        id: "deepseek-r1-distill-qwen-7b",
        name: "DeepSeek-R1 Distill Qwen 7B",
        tier: "smallest",
        tierLabel: "Smallest / Budget",
        summary: "Compact distilled open-weight reasoning model",
      },
    ],
  },
  {
    id: "open-weight",
    name: "Hosted Open-Weight (Groq / Together)",
    description: "Meta Llama models hosted on fast inference clouds",
    models: [
      {
        id: "meta-llama/llama-4-maverick-17b-128e-instruct",
        name: "Llama 4 Maverick 17B (128E)",
        tier: "flagship",
        tierLabel: "Flagship",
        summary: "High-capacity MoE Llama model for coding and reasoning",
      },
      {
        id: "llama-3.3-70b-versatile",
        name: "Llama 3.3 70B Versatile",
        tier: "mid-tier",
        tierLabel: "Mid-tier",
        summary: "Reliable 70B workhorse for general text and tool use",
      },
      {
        id: "llama-3.1-8b-instant",
        name: "Llama 3.1 8B Instant",
        tier: "smallest",
        tierLabel: "Smallest / Budget",
        summary: "Ultra-fast, lowest-cost 8B model for simple tasks",
      },
    ],
  },
];

export const TASK_TYPES: readonly TaskTypeOption[] = [
  {
    value: "chat",
    label: "Chat",
    description: "Customer support bots or interactive assistants",
  },
  {
    value: "classification",
    label: "Classification / Extraction",
    description: "Tagging tickets, sentiment, or pulling structured fields",
  },
  {
    value: "summarisation",
    label: "Summarisation",
    description: "Condensing documents, emails, or meeting notes",
  },
  {
    value: "code-generation",
    label: "Code Generation",
    description: "Writing, reviewing, or explaining software code",
  },
  {
    value: "rag-qa",
    label: "RAG / Q&A",
    description: "Answering questions grounded in retrieved documents",
  },
  {
    value: "agentic",
    label: "Agentic / Multi-step",
    description: "Tool-calling workflows requiring planning across steps",
  },
];

export const QUALITY_REQUIREMENTS: readonly QualityRequirementOption[] = [
  {
    value: "must-stay-frontier",
    label: "Must Stay Frontier",
    helperText:
      "Only consider top flagship models when maximum accuracy is critical.",
  },
  {
    value: "good-enough",
    label: "Good Enough Is Fine",
    helperText:
      "Open to mid-tier models if quality stays strong for this task type.",
  },
  {
    value: "cheapest-that-works",
    label: "Cheapest That Works",
    helperText:
      "Prefer the lowest-cost model that reliably handles this workload.",
  },
];

export function getProviderById(
  providerId: ProviderId | ""
): ProviderConfig | undefined {
  if (!providerId) return undefined;
  return PROVIDERS.find((provider) => provider.id === providerId);
}

export function getModelsForProvider(
  providerId: ProviderId | ""
): readonly ModelOption[] {
  return getProviderById(providerId)?.models ?? [];
}

export function getModelById(
  providerId: ProviderId | "",
  modelId: string
): ModelOption | undefined {
  if (!providerId || !modelId) return undefined;
  return getModelsForProvider(providerId).find((model) => model.id === modelId);
}

export function createWorkloadId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `workload-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createEmptyWorkload(): WorkloadInput {
  return {
    id: createWorkloadId(),
    name: "",
    provider: "",
    modelId: "",
    monthlyRequests: "",
    avgInputTokens: "",
    avgOutputTokens: "",
    taskType: "",
    qualityRequirement: "",
    repeatedPrefixPercent: "0",
    batchWaitPercent: "0",
  };
}
