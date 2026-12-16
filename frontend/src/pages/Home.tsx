import { AboutSection } from "@/components/AboutSection";
import { CostPreview } from "@/components/CostPreview";
import { Features } from "@/components/Features";
import { Footer } from "@/components/Footer";
import { Hero } from "@/components/Hero";
import { HowItWorks } from "@/components/HowItWorks";
import { Navbar } from "@/components/Navbar";

interface HomeProps {
  onNavigate: (path: string, sectionId?: string) => void;
}

export function Home({ onNavigate }: HomeProps) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Navbar currentPath="/" onNavigate={onNavigate} />
      <main className="flex-1">
        <Hero onNavigate={onNavigate} />
        <CostPreview />
        <Features />
        <HowItWorks />
        <AboutSection />
      </main>
      <Footer onNavigate={onNavigate} />
    </div>
  );
}
