import { RevealEasing } from "@/constants/motion";
import { Motion, Palette, Spacing } from "@/constants/theme";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { UploadStep } from "./constants";

interface StepPaginationProps {
  step: UploadStep;
}

const STEPS: readonly UploadStep[] = [1, 2, 3, 4];

function Dot({ active }: { active: boolean }) {
  const progress = useSharedValue(active ? 1 : 0);

  useEffect(() => {
    progress.set(
      withTiming(active ? 1 : 0, {
        duration: Motion.base,
        easing: RevealEasing,
      }),
    );
  }, [active, progress]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(progress.get(), [0, 1], [0.6, 1]) }],
  }));

  return (
    <Animated.View
      style={[styles.dot, active ? styles.dotActive : null, animatedStyle]}
    />
  );
}

export function StepPagination({ step }: StepPaginationProps) {
  return (
    <View style={styles.row} accessibilityRole="progressbar">
      {STEPS.map((value) => (
        <Dot key={value} active={step === value} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.md,
    paddingVertical: Spacing.lg,
  },
  dot: {
    width: 10,
    height: 10,
    backgroundColor: Palette.muted,
  },
  dotActive: {
    backgroundColor: Palette.acid,
  },
});
