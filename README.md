# LLM Cost Optimizer

LLM Cost Optimizer is a free web application for developers, startups and engineering teams. It helps users understand how much they spend on AI APIs and find ways to reduce their monthly costs.

Users will be able to compare different AI models, check their prices and find cheaper options for their workloads.

The project is being built for Meterline.

## Current Progress

**Day 1:** The landing page is completed. It includes the Navbar, Hero, Features, Cost Preview, How It Works, About and Footer sections.

**Day 2:** The workload input form is completed. Users can add or remove multiple workloads, pick from 6 AI providers (with 3 models each), validate inputs, and keep their form data saved in browser LocalStorage.

**Day 3:** The deterministic cost calculation engine is completed. It calculates current monthly spend, model downgrades, prompt caching, 24-hour batch pricing, model routing, and Meterline's 20% committed capacity discount without double-counting, backed by 10 automated unit tests.

**Day 4:** Plain-English AI Intake (backend Express API + schema validation + frontend review/fallback UI) and the Results Dashboard (summary cards, 3 visual charts, per-workload breakdowns, Top 3 model comparisons, and high/low-savings rules) are completed.

The following features will be added in the coming days:

- Database and email integration
- Shareable reports

## Screenshots

Screenshots will be added after the main features and final UI are completed.

## Demo Video

Demo video will be added after the project is completed.

## Live Website

Deployment link will be added after deployment.

## Technologies Used

**Frontend:**
- React.js
- TypeScript
- Vite
- Tailwind CSS
- shadcn/ui
- Radix UI
- Lucide React

**Backend:**
- Node.js
- Express.js
- TypeScript

**Database:**
- Supabase PostgreSQL (planned)

## How to Run the Project

### Requirements

- Node.js 20 or above
- npm
- VS Code (recommended)

### 1. Run the Frontend

Open the terminal and run:

```bash
cd frontend
npm install
npm run dev
```

The frontend will start on the local development server. Open the URL shown in your terminal.

### 2. Run the Backend

Open another terminal and run:

```bash
cd backend
npm install
npm run dev
```

Backend APIs and database connection will be added as development continues.

### 3. Check the Frontend Build

```bash
cd frontend
npx tsc -b
npm run lint
npm run build
```

## Environment Variables

Backend environment variables will be stored in `backend/.env`.

These may include:

- LLM API keys
- Supabase database credentials
- Email service API key

Never put secret API keys in frontend code or upload `.env` files to GitHub.

## Deployment

Deployment details and the live website link will be added after deployment.

## Engineering Decisions

The main decisions and trade-offs will be documented here after the core features are completed.