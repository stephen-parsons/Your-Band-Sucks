import { useCallback, useEffect, useRef, useState } from "react";
import { API_URL, LEADERBOARD_LIMIT } from "@/lib/config";
import { patchRankedLikeCountList } from "@/lib/likeCountList";
import {
  isLikeCountUpdateEvent,
  type LeaderboardResponse,
  type LeaderboardSong,
  type LikeCountUpdatePayload,
  toPublicLeaderboardWsUrl,
} from "@/lib/websocket";

export type WsConnectionStatus = "connecting" | "live" | "reconnecting";

export interface UsePublicLeaderboardResult {
  mostLiked: LeaderboardSong[];
  leastLiked: LeaderboardSong[];
  isLoading: boolean;
  error: string | null;
  connectionStatus: WsConnectionStatus;
  recentlyUpdatedIds: ReadonlySet<number>;
  retry: () => void;
}

const RECONNECT_DELAY_MS = 3_000;
const FLASH_DURATION_MS = 1_200;

function toLeaderboardSong(payload: LikeCountUpdatePayload): LeaderboardSong {
  const avatar =
    payload.user.avatar && /^https?:\/\//i.test(payload.user.avatar)
      ? payload.user.avatar
      : null;

  return {
    id: payload.songId,
    title: payload.title,
    likeCount: payload.likeCount,
    user: {
      name: payload.user.name,
      avatar,
    },
  };
}

function applyLikeCountUpdate(
  state: LeaderboardResponse,
  payload: LikeCountUpdatePayload,
): LeaderboardResponse {
  return {
    mostLiked: patchRankedLikeCountList(state.mostLiked, payload, {
      ascending: false,
      limit: LEADERBOARD_LIMIT,
      toItem: toLeaderboardSong,
    }),
    leastLiked: patchRankedLikeCountList(state.leastLiked, payload, {
      ascending: true,
      limit: LEADERBOARD_LIMIT,
      toItem: toLeaderboardSong,
    }),
  };
}

export function usePublicLeaderboard(): UsePublicLeaderboardResult {
  const [boards, setBoards] = useState<LeaderboardResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] =
    useState<WsConnectionStatus>("connecting");
  const [recentlyUpdatedIds, setRecentlyUpdatedIds] = useState<Set<number>>(
    () => new Set(),
  );
  const [fetchVersion, setFetchVersion] = useState<number>(0);

  const flashTimersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(
    new Map(),
  );

  const markRecentlyUpdated = useCallback((songId: number): void => {
    const existingTimer = flashTimersRef.current.get(songId);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }

    setRecentlyUpdatedIds((prev) => {
      const next = new Set(prev);
      next.add(songId);
      return next;
    });

    const timer = setTimeout(() => {
      flashTimersRef.current.delete(songId);
      setRecentlyUpdatedIds((prev) => {
        if (!prev.has(songId)) {
          return prev;
        }
        const next = new Set(prev);
        next.delete(songId);
        return next;
      });
    }, FLASH_DURATION_MS);

    flashTimersRef.current.set(songId, timer);
  }, []);

  useEffect(() => {
    const timers = flashTimersRef.current;
    return () => {
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchInitialBoard(): Promise<void> {
      setIsLoading(true);
      setError(null);
      try {
        const response = await fetch(`${API_URL}/public/leaderboard`, {
          method: "GET",
          headers: { Accept: "application/json" },
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(
            response.status === 403
              ? "Leaderboard access requires a supported desktop browser and allowed origin."
              : `Unable to load leaderboard (HTTP ${response.status}). Try again.`,
          );
        }

        const data = (await response.json()) as LeaderboardResponse;
        setBoards({
          mostLiked: Array.isArray(data.mostLiked) ? data.mostLiked : [],
          leastLiked: Array.isArray(data.leastLiked) ? data.leastLiked : [],
        });
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        const message =
          err instanceof Error
            ? err.message
            : "Could not reach the leaderboard server. Check your connection and retry.";
        setError(message);
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    void fetchInitialBoard();

    return () => {
      controller.abort();
    };
  }, [fetchVersion]);

  useEffect(() => {
    let isActive = true;
    let socket: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = (): void => {
      if (!isActive) {
        return;
      }

      const wsUrl = toPublicLeaderboardWsUrl(API_URL);
      socket = new WebSocket(wsUrl);

      socket.onopen = () => {
        if (!isActive) {
          return;
        }
        setConnectionStatus("live");
      };

      socket.onmessage = (event: MessageEvent<unknown>) => {
        if (!isActive) {
          return;
        }
        try {
          const parsed: unknown = JSON.parse(String(event.data));
          if (!isLikeCountUpdateEvent(parsed)) {
            return;
          }
          setBoards((prev) =>
            prev ? applyLikeCountUpdate(prev, parsed.payload) : prev,
          );
          markRecentlyUpdated(parsed.payload.songId);
        } catch (parseError) {
          console.error("Failed to parse leaderboard WS message:", parseError);
        }
      };

      socket.onclose = () => {
        socket = null;
        if (!isActive) {
          return;
        }
        setConnectionStatus("reconnecting");
        reconnectTimer = setTimeout(connect, RECONNECT_DELAY_MS);
      };

      socket.onerror = () => {
        socket?.close();
      };
    };

    connect();

    return () => {
      isActive = false;
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
      }
      socket?.close();
    };
  }, [markRecentlyUpdated]);

  const retry = useCallback((): void => {
    setFetchVersion((prev) => prev + 1);
  }, []);

  return {
    mostLiked: boards?.mostLiked ?? [],
    leastLiked: boards?.leastLiked ?? [],
    isLoading,
    error,
    connectionStatus,
    recentlyUpdatedIds,
    retry,
  };
}
