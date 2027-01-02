import { SortOrder } from "../generated/prisma/internal/prismaNamespace";
import { prisma } from "../prisma";

export const LEADERBOARD_LIMIT = 10;

const songLeaderboardSelect = {
  include: {
    user: { select: { name: true, avatar: true } },
  },
  omit: { userId: true, createdAt: true, updatedAt: true, likeVersion: true },
} as const;

/**
 * Hydrates song+user rows for the given IDs, preserving input order.
 */
export async function hydrateSongsByIds(songIds: number[]) {
  if (songIds.length === 0) {
    return [];
  }
  const songs = await prisma.song.findMany({
    where: { id: { in: songIds } },
    ...songLeaderboardSelect,
  });
  const byId = new Map(songs.map((song) => [song.id, song]));
  return songIds
    .map((id) => byId.get(id))
    .filter((song): song is NonNullable<typeof song> => song !== undefined);
}

async function songLeaderboardOrderBy(orderBy: SortOrder) {
  return prisma.song.findMany({
    ...songLeaderboardSelect,
    orderBy: { likeCount: orderBy },
    take: LEADERBOARD_LIMIT,
  });
}

export async function fetchMostLikedFromDb() {
  return songLeaderboardOrderBy(SortOrder.desc);
}

export async function fetchLeastLikedFromDb() {
  return songLeaderboardOrderBy(SortOrder.asc);
}

/**
 * All song ids, likeCounts, and versions for seeding the Redis leaderboard.
 */
export async function fetchAllSongLikeCounts() {
  return prisma.song.findMany({
    select: { id: true, likeCount: true, likeVersion: true },
  });
}
