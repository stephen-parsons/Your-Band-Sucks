import type { SectionAnchor } from "@/lib/config";
import { ArrowUpRight } from "lucide-react";
import type { ReactElement } from "react";

interface NavItem {
  anchor: SectionAnchor;
  label: string;
  index: string;
}

const NAV_ITEMS: readonly NavItem[] = [
  { anchor: "hero", label: "Overview", index: "01" },
  { anchor: "how-it-works", label: "How It Works", index: "02" },
  { anchor: "features", label: "The Platform", index: "03" },
  { anchor: "leaderboard", label: "Top 10", index: "04" },
];

interface SiteHeaderProps {
  activeSection: SectionAnchor;
  onNavigate: (anchor: SectionAnchor) => void;
}

export function SiteHeader({
  activeSection,
  onNavigate,
}: SiteHeaderProps): ReactElement {
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-hairline bg-obsidian/85 backdrop-blur-md">
      <a
        href="#hero"
        onClick={(event) => {
          event.preventDefault();
          onNavigate("hero");
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-acid focus:px-3 focus:py-2 focus:font-mono focus:text-xs focus:font-semibold focus:uppercase focus:text-obsidian"
      >
        Skip to main content
      </a>

      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6 lg:px-10">
        <a
          href="#hero"
          translate="no"
          onClick={(event) => {
            event.preventDefault();
            onNavigate("hero");
          }}
          className="group flex items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid focus-visible:ring-offset-2 focus-visible:ring-offset-obsidian"
        >
          <span
            aria-hidden="true"
            className="grid h-7 w-7 place-items-center border border-bone/30 bg-surface font-mono text-[11px] font-bold text-acid transition-colors duration-150 group-hover:border-acid group-hover:bg-acid group-hover:text-obsidian"
          >
            S
          </span>
          <span className="font-display text-sm font-bold uppercase tracking-[0.2em] text-bone">
            Subband
          </span>
        </a>

        <nav
          aria-label="Primary sections"
          className="hidden items-center gap-1 md:flex"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.anchor;
            return (
              <a
                key={item.anchor}
                href={`#${item.anchor}`}
                aria-current={isActive ? "location" : undefined}
                onClick={(event) => {
                  event.preventDefault();
                  onNavigate(item.anchor);
                }}
                className={`flex items-center gap-2 border px-3.5 py-2 font-mono text-xs uppercase tracking-[0.12em] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid ${
                  isActive
                    ? "border-acid/70 bg-elevated text-acid"
                    : "border-transparent text-muted hover:border-hairline hover:text-bone"
                }`}
              >
                <span aria-hidden="true" className="text-[10px] opacity-60">
                  {item.index}
                </span>
                <span>{item.label}</span>
              </a>
            );
          })}
        </nav>

        <a
          href="#leaderboard"
          onClick={(event) => {
            event.preventDefault();
            onNavigate("leaderboard");
          }}
          className="inline-flex items-center gap-2 border border-acid bg-acid px-4 py-2 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-obsidian transition-colors duration-150 hover:bg-bone hover:border-bone focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bone focus-visible:ring-offset-2 focus-visible:ring-offset-obsidian"
        >
          <span>Live Board</span>
          <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
        </a>
      </div>
    </header>
  );
}
