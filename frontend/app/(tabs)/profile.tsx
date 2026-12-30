import { ErrorModal } from "@/components/ErrorModal";
import AccountProfile from "@/components/Profile";
import { Loader } from "@/components/ui/Loader";
import { useWebSocketContext } from "@/components/WebSocketProvider";
import { Palette, Spacing } from "@/constants/theme";
import { useErrorRetry } from "@/hooks/use-error-retry";
import useMostPopularSongs from "@/hooks/use-most-popular-songs";
import useRecentlyLikedSongs from "@/hooks/use-recently-liked-songs";
import { UserProfile, UserService } from "@/service/user";
import { bumpLikeCountIfPresent } from "@/util/likeCountList";
import { LikeCountUpdatePayload } from "@/util/websocket";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useAuthContext } from "../auth";

export default function Profile() {
  const { apiClient, isAuthenticated, getIdToken } = useAuthContext();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const { retryCount, onRetry } = useErrorRetry();
  const { subscribeLikeCountUpdate } = useWebSocketContext();
  const router = useRouter();
  const { highlightSongId: highlightSongIdParam } = useLocalSearchParams<{
    highlightSongId?: string | string[];
  }>();
  const highlightSongIdRaw = Array.isArray(highlightSongIdParam)
    ? highlightSongIdParam[0]
    : highlightSongIdParam;
  const highlightSongId = highlightSongIdRaw
    ? Number.parseInt(highlightSongIdRaw, 10)
    : undefined;
  const highlightSongIdValid =
    highlightSongId !== undefined && !Number.isNaN(highlightSongId)
      ? highlightSongId
      : undefined;
  const refreshedForHighlightRef = useRef<number | null>(null);

  const service = useMemo(() => new UserService(apiClient), [apiClient]);

  const popular = useMostPopularSongs({ enabled: !!user, service });
  const liked = useRecentlyLikedSongs({ enabled: !!user, service });

  const { refetch: refetchPopular } = popular;
  const { refetch: refetchLiked } = liked;
  const profileVersionRef = useRef<number>(0);

  const refreshData = useCallback(() => {
    // Discard any background refetch that started before this reset.
    profileVersionRef.current++;
    setUser(null);
  }, []);

  useEffect(() => {
    if (highlightSongIdValid === undefined) {
      refreshedForHighlightRef.current = null;
      return;
    }
    if (refreshedForHighlightRef.current === highlightSongIdValid) {
      return;
    }
    refreshedForHighlightRef.current = highlightSongIdValid;
    refreshData();
  }, [highlightSongIdValid, refreshData]);

  const clearHighlight = useCallback(() => {
    router.setParams({ highlightSongId: "" });
  }, [router]);

  const onLikeCountUpdate = useCallback(
    (payload: LikeCountUpdatePayload) => {
      popular.applyLikeCountUpdate(payload);
      liked.applyLikeCountUpdate(payload);
      setUser((prev) => {
        if (!prev) {
          return prev;
        }
        const nextSongs = bumpLikeCountIfPresent(prev.songs, payload);
        return nextSongs ? { ...prev, songs: nextSongs } : prev;
      });
    },
    [popular.applyLikeCountUpdate, liked.applyLikeCountUpdate],
  );

  useEffect(() => {
    if (!isAuthenticated || !user) {
      return;
    }
    return subscribeLikeCountUpdate(onLikeCountUpdate);
  }, [isAuthenticated, user, subscribeLikeCountUpdate, onLikeCountUpdate]);

  const fetchUser = useCallback(async (): Promise<void> => {
    try {
      console.info("Fetching user profile...");
      setIsLoading(true);
      const result = await service.getUserProfile();
      if (result === null) {
        const idToken = getIdToken();
        if (idToken) {
          const newUser = await service.createNewUser(idToken);
          setUser({ ...newUser, songs: [], tags: [] });
        } else throw new Error("Something went wrong.");
      } else setUser(result);
      setError(null);
      setIsLoading(false);
    } catch (e) {
      setError(e as Error);
      console.error(e);
      setIsLoading(false);
    }
  }, [service, getIdToken]);

  useEffect(() => {
    if (isAuthenticated && user === null && !error) {
      void fetchUser();
    }
  }, [user, isAuthenticated, fetchUser, error]);

  /** Refresh every profile list in place, without the full-screen loader. */
  const refetchLists = useCallback(async (): Promise<void> => {
    if (!isAuthenticated || !user) return;
    void refetchPopular();
    void refetchLiked();

    const version = ++profileVersionRef.current;
    try {
      const result = await service.getUserProfile();
      if (result && version === profileVersionRef.current) setUser(result);
    } catch (e) {
      console.error("Couldn't refresh user profile: ", e);
    }
  }, [isAuthenticated, user, service, refetchPopular, refetchLiked]);

  // Held in a ref so the focus effect only runs when focus actually changes.
  const refetchListsRef = useRef(refetchLists);
  useEffect(() => {
    refetchListsRef.current = refetchLists;
  }, [refetchLists]);

  const hasFocusedRef = useRef<boolean>(false);
  useFocusEffect(
    useCallback(() => {
      // The initial mount already loads everything.
      if (!hasFocusedRef.current) {
        hasFocusedRef.current = true;
        return;
      }
      void refetchListsRef.current();
    }, []),
  );

  return (
    <View style={styles.container}>
      <ErrorModal
        visible={error !== null}
        error={error}
        retryCount={retryCount}
        onRetry={() => onRetry(() => setError(null))}
      />
      {isLoading ? <Loader /> : null}
      {!error && isAuthenticated && user && !isLoading && (
        <AccountProfile
          {...user}
          service={service}
          refreshData={refreshData}
          mostPopularSongs={popular.songs}
          mostPopularLoading={popular.isLoading}
          recentlyLikedSongs={liked.songs}
          recentlyLikedLoading={liked.isLoading}
          highlightSongId={highlightSongIdValid}
          onHighlightConsumed={clearHighlight}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: "100%",
    paddingHorizontal: Spacing.lg,
    backgroundColor: Palette.obsidian,
  },
});
