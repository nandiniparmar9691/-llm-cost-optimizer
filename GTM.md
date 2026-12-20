# Go-To-Market Plan (`GTM.md`)

> **Status Note:** This document describes the implemented product funnel and planned launch distribution for Meterline's LLM Cost Optimizer. Live funnel metrics and customer acquisition numbers have not been collected yet prior to public deployment.

## 1. Target Audience

- **Primary Users:** Startup CTOs, engineering leads, and AI product developers spending roughly **$500–$50,000/month** on LLM APIs (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, or Groq/Together open-weight models).
- **Ideal Meterline Handoff Fit:** Teams whose deterministic optimization report identifies **>$1,000/month** in combined savings (model downgrade, prompt caching, 24h batch pricing, routing, and Meterline's 20% committed-capacity discount on eligible standard list-price usage).

## 2. Implemented Product-Led Acquisition Funnel

1. **Zero-Friction Landing & Calculator (`/`, `/calculator`):**
   - No login or signup wall required to inspect sample benchmarks or calculate real stack savings.
   - Plain-English AI Intake (`POST /api/intake/parse`) lowers onboarding friction so users can paste a 1-sentence stack description, review inferred vs. missing fields, and launch results in under a minute.
2. **Value Demonstration (`/results`):**
   - Deterministic Day 3 cost engine calculates exact savings across 5 optimization levers plus Top 3 suitable model comparisons without double-counting.
   - **High-savings trigger (`>$1,000/mo`):** Highlights Meterline committed-capacity savings alongside a report save/email form.
   - **Low-savings trigger (`<$50/mo`):** Honestly informs users their stack is already efficient and switches the form to **"Tell me when prices drop for my stack"** (`is_price_watch: true`) instead of pushing artificial savings.
3. **Organic Viral Sharing (`/reports/:slug` + Dynamic OG Image):**
   - Every analysis automatically generates a privacy-safe shareable URL without exposing email, company name, or private lead data.
   - Dynamic `1200×630` PNG Open Graph cards (`/api/reports/:slug/og.png`) and Twitter/Open Graph `<meta>` tags show the stack's real monthly savings cleanly in Slack, X/Twitter, Discord, and LinkedIn previews, inviting viewers to click **"Calculate Your Own Stack"**.
4. **Email Follow-Up (`POST /api/leads` + Resend):**
   - Stores opt-in leads securely in Supabase PostgreSQL (`public.leads`) and emails a direct link back to their saved shareable report.

## 3. Planned Post-Deployment Distribution Channels

- Engineering communities and developer forums where teams compare API costs (sharing sample anonymized public reports).
- Direct outreach to early startup teams (paired with the 3 genuine customer interviews tracked in `CUSTOMER_CONVERSATIONS.md`).
- Price-change notifications for `is_price_watch` leads when OpenRouter / provider rate cards drop materially.
