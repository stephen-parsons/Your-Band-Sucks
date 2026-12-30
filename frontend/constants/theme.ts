/**
 * Design tokens mirrored from the web app (web/tailwind.config.ts).
 */

export const Palette = {
  obsidian: "#09090B",
  surface: "#111114",
  elevated: "#18181D",
  hairline: "#23232B",
  bone: "#F4F1EA",
  muted: "#9A9892",
  acid: "#E8FF00",
  positive: "#22C55E",
  negative: "#EF4444",
} as const;

export const Tints = {
  boneFaint: "rgba(244, 241, 234, 0.3)",
  acidFaint: "rgba(232, 255, 0, 0.12)",
  acidFlash: "rgba(232, 255, 0, 0.2)",
  acidBorder: "rgba(232, 255, 0, 0.8)",
  negativeBorder: "rgba(239, 68, 68, 0.5)",
  grid: "rgba(255, 255, 255, 0.03)",
  overlay: "rgba(9, 9, 11, 0.85)",
} as const;

const darkColors = {
  text: Palette.bone as string,
  background: Palette.obsidian as string,
  tint: Palette.acid as string,
  icon: Palette.muted as string,
  tabIconDefault: Palette.muted as string,
  tabIconSelected: Palette.acid as string,
  textInputBackgroundColor: Palette.surface as string,
};

// The app is dark-only; both schemes resolve to the same palette.
export const Colors = {
  light: darkColors,
  dark: darkColors,
};

/** Each weight is its own family so Android renders it correctly. */
export const FontFamily = {
  sans: {
    regular: "SpaceGrotesk-Regular",
    medium: "SpaceGrotesk-Medium",
    semibold: "SpaceGrotesk-SemiBold",
    bold: "SpaceGrotesk-Bold",
  },
  mono: {
    regular: "JetBrainsMono-Regular",
    medium: "JetBrainsMono-Medium",
    semibold: "JetBrainsMono-SemiBold",
    bold: "JetBrainsMono-Bold",
  },
} as const;

export type FontWeightName = keyof typeof FontFamily.sans;

export const Fonts = {
  sans: FontFamily.sans.regular,
  serif: FontFamily.sans.regular,
  rounded: FontFamily.sans.regular,
  mono: FontFamily.mono.regular,
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const FontSize = {
  xs: 11,
  sm: 13,
  md: 15,
  lg: 20,
  xl: 28,
} as const;

export const Radius = {
  none: 0,
  sharp: 2,
} as const;

export const Motion = {
  easing: [0.22, 1, 0.36, 1],
  fast: 150,
  base: 250,
  reveal: 450,
  stagger: 70,
  flash: 1100,
} as const;
