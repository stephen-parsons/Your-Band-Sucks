import { ArrowDown, ArrowUpRight, Radio } from "lucide-react";
import type { CSSProperties, ReactElement } from "react";
import type { SectionAnchor } from "@/lib/config";

interface HeroSectionProps {
  onNavigate: (anchor: SectionAnchor) => void;
}

interface WaveformBar {
  id: number;
  heightPercent: number;
  duration: string;
  delay: string;
}

const WAVEFORM_BARS: readonly WaveformBar[] = [
  { id: 1, heightPercent: 34, duration: "1.35s", delay: "0.05s" },
  { id: 2, heightPercent: 68, duration: "1.15s", delay: "0.22s" },
  { id: 3, heightPercent: 48, duration: "1.55s", delay: "0.12s" },
  { id: 4, heightPercent: 86, duration: "1.05s", delay: "0.35s" },
  { id: 5, heightPercent: 95, duration: "1.25s", delay: "0.18s" },
  { id: 6, heightPercent: 62, duration: "1.45s", delay: "0.42s" },
  { id: 7, heightPercent: 78, duration: "1.10s", delay: "0.08s" },
  { id: 8, heightPercent: 40, duration: "1.60s", delay: "0.28s" },
  { id: 9, heightPercent: 90, duration: "1.20s", delay: "0.50s" },
  { id: 10, heightPercent: 56, duration: "1.38s", delay: "0.16s" },
  { id: 11, heightPercent: 72, duration: "1.18s", delay: "0.31s" },
  { id: 12, heightPercent: 38, duration: "1.50s", delay: "0.04s" },
  { id: 13, heightPercent: 82, duration: "1.28s", delay: "0.44s" },
  { id: 14, heightPercent: 60, duration: "1.42s", delay: "0.21s" },
  { id: 15, heightPercent: 94, duration: "1.08s", delay: "0.38s" },
  { id: 16, heightPercent: 44, duration: "1.58s", delay: "0.11s" },
];

export function HeroSection({ onNavigate }: HeroSectionProps): ReactElement {
  return (
    <section
      aria-labelledby="hero-heading"
      className="section ybs-grid-bg relative bg-obsidian"
    >
      <div className="mx-auto flex min-h-screen max-w-7xl flex-col justify-between px-6 pb-12 pt-28 lg:px-10">
        <div className="ybs-reveal flex items-center justify-between border-b border-hairline pb-4">
          <div className="flex items-center gap-3 font-mono text-xs uppercase tracking-[0.16em] text-muted">
            <Radio aria-hidden="true" className="h-3.5 w-3.5 text-acid" />
            <span>Unfiltered Audio Judgment</span>
          </div>
          <span className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
            Mobile App + Live Web Board
          </span>
        </div>

        <div className="grid items-end gap-12 py-10 lg:grid-cols-12">
          <div className="ybs-reveal lg:col-span-8">
            <p className="mb-5 font-mono text-xs uppercase tracking-[0.2em] text-acid">
              01 / Drop The Ego
            </p>
            <h1
              id="hero-heading"
              className="font-display text-5xl font-bold uppercase leading-[0.94] tracking-[-0.04em] text-bone sm:text-6xl lg:text-8xl"
            >
              Upload Your Track.
              <br />
              <span className="text-muted">Survive The Crowd.</span>
            </h1>
            <p className="mt-8 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
              <span translate="no" className="font-medium text-bone">
                YourBandSucks
              </span>{" "}
              is the mobile audio arena where independent bands post raw tracks
              and listeners vote with zero mercy. Every like pushes you up the
              Top 10. Every dislike drags you straight to the bottom.
            </p>

            <div className="mt-10 flex flex-wrap items-center gap-4">
              <a
                href="#leaderboard"
                onClick={(event) => {
                  event.preventDefault();
                  onNavigate("leaderboard");
                }}
                className="inline-flex items-center gap-2.5 border border-acid bg-acid px-6 py-3.5 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-obsidian transition-colors duration-150 hover:border-bone hover:bg-bone focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bone focus-visible:ring-offset-2 focus-visible:ring-offset-obsidian"
              >
                <span>View Live Top 10</span>
                <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
              </a>

              <a
                href="#how-it-works"
                onClick={(event) => {
                  event.preventDefault();
                  onNavigate("how-it-works");
                }}
                className="inline-flex items-center gap-2.5 border border-hairline bg-surface px-6 py-3.5 font-mono text-xs font-medium uppercase tracking-[0.14em] text-bone transition-colors duration-150 hover:border-bone/50 hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid focus-visible:ring-offset-2 focus-visible:ring-offset-obsidian"
              >
                <span>How It Works</span>
                <ArrowDown aria-hidden="true" className="h-4 w-4" />
              </a>
            </div>
          </div>

          <div
            aria-hidden="true"
            className="ybs-reveal border border-hairline bg-surface p-6 lg:col-span-4"
          >
            <div className="mb-6 flex items-center justify-between border-b border-hairline pb-3 font-mono text-[11px] uppercase tracking-[0.15em] text-muted">
              <span>Signal Monitor</span>
              <span className="text-acid">Real-Time</span>
            </div>
            <div className="flex h-40 items-end justify-between gap-1.5">
              {WAVEFORM_BARS.map((bar) => {
                const style = {
                  height: `${bar.heightPercent}%`,
                  "--eq-duration": bar.duration,
                  "--eq-delay": bar.delay,
                } as CSSProperties;

                return (
                  <span
                    key={bar.id}
                    style={style}
                    className={`ybs-eq-bar w-full ${
                      bar.id % 5 === 0 ? "bg-acid" : "bg-bone/30"
                    }`}
                  />
                );
              })}
            </div>
            <div className="mt-6 grid grid-cols-2 gap-4 border-t border-hairline pt-4 font-mono text-xs">
              <div>
                <div className="text-[10px] uppercase tracking-[0.15em] text-muted">
                  Ranking Feed
                </div>
                <div className="mt-1 font-semibold tabular-nums text-bone">
                  Top 10 / Bottom 10
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-[0.15em] text-muted">
                  Sync Protocol
                </div>
                <div className="mt-1 font-semibold text-acid">WebSockets</div>
              </div>
            </div>
          </div>
        </div>

        <div className="ybs-reveal flex items-center justify-between border-t border-hairline pt-4 font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
          <span>Scroll or use arrow keys to navigate</span>
          <span>Section 01 / 04</span>
        </div>
      </div>
    </section>
  );
}
