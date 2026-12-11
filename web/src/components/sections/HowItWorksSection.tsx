import { Disc3, Flame, Upload } from "lucide-react";
import type { ComponentType, ReactElement } from "react";

interface StepItem {
  number: string;
  title: string;
  summary: string;
  detail: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}

const STEPS: readonly StepItem[] = [
  {
    number: "01",
    title: "Upload Your Track",
    summary:
      "Pick an audio file, add genre tags, and publish straight from the mobile app.",
    detail:
      "Tracks upload directly to high-speed storage with instant feed eligibility—no label gatekeepers, no playlist paywalls.",
    icon: Upload,
  },
  {
    number: "02",
    title: "Swipe & Judge",
    summary:
      "Listeners stream back-to-back tracks in the feed and cast a clean like or dislike.",
    detail:
      "One vote per listener per track. Change your mind anytime and watch the score swing immediately.",
    icon: Disc3,
  },
  {
    number: "03",
    title: "Climb The Ladder",
    summary:
      "Scores recalculate in Redis and broadcast to every connected device in milliseconds.",
    detail:
      "Top tracks earn the podium on the Most Liked board. The worst offenders get immortalized under Least Liked.",
    icon: Flame,
  },
];

export function HowItWorksSection(): ReactElement {
  return (
    <section
      aria-labelledby="how-it-works-heading"
      className="section relative border-t border-hairline bg-obsidian"
    >
      <div className="mx-auto flex min-h-screen max-w-7xl flex-col justify-center px-6 py-24 lg:px-10">
        <div className="sb-reveal mb-14 flex flex-col justify-between gap-6 border-b border-hairline pb-8 md:flex-row md:items-end">
          <div>
            <p className="mb-3 font-mono text-xs uppercase tracking-[0.2em] text-acid">
              02 / How It Works
            </p>
            <h2
              id="how-it-works-heading"
              className="font-display text-4xl font-bold uppercase tracking-[-0.03em] text-bone sm:text-5xl lg:text-6xl"
            >
              Three Steps. Zero Fluff.
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-muted">
            Built for fast audio discovery on iOS and Android, paired with a
            public live scoreboard you can watch from the desktop.
          </p>
        </div>

        <ol className="grid gap-px bg-hairline md:grid-cols-3">
          {STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <li
                key={step.number}
                className="sb-reveal group flex flex-col justify-between bg-surface p-8 transition-colors duration-200 hover:bg-elevated"
              >
                <div>
                  <div className="mb-8 flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold tracking-[0.16em] text-acid">
                      STEP {step.number}
                    </span>
                    <span className="grid h-10 w-10 place-items-center border border-hairline bg-obsidian text-bone transition-colors duration-200 group-hover:border-acid group-hover:text-acid">
                      <Icon aria-hidden={true} className="h-4 w-4" />
                    </span>
                  </div>

                  <h3 className="font-display text-2xl font-bold uppercase tracking-[-0.02em] text-bone">
                    {step.title}
                  </h3>
                  <p className="mt-4 text-sm font-medium leading-relaxed text-bone/90">
                    {step.summary}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-muted">
                    {step.detail}
                  </p>
                </div>

                <div className="mt-10 border-t border-hairline pt-4 font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
                  Mobile App Workflow
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
