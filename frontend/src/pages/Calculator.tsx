import { ArrowLeft } from "lucide-react";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { WorkloadFormSection } from "@/components/WorkloadFormSection";
import { Button } from "@/components/ui/button";

interface CalculatorProps {
  onNavigate: (path: string, sectionId?: string) => void;
}

export function Calculator({ onNavigate }: CalculatorProps) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Navbar currentPath="/calculator" onNavigate={onNavigate} />
      <main className="flex-1 bg-muted/30">
        <div className="mx-auto max-w-4xl px-4 pt-8 sm:px-6 lg:px-8">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onNavigate("/")}
            className="-ml-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>Back to Home</span>
          </Button>
        </div>
        <WorkloadFormSection
          onCalculateResults={() => onNavigate("/results")}
        />
      </main>
      <Footer onNavigate={onNavigate} />
    </div>
  );
}
