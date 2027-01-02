import { randomUUID } from "crypto";
import chalk from "chalk";
import { fetchAllSongLikeCounts } from "../queries/leaderboard";
import {
  LEADERBOARD_DIRTY_KEY,
  LEADERBOARD_SEEDED_KEY,
  LEADERBOARD_SONGS_KEY,
  LEADERBOARD_VERSIONS_KEY,
} from "./keys";
import { client, DEFAULT_EXPIRATION } from "./redis";

const LEADERBOARD_TTL_SECONDS = DEFAULT_EXPIRATION;

const APPLY_SCORE_SCRIPT = `
  if redis.call('EXISTS', KEYS[3]) == 0 then
    return 0
  end
  local current = redis.call('HGET', KEYS[2], ARGV[1])
  if current and tonumber(current) >= tonumber(ARGV[3]) then
    return 1
  end
  redis.call('ZADD', KEYS[1], ARGV[2], ARGV[1])
  redis.call('HSET', KEYS[2], ARGV[1], ARGV[3])
  local ttl = tonumber(ARGV[4])
  if redis.call('TTL', KEYS[1]) < 0 then
    redis.call('EXPIRE', KEYS[1], ttl)
  end
  if redis.call('TTL', KEYS[2]) < 0 then
    redis.call('EXPIRE', KEYS[2], ttl)
  end
  return 2
`;

const SWAP_SEEDED_BOARD_SCRIPT = `
  redis.call('DEL', KEYS[1], KEYS[2])
  if redis.call('EXISTS', KEYS[3]) == 1 then
    redis.call('RENAME', KEYS[3], KEYS[1])
  end
  if redis.call('EXISTS', KEYS[4]) == 1 then
    redis.call('RENAME', KEYS[4], KEYS[2])
  end
  local ttl = tonumber(ARGV[1])
  redis.call('SET', KEYS[5], '1', 'EX', ttl)
  if redis.call('EXISTS', KEYS[1]) == 1 then
    redis.call('EXPIRE', KEYS[1], ttl)
  end
  if redis.call('EXISTS', KEYS[2]) == 1 then
    redis.call('EXPIRE', KEYS[2], ttl)
  end
  redis.call('DEL', KEYS[6])
  return 1
`;

function isRedisReady(): boolean {
  return Boolean(client && client.isOpen && client.isReady);
}

async function markLeaderboardDirty(): Promise<void> {
  try {
    if (!isRedisReady() || !client) {
      return;
    }
    await client.set(LEADERBOARD_DIRTY_KEY, "1");
  } catch (error) {
    console.error("Failed to mark leaderboard dirty:", error);
  }
}

async function isLeaderboardCurrent(): Promise<boolean> {
  if (!isRedisReady() || !client) {
    return false;
  }
  const [seeded, dirty] = await Promise.all([
    client.exists(LEADERBOARD_SEEDED_KEY),
    client.exists(LEADERBOARD_DIRTY_KEY),
  ]);
  return seeded === 1 && dirty === 0;
}

/**
 * Returns the real-time likeCount for a song from the leaderboard ZSET.
 * Soft-fails to null if Redis is down or the member is missing.
 */
export async function zScoreSongLikeCount(
  songId: number,
): Promise<number | null> {
  try {
    if (!isRedisReady() || !client) {
      console.warn(
        `Redis not ready. Skipping ZSCORE for song: ${chalk.cyan(songId)}`,
      );
      return null;
    }
    if (!(await isLeaderboardCurrent())) {
      return null;
    }
    const score = await client.zScore(LEADERBOARD_SONGS_KEY, String(songId));
    return score === null || score === undefined ? null : score;
  } catch (error) {
    console.error(`Failed to ZSCORE song ${songId}:`, error);
    return null;
  }
}

/**
 * Batch-reads real-time likeCounts for many songs via a Redis pipeline.
 * Missing members / Redis failures omit that id from the map.
 */
export async function zScoreSongLikeCounts(
  songIds: number[],
): Promise<Map<number, number>> {
  const scores = new Map<number, number>();
  if (songIds.length === 0) {
    return scores;
  }

  try {
    if (!isRedisReady() || !client) {
      console.warn("Redis not ready. Skipping batch ZSCORE.");
      return scores;
    }
    if (!(await isLeaderboardCurrent())) {
      return scores;
    }

    const results = await Promise.all(
      songIds.map((songId) =>
        client!.zScore(LEADERBOARD_SONGS_KEY, String(songId)),
      ),
    );

    songIds.forEach((songId, index) => {
      const score = results[index];
      if (score !== null && score !== undefined) {
        scores.set(songId, score);
      }
    });
    return scores;
  } catch (error) {
    console.error("Failed to batch ZSCORE songs:", error);
    return scores;
  }
}

