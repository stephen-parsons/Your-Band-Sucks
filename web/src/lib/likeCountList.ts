import type { LikeCountUpdatePayload } from "./websocket";

export interface LikeCountable {
  id: number;
  title: string;
  likeCount: number;
}

export interface PatchRankedOptions<T extends LikeCountable> {
  ascending: boolean;
  limit: number;
  toItem: (payload: LikeCountUpdatePayload) => T;
}

/**
 * Leaderboard-style patch mirroring `frontend/util/likeCountList.ts`:
 * a song may enter, move within, or drop off the top-N board; re-sorts and slices.
 */
export function patchRankedLikeCountList<T extends LikeCountable>(
  list: T[],
  payload: LikeCountUpdatePayload,
  options: PatchRankedOptions<T>,
): T[] {
  const { ascending, limit, toItem } = options;
  const without = list.filter((item) => item.id !== payload.songId);
  const existing = list.find((item) => item.id === payload.songId);
  const merged: T = existing
    ? { ...existing, likeCount: payload.likeCount, title: payload.title }
    : toItem(payload);

  const edge = without[without.length - 1];
  const shouldInclude =
    existing !== undefined ||
    without.length < limit ||
    (ascending
      ? payload.likeCount <= (edge?.likeCount ?? Infinity)
      : payload.likeCount >= (edge?.likeCount ?? -Infinity));

  if (!shouldInclude) {
    return without.slice(0, limit);
  }

  return [...without, merged]
    .sort((a, b) =>
      ascending ? a.likeCount - b.likeCount : b.likeCount - a.likeCount,
    )
    .slice(0, limit);
}
