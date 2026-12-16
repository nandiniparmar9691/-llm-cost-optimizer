import type { MouseEvent } from "react";
import { ArrowRight, CheckCircle2, Sparkles, TrendingDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface HeroProps {
  onNavigate: (path: string, sectionId?: string) => void;
}

interface HeroSampleBar {
  label: string;
  amount: string;
  percentWidth: string;
}

const HERO_SAMPLE_SAVINGS: readonly HeroSampleBar[] = [
  { label: "Model downgrade", amount: "-$1,120/mo", percentWidth: "74%" },
  { label: "Prompt caching", amount: "-$540/mo", percentWidth: "44%" },
  { label: "Batch pricing", amount: "-$410/mo", percentWidth: "32%" },
  { label: "Model routing", amount: "-$280/mo", percentWidth: "24%" },
];

const TRUST_HIGHLIGHTS: readonly string[] = [
  "No login required",
  "Deterministic pricing math",
  "Six major LLM providers",
];

export function Hero({ onNavigate }: HeroProps) {
  const handleStartCalculator = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    onNavigate("/calculator");
  };

  return (
    <section className="relative overflow-hidden border-b bg-gradient-to-b from-muted/50 via-background to-background">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border bg-card px-3.5 py-1 text-xs font-medium text-muted-foreground shadow-2xs">
              <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
              <span>Free LLM Spend Audit &amp; Optimization Tool by Meterline</span>
            </div>

            <h1 className="mt-6 text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:leading-[1.1]">
              Cut Your Monthly LLM API Spend Without Guesswork
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Most teams overpay by running every prompt on flagship models at full list
              price. Estimate your monthly token spend across providers and uncover
              transparent, deterministic savings in minutes.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button asChild size="lg" className="h-11 px-6 text-sm font-semibold">
                <a href="/calculator" onClick={handleStartCalculator}>
                  Calculate My LLM Costs
                  <ArrowRight className="size-4" aria-hidden="true" />
                </a>
              </Button>

              <Button
                asChild
                variant="outline"
                size="lg"
                className="h-11 px-6 text-sm font-semibold"
              >
                <a href="#how-it-works">See How It Works</a>
              </Button>
            </div>

            <ul className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-sm text-muted-foreground">
              {TRUST_HIGHLIGHTS.map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <CheckCircle2
                    className="size-4 shrink-0 text-emerald-700"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-5">
            <Card className="border shadow-md">
              <CardHeader className="border-b pb-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-sm font-semibold">
                    Optimization Snapshot
                  </CardTitle>
                  <span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                    Sample / Demo Data
                  </span>
                </div>
                <CardDescription className="text-xs">
                  Illustrative output for a 3-workload SaaS stack
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-5 pt-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border bg-muted/40 p-3">
                    <p className="text-xs font-medium text-muted-foreground">
                      Sample Current Spend
                    </p>
                    <p className="mt-1 text-xl font-bold tracking-tight text-foreground">
                      $3,840
                      <span className="text-xs font-normal text-muted-foreground">
                        /mo
                      </span>
                    </p>
                  </div>

                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3">
                    <p className="text-xs font-medium text-emerald-900">
                      Sample Optimized
                    </p>
                    <p className="mt-1 text-xl font-bold tracking-tight text-emerald-900">
                      $1,490
                      <span className="text-xs font-normal text-emerald-800">
                        /mo
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-lg border bg-primary/5 px-3.5 py-2.5">
                  <div className="flex items-center gap-2">
                    <TrendingDown
                      className="size-4 text-emerald-700"
                      aria-hidden="true"
                    />
                    <span className="text-xs font-medium text-foreground">
                      Illustrative Annual Savings
                    </span>
                  </div>
                  <span className="text-sm font-bold text-emerald-800">
                    $28,200/yr (-61%)
                  </span>
                </div>

                <div className="space-y-3">
                  <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Sample Lever Breakdown
                  </p>
                  {HERO_SAMPLE_SAVINGS.map((lever) => (
                    <div key={lever.label} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-foreground">
                          {lever.label}
                        </span>
                        <span className="font-mono font-semibold text-emerald-800">
                          {lever.amount}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: lever.percentWidth }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <p className="border-t pt-3 text-[11px] leading-relaxed text-muted-foreground">
                  Note: Numbers above are illustrative sample figures for preview
                  purposes only. Actual savings depend on your real workload volume
                  and quality requirements.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </section>
  );
}
