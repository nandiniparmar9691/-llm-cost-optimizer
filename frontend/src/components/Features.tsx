import type { LucideIcon } from "lucide-react";
import {
  Clock,
  DatabaseZap,
  GitBranch,
  Layers,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface FeatureItem {
  title: string;
  description: string;
  detail: string;
  icon: LucideIcon;
}

const FEATURES: readonly FeatureItem[] = [
  {
    title: "Workload analysis",
    description:
      "Model multiple AI features side by side with exact request volumes, token lengths, task types, and quality tiers.",
    detail:
      "Supports Chat, Classification, Summarisation, Code generation, RAG/Q&A, and Agentic workflows.",
    icon: Layers,
  },
  {
    title: "Model optimization",
    description:
      "Identify cheaper flagship, mid-tier, or compact models that still meet your quality bar for each task.",
    detail:
      "Backed by public benchmarks, leaderboards, and official provider documentation.",
    icon: Sparkles,
  },
  {
    title: "Prompt caching",
    description:
      "Measure how much repeated system prompts and shared context save using official provider cache read rates.",
    detail:
      "Applied only after model selection so caching gains are never counted twice.",
    icon: DatabaseZap,
  },
  {
    title: "Batch pricing",
    description:
      "Estimate asynchronous discounts for background jobs and pipelines that can wait up to 24 hours.",
    detail:
      "Separates real-time interactive traffic from deferrable batch workloads cleanly.",
    icon: Clock,
  },
  {
    title: "Intelligent model routing",
    description:
      "Simulate routing straightforward queries to compact models while keeping complex edge cases on frontier tiers.",
    detail:
      "Documents every routing split assumption transparently in your final report.",
    icon: GitBranch,
  },
  {
    title: "Cost transparency",
    description:
      "Every dollar figure is computed with deterministic formulas and published provider rate cards.",
    detail:
      "Optional AI only parses plain-English descriptions for your review—it never invents prices.",
    icon: ShieldCheck,
  },
];

export function Features() {
  return (
    <section id="features" className="border-b bg-background py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-wider text-primary uppercase">
            Capabilities
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Every optimization lever, calculated transparently
          </h2>
          <p className="mt-3 text-base text-muted-foreground">
            Built for engineers and founders who want defensible numbers instead of
            opaque heuristics.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <Card
                key={feature.title}
                className="flex flex-col justify-between transition-shadow hover:shadow-md"
              >
                <CardHeader>
                  <div className="mb-3 flex size-10 items-center justify-center rounded-lg border bg-primary/10 text-primary">
                    <Icon className="size-5" aria-hidden="true" />
                  </div>
                  <CardTitle className="text-lg font-semibold">
                    {feature.title}
                  </CardTitle>
                  <CardDescription className="text-sm leading-relaxed">
                    {feature.description}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="border-t pt-3 text-xs leading-relaxed text-muted-foreground">
                    {feature.detail}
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
