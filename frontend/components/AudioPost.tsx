import { FontSize, Palette, Spacing } from "@/constants/theme";
import { useVotePrompt, VotePromptConfig } from "@/hooks/use-vote-prompt";
import { Post } from "@/service/posts";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Link, useIsFocused } from "@react-navigation/native";
import { Image } from "expo-image";
import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { LayoutChangeEvent, StyleSheet, View } from "react-native";
import {
  Gesture,
  GestureDetector,
  PanGesture,
} from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import AudioProvider, {
  ON_POSITION_CHANGED_INTERVAL,
} from "../audio/AudioManager";
import AudioVisualizer from "./AudioVisualizer";
import { FeedbackSheet } from "./feedback/FeedbackSheet";
import S3Image from "./S3Image";
import { ThemedText } from "./themed-text";
import { Button, ButtonForeground, ButtonText } from "./ui/Button";
import { LikeBar } from "./ui/LikeButton";
import {
  useVotePromptScale,
  VotePromptHighlight,
} from "./ui/VotePromptHighlight";

const THUMB_SIZE = 12; // same as in styles

function withBoundary(val: number, end: number, start: number = 0) {
  return val > end ? end : val < start ? start : val;
}

interface AudioPostProps extends Post {
  likeDisabled?: boolean;
  /** Fixed page height in the feed. Fills its parent when omitted. */
  pageHeight?: number;
}

