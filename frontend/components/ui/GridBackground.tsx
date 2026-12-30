import type { ReactElement } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { Palette, Tints } from "@/constants/theme";

const CELL_SIZE = 64;

function offsets(length: number): number[] {
  return Array.from(
    { length: Math.ceil(length / CELL_SIZE) },
    (_, index) => index * CELL_SIZE,
  );
}

export function GridBackground(): ReactElement {
  const { width, height } = useWindowDimensions();

  return (
    <View pointerEvents="none" style={styles.container}>
      {offsets(width).map((left) => (
        <View key={`v${left}`} style={[styles.vertical, { left }]} />
      ))}
      {offsets(height).map((top) => (
        <View key={`h${top}`} style={[styles.horizontal, { top }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: Palette.obsidian,
    overflow: "hidden",
  },
  vertical: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: Tints.grid,
  },
  horizontal: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: Tints.grid,
  },
});
