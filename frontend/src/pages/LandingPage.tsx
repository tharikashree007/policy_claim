import { useEffect } from 'react';
import { LandingNav } from '@/features/landing/components/LandingNav';
import { HeroSection } from '@/features/landing/components/HeroSection';
import { FeaturesSection } from '@/features/landing/components/FeaturesSection';
import { HowItWorksSection } from '@/features/landing/components/HowItWorksSection';
import { MultiAgentSection } from '@/features/landing/components/MultiAgentSection';
import { TechStackSection } from '@/features/landing/components/TechStackSection';
import { TestimonialsSection } from '@/features/landing/components/TestimonialsSection';
import { FAQSection } from '@/features/landing/components/FAQSection';
import { CTASection } from '@/features/landing/components/CTASection';
import { LandingFooter } from '@/features/landing/components/LandingFooter';

export default function LandingPage() {
  // Remove the app shell's compact footer on this page — LandingFooter handles it
  useEffect(() => {
    document.title = 'PolicyGuard AI — Understand your insurance policy in seconds';
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Standalone landing nav (fixed, scroll-aware) */}
      <LandingNav />

      {/* Push content below the fixed navbar */}
      <div className="pt-16">
        <HeroSection />
        <FeaturesSection />
        <HowItWorksSection />
        <MultiAgentSection />
        <TechStackSection />
        <TestimonialsSection />
        <FAQSection />
        <CTASection />
        <LandingFooter />
      </div>
    </div>
  );
}