/**
 * Sets absolute likeCount score for a song when the board is already seeded
 * and the incoming version is newer than the stored one.
 */
export async function zAddSongScore(
  songId: number,
  likeCount: number,
  likeVersion: number,
): Promise<boolean> {
  try {
    if (!isRedisReady() || !client) {
      console.warn(
        `Redis not ready. Skipping ZADD for song: ${chalk.cyan(songId)}`,
      );
      return false;
    }
    await client.eval(APPLY_SCORE_SCRIPT, {
      keys: [
        LEADERBOARD_SONGS_KEY,
        LEADERBOARD_VERSIONS_KEY,
        LEADERBOARD_SEEDED_KEY,
      ],
      arguments: [
        String(songId),
        String(likeCount),
        String(likeVersion),
        String(LEADERBOARD_TTL_SECONDS),
      ],
    });
    return true;
  } catch (error) {
    console.error(`Failed to ZADD song ${songId}:`, error);
    await markLeaderboardDirty();
    return false;
  }
}

async function readRankedSongIds(
  n: number,
  reverse: boolean,
): Promise<number[] | null> {
  try {
    if (!isRedisReady() || !client) {
      return null;
    }
    if (!(await isLeaderboardCurrent())) {
      return null;
    }
    const members = reverse
      ? await client.zRange(LEADERBOARD_SONGS_KEY, 0, n - 1, { REV: true })
      : await client.zRange(LEADERBOARD_SONGS_KEY, 0, n - 1);
    return members.map((id) => Number(id));
  } catch (error) {
    console.error("Failed to read songs from ZSET:", error);
    return null;
  }
}

/**
 * Returns song IDs ranked highest by likeCount (most liked first).
 */
export async function zTopSongs(n: number): Promise<number[] | null> {
  return readRankedSongIds(n, true);
}

/**
 * Returns song IDs ranked lowest by likeCount (least liked first).
 */
export async function zBottomSongs(n: number): Promise<number[] | null> {
  return readRankedSongIds(n, false);
}

async function rebuildLeaderboard(): Promise<boolean> {
  if (!isRedisReady() || !client) {
    return false;
  }

  const songs = await fetchAllSongLikeCounts();
  const rebuildId = randomUUID();
  const tempSongsKey = `${LEADERBOARD_SONGS_KEY}:tmp:${rebuildId}`;
  const tempVersionsKey = `${LEADERBOARD_VERSIONS_KEY}:tmp:${rebuildId}`;

  try {
    if (songs.length > 0) {
      await client.zAdd(
        tempSongsKey,
        songs.map((song) => ({
          score: song.likeCount,
          value: String(song.id),
        })),
      );
      await client.hSet(
        tempVersionsKey,
        Object.fromEntries(
          songs.map((song) => [String(song.id), String(song.likeVersion)]),
        ),
      );
      await Promise.all([
        client.expire(tempSongsKey, 60),
        client.expire(tempVersionsKey, 60),
      ]);
    }

    await client.eval(SWAP_SEEDED_BOARD_SCRIPT, {
      keys: [
        LEADERBOARD_SONGS_KEY,
        LEADERBOARD_VERSIONS_KEY,
        tempSongsKey,
        tempVersionsKey,
        LEADERBOARD_SEEDED_KEY,
        LEADERBOARD_DIRTY_KEY,
      ],
      arguments: [String(LEADERBOARD_TTL_SECONDS)],
    });
    console.info("✅", `Seeded leaderboard ZSET with ${songs.length} songs`);
    return true;
  } catch (error) {
    console.error("Failed to rebuild leaderboard ZSET:", error);
    try {
      await client.del([tempSongsKey, tempVersionsKey]);
    } catch (cleanupError) {
      console.error("Failed to clean up leaderboard rebuild keys:", cleanupError);
    }
    return false;
  }
}

/**
 * Seeds or rebuilds the leaderboard from Postgres when it is missing, expired,
 * or marked dirty. Soft-fails if Redis is down.
 */
export async function ensureLeaderboardSeeded(): Promise<boolean> {
  try {
    if (!isRedisReady() || !client) {
      return false;
    }
    if (await isLeaderboardCurrent()) {
      return true;
    }
    return rebuildLeaderboard();
  } catch (error) {
    console.error("Failed to seed leaderboard ZSET:", error);
    return false;
  }
}
