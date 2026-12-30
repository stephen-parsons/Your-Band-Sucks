import useProfileSongs from "@/hooks/use-profile-songs";
import { Posts } from "@/service/posts";
import { UserService } from "@/service/user";
import { bumpLikeCountIfPresent } from "@/util/likeCountList";
import { useCallback } from "react";

interface UseRecentlyLikedSongsArgs {
  enabled: boolean;
  service: UserService;
}

export default function useRecentlyLikedSongs({
  enabled,
  service,
}: UseRecentlyLikedSongsArgs): ReturnType<typeof useProfileSongs> {
  const fetchSongs = useCallback(
    (): Promise<Posts> => service.getRecentlyLikedSongs(),
    [service],
  );

  return useProfileSongs({
    enabled,
    label: "recently liked songs",
    fetchSongs,
    patchSongs: bumpLikeCountIfPresent,
  });
}
