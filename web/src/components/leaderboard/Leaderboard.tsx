import { RefreshCw } from "lucide-react";
import { type ReactElement, useState } from "react";
import {
  usePublicLeaderboard,
  type WsConnectionStatus,
} from "@/hooks/usePublicLeaderboard";
import { AnimatedCount } from "./AnimatedCount";
import { Podium } from "./Podium";

const LEADERBOARD_VIEWS = ["Most Liked", "Least Liked"] as const;
type LeaderboardView = (typeof LEADERBOARD_VIEWS)[number];

const STATUS_META: Record<
  WsConnectionStatus,
  { label: string; dotClass: string }
> = {
  live: { label: "Live Stream", dotClass: "bg-positive" },
  connecting: { label: "Connecting…", dotClass: "bg-acid" },
  reconnecting: { label: "Reconnecting…", dotClass: "bg-negative" },
};

const SKELETON_ROWS = [1, 2, 3, 4, 5, 6] as const;

export function Leaderboard(): ReactElement {
  const [activeView, setActiveView] = useState<LeaderboardView>("Most Liked");
  const {
    mostLiked,
    leastLiked,
    isLoading,
    error,
    connectionStatus,
    recentlyUpdatedIds,
    retry,
  } = usePublicLeaderboard();

  const isMostLiked = activeView === "Most Liked";
  const activeSongs = isMostLiked ? mostLiked : leastLiked;
  const statusInfo = STATUS_META[connectionStatus];
  const boardSubtitle = isMostLiked
    ? "The most popular songs on the internet."
    : "The worst songs we\u2019ve ever heard.";

  return (
    <div className="w-full">
      <div className="ybs-reveal mb-8 flex flex-col justify-between gap-6 border-b border-hairline pb-6 md:flex-row md:items-end">
        <div>
          <p className="mb-2 font-mono text-xs uppercase tracking-[0.2em] text-acid">
            04 / Climb The Ladder
          </p>
          <h2
            id="leaderboard-heading"
            className="font-display text-3xl font-bold uppercase tracking-[-0.03em] text-bone sm:text-5xl"
          >
            Live Top 10 Leaderboard
          </h2>
          <p className="mt-2 text-sm text-muted">{boardSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div
            aria-live="polite"
            className="inline-flex items-center gap-2 border border-hairline bg-surface px-3 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-bone"
          >
            <span
              aria-hidden="true"
              className={`h-2 w-2 ${statusInfo.dotClass}`}
            />
            <span>{statusInfo.label}</span>
          </div>

          <div
            role="tablist"
            aria-label="Leaderboard ranking mode"
            className="inline-flex border border-hairline bg-surface p-0.5"
          >
            {LEADERBOARD_VIEWS.map((view) => {
              const selected = activeView === view;
              return (
                <button
                  key={view}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveView(view)}
                  className={`px-4 py-2 font-mono text-xs font-medium uppercase tracking-[0.12em] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid ${
                    selected
                      ? "bg-acid text-obsidian"
                      : "text-muted hover:text-bone"
                  }`}
                >
                  {view}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {isLoading ? (
        <div
          aria-busy="true"
          aria-label="Loading leaderboard…"
          className="space-y-2 border border-hairline bg-surface p-6"
        >
          <p className="mb-4 font-mono text-xs uppercase tracking-[0.15em] text-muted">
            Loading rankings…
          </p>
          {SKELETON_ROWS.map((row) => (
            <div
              key={row}
              className="h-10 w-full animate-pulse bg-elevated"
            />
          ))}
        </div>
      ) : error ? (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-4 border border-negative/50 bg-surface p-6 sm:flex-row sm:items-center"
        >
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.15em] text-negative">
              Leaderboard Unavailable
            </p>
            <p className="mt-1 text-sm text-bone">{error}</p>
          </div>
          <button
            type="button"
            onClick={retry}
            className="inline-flex items-center gap-2 border border-bone/30 bg-elevated px-4 py-2 font-mono text-xs uppercase tracking-[0.12em] text-bone transition-colors duration-150 hover:border-acid hover:text-acid focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid"
          >
            <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Retry</span>
          </button>
        </div>
      ) : activeSongs.length === 0 ? (
        <div className="border border-hairline bg-surface p-10 text-center">
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
            No Tracks Ranked Yet
          </p>
          <p className="mt-2 text-sm text-bone/80">
            Open the mobile app to upload a song and claim the number one spot.
          </p>
        </div>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <Podium songs={activeSongs} />
          </div>

          <div className="overflow-x-auto border border-hairline bg-surface lg:col-span-7">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-hairline bg-elevated font-mono text-[11px] uppercase tracking-[0.15em] text-muted">
                  <th scope="col" className="w-16 px-4 py-3 text-center">
                    Rank
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Artist
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Track
                  </th>
                  <th scope="col" className="w-28 px-4 py-3 text-right">
                    Score
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {activeSongs.slice(0, 10).map((song, index) => {
                  const rank = index + 1;
                  const isUpdated = recentlyUpdatedIds.has(song.id);
                  const isTopThree = rank <= 3;

                  return (
                    <tr
                      key={song.id}
                      className="relative transition-colors duration-150 hover:bg-elevated/80"
                    >
                      <td className="px-4 py-3 text-center font-mono text-xs font-bold tabular-nums">
                        <span
                          className={
                            rank === 1
                              ? "text-acid"
                              : isTopThree
                                ? "text-bone"
                                : "text-muted"
                          }
                        >
                          {String(rank).padStart(2, "0")}
                        </span>
                      </td>
                      <td className="max-w-[160px] truncate px-4 py-3 text-sm font-medium text-bone">
                        {song.user.name}
                      </td>
                      <td className="max-w-[240px] truncate px-4 py-3 text-sm text-muted">
                        {song.title}
                      </td>
                      <td className="relative px-4 py-3 text-right text-sm">
                        {isUpdated ? (
                          <span
                            aria-hidden="true"
                            className="ybs-row-flash pointer-events-none absolute inset-0 bg-acid/20"
                          />
                        ) : null}
                        <AnimatedCount value={song.likeCount} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
