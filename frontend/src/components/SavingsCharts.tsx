import { BarChart3, Layers, TrendingDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatCurrency } from "@/lib/costEngine";
import type { CostAnalysisResult } from "@/types/cost";

interface SavingsChartsProps {
  analysis: CostAnalysisResult;
}

export function SavingsCharts({ analysis }: SavingsChartsProps) {
  const maxSpend = Math.max(analysis.totalCurrentMonthlyCost, 1);
  const currentPercent = 100;
  const optimizedPercent = Math.max(
    0,
    Math.min(100, (analysis.totalOptimizedMonthlyCost / maxSpend) * 100)
  );

  const leverRows = [
    {
      label: "Model Downgrade",
      amount: analysis.savingsByLever.downgrade,
      colorClass: "bg-primary",
      isMeterline: false,
      note: "Cheaper eligible model within your quality bar",
    },
    {
      label: "Prompt Caching",
      amount: analysis.savingsByLever.caching,
      colorClass: "bg-sky-600",
      isMeterline: false,
      note: "Official cached input pricing on repeated prefixes",
    },
    {
      label: "Batch Pricing",
      amount: analysis.savingsByLever.batch,
      colorClass: "bg-amber-600",
      isMeterline: false,
      note: "24h async Batch API discount on uncached traffic",
    },
    {
      label: "Model Routing",
      amount: analysis.savingsByLever.routing,
      colorClass: "bg-violet-600",
      isMeterline: false,
      note: "Easy request share routed to compact models",
    },
    {
      label: "Meterline Committed Capacity (20%)",
      amount: analysis.savingsByLever.meterline,
      colorClass: "bg-emerald-600",
      isMeterline: true,
      note: "Flat 20% off remaining standard list-price usage",
    },
  ];

  const maxLeverSavings = Math.max(
    ...leverRows.map((row) => row.amount),
    1
  );

  const maxWorkloadCost = Math.max(
    ...analysis.workloads.map((w) =>
      Math.max(w.currentMonthlyCost, w.optimizedMonthlyCost)
    ),
    1
  );

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Chart 1: Current Cost vs Optimized Cost */}
      <Card className="lg:col-span-5">
        <CardHeader className="border-b pb-4">
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <TrendingDown className="size-4 text-primary" aria-hidden="true" />
            <span>Current vs. Optimized Monthly Spend</span>
          </CardTitle>
          <CardDescription>
            Deterministic monthly comparison across all workloads
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 pt-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-foreground">
                Current Monthly Spend
              </span>
              <span className="font-mono font-semibold text-foreground">
                {formatCurrency(analysis.totalCurrentMonthlyCost)}
              </span>
            </div>
            <div className="h-7 w-full overflow-hidden rounded-lg bg-muted">
              <div
                className="h-full rounded-lg bg-slate-500 transition-all"
                style={{ width: `${currentPercent}%` }}
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-foreground">
                Optimized Monthly Spend
              </span>
              <span className="font-mono font-semibold text-emerald-800">
                {formatCurrency(analysis.totalOptimizedMonthlyCost)}
              </span>
            </div>
            <div className="h-7 w-full overflow-hidden rounded-lg bg-muted">
              <div
                className="h-full rounded-lg bg-emerald-600 transition-all"
                style={{ width: `${optimizedPercent}%` }}
              />
            </div>
          </div>

          <div className="rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">Net Reduction:</span>{" "}
            {formatCurrency(analysis.totalMonthlySavings)}/mo (
            {analysis.savingsPercentage.toFixed(1)}% saved)
          </div>
        </CardContent>
      </Card>

      {/* Chart 2: Savings by Optimization Method */}
      <Card className="lg:col-span-7">
        <CardHeader className="border-b pb-4">
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <BarChart3 className="size-4 text-primary" aria-hidden="true" />
            <span>Savings by Optimization Method</span>
          </CardTitle>
          <CardDescription>
            Sequential non-overlapping breakdown—Meterline discount shown
            separately
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-5">
          {leverRows.map((row) => {
            const widthPercent =
              analysis.totalMonthlySavings > 0
                ? (row.amount / maxLeverSavings) * 100
                : 0;
            const shareOfTotal =
              analysis.totalMonthlySavings > 0
                ? (row.amount / analysis.totalMonthlySavings) * 100
                : 0;

            return (
              <div key={row.label} className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-foreground">
                      {row.label}
                    </span>
                    {row.isMeterline && (
                      <Badge variant="outline" className="text-[10px]">
                        Meterline
                      </Badge>
                    )}
                  </div>
                  <span className="font-mono font-semibold text-foreground">
                    {formatCurrency(row.amount)}/mo ({shareOfTotal.toFixed(0)}%)
                  </span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full rounded-full ${row.colorClass} transition-all`}
                    style={{ width: `${Math.max(widthPercent, row.amount > 0 ? 3 : 0)}%` }}
                  />
                </div>
                <p className="text-[11px] text-muted-foreground">{row.note}</p>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Chart 3: Cost Comparison Between Workloads */}
      <Card className="lg:col-span-12">
        <CardHeader className="border-b pb-4">
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <Layers className="size-4 text-primary" aria-hidden="true" />
            <span>Cost Comparison Between Workloads</span>
          </CardTitle>
          <CardDescription>
            Current vs. optimized monthly cost for each workload in your stack
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 pt-5">
          {analysis.workloads.map((item, idx) => {
            const label = item.workloadName || `Workload ${idx + 1}`;
            const curPct = (item.currentMonthlyCost / maxWorkloadCost) * 100;
            const optPct = (item.optimizedMonthlyCost / maxWorkloadCost) * 100;

            return (
              <div key={item.workloadId} className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-semibold text-foreground">{label}</span>
                  <span className="font-mono text-xs text-muted-foreground">
                    {formatCurrency(item.currentMonthlyCost)} →{" "}
                    <span className="font-semibold text-emerald-800">
                      {formatCurrency(item.optimizedMonthlyCost)}/mo
                    </span>
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="w-16 shrink-0 text-muted-foreground">
                      Current
                    </span>
                    <div className="h-3 flex-1 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-slate-500"
                        style={{
                          width: `${Math.max(curPct, item.currentMonthlyCost > 0 ? 2 : 0)}%`,
                        }}
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="w-16 shrink-0 text-emerald-800 font-medium">
                      Optimized
                    </span>
                    <div className="h-3 flex-1 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-emerald-600"
                        style={{
                          width: `${Math.max(optPct, item.optimizedMonthlyCost > 0 ? 2 : 0)}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
