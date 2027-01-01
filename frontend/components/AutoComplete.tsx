import {
  FontFamily,
  FontSize,
  Palette,
  Spacing,
  Tints,
} from "@/constants/theme";
import { useThemeColor } from "@/hooks/use-theme-color";
import Fuse from "fuse.js";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, {
  Extrapolation,
  FadeIn,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useDebounce } from "use-debounce";

const ROW_HEIGHT = 44;

type Props = {
  options: string[];
  placeholder?: string;
  onSelect?: (value: string | null) => void;
  maxResults?: number;
};

export default function Autocomplete({
  options,
  placeholder = "Search...",
  onSelect,
  maxResults = 8,
}: Props) {
  const textInputBackgroundColor = useThemeColor(
    {},
    "textInputBackgroundColor",
  );

  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const [debouncedQuery] = useDebounce(query, 100);

  const progress = useSharedValue(0);
  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function clearCloseTimeout(): void {
    if (closeTimeoutRef.current !== null) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
  }

  useEffect(() => {
    return () => {
      clearCloseTimeout();
    };
  }, []);

  const fuse = useMemo(() => {
    return new Fuse(options, {
      threshold: 0.3,
    });
  }, [options]);

  const results = useMemo(() => {
    if (!debouncedQuery) {
      return options.slice(0, maxResults);
    }

    const matched = fuse
      .search(debouncedQuery)
      .slice(0, maxResults)
      .map((r) => r.item);
    if (matched.length === 0) {
      return ["Add new tag"];
    }
    return matched;
  }, [debouncedQuery, fuse, maxResults, options]);

  function openDropdown() {
    clearCloseTimeout();
    setOpen(true);
    progress.set(withTiming(1, { duration: 180 }));
  }

  function closeDropdown() {
    progress.set(withTiming(0, { duration: 150 }));
    clearCloseTimeout();
    closeTimeoutRef.current = setTimeout(() => {
      setOpen(false);
      closeTimeoutRef.current = null;
    }, 150);
  }

  function handleSelect(value: string) {
    clearCloseTimeout();
    setQuery("");
    progress.set(0);
    setOpen(false);
    onSelect?.(value);
  }

  function handleBlur() {
    closeDropdown();
  }

  const targetHeight = results.length * ROW_HEIGHT;

  const animatedStyle = useAnimatedStyle(() => {
    return {
      opacity: progress.get(),
      height: interpolate(
        progress.get(),
        [0, 1],
        [0, targetHeight],
        Extrapolation.CLAMP,
      ),
      transform: [{ translateY: interpolate(progress.get(), [0, 1], [-6, 0]) }],
    };
  });

  function highlight(text: string) {
    if (!query) {
      return <Text style={styles.itemText}>{text}</Text>;
    }

    const parts = text.split(new RegExp(`(${query})`, "gi"));

    return (
      <Text style={styles.itemText}>
        {parts.map((part, i) =>
          part.toLowerCase() === query.toLowerCase() ? (
            <Text key={i} style={styles.highlight}>
              {part}
            </Text>
          ) : (
            part
          ),
        )}
      </Text>
    );
  }

  return (
    <View style={styles.container}>
      <TextInput
        autoCapitalize="none"
        value={query}
        placeholder={placeholder}
        placeholderTextColor={Palette.muted}
        selectionColor={Palette.acid}
        keyboardAppearance="dark"
        style={[styles.input, { backgroundColor: textInputBackgroundColor }]}
        onFocus={openDropdown}
        onBlur={handleBlur}
        onChangeText={(text) => {
          setQuery(text);
          if (!open) {
            openDropdown();
          }
        }}
      />

      {open && (
        <Animated.View
          entering={FadeIn.duration(160)}
          style={[styles.dropdown, animatedStyle]}
        >
          <View>
            {results.map((item, index) => {
              const isAddNew = item === "Add new tag";
              return (
                <Pressable
                  key={`${item}-${index}`}
                  style={({ pressed }) => [
                    styles.item,
                    pressed && styles.itemPressed,
                  ]}
                  onPressIn={() => {
                    if (isAddNew) {
                      handleSelect(query.trim());
                      return;
                    }
                    handleSelect(item);
                  }}
                >
                  {isAddNew ? (
                    <Text style={styles.addNewText}>
                      {`Add "${query.trim()}"`}
                    </Text>
                  ) : (
                    highlight(item)
                  )}
                </Pressable>
              );
            })}
          </View>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    zIndex: 20,
    position: "relative",
    width: "100%",
  },
  input: {
    minHeight: 48,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Palette.hairline,
    fontFamily: FontFamily.sans.regular,
    fontSize: 16,
    color: Palette.bone,
  },
  dropdown: {
    // In-flow so a long results list pushes Continue down instead of covering it.
    width: "100%",
    marginTop: Spacing.xs,
    borderWidth: 1,
    borderColor: Palette.hairline,
    backgroundColor: Palette.elevated,
    overflow: "hidden",
  },
  item: {
    paddingHorizontal: Spacing.md,
    height: ROW_HEIGHT,
    justifyContent: "center",
    borderBottomWidth: 1,
    borderBottomColor: Palette.hairline,
  },
  itemPressed: {
    backgroundColor: Tints.acidFaint,
  },
  itemText: {
    fontFamily: FontFamily.sans.regular,
    color: Palette.bone,
    fontSize: FontSize.md,
  },
  addNewText: {
    fontFamily: FontFamily.mono.semibold,
    color: Palette.acid,
    fontSize: FontSize.sm,
  },
  highlight: {
    fontFamily: FontFamily.sans.bold,
    color: Palette.acid,
  },
});
