import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  Loader2,
  RefreshCw,
  Share2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Footer } from "@/components/Footer";
import { LeadCaptureCard } from "@/components/LeadCaptureCard";
import { Navbar } from "@/components/Navbar";
import { SavingsCharts } from "@/components/SavingsCharts";
import { WorkloadBreakdownCard } from "@/components/WorkloadBreakdownCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { analyzeWorkloads, formatCurrency } from "@/lib/costEngine";
import { getOrCreatePublicReport } from "@/lib/reportsApi";
import { usePricingCatalog } from "@/lib/usePricingCatalog";
import { loadWorkloadsFromStorage } from "@/lib/workloadStorage";
import { validateAllWorkloads } from "@/lib/workloadValidation";
import type { CreatePublicReportResponse } from "@/types/report";

interface ResultsProps {
  onNavigate: (path: string, sectionId?: string) => void;
}

function formatUpdatedDate(isoString?: string): string {
  if (!isoString) return "verified baseline";
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return isoString;
  return parsed.toISOString().slice(0, 10);
}

export function Results({ onNavigate }: ResultsProps) {
  const [storedWorkloads] = useState(() => loadWorkloadsFromStorage());
  const [shareableReport, setShareableReport] =
    useState<CreatePublicReportResponse | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);
  const [copiedShareUrl, setCopiedShareUrl] = useState(false);
  const [shareRetryNonce, setShareRetryNonce] = useState(0);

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

  useEffect(() => {
    if (!analysis || !hasValidWorkloads) return;
    let cancelled = false;

    getOrCreatePublicReport(analysis, pricingData?.lastUpdated ?? null)
      .then((saved) => {
        if (cancelled) return;
        setShareableReport(saved);
        setShareError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setShareError(
          err instanceof Error
            ? err.message
            : "Could not create a shareable public link right now."
        );
      });

    return () => {
      cancelled = true;
    };
  }, [analysis, hasValidWorkloads, pricingData?.lastUpdated, shareRetryNonce]);

  const handleEnsureReportUrl = useCallback(async (): Promise<
    string | undefined
  > => {
    if (shareableReport?.reportUrl) {
      return shareableReport.reportUrl;
    }
    if (!analysis) return undefined;
    const saved = await getOrCreatePublicReport(
      analysis,
      pricingData?.lastUpdated ?? null
    );
    setShareableReport(saved);
    setShareError(null);
    return saved.reportUrl;
  }, [analysis, pricingData?.lastUpdated, shareableReport]);

  const handleCopyShareLink = async () => {
    if (!shareableReport?.reportUrl) return;
    try {
      await navigator.clipboard.writeText(shareableReport.reportUrl);
      setCopiedShareUrl(true);
      window.setTimeout(() => setCopiedShareUrl(false), 2000);
    } catch {
      // Ignore clipboard permission errors safely
    }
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

              {/* Shareable Public Report URL Bar */}
              <Card className="border-primary/20 bg-background shadow-2xs">
                <CardContent className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                      <Share2
                        className="size-4 text-primary"
                        aria-hidden="true"
                      />
                      <span>Shareable Public Report Link</span>
                    </div>
                    {shareableReport ? (
                      <p className="font-mono text-xs break-all text-muted-foreground">
                        {shareableReport.reportUrl}
                      </p>
                    ) : shareError ? (
                      <p className="text-xs text-amber-800">{shareError}</p>
                    ) : (
                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Loader2
                          className="size-3 animate-spin"
                          aria-hidden="true"
                        />
                        <span>Saving privacy-safe public report link...</span>
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {shareableReport ? (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleCopyShareLink}
                        >
                          {copiedShareUrl ? (
                            <>
                              <Check
                                className="size-3.5 text-emerald-700"
                                aria-hidden="true"
                              />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="size-3.5" aria-hidden="true" />
                              <span>Copy Link</span>
                            </>
                          )}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() =>
                            onNavigate(`/reports/${shareableReport.slug}`)
                          }
                        >
                          <span>Open Public Report</span>
                          <ExternalLink
                            className="size-3.5"
                            aria-hidden="true"
                          />
                        </Button>
                      </>
                    ) : (
                      shareError && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setShareError(null);
                            setShareRetryNonce((n) => n + 1);
                          }}
                        >
                          <RefreshCw className="size-3.5" aria-hidden="true" />
                          <span>Retry Save Link</span>
                        </Button>
                      )
                    )}
                  </div>
                </CardContent>
              </Card>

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

              {/* Special Condition 2: Savings < $50/mo -> Honest price-drop signup; otherwise standard lead capture */}
              <LeadCaptureCard
                mode={
                  analysis.totalMonthlySavings < 50
                    ? "price-watch"
                    : "standard"
                }
                currentMonthlySpend={analysis.totalCurrentMonthlyCost}
                optimizedMonthlySpend={analysis.totalOptimizedMonthlyCost}
                monthlySavings={analysis.totalMonthlySavings}
                reportUrl={shareableReport?.reportUrl}
                onEnsureReportUrl={handleEnsureReportUrl}
              />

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
