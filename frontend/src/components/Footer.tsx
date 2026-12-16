import { Calculator } from "lucide-react";

interface FooterLink {
  label: string;
  href: string;
}

const FOOTER_LINKS: readonly FooterLink[] = [
  { label: "Cost Preview", href: "#cost-preview" },
  { label: "Features", href: "#features" },
  { label: "How It Works", href: "#how-it-works" },
  { label: "About", href: "#about" },
  { label: "Calculator", href: "#calculator" },
];

export function Footer() {
  return (
    <footer className="border-t bg-background">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-start">
          <div className="max-w-sm">
            <a
              href="#"
              className="inline-flex items-center gap-2.5 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md"
            >
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Calculator className="size-4" aria-hidden="true" />
              </span>
              <span className="text-base font-semibold tracking-tight">
                LLM Cost Optimizer
              </span>
            </a>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Free deterministic LLM API spend estimator and optimization planner
              built for Meterline. No login required.
            </p>
          </div>

          <nav aria-label="Footer navigation">
            <ul className="flex flex-wrap gap-x-6 gap-y-2">
              {FOOTER_LINKS.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <p>&copy; 2026 LLM Cost Optimizer. Built for Meterline.</p>
          <p>
            Sample numbers shown on the Day 1 preview are illustrative demo data
            only.
          </p>
        </div>
      </div>
    </footer>
  );
}
