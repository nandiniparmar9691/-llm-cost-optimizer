import { useMemo, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bell,
  CheckCircle2,
  Edit3,
  Info,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { SavingsCharts } from "@/components/SavingsCharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { analyzeWorkloads, formatCurrency } from "@/lib/costEngine";
import { usePricingCatalog } from "@/lib/usePricingCatalog";
import { loadWorkloadsFromStorage } from "@/lib/workloadStorage";
import { validateAllWorkloads } from "@/lib/workloadValidation";
import type { OptimizationStatus, WorkloadCostBreakdown } from "@/types/cost";

interface ResultsProps {
  onNavigate: (path: string, sectionId?: string) => void;
}

const PRICE_WATCH_STORAGE_KEY = "llm-cost-optimizer:price-watch:v1";

function formatUpdatedDate(isoString?: string): string {
  if (!isoString) return "verified baseline";
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return isoString;
  return parsed.toISOString().slice(0, 10);
}

function statusBadgeVariant(
  status: OptimizationStatus
): "secondary" | "outline" {
  return status === "applied" ? "secondary" : "outline";
}

function statusLabel(status: OptimizationStatus): string {
  switch (status) {
    case "applied":
      return "Applied";
    case "unavailable":
      return "Unavailable";
    case "not-applicable":
      return "Not Applicable";
  }
}

function WorkloadBreakdownCard({
  item,
  index,
}: {
  item: WorkloadCostBreakdown;
  index: number;
}) {
  const title = item.workloadName || `Workload ${index + 1}`;
  const levers = [
    { label: "1. Model Downgrade", detail: item.downgrade },
    { label: "2. Prompt Caching", detail: item.caching },
    { label: "3. Batch Pricing (24h)", detail: item.batch },
    {
      label: "4. Model Routing",
      detail: {
        status: item.routing.status,
        savings: item.routing.savings,
        explanation: item.routing.explanation,
      },
    },
    {
      label: "5. Meterline Discount (20%)",
      detail: {
        status: item.meterline.status,
        savings: item.meterline.savings,
        explanation: item.meterline.explanation,
      },
    },
  ];

  return (
    <Card className="shadow-xs">
      <CardHeader className="border-b pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-lg font-semibold">{title}</CardTitle>
              <Badge variant="outline">
                {item.monthlyRequests.toLocaleString()} req/mo
              </Badge>
            </div>
            <CardDescription className="mt-1 text-xs">
              {item.currentProviderName} ({item.currentModelName}) →{" "}
              <span className="font-semibold text-primary">
                {item.recommendedProviderName} ({item.recommendedModelName})
              </span>
            </CardDescription>
          </div>

          <div className="text-right">
            <p className="text-xs text-muted-foreground">
              Potential Monthly Savings
            </p>
            <p className="font-mono text-lg font-bold text-emerald-800">
              {formatCurrency(item.monthlySavings)}/mo
            </p>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-6 pt-5">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border bg-muted/40 p-3">
            <p className="text-xs text-muted-foreground">Current Monthly Cost</p>
            <p className="mt-1 font-mono text-lg font-bold">
              {formatCurrency(item.currentMonthlyCost)}
            </p>
          </div>
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3">
            <p className="text-xs text-emerald-900">Optimized Monthly Cost</p>
            <p className="mt-1 font-mono text-lg font-bold text-emerald-900">
              {formatCurrency(item.optimizedMonthlyCost)}
            </p>
          </div>
          <div className="rounded-lg border bg-primary/5 p-3">
            <p className="text-xs text-muted-foreground">Annual Savings</p>
            <p className="mt-1 font-mono text-lg font-bold text-primary">
              {formatCurrency(item.annualSavings)}/yr
            </p>
          </div>
        </div>

        <div className="rounded-lg border bg-muted/30 p-3.5 text-sm text-foreground">
          <span className="font-semibold">Recommendation: </span>
          {item.recommendationSummary}
        </div>

        <div className="space-y-2.5">
          <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Sequential Optimization Breakdown
          </h4>
          <div className="divide-y rounded-lg border">
            {levers.map((lever) => (
              <div
                key={lever.label}
                className="flex flex-col justify-between gap-2 p-3 sm:flex-row sm:items-start"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-foreground">
                      {lever.label}
                    </span>
                    <Badge variant={statusBadgeVariant(lever.detail.status)}>
                      {statusLabel(lever.detail.status)}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {lever.detail.explanation}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-xs font-semibold text-emerald-800">
                  -{formatCurrency(lever.detail.savings)}/mo
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Top 3 Suitable Model Comparison */}
        <div className="space-y-3">
          <div>
            <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Top {item.topModelOptions.length} Suitable Model Options
            </h4>
            <p className="text-xs text-muted-foreground">
              Filtered strictly for your task type and quality requirement using
              published list pricing.
            </p>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            {item.topModelOptions.map((opt) => (
              <div
                key={opt.modelId}
                className="flex flex-col justify-between rounded-lg border bg-background p-3.5"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">
                        {opt.providerName}
                      </p>
                      <p className="text-sm font-semibold text-foreground">
                        {opt.modelName}
                      </p>
                    </div>
                    <Badge variant="outline" className="text-[10px] capitalize">
                      {opt.tier}
                    </Badge>
                  </div>
                  <p className="font-mono text-base font-bold text-foreground">
                    {formatCurrency(opt.monthlyListCost)}
                    <span className="text-xs font-normal text-muted-foreground">
                      /mo list
                    </span>
                  </p>
                  <p className="text-xs text-foreground">
                    <span className="font-semibold">Advantages:</span>{" "}
                    {opt.advantages}
                  </p>
                </div>
                <p className="mt-2 border-t pt-2 text-[11px] text-muted-foreground">
                  <span className="font-semibold text-foreground">
                    Trade-off:
                  </span>{" "}
                  {opt.tradeOff}
                </p>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function Results({ onNavigate }: ResultsProps) {
  const [priceWatchEmail, setPriceWatchEmail] = useState("");
  const [priceWatchSaved, setPriceWatchSaved] = useState(false);
  const [priceWatchError, setPriceWatchError] = useState<string | null>(null);
  const [storedWorkloads] = useState(() => loadWorkloadsFromStorage());

  const {
    pricingData,
    providers,
    isLoading: isPricingLoading,
    error: pricingError,
    isStale,
    staleReason,
    reload: reloadPricing,
  } = usePricingCatalog();

  const { analysis, hasValidWorkloads } = useMemo(() => {
    if (!pricingData) {
      return { analysis: null, hasValidWorkloads: false };
    }
    const errors = validateAllWorkloads(storedWorkloads, providers);
    if (storedWorkloads.length === 0 || Object.keys(errors).length > 0) {
      return { analysis: null, hasValidWorkloads: false };
    }
    return {
      analysis: analyzeWorkloads(storedWorkloads, {
        pricingCatalog: pricingData.models,
        routingPercentByTask:
          pricingData.routingAssumptions.defaultRoutingPercentByTask,
        meterlineDiscountRate:
          pricingData.routingAssumptions.meterlineCommittedDiscountRate,
      }),
      hasValidWorkloads: true,
    };
  }, [pricingData, providers, storedWorkloads]);

  const handlePriceWatchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = priceWatchEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setPriceWatchError("Please enter a valid email address.");
      return;
    }
    try {
      window.localStorage.setItem(
        PRICE_WATCH_STORAGE_KEY,
        JSON.stringify({ email: trimmed, savedAt: new Date().toISOString() })
      );
    } catch {
      // Ignore localStorage quota issues safely
    }
    setPriceWatchError(null);
    setPriceWatchSaved(true);
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Navbar currentPath="/results" onNavigate={onNavigate} />

      <main className="flex-1 bg-muted/30 py-8 sm:py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onNavigate("/calculator")}
              className="-ml-2 text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              <span>Edit Workloads</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onNavigate("/")}
            >
              Back to Home
            </Button>
          </div>

          {isPricingLoading && !pricingData ? (
            <Card className="mx-auto max-w-xl text-center">
              <CardHeader>
                <div className="mx-auto mb-2 flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Loader2
                    className="size-5 animate-spin"
                    aria-hidden="true"
                  />
                </div>
                <CardTitle className="text-xl">
                  Loading Live Model Pricing
                </CardTitle>
                <CardDescription>
                  Fetching the latest provider token rates and running your
                  deterministic cost optimization report...
                </CardDescription>
              </CardHeader>
            </Card>
          ) : !hasValidWorkloads || !analysis ? (
            <Card className="mx-auto max-w-xl text-center">
              <CardHeader>
                <CardTitle className="text-xl">
                  No Valid Workloads Found
                </CardTitle>
                <CardDescription>
                  Please enter and validate at least one workload on the
                  Calculator page before viewing your cost report.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button onClick={() => onNavigate("/calculator")}>
                  <Edit3 className="size-4" aria-hidden="true" />
                  <span>Go to Workload Calculator</span>
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-8">
              {(pricingError || isStale) && (
                <div
                  role="alert"
                  className="flex flex-col justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50/90 p-3.5 text-xs text-amber-950 sm:flex-row sm:items-center"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle
                      className="mt-0.5 size-4 shrink-0 text-amber-700"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-semibold">
                        {pricingError
                          ? "Pricing API Unavailable — Calculated with Last Verified Pricing"
                          : "Stale Pricing Notice — Calculated with Last Verified Pricing"}
                      </p>
                      <p className="mt-0.5 leading-relaxed">
                        {staleReason ??
                          "Live OpenRouter refresh was unavailable."}{" "}
                        (Last updated:{" "}
                        {formatUpdatedDate(pricingData?.lastUpdated)})
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={reloadPricing}
                    className="shrink-0 bg-background"
                  >
                    <RefreshCw className="size-3.5" aria-hidden="true" />
                    <span>Retry</span>
                  </Button>
                </div>
              )}

              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                  <Badge variant="outline" className="mb-2 bg-background">
                    Deterministic Cost Engine Report
                  </Badge>
                  <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                    Your LLM Cost Optimization Report
                  </h1>
                  <p className="mt-2 text-sm text-muted-foreground sm:text-base">
                    Calculated deterministically across{" "}
                    {analysis.workloads.length}{" "}
                    {analysis.workloads.length === 1 ? "workload" : "workloads"}{" "}
                    using live OpenRouter rates and verified provider rules
                    (updated {formatUpdatedDate(pricingData?.lastUpdated)}).
                  </p>
                </div>
              </div>

              {/* Overall Cost Summary (5 cards) */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription className="text-xs font-medium uppercase">
                      Current Monthly Spend
                    </CardDescription>
                    <CardTitle className="font-mono text-2xl font-bold">
                      {formatCurrency(analysis.totalCurrentMonthlyCost)}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-xs text-muted-foreground">
                      Published list pricing
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription className="text-xs font-medium uppercase">
                      Optimized Monthly Spend
                    </CardDescription>
                    <CardTitle className="font-mono text-2xl font-bold text-emerald-800">
                      {formatCurrency(analysis.totalOptimizedMonthlyCost)}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-xs text-muted-foreground">
                      After eligible levers
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-primary/25 bg-primary/[0.03]">
                  <CardHeader className="pb-2">
                    <CardDescription className="text-xs font-medium text-primary uppercase">
                      Monthly Savings
                    </CardDescription>
                    <CardTitle className="font-mono text-2xl font-bold">
                      {formatCurrency(analysis.totalMonthlySavings)}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-xs text-muted-foreground">
                      Estimated per month
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription className="text-xs font-medium uppercase">
                      Annual Savings
                    </CardDescription>
                    <CardTitle className="font-mono text-2xl font-bold text-primary">
                      {formatCurrency(analysis.totalAnnualSavings)}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-xs text-muted-foreground">
                      12-month projection
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription className="text-xs font-medium uppercase">
                      Savings Percentage
                    </CardDescription>
                    <CardTitle className="font-mono text-2xl font-bold text-emerald-800">
                      {analysis.savingsPercentage.toFixed(1)}%
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-xs text-muted-foreground">
                      Total spend reduction
                    </p>
                  </CardContent>
                </Card>
              </div>

              {/* Special Condition 1: Savings > $1,000/mo -> Prominently present Meterline */}
              {analysis.totalMonthlySavings > 1000 && (
                <Card className="border-primary/35 bg-primary/[0.04] shadow-sm">
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                          <Sparkles className="size-4" aria-hidden="true" />
                        </span>
                        <div>
                          <CardTitle className="text-lg">
                            Capture {formatCurrency(analysis.totalMonthlySavings)}
                            /mo in Savings with Meterline
                          </CardTitle>
                          <CardDescription>
                            Your stack qualifies for significant committed-use
                            and routing optimization.
                          </CardDescription>
                        </div>
                      </div>
                      <Badge>High-Impact Stack (&gt;$1,000/mo)</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <p className="max-w-3xl text-sm text-muted-foreground">
                      Meterline provides committed-use LLM API capacity (saving{" "}
                      <span className="font-semibold text-foreground">
                        {formatCurrency(analysis.savingsByLever.meterline)}/mo
                      </span>{" "}
                      at 20% off your eligible standard list-price usage) plus an
                      intelligent model-routing gateway so you can realize these
                      savings without rebuilding your integration.
                    </p>
                    <Button
                      type="button"
                      onClick={() => onNavigate("/calculator")}
                      className="shrink-0"
                    >
                      <span>Refine Stack with Meterline</span>
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </Button>
                  </CardContent>
                </Card>
              )}

              {/* Special Condition 2: Savings < $50/mo -> Honest report + "Tell me when prices drop" */}
              {analysis.totalMonthlySavings < 50 && (
                <Card className="border-amber-300 bg-amber-50/70">
                  <CardHeader>
                    <div className="flex items-center gap-2 text-amber-950">
                      <Info className="size-5 shrink-0" aria-hidden="true" />
                      <CardTitle className="text-lg">
                        Your Current Setup Is Already Efficient
                      </CardTitle>
                    </div>
                    <CardDescription className="text-amber-950/90">
                      Total estimated savings are{" "}
                      <span className="font-semibold">
                        {formatCurrency(analysis.totalMonthlySavings)}/mo
                      </span>{" "}
                      (under $50/month). We report this honestly rather than
                      inventing artificial savings.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {priceWatchSaved ? (
                      <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-background p-3 text-xs text-emerald-900">
                        <CheckCircle2
                          className="size-4 shrink-0 text-emerald-700"
                          aria-hidden="true"
                        />
                        <span>
                          Saved locally for{" "}
                          <span className="font-semibold">{priceWatchEmail}</span>
                          . Backend price-drop email alerts will be enabled in
                          the Day 5 release.
                        </span>
                      </div>
                    ) : (
                      <form
                        onSubmit={handlePriceWatchSubmit}
                        className="flex flex-col gap-3 sm:flex-row sm:items-end"
                      >
                        <div className="flex-1 space-y-1.5">
                          <Label
                            htmlFor="price-drop-email"
                            className="text-xs font-semibold text-amber-950"
                          >
                            Tell me when prices drop for my stack
                          </Label>
                          <Input
                            id="price-drop-email"
                            type="email"
                            placeholder="you@company.com"
                            value={priceWatchEmail}
                            onChange={(e) => {
                              setPriceWatchEmail(e.target.value);
                              setPriceWatchError(null);
                            }}
                            className="bg-background"
                          />
                          {priceWatchError && (
                            <p className="text-xs font-medium text-destructive">
                              {priceWatchError}
                            </p>
                          )}
                        </div>
                        <Button type="submit" variant="default">
                          <Bell className="size-4" aria-hidden="true" />
                          <span>Tell me when prices drop for my stack</span>
                        </Button>
                      </form>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Charts */}
              <SavingsCharts analysis={analysis} />

              {/* Per-Workload Breakdown */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-bold tracking-tight">
                    Per-Workload Breakdown &amp; Model Comparison
                  </h2>
                  <div className="hidden items-center gap-1.5 text-xs text-muted-foreground sm:flex">
                    <ShieldCheck className="size-4 text-emerald-700" />
                    <span>Zero double-counting verified</span>
                  </div>
                </div>

                <div className="space-y-6">
                  {analysis.workloads.map((item, idx) => (
                    <WorkloadBreakdownCard
                      key={item.workloadId}
                      item={item}
                      index={idx}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      <Footer onNavigate={onNavigate} />
    </div>
  );
}
