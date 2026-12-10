import { Activity, ArrowUpRight, Bell, Smartphone, Tags } from "lucide-react";
import type { ComponentType, ReactElement } from "react";
import type { SectionAnchor } from "@/lib/config";

interface FeatureItem {
  code: string;
  title: string;
  description: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}

const FEATURES: readonly FeatureItem[] = [
  {
    code: "F-01",
    title: "Live Redis Leaderboard",
    description:
      "Sorted-set rankings update atomically on every vote and stream directly over WebSockets.",
    icon: Activity,
  },
  {
    code: "F-02",
    title: "Tag-Driven Discovery",
    description:
      "Filter and surface underground tracks by genre, mood, and instrument tags without algorithmic bloat.",
    icon: Tags,
  },
  {
    code: "F-03",
    title: "Instant Like Alerts",
    description:
      "Artists receive live in-app banners the moment a listener votes up their track.",
    icon: Bell,
  },
  {
    code: "F-04",
    title: "Native Audio Visualizer",
    description:
      "Purpose-built mobile audio engine with real-time waveform visuals and crisp playback controls.",
    icon: Smartphone,
  },
];

interface FeaturesSectionProps {
  onNavigate: (anchor: SectionAnchor) => void;
}

export function FeaturesSection({
  onNavigate,
}: FeaturesSectionProps): ReactElement {
  return (
    <section
      aria-labelledby="features-heading"
      className="section relative border-t border-hairline bg-obsidian"
    >
      <div className="mx-auto flex min-h-screen max-w-7xl flex-col justify-center px-6 py-24 lg:px-10">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="ybs-reveal flex flex-col justify-between lg:col-span-5">
            <div>
              <p className="mb-3 font-mono text-xs uppercase tracking-[0.2em] text-acid">
                03 / The Platform
              </p>
              <h2
                id="features-heading"
                className="font-display text-4xl font-bold uppercase leading-[1.02] tracking-[-0.03em] text-bone sm:text-5xl"
              >
                Built For Honest Feedback.
              </h2>
              <p className="mt-6 text-sm leading-relaxed text-muted sm:text-base">
                No vanity follower counts. No comment-section noise. Just a
                clean audio feed, real-time scoring, and two merciless Top 10
                boards—one for the crowd favorites and one for the tracks nobody
                could finish.
              </p>
            </div>

            <div className="mt-10 border border-hairline bg-surface p-6">
              <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-acid">
                Ready To Post Your Band?
              </div>
              <p className="mt-2 text-sm text-muted">
                Download the{" "}
                <span translate="no" className="text-bone">
                  YourBandSucks
                </span>{" "}
                mobile app to upload tracks and cast votes, or watch the live
                rankings unfold below.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <a
                  href="#leaderboard"
                  onClick={(event) => {
                    event.preventDefault();
                    onNavigate("leaderboard");
                  }}
                  className="inline-flex items-center gap-2 border border-acid bg-acid px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-obsidian transition-colors duration-150 hover:border-bone hover:bg-bone focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bone"
                >
                  <span>Jump To Leaderboard</span>
                  <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </div>

          <div className="grid gap-px bg-hairline sm:grid-cols-2 lg:col-span-7">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <article
                  key={feature.code}
                  className="ybs-reveal flex flex-col justify-between bg-surface p-7 transition-colors duration-200 hover:bg-elevated"
                >
                  <div>
                    <div className="mb-6 flex items-center justify-between">
                      <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
                        {feature.code}
                      </span>
                      <Icon
                        aria-hidden={true}
                        className="h-4 w-4 text-acid"
                      />
                    </div>
                    <h3 className="font-display text-xl font-bold uppercase tracking-[-0.02em] text-bone">
                      {feature.title}
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-muted">
                      {feature.description}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
