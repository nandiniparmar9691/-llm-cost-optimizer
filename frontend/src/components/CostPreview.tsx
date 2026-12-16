import { ArrowRight, BarChart3, Info, ShieldAlert } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface SampleWorkloadRow {
  workload: string;
  taskType: string;
  currentModel: string;
  recommendedModel: string;
  sampleCurrentCost: string;
  sampleOptimizedCost: string;
  reason: string;
}

interface SampleLever {
  name: string;
  monthlySavings: string;
  sharePercent: number;
  description: string;
}

const SAMPLE_WORKLOADS: readonly SampleWorkloadRow[] = [
  {
    workload: "Customer Support Chat",
    taskType: "Chat · 40k req/mo",
    currentModel: "Flagship Frontier Model",
    recommendedModel: "Mid-tier + Prompt Cache",
    sampleCurrentCost: "$1,920",
    sampleOptimizedCost: "$780",
    reason: "Repeated 2k-token policy prompt qualifies for cache discounts.",
  },
  {
    workload: "Nightly Ticket Tagging",
    taskType: "Classification · 200k req/mo",
    currentModel: "Flagship Frontier Model",
    recommendedModel: "Compact Model + 24h Batch",
    sampleCurrentCost: "$1,240",
    sampleOptimizedCost: "$310",
    reason: "Structured labeling tolerates compact tier plus async batch pricing.",
  },
  {
    workload: "Internal Code Assistant",
    taskType: "Code Gen · 18k req/mo",
    currentModel: "Frontier Model (100%)",
    recommendedModel: "Routed Frontier / Mid-tier",
    sampleCurrentCost: "$680",
    sampleOptimizedCost: "$400",
    reason: "Routes routine boilerplate snippets to a smaller model automatically.",
  },
];

const SAMPLE_LEVERS: readonly SampleLever[] = [
  {
    name: "Model downgrade",
    monthlySavings: "$1,120/mo",
    sharePercent: 48,
    description: "Matches task quality tier without overpaying for frontier capacity.",
  },
  {
    name: "Prompt caching",
    monthlySavings: "$540/mo",
    sharePercent: 23,
    description: "Applies provider cache read rates on repeated system prefixes.",
  },
  {
    name: "Batch pricing",
    monthlySavings: "$410/mo",
    sharePercent: 17,
    description: "Uses 24-hour async batch discounts on non-interactive jobs.",
  },
  {
    name: "Model routing",
    monthlySavings: "$280/mo",
    sharePercent: 12,
    description: "Sends simpler prompts to fast, low-cost models sequentially.",
  },
];

export function CostPreview() {
  return (
    <section
      id="cost-preview"
      className="border-b bg-muted/25 py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">
              <Info className="size-3.5" aria-hidden="true" />
              <span>Sample / Demo Preview — Illustrative Data Only</span>
            </div>
            <h2 className="mt-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Preview Your Cost Optimization Report
            </h2>
            <p className="mt-3 text-base text-muted-foreground">
              Here is an illustrative example of how the calculator breaks down
              current spending, non-overlapping savings levers, and per-workload
              recommendations.
            </p>
          </div>
          <p className="text-xs font-medium text-muted-foreground">
            All dollar amounts below are sample demo figures, not real customer data.
          </p>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="text-xs font-medium uppercase tracking-wide">
                Sample Monthly Baseline
              </CardDescription>
              <CardTitle className="text-3xl font-bold text-foreground">
                $3,840
                <span className="ml-1 text-sm font-normal text-muted-foreground">
                  /mo
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">
                Demo baseline across 258,000 monthly requests
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="text-xs font-medium uppercase tracking-wide">
                Sample Optimized Spend
              </CardDescription>
              <CardTitle className="text-3xl font-bold text-emerald-800">
                $1,490
                <span className="ml-1 text-sm font-normal text-muted-foreground">
                  /mo
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">
                After sequential model, cache, batch &amp; routing levers
              </p>
            </CardContent>
          </Card>

          <Card className="border-primary/25 bg-primary/[0.03]">
            <CardHeader className="pb-2">
              <CardDescription className="text-xs font-medium uppercase tracking-wide text-primary">
                Sample Annual Savings
              </CardDescription>
              <CardTitle className="text-3xl font-bold text-foreground">
                $28,200
                <span className="ml-1 text-sm font-normal text-muted-foreground">
                  /yr
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">
                High-savings demo stacks (&gt;$1k/mo) also preview Meterline
                committed-capacity discounts
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <CardHeader className="border-b pb-4">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <BarChart3 className="size-4 text-primary" aria-hidden="true" />
                  Sample Savings by Lever
                </CardTitle>
                <span className="text-xs font-medium text-muted-foreground">
                  Demo breakdown
                </span>
              </div>
              <CardDescription>
                Levers are ordered sequentially to prevent double-counting.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              {SAMPLE_LEVERS.map((lever) => (
                <div key={lever.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-foreground">
                      {lever.name}
                    </span>
                    <span className="font-mono text-xs font-semibold text-emerald-800">
                      {lever.monthlySavings} ({lever.sharePercent}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${lever.sharePercent}%` }}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {lever.description}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader className="border-b pb-4">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base">
                  Sample Per-Workload Recommendations
                </CardTitle>
                <span className="text-xs font-medium text-muted-foreground">
                  Illustrative stack
                </span>
              </div>
              <CardDescription>
                Each workload receives a clear model recommendation and trade-off
                explanation.
              </CardDescription>
            </CardHeader>
            <CardContent className="divide-y pt-2">
              {SAMPLE_WORKLOADS.map((row) => (
                <div key={row.workload} className="py-4 first:pt-2 last:pb-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-foreground">
                        {row.workload}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {row.taskType}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 text-xs font-mono">
                      <span className="text-muted-foreground line-through">
                        {row.sampleCurrentCost}
                      </span>
                      <ArrowRight
                        className="size-3.5 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-800 ring-1 ring-emerald-200">
                        {row.sampleOptimizedCost}/mo
                      </span>
                    </div>
                  </div>
                  <p className="mt-2 text-xs font-medium text-foreground">
                    {row.currentModel} →{" "}
                    <span className="text-primary">{row.recommendedModel}</span>
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {row.reason}
                  </p>
                </div>
              ))}

              <div className="mt-2 flex items-start gap-2.5 rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">
                <ShieldAlert
                  className="mt-0.5 size-4 shrink-0 text-amber-700"
                  aria-hidden="true"
                />
                <span>
                  Honest reporting rule: When your real stack is already cost-efficient
                  (under $50/mo in savings), the calculator will tell you plainly
                  instead of inventing savings.
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}
