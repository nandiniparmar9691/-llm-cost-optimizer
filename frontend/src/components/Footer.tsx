import type { MouseEvent } from "react";
import { Calculator } from "lucide-react";

interface FooterLink {
  label: string;
  path: string;
  sectionId?: string;
}

interface FooterProps {
  onNavigate: (path: string, sectionId?: string) => void;
}

const FOOTER_LINKS: readonly FooterLink[] = [
  { label: "Cost Preview", path: "/", sectionId: "cost-preview" },
  { label: "Features", path: "/", sectionId: "features" },
  { label: "How It Works", path: "/", sectionId: "how-it-works" },
  { label: "About", path: "/", sectionId: "about" },
  { label: "Calculator", path: "/calculator" },
  { label: "Results", path: "/results" },
];

export function Footer({ onNavigate }: FooterProps) {
  const handleLinkClick = (
    event: MouseEvent<HTMLAnchorElement>,
    path: string,
    sectionId?: string
  ) => {
    event.preventDefault();
    onNavigate(path, sectionId);
  };

  return (
    <footer className="border-t bg-background">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-start">
          <div className="max-w-sm">
            <a
              href="/"
              onClick={(event) => handleLinkClick(event, "/")}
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
              {FOOTER_LINKS.map((link) => {
                const href = link.sectionId
                  ? `/#${link.sectionId}`
                  : link.path;
                return (
                  <li key={link.label}>
                    <a
                      href={href}
                      onClick={(event) =>
                        handleLinkClick(event, link.path, link.sectionId)
                      }
                      className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {link.label}
                    </a>
                  </li>
                );
              })}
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
