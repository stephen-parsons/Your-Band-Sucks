// server/routes/posts.ts

import express from "express";
import { AuthenticatedRequest } from "..";
import { cognitoAuthorizer } from "../authorizer";
import {
    fetchLeastLikedFromDb,
    fetchMostLikedFromDb,
    hydrateSongsByIds,
    LEADERBOARD_LIMIT,
} from "../queries/leaderboard";
import {
    createSong,
    FeedSongResult,
    findLikeByUserAndSong,
    getRecommendedFeed,
    updateSongLikeCount,
    upsertLikeDislike,
} from "../queries/posts";
import {
    userLikedSongsCacheKey,
    userPopularSongsCacheKey,
    userRecentUploadsCacheKey,
} from "../redis/keys";
import {
    ensureLeaderboardSeeded,
    zAddSongScore,
    zBottomSongs,
    zTopSongs,
} from "../redis/leaderboard";
import { delCacheItem } from "../redis/redis";
import { serializePosts } from "../serializers/posts";
import { BUCKETS, createPresignedUrlWithClientPUT } from "../service/S3Service";
import { assertSafeFilename, UnsafeFilenameError } from "../util/filename";
import { moduleLogger } from "../util/logger";
import {
    broadcastLikeCountUpdate,
    notifySongLiked,
} from "../websocket/publish";
import feedbackRouter from "./feedback";

const DEFAULT_POST_LIMIT = 15;

const postsLogger = moduleLogger("posts", { devOnly: false });

const router = express.Router();

router.use(cognitoAuthorizer);

// The feed is intentionally uncached so every request reflects the database.
router.get("/", async (req: AuthenticatedRequest, res) => {
  try {
    const posts = await getRecommendedFeed(req.userId!, DEFAULT_POST_LIMIT);
    const serializedPosts = await serializePosts<FeedSongResult>(posts);
    res.set("Cache-Control", "no-store").status(200).json(serializedPosts);
  } catch (error) {
    postsLogger.error(error);
    res.status(500).json({ error: "Failed to fetch posts" });
  }
});

router.post("/new", async (req: AuthenticatedRequest, res) => {
  const userId = req.userId!;
  try {
    const {
      description,
      title,
      key,
      tags: rawTags,
    }: {
      description: string;
      title: string;
      key: string;
      tags: string[];
    } = req.body;
    const newSong = await createSong({
      description,
      title,
      userId,
      key,
      tags: rawTags,
    });
    await zAddSongScore(newSong.id, newSong.likeCount);
    // Profile tables that include the uploader's songs must refresh.
    await delCacheItem(userRecentUploadsCacheKey(userId));
    await delCacheItem(userPopularSongsCacheKey(userId));
    res.status(200).json(newSong);
  } catch (e) {
    postsLogger.error(e);
    res.status(500).json({ error: "Failed to create new song" });
  }
});

/**
 * Generates a pre-signed url for uploading an audio file.
 * S3 object keys use `{cognitoId}/{filename}`.
 */
router.post("/pre-signed-url", async (req: AuthenticatedRequest, res) => {
  const cognitoId = req.cognitoId;
  try {
    const {
      filename,
      contentType,
    }: {
      filename: string;
      contentType: string;
    } = req.body;
    assertSafeFilename(filename);
    const key = `${cognitoId}/${filename}`;
    const bucket = BUCKETS.audioFiles;
    const url = await createPresignedUrlWithClientPUT({
      bucket,
      key,
      contentType,
    });
    res.status(200).json({ objectKey: key, url });
  } catch (e) {
    postsLogger.error(e);
    if (e instanceof UnsafeFilenameError) {
      return res.status(400).json({ error: e.message });
    }
    res.status(500).json({ error: "Failed to get pre-signed-url" });
  }
});

router.post("/like", async (req: AuthenticatedRequest, res) => {
  const userId = req.userId!;
  try {
    const {
      liked,
      songId,
    }: {
      songId: number;
      liked: boolean;
    } = req.body;
    if (typeof liked !== "boolean") {
      return res.status(400).json({ error: "liked must be a boolean" });
    }
    if (typeof songId !== "number") {
      return res.status(400).json({ error: "songId must be a number" });
    }
    const type = liked ? "LIKE" : "DISLIKE";
    const likeResult = await findLikeByUserAndSong(userId, songId);
    if (likeResult?.type.toUpperCase() === type) {
      throw new Error(`Song already liked: ${liked} by user: ${userId}`);
    }
    const update = await upsertLikeDislike(userId, songId, type);

    if (!update.updatedAt) {
      throw new Error("UpdatedAt is null, this should never happen");
    }

    const incrementAmount =
      update.createdAt.getTime() === update.updatedAt.getTime() ? 1 : 2;

    const song = await updateSongLikeCount(songId, liked, incrementAmount);

    // Any vote can reorder the author's popular songs. The voter's liked songs
    // only change on a like, or when a previous like becomes a dislike.
    const likedSongsChanged = liked || likeResult?.type === "LIKE";
    await Promise.all([
      zAddSongScore(song.id, song.likeCount),
      delCacheItem(userPopularSongsCacheKey(song.userId)),
      likedSongsChanged
        ? delCacheItem(userLikedSongsCacheKey(userId))
        : Promise.resolve(false),
    ]);

    broadcastLikeCountUpdate({
      songId: song.id,
      likeCount: song.likeCount,
      title: song.title,
      user: song.user,
    });

    if (liked && song.userId !== userId) {
      notifySongLiked(song.userId, {
        songId: song.id,
        title: song.title,
        message: `Someone liked "${song.title}"!`,
      });
    }

    res.status(200).json({ likeCount: song.likeCount });
  } catch (e) {
    postsLogger.error(e);
    res.status(500).json({ error: "Failed to process like" });
  }
});

router.get("/most-liked", async (_req, res) => {
  try {
    await ensureLeaderboardSeeded();
    const songIds = await zTopSongs(LEADERBOARD_LIMIT);
    const posts =
      songIds !== null
        ? await hydrateSongsByIds(songIds)
        : await fetchMostLikedFromDb();
    res.status(200).json(posts);
  } catch (error) {
    postsLogger.error(error);
    res.status(500).json({ error: "Failed to fetch most-liked" });
  }
});

router.get("/least-liked", async (_req, res) => {
  try {
    await ensureLeaderboardSeeded();
    const songIds = await zBottomSongs(LEADERBOARD_LIMIT);
    const posts =
      songIds !== null
        ? await hydrateSongsByIds(songIds)
        : await fetchLeastLikedFromDb();
    res.status(200).json(posts);
  } catch (error) {
    postsLogger.error(error);
    res.status(500).json({ error: "Failed to fetch least-liked" });
  }
});

router.use("/:songId/feedback", feedbackRouter);

export default router;
