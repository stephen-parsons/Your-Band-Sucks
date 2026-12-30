import { ThemedText } from "@/components/themed-text";
import { Palette, Spacing } from "@/constants/theme";
import * as Haptics from "expo-haptics";
import { memo, type ReactElement } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { VISUALIZER_MODES, type VisualizerMode } from "./config";
import { setVisualizerMode } from "./store";

const HIT_SLOP = { top: 8, bottom: 8 };

interface VisualizerSwitcherProps {
  mode: VisualizerMode;
}

function selectMode(next: VisualizerMode, current: VisualizerMode): void {
  if (next === current) return;
  setVisualizerMode(next);
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

function VisualizerSwitcherComponent({
  mode,
}: VisualizerSwitcherProps): ReactElement {
  return (
    <View
      style={styles.container}
      accessibilityRole="radiogroup"
      accessibilityLabel="Audio visualizer"
    >
      {VISUALIZER_MODES.map((option) => {
        const isActive = option === mode;
        return (
          <Pressable
            key={option}
            onPress={() => selectMode(option, mode)}
            hitSlop={HIT_SLOP}
            accessibilityRole="radio"
            accessibilityLabel={`${option} visualizer`}
            accessibilityState={{ checked: isActive, selected: isActive }}
            style={[styles.option, isActive ? styles.optionActive : null]}
          >
            <ThemedText
              type="label"
              maxFontSizeMultiplier={1.2}
              style={[styles.text, isActive ? styles.textActive : null]}
            >
              {option}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

export const VisualizerSwitcher = memo(VisualizerSwitcherComponent);

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    top: 0,
    alignSelf: "center",
    flexDirection: "row",
    padding: 2,
    borderWidth: 1,
    borderColor: Palette.hairline,
    backgroundColor: Palette.surface,
  },
  option: {
    minHeight: 28,
    paddingHorizontal: Spacing.md,
    alignItems: "center",
    justifyContent: "center",
  },
  optionActive: {
    backgroundColor: Palette.acid,
  },
  text: {
    fontSize: 10,
    lineHeight: 14,
  },
  textActive: {
    color: Palette.obsidian,
  },
});
