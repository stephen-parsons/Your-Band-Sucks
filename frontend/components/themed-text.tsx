import { StyleSheet, Text, type TextProps, type TextStyle } from "react-native";

import {
  FontFamily,
  FontSize,
  Palette,
  type FontWeightName,
} from "@/constants/theme";
import { useThemeColor } from "@/hooks/use-theme-color";

type ThemedTextType =
  | "default"
  | "title"
  | "defaultSemiBold"
  | "subtitle"
  | "link"
  | "display"
  | "label"
  | "mono"
  | "muted";

export type ThemedTextProps = TextProps & {
  lightColor?: string;
  darkColor?: string;
  type?: ThemedTextType;
  weight?: FontWeightName;
};

const MONO_TYPES: readonly ThemedTextType[] = ["label", "mono"];

function toWeightName(weight: TextStyle["fontWeight"]): FontWeightName {
  if (weight === "bold") return "bold";
  const numeric = Number(weight);
  if (numeric >= 700) return "bold";
  if (numeric >= 600) return "semibold";
  if (numeric >= 500) return "medium";
  return "regular";
}

export function ThemedText({
  style,
  lightColor,
  darkColor,
  type = "default",
  weight,
  ...rest
}: ThemedTextProps) {
  const color = useThemeColor({ light: lightColor, dark: darkColor }, "text");
  const family = MONO_TYPES.includes(type) ? FontFamily.mono : FontFamily.sans;
  const overrideWeight = StyleSheet.flatten(style)?.fontWeight;
  const resolvedWeight =
    weight ?? (overrideWeight ? toWeightName(overrideWeight) : undefined);

  return (
    <Text
      style={[
        { color },
        styles[type],
        style,
        resolvedWeight
          ? { fontFamily: family[resolvedWeight], fontWeight: "normal" }
          : null,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  default: {
    fontFamily: FontFamily.sans.regular,
    fontSize: FontSize.md,
    lineHeight: 22,
  },
  defaultSemiBold: {
    fontFamily: FontFamily.sans.semibold,
    fontSize: FontSize.md,
    lineHeight: 22,
  },
  title: {
    fontFamily: FontFamily.sans.bold,
    fontSize: FontSize.xl,
    lineHeight: 32,
    letterSpacing: -0.8,
  },
  subtitle: {
    fontFamily: FontFamily.sans.bold,
    fontSize: FontSize.lg,
    lineHeight: 26,
    letterSpacing: -0.4,
  },
  link: {
    fontFamily: FontFamily.sans.medium,
    fontSize: FontSize.md,
    lineHeight: 24,
    color: Palette.acid,
  },
  display: {
    fontFamily: FontFamily.sans.bold,
    fontSize: FontSize.xl,
    lineHeight: 30,
    letterSpacing: -0.8,
    textTransform: "uppercase",
  },
  label: {
    fontFamily: FontFamily.mono.medium,
    fontSize: FontSize.xs,
    lineHeight: 16,
    letterSpacing: 1.3,
    textTransform: "uppercase",
    color: Palette.muted,
  },
  mono: {
    fontFamily: FontFamily.mono.regular,
    fontSize: FontSize.sm,
    lineHeight: 18,
    fontVariant: ["tabular-nums"],
  },
  muted: {
    fontFamily: FontFamily.sans.regular,
    fontSize: FontSize.md,
    lineHeight: 22,
    color: Palette.muted,
  },
});
