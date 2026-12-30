import { Palette, Tints } from "@/constants/theme";
import { VotePromptConfig } from "@/hooks/use-vote-prompt";
import { ReactElement } from "react";
import { StyleSheet, ViewStyle } from "react-native";
import Animated, {
  AnimatedStyle,
  interpolate,
  SharedValue,
  useAnimatedStyle,
  useReducedMotion,
} from "react-native-reanimated";

type VotePromptVariant = "vote" | "play";

interface VotePromptHighlightProps {
  intensity: SharedValue<number>;
  variant?: VotePromptVariant;
}

export function useVotePromptScale(
  intensity: SharedValue<number> | undefined,
): AnimatedStyle<ViewStyle> {
  const peakScale = useReducedMotion() ? 1 : VotePromptConfig.peakScale;

  return useAnimatedStyle(
    () => ({
      transform: [
        { scale: interpolate(intensity?.get() ?? 0, [0, 1], [1, peakScale]) },
      ],
    }),
    [intensity, peakScale],
  );
}

export function VotePromptHighlight({
  intensity,
  variant = "vote",
}: VotePromptHighlightProps): ReactElement {
  const animatedStyle = useAnimatedStyle(
    () => ({ opacity: intensity.get() }),
    [intensity],
  );

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.base, styles[variant], animatedStyle]}
    />
  );
}

const styles = StyleSheet.create({
  // Extend over the parent's 1px border.
  base: {
    position: "absolute",
    top: -1,
    right: -1,
    bottom: -1,
    left: -1,
  },
  vote: {
    backgroundColor: Tints.acidFlash,
    borderWidth: 1,
    borderColor: Tints.acidBorder,
  },
  play: {
    backgroundColor: Palette.bone,
  },
});
