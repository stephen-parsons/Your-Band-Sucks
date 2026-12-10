import { type ReactElement, useEffect, useState } from "react";
import type { LeaderboardSong } from "@/lib/websocket";
import { AnimatedCount } from "./AnimatedCount";

interface PodiumProps {
  songs: LeaderboardSong[];
}

interface PodiumBlockProps {
  song: LeaderboardSong;
  rank: 1 | 2 | 3;
  heightClass: string;
  accentClass: string;
}

function PodiumAvatar({
  name,
  avatar,
}: {
  name: string;
  avatar: string | null;
}): ReactElement {
  const [failed, setFailed] = useState<boolean>(false);

  useEffect(() => {
    setFailed(false);
  }, [avatar]);

  const initial = (name.trim()[0] ?? "?").toUpperCase();
  const hasValidUrl = Boolean(avatar && /^https?:\/\//i.test(avatar) && !failed);

  if (hasValidUrl && avatar) {
    return (
      <img
        src={avatar}
        alt={`${name} avatar`}
        width={48}
        height={48}
        loading="lazy"
        onError={() => setFailed(true)}
        className="h-12 w-12 border border-hairline bg-obsidian object-cover"
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className="grid h-12 w-12 place-items-center border border-bone/25 bg-elevated font-mono text-sm font-bold text-acid"
    >
      {initial}
    </div>
  );
}

function PodiumBlock({
  song,
  rank,
  heightClass,
  accentClass,
}: PodiumBlockProps): ReactElement {
  const firstName = song.user.name.split(" ")[0] ?? song.user.name;

  return (
    <div className="flex flex-1 flex-col items-center">
      <div className="mb-3 flex flex-col items-center">
        <PodiumAvatar name={song.user.name} avatar={song.user.avatar} />
      </div>

      <div
        className={`relative flex w-full flex-col items-center justify-between border bg-surface px-3 py-3 text-center transition-transform duration-300 ${heightClass} ${accentClass}`}
      >
        <span className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-muted">
          #{String(rank).padStart(2, "0")}
        </span>

        <div className="w-full min-w-0">
          <div className="truncate font-display text-sm font-bold text-bone">
            {firstName}
          </div>
          <div className="truncate font-mono text-[11px] text-muted">
            {song.title}
          </div>
        </div>

        <AnimatedCount value={song.likeCount} className="text-sm" />
      </div>
    </div>
  );
}

export function Podium({ songs }: PodiumProps): ReactElement | null {
  const first = songs[0];
  const second = songs[1];
  const third = songs[2];

  if (!first) {
    return null;
  }

  return (
    <div
      aria-label="Top three songs podium"
      className="mb-6 flex items-end justify-center gap-3 sm:gap-4"
    >
      {second ? (
        <PodiumBlock
          song={second}
          rank={2}
          heightClass="h-28"
          accentClass="border-hairline"
        />
      ) : (
        <div className="flex-1" />
      )}

      <PodiumBlock
        song={first}
        rank={1}
        heightClass="h-36"
        accentClass="border-acid/80 bg-elevated"
      />

      {third ? (
        <PodiumBlock
          song={third}
          rank={3}
          heightClass="h-24"
          accentClass="border-hairline"
        />
      ) : (
        <div className="flex-1" />
      )}
    </div>
  );
}
