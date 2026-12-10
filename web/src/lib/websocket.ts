export interface LikeCountUpdatePayload {
  songId: number;
  likeCount: number;
  title: string;
  user: {
    name: string;
    avatar: string | null;
  };
}

export interface LeaderboardSong {
  id: number;
  title: string;
  likeCount: number;
  user: {
    name: string;
    avatar: string | null;
  };
}

export interface LeaderboardResponse {
  mostLiked: LeaderboardSong[];
  leastLiked: LeaderboardSong[];
}

export type WsServerEvent = {
  type: "likeCountUpdate";
  payload: LikeCountUpdatePayload;
};

export function isLikeCountUpdateEvent(value: unknown): value is WsServerEvent {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  if (candidate.type !== "likeCountUpdate") {
    return false;
  }
  if (typeof candidate.payload !== "object" || candidate.payload === null) {
    return false;
  }
  const payload = candidate.payload as Record<string, unknown>;
  return (
    typeof payload.songId === "number" &&
    typeof payload.likeCount === "number" &&
    typeof payload.title === "string" &&
    typeof payload.user === "object" &&
    payload.user !== null
  );
}

export function toPublicLeaderboardWsUrl(apiUrl: string): string {
  const trimmed = apiUrl.replace(/\/$/, "");
  if (trimmed.startsWith("https://")) {
    return `${trimmed.replace(/^https/, "wss")}/ws/leaderboard`;
  }
  if (trimmed.startsWith("http://")) {
    return `${trimmed.replace(/^http/, "ws")}/ws/leaderboard`;
  }
  return `ws://${trimmed}/ws/leaderboard`;
}
