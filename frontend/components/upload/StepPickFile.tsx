import { ThemedText } from "@/components/themed-text";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { ACCEPTED_FORMATS_LABEL, MAX_FILE_SIZE_MB } from "./constants";
import { Button, ButtonText } from "@/components/ui/Button";
import { reveal } from "@/constants/motion";
import { Palette, Spacing, Tints } from "@/constants/theme";

interface StepPickFileProps {
  picking: boolean;
  onPickFile: () => void;
}

export function StepPickFile({ picking, onPickFile }: StepPickFileProps) {
  const pulse = useSharedValue(1);
  const glow = useSharedValue(0);

  useEffect(() => {
    if (picking) {
      pulse.set(
        withRepeat(
          withSequence(
            withTiming(1.08, { duration: 520 }),
            withTiming(1, { duration: 520 }),
          ),
          -1,
          false,
        ),
      );
      glow.set(
        withRepeat(
          withSequence(
            withTiming(1, { duration: 700 }),
            withTiming(0.25, { duration: 700 }),
          ),
          -1,
          false,
        ),
      );
      return;
    }
    pulse.set(withTiming(1, { duration: 200 }));
    glow.set(withTiming(0, { duration: 200 }));
  }, [picking, pulse, glow]);

  const iconWrapStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.get() }],
  }));

  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.get() }));

  return (
    <View style={styles.container}>
      <Animated.View entering={reveal(0)} style={styles.dropZone}>
        <Animated.View style={[styles.iconWrap, iconWrapStyle]}>
          <Animated.View style={[styles.glow, glowStyle]} />
          {picking ? (
            <ActivityIndicator size="large" color={Palette.acid} />
          ) : (
            <MaterialCommunityIcons
              name="cloud-upload-outline"
              size={56}
              color={Palette.acid}
            />
          )}
        </Animated.View>

        <ThemedText type="muted" style={styles.subcopy}>
          Pick an audio file and we&apos;ll walk you through the rest.
        </ThemedText>

        <Button onPress={onPickFile} disabled={picking} style={styles.button}>
          <Ionicons name="musical-notes" size={16} color={Palette.obsidian} />
          <ButtonText>
            {picking ? "Reading file..." : "Choose audio file"}
          </ButtonText>
        </Button>
      </Animated.View>

      <Animated.View entering={reveal(1)} style={styles.metaBox}>
        <View style={styles.metaRow}>
          <ThemedText type="label">Accepted formats</ThemedText>
          <ThemedText type="mono">{ACCEPTED_FORMATS_LABEL}</ThemedText>
        </View>
        <View style={[styles.metaRow, styles.metaDivider]}>
          <ThemedText type="label">Max file size</ThemedText>
          <ThemedText type="mono">{MAX_FILE_SIZE_MB} MB</ThemedText>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    gap: Spacing.lg,
  },
  dropZone: {
    alignItems: "center",
    gap: Spacing.xl,
    padding: Spacing.xl,
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: Tints.boneFaint,
  },
  subcopy: {
    textAlign: "center",
  },
  iconWrap: {
    width: 112,
    height: 112,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Palette.hairline,
    backgroundColor: Palette.obsidian,
  },
  glow: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: Tints.acidFlash,
  },
  button: {
    alignSelf: "stretch",
  },
  metaBox: {
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.hairline,
  },
  metaRow: {
    padding: Spacing.lg,
    gap: Spacing.xs,
  },
  metaDivider: {
    borderTopWidth: 1,
    borderTopColor: Palette.hairline,
  },
});