const AudioPostComponent: React.FC<AudioPostProps> = ({
  url,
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
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [positionText, setPositionText] = useState(0);
  const [durationText, setDurationText] = useState(0);
  const isFocused = useIsFocused();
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

  /**
   * Audio player progress expressed as a decimal value between 0-1
   *
   * Multiply by 100 to express as a percentage between 1-100
   **/
  const progress = useSharedValue(0);
  const thumbScale = useSharedValue(1);

  /**
   * Current player position - should be kept in sync with `progress`.
   */
  const position = useSharedValue(0);

  /** Measured width of the progress track. */
  const trackWidth = useSharedValue(0);

  const onTrackLayout = useCallback(
    (event: LayoutChangeEvent): void => {
      trackWidth.set(event.nativeEvent.layout.width);
    },
    [trackWidth],
  );

  /**
   * Callback for updating the position of various ui elements related to audio tracking.
   * Resets the song to the beginning if it finishes playing.
   */
  const updateValues = (newPosition: number) => {
    if (typeof newPosition !== "number") return;
    const durationValue = AudioProvider.audioBuffer?.buffer?.duration || 0;
    position.set(newPosition);
    progress.set(
      durationValue > 0 ? withBoundary(newPosition / durationValue, 1) : 0,
    );
    setPositionText(newPosition);

    /**
     * Check if at the end of the buffer.
     * The final onPositionChangedCallback won't fire within the last interval.
     * Use seconds instead of milliseconds.ß
     */
    const isNearEnd =
      durationValue > 0 &&
      durationValue - newPosition < ON_POSITION_CHANGED_INTERVAL / 1000;
    if (isNearEnd) {
      onEndCallback();
    }
  };

  /**
   * Callback that fires when the song is finished.
   */
  const onEndCallback = useCallback(() => {
    AudioProvider.stop();
    updateValues(0);
    setPositionText(0);
    setIsPlaying(false);
  }, []);

  /**
   * Callback for seeking to new position in the song.
   * Updates both `AudioProvider` state and ui elements together.
   * Relies on `progress` shared value for seeking.
   */
  const seekToPosition = useCallback(() => {
    const newTime =
      progress.get() * (AudioProvider.audioBuffer?.buffer.duration || 0);
    updateValues(newTime);
    AudioProvider.resume(id, newTime);
    setIsPlaying(true);
  }, []);

  /**
   * Pan gesture for handling seking. On start, pause the player.
   * Get the new seeking position `onUpdate` and update `sharedValues`.
   * Seek to new position by updating the AudioProvider and ui elements on end.
   * Must run on JS thread to handle audio management.
   */
  const panGesture = useMemo(
    (): PanGesture =>
      Gesture.Pan()
        .onStart(() => {
          AudioProvider.pause();
          setIsPlaying(false);
          thumbScale.set(withSpring(1.4));
        })
        .onUpdate((event) => {
          // `event.x` is relative to the track itself.
          const measuredWidth = trackWidth.get();
          if (measuredWidth <= 0) return;
          progress.set(withBoundary(event.x / measuredWidth, 1));
        })
        .onEnd(() => {
          thumbScale.set(withSpring(1));
          //Reset the player when new progress is begining or ending of song
          if (progress.get() === 1 || progress.get() === 0) {
            onEndCallback();
            return;
          }
          //Seek to new timestamp of song
          seekToPosition();
        })
        .runOnJS(true),
    [progress, thumbScale, trackWidth, onEndCallback, seekToPosition],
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

  //Auto pause if screen unfocused
  useEffect(() => {
    if (!isFocused && isPlaying) {
      AudioProvider.pause();
      setIsPlaying(false);
    }
  }, [isFocused, isPlaying]);

  const pause = useCallback(() => {
    AudioProvider.pause();
    setIsPlaying(false);
  }, []);

  const isMountedRef = useRef<boolean>(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const play = useCallback(async () => {
    //initialize new node if current `playerNode` does not match by id
    if (AudioProvider.playerNode?.id !== id) {
      setIsLoadingAudio(true);
      await AudioProvider.setActivePlayer(id, url, updateValues);
      // The post may have been removed (e.g. by a feed refresh) while loading.
      if (!isMountedRef.current) return;
      AudioProvider.start(id);
      setDurationText(AudioProvider.audioBuffer?.buffer.duration || 0);
      //otherwise just resume the current player
    } else AudioProvider.resume(id);
    setIsPlaying(true);
    setIsLoadingAudio(false);
  }, []);

  const handlePlayPause = useCallback(async () => {
    if (isPlaying) {
      pause();
    } else {
      await play();
    }
  }, [isPlaying]);

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: progress.get() * trackWidth.get() - THUMB_SIZE / 2 },
      { scale: thumbScale.get() },
    ],
  }));

  const progressFillStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: progress.get() }],
  }));

  /**
   * Converts a number in seconds into a string of format `mm:ss`
   * @param seconds integer number
   * @returns `mm:ss` time format string
   */
  const formatTime = (seconds?: number) => {
    if (!seconds) return "0:00";
    const minutes = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${minutes}:${secs < 10 ? "0" : ""}${secs}`;
  };

  return (
    <GestureDetector gesture={promptGesture}>
      <View
        id={"audio-post-" + id}
        style={[
          styles.container,
          pageHeight ? { height: pageHeight } : styles.fill,
        ]}
      >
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
            <AudioVisualizer isPlaying={isPlaying} id={id} />
          </View>
        )}

        <View style={styles.body}>
          <View style={styles.actions}>
            <Animated.View style={[styles.playAction, promptScaleStyle]}>
              <Button onPress={handlePlayPause}>
                {isPromptEnabled ? (
                  <VotePromptHighlight
                    intensity={promptIntensity}
                    variant="play"
                  />
                ) : null}
                <MaterialCommunityIcons
                  name={isLoadingAudio ? "loading" : isPlaying ? "pause" : "play"}
                  size={18}
                  color={ButtonForeground.primary}
                />
                <ButtonText>
                  {isLoadingAudio ? "Loading..." : isPlaying ? "Pause" : "Play"}
                </ButtonText>
              </Button>
            </Animated.View>
            <Button
              variant="secondary"
              onPress={() => setIsFeedbackOpen(true)}
              accessibilityLabel="Open feedback"
            >
              <MaterialCommunityIcons
                name="message-text-outline"
                size={18}
                color={ButtonForeground.secondary}
              />
              <ButtonText>Feedback</ButtonText>
            </Button>
          </View>

          <View style={styles.progressContainer}>
            <ThemedText type="mono" style={styles.time}>
              {formatTime(positionText)}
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
              {formatTime(durationText)}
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
