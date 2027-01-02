import { FontSize, Palette, Spacing } from "@/constants/theme";
import useAudioUrl from "@/hooks/use-audio-url";
import { usePostPlayback } from "@/hooks/use-post-playback";
import { useVotePrompt, VotePromptConfig } from "@/hooks/use-vote-prompt";
import { Post } from "@/service/posts";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Link } from "@react-navigation/native";
import { Image } from "expo-image";
import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ComponentProps,
  type ReactElement,
} from "react";
import { LayoutChangeEvent, StyleSheet, View } from "react-native";
import {
  Gesture,
  GestureDetector,
  PanGesture,
} from "react-native-gesture-handler";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { AudioPostPlayer, type PlaybackStatus } from "./audio/AudioPostPlayer";
import AudioVisualizer from "./AudioVisualizer";
import { FeedbackSheet } from "./feedback/FeedbackSheet";
import S3Image from "./S3Image";
import { ThemedText } from "./themed-text";
import { Button, ButtonForeground } from "./ui/Button";
import { LikeBar } from "./ui/LikeButton";
import {
  useVotePromptScale,
  VotePromptHighlight,
} from "./ui/VotePromptHighlight";

const THUMB_SIZE = 12; // same as in styles

interface PlayControl {
  label: string;
  icon: ComponentProps<typeof MaterialCommunityIcons>["name"];
}

const PLAY_CONTROLS: Record<PlaybackStatus, PlayControl> = {
  idle: { label: "Play", icon: "play" },
  loading: { label: "Loading", icon: "loading" },
  playing: { label: "Pause", icon: "pause" },
  paused: { label: "Play", icon: "play" },
  buffering: { label: "Buffering", icon: "loading" },
  error: { label: "Retry", icon: "refresh" },
};

const PLAY_ICON_SIZE = 22;

const LOADER_SPIN_MS = 800;

function isLoaderStatus(status: PlaybackStatus): boolean {
  return status === "loading" || status === "buffering";
}

function LoaderIcon({ color }: { color: string }): ReactElement {
  const reducedMotion = useReducedMotion();
  const rotation = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) {
      rotation.set(0);
      return;
    }
    rotation.set(0);
    rotation.set(
      withRepeat(
        withTiming(360, { duration: LOADER_SPIN_MS, easing: Easing.linear }),
        -1,
        false,
      ),
    );
    return () => {
      cancelAnimation(rotation);
    };
  }, [reducedMotion, rotation]);

  const spinStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.get()}deg` }],
  }));

  return (
    <Animated.View style={spinStyle}>
      <MaterialCommunityIcons
        name="loading"
        size={PLAY_ICON_SIZE}
        color={color}
      />
    </Animated.View>
  );
}

function withBoundary(val: number, end: number, start: number = 0): number {
  "worklet";
  return val > end ? end : val < start ? start : val;
}

/** Converts seconds into `m:ss`. */
function formatTime(seconds: number): string {
  if (!seconds) return "0:00";
  const minutes = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${minutes}:${secs < 10 ? "0" : ""}${secs}`;
}

interface AudioPostProps extends Post {
  likeDisabled?: boolean;
  /** Fixed page height in the feed. Fills its parent when omitted. */
  pageHeight?: number;
}

