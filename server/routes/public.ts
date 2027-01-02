import express, { type Request, type Response } from "express";
import { requireDesktopWebClient } from "../middleware/webAccess";
import {
  fetchLeastLikedFromDb,
  fetchMostLikedFromDb,
  hydrateSongsByIds,
  LEADERBOARD_LIMIT,
} from "../queries/leaderboard";
import {
  ensureLeaderboardSeeded,
  zBottomSongs,
  zTopSongs,
} from "../redis/leaderboard";
import { BUCKETS, createPresignedUrlWithClientGET } from "../service/S3Service";
import { moduleLogger } from "../util/logger";

const publicLogger = moduleLogger("routes/public", { devOnly: false });

const router = express.Router();

router.use(requireDesktopWebClient);

interface LeaderboardSongRow {
  id: number;
  title: string;
  description: string;
  key: string;
  likeCount: number;
  user: {
    name: string;
    avatar: string | null;
  };
}

interface PublicLeaderboardSong {
  id: number;
  title: string;
  likeCount: number;
  user: {
    name: string;
    avatar: string | null;
  };
}

async function resolveAvatarUrl(avatarKey: string): Promise<string | null> {
  if (!BUCKETS.images) {
    return null;
  }
  try {
    return await createPresignedUrlWithClientGET({
      bucket: BUCKETS.images,
      key: avatarKey,
    });
  } catch (error) {
    publicLogger.warn("Failed to presign avatar key:", avatarKey, error);
    return null;
  }
}

async function serializePublicLeaderboard(
  mostLiked: LeaderboardSongRow[],
  leastLiked: LeaderboardSongRow[],
): Promise<{
  mostLiked: PublicLeaderboardSong[];
  leastLiked: PublicLeaderboardSong[];
}> {
  const uniqueKeys = new Set<string>();
  for (const song of [...mostLiked, ...leastLiked]) {
    if (song.user.avatar) {
      uniqueKeys.add(song.user.avatar);
    }
  }

  const resolvedEntries = await Promise.all(
    Array.from(uniqueKeys).map(async (key): Promise<[string, string | null]> => [
      key,
      await resolveAvatarUrl(key),
    ]),
  );
  const avatarUrlByKey = new Map<string, string | null>(resolvedEntries);

  const toPublicSong = (song: LeaderboardSongRow): PublicLeaderboardSong => ({
    id: song.id,
    title: song.title,
    likeCount: song.likeCount,
    user: {
      name: song.user.name,
      avatar: song.user.avatar
        ? (avatarUrlByKey.get(song.user.avatar) ?? null)
        : null,
    },
  });

  return {
    mostLiked: mostLiked.map(toPublicSong),
    leastLiked: leastLiked.map(toPublicSong),
  };
}

router.get("/leaderboard", async (_req: Request, res: Response) => {
  try {
    const seeded = await ensureLeaderboardSeeded();
    const [topIds, bottomIds] = seeded
      ? await Promise.all([
          zTopSongs(LEADERBOARD_LIMIT),
          zBottomSongs(LEADERBOARD_LIMIT),
        ])
      : [null, null];

    const [mostLiked, leastLiked] = await Promise.all([
      topIds !== null ? hydrateSongsByIds(topIds) : fetchMostLikedFromDb(),
      bottomIds !== null
        ? hydrateSongsByIds(bottomIds)
        : fetchLeastLikedFromDb(),
    ]);

    const payload = await serializePublicLeaderboard(mostLiked, leastLiked);
    res.status(200).json(payload);
  } catch (error) {
    publicLogger.error("Failed to fetch public leaderboard:", error);
    res.status(500).json({ error: "Failed to fetch leaderboard" });
  }
});

export default router;
