import { useState, type MouseEvent } from "react";
import { Calculator, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface NavItem {
  label: string;
  sectionId: string;
}

interface NavbarProps {
  currentPath?: "/" | "/calculator" | "/results";
  onNavigate: (path: string, sectionId?: string) => void;
}

const NAV_ITEMS: readonly NavItem[] = [
  { label: "Features", sectionId: "features" },
  { label: "How It Works", sectionId: "how-it-works" },
  { label: "About", sectionId: "about" },
];

export function Navbar({ currentPath = "/", onNavigate }: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (
    event: MouseEvent<HTMLAnchorElement>,
    path: string,
    sectionId?: string
  ) => {
    event.preventDefault();
    setMobileMenuOpen(false);
    onNavigate(path, sectionId);
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <a
          href="/"
          onClick={(event) => handleNavClick(event, "/")}
          className="flex items-center gap-2.5 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md"
        >
          <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
            <Calculator className="size-4" aria-hidden="true" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="text-base font-semibold tracking-tight">
              LLM Cost Optimizer
            </span>
            <span className="text-[11px] font-medium text-muted-foreground">
              by Meterline
            </span>
          </span>
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-7 md:flex"
        >
          {NAV_ITEMS.map((item) => (
            <a
              key={item.sectionId}
              href={`/#${item.sectionId}`}
              onClick={(event) => handleNavClick(event, "/", item.sectionId)}
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <Button
            asChild
            size="default"
            variant={currentPath === "/calculator" ? "secondary" : "default"}
          >
            <a
              href="/calculator"
              onClick={(event) => handleNavClick(event, "/calculator")}
            >
              Calculate My LLM Costs
            </a>
          </Button>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="md:hidden"
          aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-nav-menu"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
        >
          {mobileMenuOpen ? (
            <X className="size-5" aria-hidden="true" />
          ) : (
            <Menu className="size-5" aria-hidden="true" />
          )}
        </Button>
      </div>

      {mobileMenuOpen && (
        <div
          id="mobile-nav-menu"
          className="border-t bg-background px-4 py-4 md:hidden"
        >
          <nav
            aria-label="Mobile navigation"
            className="flex flex-col space-y-3"
          >
            {NAV_ITEMS.map((item) => (
              <a
                key={item.sectionId}
                href={`/#${item.sectionId}`}
                onClick={(event) => handleNavClick(event, "/", item.sectionId)}
                className="rounded-md px-2 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                {item.label}
              </a>
            ))}
            <div className="pt-2">
              <Button asChild className="w-full" size="lg">
                <a
                  href="/calculator"
                  onClick={(event) => handleNavClick(event, "/calculator")}
                >
                  Calculate My LLM Costs
                </a>
              </Button>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
