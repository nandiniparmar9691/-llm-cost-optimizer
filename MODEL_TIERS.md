# Model Quality Tiers (`MODEL_TIERS.md`)

The cost engine uses three quality tiers (`flagship`, `mid-tier`, `smallest`) plus a list of suitable task types per model (`suitableTasks` in `frontend/src/data/pricing.ts`). This ensures the engine never recommends a tiny model for a task that needs frontier reasoning.

## 1. Quality Tier Definitions

### Flagship (`flagship`)
Used when the user selects **Must Stay Frontier**, or as the top tier for complex coding, math, and multi-step agentic workflows.

- **OpenAI:** `gpt-6.3-astra`
- **Anthropic:** `claude-opus-5-5`
- **Google Gemini:** `gemini-3-pro-preview`
- **Mistral:** `mistral-large-4`
- **DeepSeek:** `deepseek-v4-pro`
- **Hosted Open-Weight (Groq):** `meta-llama/llama-4-maverick-17b-128e-instruct`

### Mid-tier (`mid-tier`)
Allowed when the user selects **Good Enough Is Fine** or **Cheapest That Works**. Balances strong quality and lower token cost for everyday production traffic.

- **OpenAI:** `gpt-6.2-sol`
- **Anthropic:** `claude-sonnet-5-5`
- **Google Gemini:** `gemini-3.6-flash`
- **Mistral:** `mistral-small-2603`
- **DeepSeek:** `deepseek-flash`
- **Hosted Open-Weight (Groq):** `llama-3.3-70b-versatile`

### Smallest / Budget (`smallest`)
Allowed only when the user selects **Cheapest That Works** (or as the routing target for the simple share of traffic when **Good Enough Is Fine** is chosen).

- **OpenAI:** `gpt-6-luna`
- **Anthropic:** `claude-haiku-5-5`
- **Google Gemini:** `gemini-3.5-flash-lite`
- **Mistral:** `ministral-3-3b`
- **DeepSeek:** `deepseek-r1-distill-qwen-7b`
- **Hosted Open-Weight (Groq):** `llama-3.1-8b-instant`

---

## 2. How Task Suitability Protects Quality

Every model lists which of the 6 task types (`chat`, `classification`, `summarisation`, `code-generation`, `rag-qa`, `agentic`) it is allowed to serve:

- **Must Stay Frontier:** Only `flagship` models are eligible for downgrade comparison, and model routing to smaller tiers is disabled.
- **Good Enough Is Fine:** `flagship` and `mid-tier` models are eligible for the main workload; smallest models are excluded from full replacement.
- **Cheapest That Works:** All tiers are eligible, **but only if the model is marked suitable for that task type**. For example, small economy models (`gpt-6-luna`, `claude-haiku-5-5`, `gemini-3.5-flash-lite`, `llama-3.1-8b-instant`) are excluded from `code-generation` and `agentic` tasks, and `ministral-3-3b` / `deepseek-r1-distill-qwen-7b` are limited to `classification` and `summarisation`.

---

## 3. Public Sources Used

- **OpenAI Models & Guides:** https://openai.com/api/pricing/ and OpenAI model tier documentation (Astra = frontier reasoning/agents, Sol = balanced workhorse, Luna = high-volume economy).
- **Anthropic Models Overview:** https://platform.claude.com/docs/en/models/overview (Opus = complex reasoning/coding, Sonnet = balanced speed & intelligence, Haiku = fast support, classification, and routing).
- **Google Gemini Developer Docs:** https://ai.google.dev/gemini-api/docs/models and Gemini 3.6 Flash / 3.5 Flash-Lite guides (Pro = frontier reasoning, 3.6 Flash = coding & multi-step agents, 3.5 Flash-Lite = high-volume extraction & data processing).
- **Mistral Docs:** https://docs.mistral.ai/getting-started/models/ (Mistral Large 4 = frontier 1M context, Mistral Small 4 = cost-efficient instruction/coding, Ministral 3 3B = compact edge tasks).
- **DeepSeek Docs:** https://api-docs.deepseek.com/ (DeepSeek-V4 Pro = heavy reasoning/coding, DeepSeek-V4.1 Flash = balanced 1M context workhorse; 7B distill models suited for lightweight tasks).
- **Groq / Meta Llama Docs:** https://console.groq.com/docs/models (Llama 4 Maverick = 17B active / 128 experts MoE flagship, Llama 3.3 70B = dense versatile text/tool model, Llama 3.1 8B = instant low-latency tasks).

---

## 4. Assumptions & Limitations

- **Routing traffic split assumption:** When routing is enabled (`good-enough` or `cheapest-that-works` on a non-smallest primary model), the engine assumes a conservative percentage of requests are simple enough for a `smallest` model (`35%` for chat, `40%` for classification, `25%` for summarisation, `20%` for code generation, `30%` for RAG/Q&A, `15%` for agentic).
- **Cross-provider switching:** The downgrade step compares all eligible models across the 6 providers unless constrained by `Must Stay Frontier`. Some teams may prefer staying with their existing provider for compliance or SDK reasons, which is shown as a trade-off in the top-3 options list.
- **Subjective placement:** Grouping `llama-4-maverick-17b-128e-instruct` as Groq's flagship open-weight tier reflects its 128-expert MoE capacity relative to Llama 3.3 70B and Llama 3.1 8B, even though it costs less than proprietary frontier models.
