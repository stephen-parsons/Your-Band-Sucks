import { type ReactElement, useCallback, useRef, useState } from "react";
import {
  type FullPageApi,
  FullPageWrapper,
} from "@/components/FullPageWrapper";
import { SiteHeader } from "@/components/SiteHeader";
import { FeaturesSection } from "@/components/sections/FeaturesSection";
import { HeroSection } from "@/components/sections/HeroSection";
import { HowItWorksSection } from "@/components/sections/HowItWorksSection";
import { LeaderboardSection } from "@/components/sections/LeaderboardSection";
import type { SectionAnchor } from "@/lib/config";

export function App(): ReactElement {
  const [activeSection, setActiveSection] = useState<SectionAnchor>("hero");
  const fullPageApiRef = useRef<FullPageApi | null>(null);

  const handleApiReady = useCallback((api: FullPageApi | null): void => {
    fullPageApiRef.current = api;
  }, []);

  const handleNavigate = useCallback((anchor: SectionAnchor): void => {
    if (fullPageApiRef.current) {
      fullPageApiRef.current.moveTo(anchor);
      return;
    }
    const target = document.getElementById(anchor);
    target?.scrollIntoView({ behavior: "smooth" });
  }, []);

  return (
    <div className="min-h-screen bg-obsidian text-bone">
      <SiteHeader activeSection={activeSection} onNavigate={handleNavigate} />

      <main>
        <FullPageWrapper
          onSectionChange={setActiveSection}
          onApiReady={handleApiReady}
        >
          <HeroSection onNavigate={handleNavigate} />
          <HowItWorksSection />
          <FeaturesSection onNavigate={handleNavigate} />
          <LeaderboardSection />
        </FullPageWrapper>
      </main>
    </div>
  );
}
