import { BUCKETS, createPresignedUrlWithClientGET } from "../service/S3Service";
import { moduleLogger } from "../util/logger";
import { LikeCountUpdatePayload, SongLikedNotificationPayload } from "./events";
import {
  broadcastToAll,
  broadcastToPublicLeaderboard,
  getPublicLeaderboardClientCount,
  sendToUser,
} from "./hub";

const publishLogger = moduleLogger("websocket/publish", { devOnly: false });

async function resolvePublicPayload(
  payload: LikeCountUpdatePayload,
): Promise<LikeCountUpdatePayload> {
  if (!payload.user.avatar || !BUCKETS.images) {
    return {
      ...payload,
      user: { ...payload.user, avatar: null },
    };
  }
  try {
    const signedUrl = await createPresignedUrlWithClientGET({
      bucket: BUCKETS.images,
      key: payload.user.avatar,
    });
    return {
      ...payload,
      user: { ...payload.user, avatar: signedUrl },
    };
  } catch (error) {
    publishLogger.warn("Failed to presign avatar for public WS event:", error);
    return {
      ...payload,
      user: { ...payload.user, avatar: null },
    };
  }
}

export function broadcastLikeCountUpdate(
  payload: LikeCountUpdatePayload,
): void {
  broadcastToAll({
    type: "likeCountUpdate",
    payload,
  });

  if (getPublicLeaderboardClientCount() === 0) {
    return;
  }

  void resolvePublicPayload(payload).then((publicPayload) => {
    broadcastToPublicLeaderboard({
      type: "likeCountUpdate",
      payload: publicPayload,
    });
  });
}

export function notifySongLiked(
  userId: number,
  payload: SongLikedNotificationPayload,
): void {
  sendToUser(userId, {
    type: "notification:song_liked",
    payload,
  });
}
