import { ThemedText } from "@/components/themed-text";
import { Palette, Spacing } from "@/constants/theme";
import React from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

interface TableTabProps<T extends string> {
  tabs: readonly T[];
  activeTab: T;
  onChange: (tab: T) => void;
  /** Use a View with equal-width tabs instead of a horizontal ScrollView. */
  evenly?: boolean;
}

export function TableTab<T extends string>({
  tabs,
  activeTab,
  onChange,
  evenly = false,
}: TableTabProps<T>) {
  const items = tabs.map((tab) => {
    const isActive = activeTab === tab;
    return (
      <Pressable
        key={tab}
        onPress={() => onChange(tab)}
        accessibilityRole="tab"
        accessibilityState={{ selected: isActive }}
        style={[
          styles.tab,
          evenly ? styles.tabEven : null,
          isActive ? styles.tabActive : null,
        ]}
      >
        <ThemedText
          type="label"
          numberOfLines={1}
          style={isActive ? styles.tabTextActive : null}
        >
          {tab}
        </ThemedText>
      </Pressable>
    );
  });

  if (evenly) {
    return <View style={[styles.tabBar, styles.tabBarEven]}>{items}</View>;
  }

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroller}
      contentContainerStyle={styles.tabBar}
    >
      {items}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroller: {
    flexGrow: 0,
    flexShrink: 0,
  },
  tabBar: {
    flexDirection: "row",
    padding: 2,
    borderWidth: 1,
    borderColor: Palette.hairline,
    backgroundColor: Palette.surface,
  },
  tabBarEven: {
    width: "100%",
  },
  tab: {
    minHeight: 36,
    paddingHorizontal: Spacing.md,
    alignItems: "center",
    justifyContent: "center",
  },
  tabEven: {
    flex: 1,
  },
  tabActive: {
    backgroundColor: Palette.acid,
  },
  tabTextActive: {
    color: Palette.obsidian,
  },
});