const AudioPostComponent: React.FC<AudioPostProps> = ({
  url,
  urlExpiresAt,
  title,
  description,
  image,
  tags,
  user: { name, avatar },
  id,
  like,
  likeDisabled = false,
  pageHeight,
}) => {
  const { url: playbackUrl, ensureFreshUrl } = useAudioUrl({
    songId: id,
    url,
    urlExpiresAt,
  });
  const {
    session,
    status,
    duration,
    elapsed,
    position,
    durationValue,
    isSeeking,
    playerRef,
    toggle,
    beginSeek,
    seek,
    onStatusChange,
    onDurationChange,
    onPositionChange,
    onError,
  } = usePostPlayback(id);
  const [isRenewingUrl, setIsRenewingUrl] = useState(false);
  const displayStatus: PlaybackStatus = isRenewingUrl ? "loading" : status;
  const control = PLAY_CONTROLS[displayStatus];

  const handleToggle = useCallback((): void => {
    if (displayStatus === "loading") return;
    if (displayStatus === "playing" || displayStatus === "buffering") {
      toggle();
      return;
    }

    void (async (): Promise<void> => {
      setIsRenewingUrl(true);
      try {
        const previousUrl = playbackUrl;
        const nextUrl = await ensureFreshUrl();
        // A paused player keeps the URL it mounted with. The new key remounts it.
        if (status === "paused" && nextUrl !== previousUrl) {
          return;
        }
        toggle();
      } catch (error) {
        onError(error instanceof Error ? error : new Error(String(error)));
      } finally {
        setIsRenewingUrl(false);
      }
    })();
  }, [
    displayStatus,
    ensureFreshUrl,
    onError,
    playbackUrl,
    status,
    toggle,
  ]);
  const canSeek = session !== null && duration > 0;
  const [hasVoted, setHasVoted] = useState(false);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);

  const isPromptEnabled =
    Boolean(pageHeight) &&
    !likeDisabled &&
    !hasVoted &&
    typeof like !== "string";
  const { intensity: promptIntensity, trigger: triggerPrompt } =
    useVotePrompt(isPromptEnabled);
  const promptScaleStyle = useVotePromptScale(promptIntensity);

  const onVote = useCallback((): void => setHasVoted(true), []);

  /** Playback progress between 0 and 1. */
  const progress = useDerivedValue(() => {
    const total = durationValue.get();
    return total > 0 ? withBoundary(position.get() / total, 1) : 0;
  });
  const thumbScale = useSharedValue(1);

  /** Measured width of the progress track. */
  const trackWidth = useSharedValue(0);

  const onTrackLayout = useCallback(
    (event: LayoutChangeEvent): void => {
      trackWidth.set(event.nativeEvent.layout.width);
    },
    [trackWidth],
  );

  const panGesture = useMemo(
    (): PanGesture =>
      Gesture.Pan()
        .enabled(canSeek)
        .onStart(() => {
          isSeeking.set(true);
          thumbScale.set(withSpring(1.4));
          scheduleOnRN(beginSeek);
        })
        .onUpdate((event) => {
          // `event.x` is relative to the track itself.
          const measuredWidth = trackWidth.get();
          if (measuredWidth <= 0) return;
          position.set(
            withBoundary(event.x / measuredWidth, 1) * durationValue.get(),
          );
        })
        .onFinalize(() => {
          if (!isSeeking.get()) return;
          isSeeking.set(false);
          thumbScale.set(withSpring(1));
          scheduleOnRN(seek, position.get());
        }),
    [
      canSeek,
      isSeeking,
      thumbScale,
      beginSeek,
      trackWidth,
      position,
      durationValue,
      seek,
    ],
  );

  const promptGesture = useMemo((): PanGesture => {
    const { activationOffset, failOffset } = VotePromptConfig;
    return Gesture.Pan()
      .enabled(isPromptEnabled && !isFeedbackOpen)
      .activeOffsetY([-activationOffset, activationOffset])
      .failOffsetX([-failOffset, failOffset])
      .requireExternalGestureToFail(panGesture)
      .onStart(() => {
        scheduleOnRN(triggerPrompt);
      });
  }, [isPromptEnabled, isFeedbackOpen, panGesture, triggerPrompt]);

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: progress.get() * trackWidth.get() - THUMB_SIZE / 2 },
      { scale: thumbScale.get() },
    ],
  }));

  const progressFillStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: progress.get() }],
  }));

  return (
    <GestureDetector gesture={promptGesture}>
      <View
        id={"audio-post-" + id}
        style={[
          styles.container,
          pageHeight ? { height: pageHeight } : styles.fill,
        ]}
      >
        {session ? (
          <AudioPostPlayer
            key={playbackUrl}
            ref={playerRef}
            session={session}
            url={playbackUrl}
            onStatusChange={onStatusChange}
            onDurationChange={onDurationChange}
            onPositionChange={onPositionChange}
            onError={onError}
          />
        ) : null}
        <View style={styles.header}>
          {avatar ? <S3Image source={avatar} style={styles.avatar} /> : null}
          <View style={styles.headerText}>
            <ThemedText type="subtitle" numberOfLines={1} style={styles.title}>
              {title}
            </ThemedText>
            <ThemedText type="label" numberOfLines={1}>
              Posted by: {name}
            </ThemedText>
          </View>
        </View>

        {image ? (
          <Image
            source={{ uri: image }}
            style={styles.image}
            contentFit="cover"
          />
        ) : (
          <View style={styles.visualizer}>
            <AudioVisualizer
              isPlaying={
                displayStatus === "playing" || displayStatus === "buffering"
              }
              analyser={session?.graph.analyser ?? null}
            />
          </View>
        )}

        <View style={styles.body}>
          <View style={styles.actions}>
            <Animated.View style={[styles.playAction, promptScaleStyle]}>
              <Button
                onPress={handleToggle}
                accessibilityLabel={
                  displayStatus === "error"
                    ? "Audio failed to load. Retry"
                    : control.label
                }
                accessibilityState={{ busy: isLoaderStatus(displayStatus) }}
              >
                {isPromptEnabled ? (
                  <VotePromptHighlight
                    intensity={promptIntensity}
                    variant="play"
                  />
                ) : null}
                {isLoaderStatus(displayStatus) ? (
                  <LoaderIcon color={ButtonForeground.primary} />
                ) : (
                  <MaterialCommunityIcons
                    name={control.icon}
                    size={PLAY_ICON_SIZE}
                    color={ButtonForeground.primary}
                  />
                )}
              </Button>
            </Animated.View>
            <Button
              variant="secondary"
              onPress={() => setIsFeedbackOpen(true)}
              accessibilityLabel="Open feedback"
            >
              <MaterialCommunityIcons
                name="message-text-outline"
                size={PLAY_ICON_SIZE}
                color={ButtonForeground.secondary}
              />
            </Button>
          </View>

          <View style={styles.progressContainer}>
            <ThemedText type="mono" style={styles.time}>
              {formatTime(elapsed)}
            </ThemedText>

            <GestureDetector gesture={panGesture}>
              <View style={styles.progressHitArea} onLayout={onTrackLayout}>
                <View pointerEvents="none" style={styles.progressBar}>
                  <Animated.View style={[styles.progress, progressFillStyle]} />
                </View>
                <Animated.View
                  pointerEvents="none"
                  style={[styles.thumb, thumbStyle]}
                />
              </View>
            </GestureDetector>

            <ThemedText type="mono" style={[styles.time, styles.timeEnd]}>
              {formatTime(duration)}
            </ThemedText>
          </View>

          {!likeDisabled ? (
            <LikeBar
              songId={id}
              like={like}
              promptIntensity={isPromptEnabled ? promptIntensity : undefined}
              onVote={onVote}
            />
          ) : null}

          {description ? (
            <ThemedText type="muted" numberOfLines={2}>
              {description}
            </ThemedText>
          ) : null}

          {tags.length > 0 ? (
            <View style={styles.tagsContainer}>
              {tags.map((tag, index) => (
                <Link
                  key={index}
                  style={styles.tag}
                  onPress={() => console.info("Link clicked")}
                  action={{ type: "NONE" }}
                >
                  <ThemedText type="mono" style={styles.tagText}>
                    {`#${tag.description}`}
                  </ThemedText>
                </Link>
              ))}
            </View>
          ) : null}
        </View>

        {isFeedbackOpen ? (
          <FeedbackSheet
            songId={id}
            title={title}
            onClose={() => setIsFeedbackOpen(false)}
          />
        ) : null}
      </View>
    </GestureDetector>
  );
};

