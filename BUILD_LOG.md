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

- Created backend APIs using Express and TypeScript for health checks and AI workload parsing.
- Connected Gemini AI securely through the backend.
- Added JSON schema validation to check AI responses.
- Made sure AI does not guess missing values and users can edit extracted information.
- Added error handling for invalid responses, timeouts, and unavailable AI.
- Created the Plain-English Intake section on the Calculator page.
- Built the Results Dashboard with summary cards, charts, workload details, and model recommendations.
- Added special rules for Meterline offers and price-drop alerts.
- Added automated tests for AI response validation and manual fallback.

### What I learned:

- How to connect frontend and backend APIs.
- How to use Gemini AI for extracting workload information.
- How to validate JSON responses.
- How to build dashboards and charts using React.

### Problems I faced:

- Fixed TypeScript configuration issues related to `.ts` imports.
- Fixed ESLint errors and unused variables.
- After fixing these issues, all checks passed successfully.

---

## Day 5 — 2026-12-19

**Hours worked:** 3 hours

### What I completed today:

- Connected Supabase PostgreSQL with the backend.
- Created database tables for leads and AI usage tracking.
- Added Row Level Security (RLS) to protect private data.
- Created APIs to save user leads and their email information.
- Integrated Resend for sending confirmation emails.
- Added rate limiting to protect AI and lead APIs from too many requests.
- Implemented a $5 daily spending limit for Gemini API requests.
- Added tracking for API requests and token usage.
- Connected the Lead Capture form with the backend.
- Added error handling so leads remain saved even if email delivery fails.
- Added automated tests for lead capture, email errors, rate limiting, and budget protection.

### What I learned:

- How to connect Supabase with Express.
- How to save and protect user information.
- How to send emails using Resend.
- How to prevent too many API requests.
- How to control daily AI API spending.

---

## Day 6 — 2026-12-19 to 2026-12-20

**Hours worked:** 3 hours

### What I completed today:

- Created unique public report links for users.
- Saved report information in Supabase.
- Created a public report page that does not show private user information.
- Made sure email, company name, role, and spending details remain private.
- Added dynamic Open Graph images for sharing reports.
- Added Twitter/X preview metadata for shared links.
- Updated confirmation emails to include public report links.
- Added email configuration status to the backend health API.
- Fixed Supabase database and budget function errors.
- Created and updated database migration files.
- Updated project documentation.
- Successfully ran all 39 automated tests (21 backend and 18 frontend).
- Verified TypeScript checks, ESLint, and frontend production build.

### What I learned:

- How to create unique shareable report URLs.
- How to protect private information in public reports.
- How Open Graph images and social media previews work.
- How to fix Supabase database and SQL function errors.
- How to test frontend and backend together.

### Remaining tasks:

- Verify the final database migration in Supabase.
- Test report and budget functionality again.
- Configure a verified email domain in Resend for production email delivery.
- Deploy the frontend and backend.
- Complete final manual testing before submission.