import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Calculator as CalculatorIcon,
  Check,
  Copy,
  Loader2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Footer } from "@/components/Footer";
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
import { formatCurrency } from "@/lib/costEngine";
import { ReportApiError, fetchPublicReport } from "@/lib/reportsApi";
import type { PublicReportData } from "@/types/report";

interface PublicReportProps {
  slug: string;
  onNavigate: (path: string, sectionId?: string) => void;
}

function formatDate(isoString?: string | null): string {
  if (!isoString) return "verified baseline";
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return isoString;
  return parsed.toISOString().slice(0, 10);
}

export function PublicReport({ slug, onNavigate }: PublicReportProps) {
  const [report, setReport] = useState<PublicReportData | null>(null);
  const [shareUrl, setShareUrl] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;

    fetchPublicReport(slug)
      .then((res) => {
        if (cancelled) return;
        setReport(res.report);
        setShareUrl(res.reportUrl);
        setErrorMessage(null);
        setIsLoading(false);
        document.title = `Save ${formatCurrency(res.report.totalMonthlySavings)}/mo — Meterline LLM Cost Optimizer`;
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setReport(null);
        setErrorMessage(
          err instanceof ReportApiError
            ? err.message
            : "Could not load this shared report."
        );
        setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  const handleCopyUrl = async () => {
    const urlToCopy = shareUrl || window.location.href;
    try {
      await navigator.clipboard.writeText(urlToCopy);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback: ignore clipboard permission issues safely
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Navbar currentPath="/results" onNavigate={onNavigate} />

      <main className="flex-1 bg-muted/30 py-8 sm:py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <Badge variant="outline" className="gap-1.5 bg-background">
              <ShieldCheck
                className="size-3.5 text-emerald-700"
                aria-hidden="true"
              />
              <span>Public Shareable Report (Privacy-Safe)</span>
            </Badge>

            <div className="flex flex-wrap items-center gap-2">
              {report && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCopyUrl}
                >
                  {copied ? (
                    <>
                      <Check
                        className="size-3.5 text-emerald-700"
                        aria-hidden="true"
                      />
                      <span>Link Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="size-3.5" aria-hidden="true" />
                      <span>Copy Share URL</span>
                    </>
                  )}
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                onClick={() => onNavigate("/calculator")}
              >
                <CalculatorIcon className="size-3.5" aria-hidden="true" />
                <span>Calculate Your Own Stack</span>
              </Button>
            </div>
          </div>

          {isLoading ? (
            <Card className="mx-auto max-w-xl text-center">
              <CardHeader>
                <div className="mx-auto mb-2 flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Loader2
                    className="size-5 animate-spin"
                    aria-hidden="true"
                  />
                </div>
                <CardTitle className="text-xl">
                  Loading Shared Optimization Report
                </CardTitle>
                <CardDescription>
                  Retrieving deterministic cost breakdown without login...
                </CardDescription>
              </CardHeader>
            </Card>
          ) : errorMessage || !report ? (
            <Card className="mx-auto max-w-xl text-center">
              <CardHeader>
                <div className="mx-auto mb-2 flex size-10 items-center justify-center rounded-full bg-amber-100 text-amber-800">
                  <AlertTriangle className="size-5" aria-hidden="true" />
                </div>
                <CardTitle className="text-xl">
                  Shared Report Not Available
                </CardTitle>
                <CardDescription>
                  {errorMessage ??
                    "This shared report could not be found."}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button onClick={() => onNavigate("/calculator")}>
                  <span>Run Your Own Cost Audit</span>
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-8">
              <div>
                <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                  Shared LLM Cost Optimization Report
                </h1>
                <p className="mt-2 text-sm text-muted-foreground sm:text-base">
                  Deterministic analysis across {report.workloads.length}{" "}
                  {report.workloads.length === 1 ? "workload" : "workloads"} ·
                  Generated {formatDate(report.createdAt)} · Pricing data{" "}
                  {formatDate(report.pricingLastUpdated)} · No personal or
                  company lead information is included on this page.
                </p>
              </div>

              {/* Overall Cost Summary (5 cards) */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription className="text-xs font-medium uppercase">
                      Current Monthly Spend
                    </CardDescription>
                    <CardTitle className="font-mono text-2xl font-bold">
                      {formatCurrency(report.totalCurrentMonthlyCost)}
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
                      {formatCurrency(report.totalOptimizedMonthlyCost)}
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
                      {formatCurrency(report.totalMonthlySavings)}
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
                      {formatCurrency(report.totalAnnualSavings)}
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
                      {report.savingsPercentage.toFixed(1)}%
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-xs text-muted-foreground">
                      Total spend reduction
                    </p>
                  </CardContent>
                </Card>
              </div>

              {report.totalMonthlySavings > 1000 && (
                <Card className="border-primary/35 bg-primary/[0.04] shadow-sm">
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                          <Sparkles className="size-4" aria-hidden="true" />
                        </span>
                        <div>
                          <CardTitle className="text-lg">
                            Meterline Committed-Capacity Eligible (
                            {formatCurrency(report.totalMonthlySavings)}/mo)
                          </CardTitle>
                          <CardDescription>
                            Includes{" "}
                            {formatCurrency(report.savingsByLever.meterline)}/mo
                            from Meterline&apos;s 20% committed-capacity
                            discount on remaining standard list usage.
                          </CardDescription>
                        </div>
                      </div>
                      <Badge>High-Impact Stack (&gt;$1,000/mo)</Badge>
                    </div>
                  </CardHeader>
                </Card>
              )}

              {/* Charts */}
              <SavingsCharts
                analysis={{
                  totalCurrentMonthlyCost: report.totalCurrentMonthlyCost,
                  totalOptimizedMonthlyCost: report.totalOptimizedMonthlyCost,
                  totalMonthlySavings: report.totalMonthlySavings,
                  totalAnnualSavings: report.totalAnnualSavings,
                  savingsPercentage: report.savingsPercentage,
                  savingsByLever: report.savingsByLever,
                  workloads: report.workloads,
                }}
              />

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
                  {report.workloads.map((item, idx) => (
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