export const AudioPost = memo(AudioPostComponent);

const styles = StyleSheet.create({
  container: {
    width: "100%",
    backgroundColor: Palette.surface,
    overflow: "hidden",
  },
  fill: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  headerText: {
    flex: 1,
  },
  avatar: {
    width: 40,
    height: 40,
  },
  title: {
    textTransform: "uppercase",
  },
  image: {
    flex: 1,
    width: "100%",
  },
  visualizer: {
    flex: 1,
    paddingVertical: Spacing.sm,
    backgroundColor: Palette.obsidian,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: Palette.hairline,
    overflow: "hidden",
  },
  body: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  actions: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  playAction: {
    flex: 1,
  },
  progressContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
  },
  time: {
    color: Palette.muted,
    minWidth: 40,
    fontSize: FontSize.xs,
  },
  timeEnd: {
    textAlign: "right",
  },
  progressHitArea: {
    flex: 1,
    height: 28,
    justifyContent: "center",
  },
  progressBar: {
    height: 4,
    backgroundColor: Palette.hairline,
    overflow: "hidden",
  },
  progress: {
    height: 4,
    backgroundColor: Palette.acid,
    transformOrigin: "left center",
  },
  thumb: {
    position: "absolute",
    left: 0,
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    backgroundColor: Palette.bone,
  },
  tagsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
    maxHeight: 60,
    overflow: "hidden",
  },
  tag: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: Palette.hairline,
    backgroundColor: Palette.elevated,
  },
  tagText: {
    color: Palette.acid,
    fontSize: FontSize.xs,
  },
});
