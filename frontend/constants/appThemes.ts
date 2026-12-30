import {
  defaultDarkModeOverride,
  type Theme as AmplifyTheme,
} from "@aws-amplify/ui-react-native";
import { DarkTheme, type Theme } from "@react-navigation/native";
import { FontFamily, Palette } from "./theme";

export const navigationTheme: Theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: Palette.acid,
    background: Palette.obsidian,
    card: Palette.obsidian,
    text: Palette.bone,
    border: Palette.hairline,
    notification: Palette.negative,
  },
  fonts: {
    regular: { fontFamily: FontFamily.sans.regular, fontWeight: "normal" },
    medium: { fontFamily: FontFamily.sans.medium, fontWeight: "normal" },
    bold: { fontFamily: FontFamily.sans.semibold, fontWeight: "normal" },
    heavy: { fontFamily: FontFamily.sans.bold, fontWeight: "normal" },
  },
};

const token = (value: string): { value: string } => ({ value });

export const amplifyTheme: AmplifyTheme = {
  overrides: [
    defaultDarkModeOverride,
    {
      colorMode: "dark",
      tokens: {
        colors: {
          primary: {
            10: token(Palette.elevated),
            20: token(Palette.hairline),
            40: token(Palette.muted),
            60: token(Palette.acid),
            80: token(Palette.acid),
            90: token(Palette.bone),
            100: token(Palette.bone),
          },
          font: {
            primary: token(Palette.bone),
            secondary: token(Palette.bone),
            tertiary: token(Palette.muted),
            inverse: token(Palette.obsidian),
            interactive: token(Palette.acid),
            focus: token(Palette.acid),
            error: token(Palette.negative),
          },
          background: {
            primary: token(Palette.obsidian),
            secondary: token(Palette.surface),
            tertiary: token(Palette.elevated),
          },
          border: {
            primary: token(Palette.muted),
            secondary: token(Palette.hairline),
            tertiary: token(Palette.hairline),
            focus: token(Palette.acid),
          },
        },
        radii: {
          xs: token("0px"),
          small: token("0px"),
          medium: token("0px"),
          large: token("0px"),
        },
      },
    },
  ],
};
