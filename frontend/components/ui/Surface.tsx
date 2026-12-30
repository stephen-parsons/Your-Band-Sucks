import type { ReactElement } from "react";
import { StyleSheet, View, type ViewProps } from "react-native";
import { Palette, Radius, Spacing, Tints } from "@/constants/theme";

interface SurfaceProps extends ViewProps {
  elevated?: boolean;
}

export const surfaceStyle = {
  backgroundColor: Palette.surface,
  borderWidth: 1,
  borderColor: Palette.hairline,
  borderRadius: Radius.none,
  padding: Spacing.lg,
} as const;

export const modalStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: Tints.overlay,
    justifyContent: "center",
    alignItems: "center",
    padding: Spacing.lg,
  },
  card: {
    ...surfaceStyle,
    width: "100%",
    maxWidth: 420,
    padding: Spacing.xl,
    gap: Spacing.lg,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: Spacing.md,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Palette.hairline,
  },
  title: {
    flex: 1,
    textTransform: "uppercase",
  },
});

export function Surface({
  elevated = false,
  style,
  ...rest
}: SurfaceProps): ReactElement {
  return (
    <View
      style={[styles.surface, elevated ? styles.elevated : null, style]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  surface: surfaceStyle,
  elevated: { backgroundColor: Palette.elevated },
});
