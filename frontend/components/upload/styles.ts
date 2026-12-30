import { StyleSheet } from "react-native";
import { FontFamily, Palette, Spacing } from "@/constants/theme";

export const uploadStyles = StyleSheet.create({
  container: {
    width: "100%",
    gap: Spacing.lg,
  },
  intro: {
    gap: Spacing.sm,
  },
  field: {
    width: "100%",
    gap: Spacing.sm,
  },
  input: {
    fontFamily: FontFamily.sans.regular,
    color: Palette.bone,
    borderWidth: 1,
    borderColor: Palette.hairline,
  },
  tags: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: Spacing.sm,
  },
});
