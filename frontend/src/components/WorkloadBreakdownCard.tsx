import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatCurrency } from "@/lib/costEngine";
import type { OptimizationStatus, WorkloadCostBreakdown } from "@/types/cost";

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

export function WorkloadBreakdownCard({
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
              <Badge variant="outline" className="font-mono text-[11px]">
                {item.monthlyInputTokens.toLocaleString()} in /{" "}
                {item.monthlyOutputTokens.toLocaleString()} out tokens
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
