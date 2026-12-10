import fullpage, { type FullPageSection } from "fullpage.js";
import { type ReactElement, type ReactNode, useEffect, useRef } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import {
  FULLPAGE_LICENSE_KEY,
  SECTION_ANCHORS,
  type SectionAnchor,
} from "@/lib/config";

export interface FullPageApi {
  moveTo: (anchor: SectionAnchor) => void;
  moveSectionDown: () => void;
}

interface FullPageWrapperProps {
  children: ReactNode;
  onSectionChange: (anchor: SectionAnchor) => void;
  onApiReady: (api: FullPageApi | null) => void;
}

const NAVIGATION_TOOLTIPS = [
  "Overview",
  "How It Works",
  "Why YBS",
  "Top 10 Live",
];

export function FullPageWrapper({
  children,
  onSectionChange,
  onApiReady,
}: FullPageWrapperProps): ReactElement {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const onSectionChangeRef = useRef(onSectionChange);
  onSectionChangeRef.current = onSectionChange;
  const onApiReadyRef = useRef(onApiReady);
  onApiReadyRef.current = onApiReady;

  useEffect(() => {
    const element = containerRef.current;
    if (!element) {
      return;
    }

    const instance = new fullpage(element, {
      licenseKey: FULLPAGE_LICENSE_KEY,
      anchors: [...SECTION_ANCHORS],
      navigation: true,
      navigationPosition: "right",
      navigationTooltips: NAVIGATION_TOOLTIPS,
      showActiveTooltip: false,
      scrollingSpeed: prefersReducedMotion ? 0 : 700,
      easingcss3: "cubic-bezier(0.22, 1, 0.36, 1)",
      keyboardScrolling: true,
      animateAnchor: !prefersReducedMotion,
      recordHistory: true,
      scrollOverflow: true,
      credits: { enabled: false },
      onLeave: (
        _origin: FullPageSection,
        destination: FullPageSection,
      ) => {
        const nextAnchor =
          (destination.anchor as SectionAnchor | undefined) ??
          SECTION_ANCHORS[destination.index] ??
          "hero";
        onSectionChangeRef.current(nextAnchor);
      },
      afterLoad: (
        _origin: FullPageSection,
        destination: FullPageSection,
      ) => {
        const nextAnchor =
          (destination.anchor as SectionAnchor | undefined) ??
          SECTION_ANCHORS[destination.index] ??
          "hero";
        onSectionChangeRef.current(nextAnchor);
      },
    });

    onApiReadyRef.current({
      moveTo: (anchor: SectionAnchor) => {
        instance.moveTo(anchor);
      },
      moveSectionDown: () => {
        instance.moveSectionDown();
      },
    });

    return () => {
      onApiReadyRef.current(null);
      instance.destroy("all");
    };
  }, [prefersReducedMotion]);

  return (
    <div id="fullpage" ref={containerRef}>
      {children}
    </div>
  );
}
