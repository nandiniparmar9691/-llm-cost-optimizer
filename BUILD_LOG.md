# Build Log

## Day 1 — 2026-12-17

**Hours worked:** 5

**Shipped today:**
- Checked my existing React and TypeScript project setup.
- Created the landing page for my LLM Cost Optimizer project.
- Added Navbar, Hero, Features, How It Works, About, Cost Preview and Footer sections.
- Used Tailwind CSS for styling and made the page responsive.
- Added sample cost-saving numbers for demonstration. These are not actual calculated results.
- Added a placeholder for the workload calculator, which I will build on Day 2.
- Created the initial project documentation.

**Learned:**
- Learned how to divide a React page into smaller components.
- Understood how to use reusable Button and Card components.
- Learned how Tailwind CSS helps with styling and responsive design.
- Understood how to keep my project code organized.

**Stuck on:**
- I had some confusion while setting up the styling for the UI components.
- I have not conducted customer interviews yet. I will add real interview details later.

**Tomorrow:**
- I will start building the workload input form.
- I will add provider and model options.
- I will work on adding and removing workloads, form validation and saving data in LocalStorage.

## **Day 2 — 2026-12-17**

**Hours worked:** 4 hours

### **What I completed today:**

- Created reusable form components like Input, Label, Select, and Badge.
- Added TypeScript types for workloads and organized 6 AI providers with 3 models each.
- Created a separate Calculator page where users can add multiple workloads and remove them individually.
- Added form validation so users cannot continue with incorrect or missing details.
- Added localStorage to save form data automatically, so data remains after refreshing the page.
- Connected the landing page's **Calculate My LLM Costs** button to the Calculator page.
- Tested the application for errors, navigation, form validation, adding/removing workloads, refresh, and mobile/desktop layouts.

### **What I learned:**

- How to manage different AI providers and their models using separate files.
- How to manage multiple workloads using React state (`map` and `filter`).
- How to save and restore form data using localStorage.
- How to validate form data before moving to the next step.

### **Problems I faced:**

- The shadcn/ui installation command didn't work because the environment couldn't access the npm registry.
- So, I created the required components manually using the already installed Radix UI package.

### **Tomorrow (Day 3):**

- Build the cost calculation logic to calculate monthly LLM expenses.
- Calculate savings using model downgrades, prompt caching, batch pricing, model routing, and Meterline discounts.
- Write automated tests to check whether the cost calculations are correct.

## Day 3 — 2026-12-18

**Hours worked:** 2 hours

### What I completed today:

- Built the cost calculation engine to calculate monthly AI API expenses.
- Added pricing details for all 6 AI providers and their 18 models.
- Added different cost-saving methods:
  - Switching to cheaper models.
  - Prompt caching.
  - 24-hour batch pricing.
  - Model routing.
  - Meterline's 20% discount.
- Made sure savings are calculated in the correct order to avoid counting the same savings twice.
- Handled unsupported features by showing them as unavailable instead of showing incorrect savings.
- Created 10 automated tests for the cost engine.
- Successfully ran all checks: tests, TypeScript, ESLint, and production build.
- Added documentation for provider pricing, model details, and test results.

### What I learned:

- How to keep pricing data separate from calculation logic.
- How to calculate AI costs and savings step by step.
- Why we should avoid counting the same savings more than once.
- How to write and run automated tests using Node.js.

### Problems I faced:

- Initially, TypeScript tests showed some errors because of missing Node.js type configuration and missing checks in a few places.
- I fixed these issues, and all tests and project checks passed successfully.

### Tomorrow (Day 4):

- Build an AI feature where users can describe their requirements in simple English, and the system converts them into structured data.
- Add a manual input option as a backup.
- Build the Results Dashboard to show:
  - Cost breakdown for each workload.
  - Comparison of the top 3 AI models.
  - Total monthly cost and potential savings.
  - Savings charts.

## Day 4 — 2026-12-18

**Hours worked:** 2 hours

### What I completed today:

- Built the backend Express API (`backend/src/index.ts`) with `/api/health` and `/api/intake/parse` endpoints so AI API keys stay only on the backend.
- Created structured JSON schema validation (`backend/src/lib/intakeSchema.ts`) and saved the full AI prompt and schema in `PROMPTS.md`.
- Made sure the AI parser flags inferred values, reports missing fields without inventing numbers, and handles timeouts, invalid JSON, and unavailable AI cleanly.
- Added 4 automated backend tests (`backend/src/lib/__tests__/intakeSchema.test.ts`) to test schema validation and manual fallback.
- Built the Plain-English Intake section (`PlainEnglishIntakeCard.tsx`) on the `/calculator` page so users can describe their workloads, review/edit extracted fields, or continue manually if AI is unavailable.
- Built the Results Dashboard (`/results`, `Results.tsx`, and `SavingsCharts.tsx`) using the Day 3 cost engine:
  - 5 summary cards (current spend, optimized spend, monthly savings, annual savings, savings percentage).
  - 3 visual charts (Current vs Optimized cost, Savings by optimization method with Meterline shown separately, and Workload cost comparison).
  - Per-workload breakdowns and Top 3 suitable model comparisons.
  - Special business rules: Meterline highlight when savings exceed `$1,000/month`, and honest efficiency notice + "Tell me when prices drop for my stack" form when savings are below `$50/month`.

### What I learned:

- How to keep AI strictly for turning plain English into structured fields while keeping all price math deterministic in code.
- How to test backend JSON validation and fallback errors using Node's test runner.
- How to build clean visual charts and multi-page flows (`/`, `/calculator`, `/results`) without adding heavy extra libraries.

### Problems I faced:

- `backend/tsconfig.json` initially gave errors on `.ts` import paths used by Node `--experimental-strip-types`, and ESLint flagged a `useMemo` pattern in `Results.tsx` and an unused variable in `intakeApi.ts`. Fixing those made all checks pass cleanly.

### Tomorrow (Day 5):

- Connect Supabase PostgreSQL for lead capture and saving reports.
- Add transactional email delivery, IP rate limiting, and the $5/day LLM spending cap.
- Create unique public shareable report URLs (without exposing email or company name) with Open Graph and Twitter/X preview metadata, and deploy the project.