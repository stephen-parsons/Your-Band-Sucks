import { Palette, Spacing } from "@/constants/theme";
import { Post } from "@/service/posts";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { memo, ReactElement, useCallback, useState } from "react";
import { Pressable, StyleSheet, Vibration, View } from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { usePostContext } from "../PostProvider";
import { ThemedText } from "../themed-text";
import {
  useVotePromptScale,
  VotePromptHighlight,
} from "./VotePromptHighlight";

interface LikeBarProps {
  like: Post["like"];
  songId: Post["id"];
  promptIntensity?: SharedValue<number>;
  /** Called on the first vote, before the server responds. */
  onVote?: () => void;
}

interface LikeButtonProps {
  songId: Post["id"];
  //like or dislike button
  variant: Post["like"];
  likedSharedValue: SharedValue<number>;
  //whether ot not the user ahs already voted on this song
  voted: LikeBarProps["like"];
  setVoted: (like: LikeBarProps["like"]) => void;
}

function LikeButtonComponent({
  songId,
  variant,
  likedSharedValue,
  voted,
  setVoted,
}: LikeButtonProps) {
  const { service } = usePostContext();

  const outlineStyle = useAnimatedStyle(() => {
    const value = !voted
      ? 0
      : variant === "like"
        ? likedSharedValue.get()
        : 1 - likedSharedValue.get();
    return {
      transform: [
        {
          scale: interpolate(value, [0, 1], [1, 0], Extrapolation.CLAMP),
        },
      ],
    };
  }, [variant, voted]);

  const fillStyle = useAnimatedStyle(() => {
    const value = !voted
      ? 0
      : variant === "like"
        ? likedSharedValue.get()
        : 1 - likedSharedValue.get();
    return {
      transform: [{ scale: value }],
      opacity: value,
    };
  }, [variant, voted]);

  const voteCallback = (finished?: boolean) => {
    if (finished) {
      runOnJS(() => setVoted(variant));
    }
  };

  const catchLikeError = useCallback((error: unknown): void => {
    console.error("Failed to update like status", error);
  }, []);

  /**
   * Update like status based on current like value and variant.
   *
   * Updates:
   * 1) database table via server.
   * 2) front end posts that have already been fetched by Posts provider.
   * 3) like bar component state (for ui elements).
   * @see PostProvider - local feed update
   * @see PostService -  server call
   */
  const updateLikeStatus = useCallback(() => {
    // `like` button and current `like` value is 0 (`dislike`)
    // update `like` value to 1 (`like`)
    if (variant === "like" && likedSharedValue.get() === 0) {
      void service
        .updateLikeStatus({ liked: true, songId })
        .catch(catchLikeError);
      likedSharedValue.set(withSpring(1, undefined, voteCallback));
      // `like` dislike and current `like` value is 1 (`like`)
      // update `like` value to 0 (`dislike`)
    } else if (variant === "dislike" && likedSharedValue.get() === 1) {
      void service
        .updateLikeStatus({ liked: false, songId })
        .catch(catchLikeError);
      likedSharedValue.set(withSpring(0, undefined, voteCallback));
      // `like` dislike and current `like` value is 0 (`dislike` OR `null`)
      // distinguish between a dislike and no like value at all with `voted`
      // update `like` value to 0 (`dislike`)
    } else if (
      variant === "dislike" &&
      likedSharedValue.get() === 0 &&
      !voted
    ) {
      void service
        .updateLikeStatus({ liked: false, songId })
        .catch(catchLikeError);
      //set like value to 1, then to 0 to simulate a dislike selection (fills the dislike button)
      likedSharedValue.set(1);
      likedSharedValue.set(withSpring(0, undefined, voteCallback));
    }
  }, [variant, service, voted, voteCallback, songId]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={variant === "like" ? "Like" : "Dislike"}
      accessibilityState={{ selected: voted === variant }}
      hitSlop={8}
      onPressIn={() => Vibration.vibrate(100)}
      onPress={() => {
        //update voted status
        if (!voted) setVoted(variant);
        //debounce, only update status if shared value it fully set
        if (likedSharedValue.get() !== 1 && likedSharedValue.get() !== 0)
          return;

        updateLikeStatus();
      }}
    >
      <Animated.View style={[StyleSheet.absoluteFillObject, outlineStyle]}>
        {variant === "like" ? HeartOutline : HeartDislikeOutline}
      </Animated.View>

      <Animated.View style={fillStyle}>
        {variant === "like" ? Heart : HeartDislike}
      </Animated.View>
    </Pressable>
  );
}

const LikeButton = memo(LikeButtonComponent);

function LikeBarComponent({
  songId,
  like,
  promptIntensity,
  onVote,
}: LikeBarProps): ReactElement {
  //keep track of whether the user has liked or disliked yet.
  //if `voted` is undefined, no selection has been made.
  const [voted, setVoted] = useState<LikeBarProps["like"]>(like);
  const likedSharedValue = useSharedValue(likeToInt(like));
  const scaleStyle = useVotePromptScale(promptIntensity);

  const handleVoted = useCallback(
    (next: LikeBarProps["like"]): void => {
      if (!voted) onVote?.();
      setVoted(next);
    },
    [voted, onVote],
  );

  const highlight = promptIntensity ? (
    <VotePromptHighlight intensity={promptIntensity} />
  ) : null;

  return (
    <Animated.View style={[styles.likeButton, scaleStyle]}>
      <View style={styles.likeView}>
        {highlight}
        <LikeButton
          songId={songId}
          variant="like"
          likedSharedValue={likedSharedValue}
          voted={voted}
          setVoted={handleVoted}
        />
        <ThemedText type="label" style={styles.likeText}>
          This rules!
        </ThemedText>
      </View>
      <View style={styles.likeView}>
        {highlight}
        <ThemedText type="label" style={styles.likeText}>
          idk, kinda whack...
        </ThemedText>
        <LikeButton
          songId={songId}
          variant="dislike"
          likedSharedValue={likedSharedValue}
          voted={voted}
          setVoted={handleVoted}
        />
      </View>
    </Animated.View>
  );
}

export const LikeBar = memo(LikeBarComponent);

const styles = StyleSheet.create({
  likeButton: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  likeView: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.sm,
    minHeight: 48,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderWidth: 1,
    borderColor: Palette.hairline,
    backgroundColor: Palette.obsidian,
  },
  likeText: {
    flexShrink: 1,
    color: Palette.bone,
    letterSpacing: 0.6,
  },
});

const ICON_SIZE = 26;

const HeartOutline = (
  <MaterialCommunityIcons
    name={"heart-outline"}
    size={ICON_SIZE}
    color={Palette.bone}
  />
);
const HeartDislikeOutline = (
  <Ionicons
    name={"heart-dislike-outline"}
    size={ICON_SIZE}
    color={Palette.bone}
  />
);
const Heart = (
  <MaterialCommunityIcons
    name={"heart"}
    size={ICON_SIZE}
    color={Palette.positive}
  />
);
const HeartDislike = (
  <Ionicons name={"heart-dislike"} size={ICON_SIZE} color={Palette.negative} />
);

function likeToInt(like: LikeBarProps["like"]) {
  return like === "like" ? 1 : 0;
}
