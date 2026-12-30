import { useAuthContext } from "@/app/auth";
import { Like, Posts, PostService } from "@/service/posts";
import {
    createContext,
    PropsWithChildren,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import AudioProvider from "../audio/AudioManager";

export type RefreshFeedResult =
  | { status: "refreshed"; posts: Posts }
  | { status: "failed" }
  | { status: "skipped" };

interface IPostContext {
  posts: Posts | null;
  isLoading: boolean;
  isRefreshing: boolean;
  error: Error | null;
  service: PostService;
  retry: () => void;
  refresh: () => Promise<RefreshFeedResult>;
}

const PostContext = createContext<IPostContext>({
  posts: null,
  isLoading: false,
  isRefreshing: false,
  error: null,
  service: new PostService(fetch),
  retry: () => {
    return;
  },
  refresh: async (): Promise<RefreshFeedResult> => ({ status: "skipped" }),
});

export function PostContextProvider({ children }: PropsWithChildren) {
  const { isAuthenticated, apiClient } = useAuthContext();
  const [posts, setPosts] = useState<IPostContext["posts"]>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<Error | null>(null);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const isFetchingRef = useRef<boolean>(false);

  /**
   * Update the like status in the ui.
   * This prevents having to re-fetch posts when like status changes.
   */
  const updateLikeStatus = useCallback((id: number, status: Like): void => {
    setPosts((currentPosts) => {
      if (!currentPosts?.some((post) => post.id === id)) return currentPosts;
      return currentPosts.map((post) =>
        post.id === id ? { ...post, like: status } : post,
      );
    });
  }, []);

  const service = useMemo(
    () => new PostService(apiClient, updateLikeStatus),
    [apiClient, updateLikeStatus],
  );

  const fetchFeed = useCallback(async (): Promise<void> => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    try {
      console.info("Fetching posts...");
      setIsLoading(true);
      const result = await service.getPosts();
      setPosts(result);
      setError(null);
      setIsLoading(false);
    } catch (e) {
      setError(e as Error);
      console.error(e);
      setIsLoading(false);
    } finally {
      isFetchingRef.current = false;
    }
  }, [service]);

  /**
   * Fetch a fresh feed. Failures keep the current posts and leave `error`
   * unset, since `error` replaces the whole feed screen.
   */
  const refresh = useCallback(async (): Promise<RefreshFeedResult> => {
    if (isFetchingRef.current) return { status: "skipped" };
    isFetchingRef.current = true;
    setIsRefreshing(true);
    try {
      await service.waitForPendingLikes();
      const result = await service.getPosts();
      setPosts(result);
      return { status: "refreshed", posts: result };
    } catch (e) {
      console.error("Couldn't refresh posts: ", e);
      return { status: "failed" };
    } finally {
      isFetchingRef.current = false;
      setIsRefreshing(false);
    }
  }, [service]);

  const retry = useCallback((): void => {
    setError(null);
  }, []);

  useEffect(() => {
    if (isAuthenticated && posts === null && !error) {
      void fetchFeed();
    }
  }, [posts, isAuthenticated, fetchFeed, error]);

  useEffect(() => {
    //pre-load audio buffers in order
    try {
      if (posts) {
        posts?.forEach(async (post) => {
          if (!AudioProvider.hasAudioBuffer(post.id)) {
            await AudioProvider.preloadAudioBuffer(post.id, post.url);
          }
        });
      }
    } catch (e: any) {
      console.error("Couldn't pre-load audio buffers: ", e.message);
    }
  }, [posts]);

  return (
    <PostContext.Provider
      value={{ posts, isLoading, isRefreshing, error, service, retry, refresh }}
    >
      {children}
    </PostContext.Provider>
  );
}

export const usePostContext = (): IPostContext => {
  const context = useContext(PostContext);

  if (!context) {
    throw new Error("usePostContext must be used within PostContextProvider");
  }

  return context;
};
