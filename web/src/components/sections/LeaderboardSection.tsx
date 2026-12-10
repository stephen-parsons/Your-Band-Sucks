import type { ReactElement } from "react";
import { Leaderboard } from "@/components/leaderboard/Leaderboard";

export function LeaderboardSection(): ReactElement {
  return (
    <section
      aria-labelledby="leaderboard-heading"
      className="section relative border-t border-hairline bg-obsidian"
    >
      <div className="mx-auto flex min-h-screen max-w-7xl flex-col justify-center px-6 pb-16 pt-24 lg:px-10">
        <Leaderboard />
      </div>
    </section>
  );
}
