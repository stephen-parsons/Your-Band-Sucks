import useProfileSongs from "@/hooks/use-profile-songs";
import { Posts } from "@/service/posts";
import { UserService } from "@/service/user";
import { bumpAndSortPopular } from "@/util/likeCountList";
import { useCallback } from "react";

interface UseMostPopularSongsArgs {
  enabled: boolean;
  service: UserService;
}

export default function useMostPopularSongs({
  enabled,
  service,
}: UseMostPopularSongsArgs): ReturnType<typeof useProfileSongs> {
  const fetchSongs = useCallback(
    (): Promise<Posts> => service.getMostPopularSongs(),
    [service],
  );

  return useProfileSongs({
    enabled,
    label: "most popular songs",
    fetchSongs,
    patchSongs: bumpAndSortPopular,
  });
}
