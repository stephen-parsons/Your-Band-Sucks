import { usePostContext } from "@/components/PostProvider";
import { Posts } from "@/service/posts";
import { LikeCountUpdatePayload } from "@/util/websocket";
import { useCallback, useEffect, useRef, useState } from "react";

interface UseProfileSongsArgs {
  enabled: boolean;
  label: string;
  fetchSongs: () => Promise<Posts>;
  patchSongs: (songs: Posts, payload: LikeCountUpdatePayload) => Posts | null;
}

interface UseProfileSongsResult {
  songs: Posts | null;
  isLoading: boolean;
  error: Error | null;
  applyLikeCountUpdate: (payload: LikeCountUpdatePayload) => void;
  refetch: () => Promise<void>;
}

/** Loads a profile song list once and refetches it on demand in the background. */
export default function useProfileSongs({
  enabled,
  label,
  fetchSongs,
  patchSongs,
}: UseProfileSongsArgs): UseProfileSongsResult {
  const [songs, setSongs] = useState<Posts | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<Error | null>(null);
  const latestRequestRef = useRef<number>(0);
  const { service: postService } = usePostContext();

  const load = useCallback(
    async (background: boolean): Promise<void> => {
      const requestId = ++latestRequestRef.current;
      const isLatest = (): boolean => requestId === latestRequestRef.current;
      try {
        console.info(`Fetching ${label}...`);
        if (!background) setIsLoading(true);
        // A vote still saving would otherwise be missing from the result.
        await postService.waitForPendingLikes();
        const result = await fetchSongs();
        if (!isLatest()) return;
        setSongs(result);
        setError(null);
      } catch (e) {
        console.error(e);
        if (isLatest()) setError(e as Error);
      } finally {
        if (isLatest()) setIsLoading(false);
      }
    },
    [fetchSongs, label, postService],
  );

  useEffect(() => {
    if (enabled && songs === null && !error) void load(false);
  }, [enabled, songs, error, load]);

  const refetch = useCallback((): Promise<void> => load(true), [load]);

  const applyLikeCountUpdate = useCallback(
    (payload: LikeCountUpdatePayload): void => {
      setSongs((prev) => (prev ? (patchSongs(prev, payload) ?? prev) : prev));
    },
    [patchSongs],
  );

  return { songs, isLoading, error, applyLikeCountUpdate, refetch };
}
