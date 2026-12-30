/* ---------------- COUNT ANIMATION ---------------- */

import { ThemedText } from "@/components/themed-text";
import { Palette } from "@/constants/theme";
import { useEffect, useState } from "react";
import { StyleSheet, type StyleProp, type TextStyle } from "react-native";
import {
  runOnJS,
  useAnimatedReaction,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

interface AnimatedCountProps {
  value: number;
  style?: StyleProp<TextStyle>;
}

export const AnimatedCount = ({ value, style }: AnimatedCountProps) => {
  const animated = useSharedValue(0);
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    animated.set(withTiming(value, { duration: 600 }));
  }, [value, animated]);

  useAnimatedReaction(
    () => Math.round(animated.get()),
    (next, previous) => {
      if (next !== previous) runOnJS(setDisplay)(next);
    },
  );

  return (
    <ThemedText
      type="mono"
      weight="semibold"
      style={[
        styles.count,
        value < 0 ? styles.negative : styles.positive,
        style,
      ]}
    >
      {display}
    </ThemedText>
  );
};

const styles = StyleSheet.create({
  positive: {
    color: Palette.positive,
  },
  negative: {
    color: Palette.negative,
  },
  count: {
    minWidth: 44,
    textAlign: "right",
  },
});
