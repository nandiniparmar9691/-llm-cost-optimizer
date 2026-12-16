import type { LucideIcon } from "lucide-react";
import {
  FileText,
  Gauge,
  Share2,
  SlidersHorizontal,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface StepItem {
  stepNumber: string;
  title: string;
  description: string;
  icon: LucideIcon;
}

const STEPS: readonly StepItem[] = [
  {
    stepNumber: "01",
    title: "Add your AI workloads",
    description:
      "Select your providers, models, monthly volume, and token averages—or describe your stack in plain English and review the extracted fields.",
    icon: FileText,
  },
  {
    stepNumber: "02",
    title: "Analyze current spending",
    description:
      "See your exact monthly baseline computed deterministically from published per-token pricing across six major LLM providers.",
    icon: Gauge,
  },
  {
    stepNumber: "03",
    title: "Discover optimization opportunities",
    description:
      "Compare sequential savings across model downgrades, prompt caching, 24-hour batch APIs, and intelligent routing without double-counting.",
    icon: SlidersHorizontal,
  },
  {
    stepNumber: "04",
    title: "View and share your savings report",
    description:
      "Inspect the top three model trade-offs per workload, then save or share a privacy-safe report URL with your engineering team.",
    icon: Share2,
  },
];

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="border-b bg-muted/25 py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold tracking-wider text-primary uppercase">
            How It Works
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            From raw token usage to an actionable savings plan
          </h2>
          <p className="mt-3 text-base text-muted-foreground">
            No signup wall before you see numbers. Walk through four clear steps
            from workload inputs to a shareable engineering breakdown.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <Card key={step.stepNumber} className="relative flex flex-col">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex size-9 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground">
                      {step.stepNumber}
                    </span>
                    <Icon
                      className="size-5 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </div>
                  <CardTitle className="mt-4 text-base font-semibold">
                    {step.title}
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex-1">
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {step.description}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
}
