import { AboutSection } from "@/components/AboutSection";
import { CostPreview } from "@/components/CostPreview";
import { Features } from "@/components/Features";
import { Footer } from "@/components/Footer";
import { Hero } from "@/components/Hero";
import { HowItWorks } from "@/components/HowItWorks";
import { Navbar } from "@/components/Navbar";

export function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Navbar />
      <main className="flex-1">
        <Hero />
        <CostPreview />
        <Features />
        <HowItWorks />
        <AboutSection />
      </main>
      <Footer />
    </div>
  );
}
