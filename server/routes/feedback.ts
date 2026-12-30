import express, { Response } from "express";
import { AuthenticatedRequest } from "..";
import {
  countRemainingFeedback,
  createFeedback,
  findSongOwnerId,
  listFeedback,
} from "../queries/feedback";
import { moduleLogger } from "../util/logger";
import { FEEDBACK_LIMITS, sanitizeFeedback } from "../util/sanitizeFeedback";

const MAX_INT4 = 2147483647;
const OWNER_ERROR = "You can't leave feedback on your own post.";
const LIMIT_ERROR = `You can leave up to ${FEEDBACK_LIMITS.maxPerUserPerSong} pieces of feedback per post.`;

const feedbackLogger = moduleLogger("feedback", { devOnly: false });

// Mounted behind cognitoAuthorizer in routes/posts.ts.
const router = express.Router({ mergeParams: true });

function parseId(value: unknown): number | null {
  if (typeof value !== "string" || !/^[1-9]\d{0,9}$/.test(value)) return null;
  const id = Number(value);
  return id <= MAX_INT4 ? id : null;
}

function readBody(payload: unknown): unknown {
  if (typeof payload !== "object" || payload === null) return undefined;
  return (payload as { body?: unknown }).body;
}

router.get("/", async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.userId!;
  const songId = parseId(req.params.songId);
  if (songId === null) {
    return res.status(400).json({ error: "Invalid song id" });
  }
  const rawCursor: unknown = req.query.cursor;
  const cursor = rawCursor === undefined ? undefined : parseId(rawCursor);
  if (cursor === null) {
    return res.status(400).json({ error: "Invalid cursor" });
  }

  try {
    const ownerId = await findSongOwnerId(songId);
    if (ownerId === null) {
      return res.status(404).json({ error: "Song not found" });
    }
    const canLeaveFeedback = ownerId !== userId;
    const [page, remaining] = await Promise.all([
      listFeedback(songId, cursor),
      canLeaveFeedback ? countRemainingFeedback(userId, songId) : 0,
    ]);
    res
      .set("Cache-Control", "no-store")
      .status(200)
      .json({
        ...page,
        canLeaveFeedback,
        remaining,
        limit: FEEDBACK_LIMITS.maxPerUserPerSong,
      });
  } catch (error) {
    feedbackLogger.error("Failed to fetch feedback", { songId, error });
    res.status(500).json({ error: "Failed to fetch feedback" });
  }
});

router.post("/", async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.userId!;
  const songId = parseId(req.params.songId);
  if (songId === null) {
    return res.status(400).json({ error: "Invalid song id" });
  }
  const sanitized = sanitizeFeedback(readBody(req.body));
  if (!sanitized.ok) {
    return res.status(400).json({ error: sanitized.error });
  }

  try {
    const result = await createFeedback(userId, songId, sanitized.value);
    switch (result.status) {
      case "not_found":
        return res.status(404).json({ error: "Song not found" });
      case "forbidden":
        return res.status(403).json({ error: OWNER_ERROR });
      case "limit_reached":
        return res.status(409).json({ error: LIMIT_ERROR });
      case "created":
        return res
          .status(201)
          .json({ feedback: result.feedback, remaining: result.remaining });
    }
  } catch (error) {
    feedbackLogger.error("Failed to create feedback", { songId, error });
    res.status(500).json({ error: "Failed to create feedback" });
  }
});

export default router;
