import { ThemedText } from "@/components/themed-text";
import { GridBackground } from "@/components/ui/GridBackground";
import { modalStyles } from "@/components/ui/Surface";
import { FontSize, Palette, Spacing } from "@/constants/theme";
import {
  useEffect,
  useRef,
  type ReactElement,
  type ReactNode,
} from "react";
import {
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";

interface AuthShellProps {
  visible: boolean;
  title: string;
  children: ReactNode;
}

/**
 * iOS lazily constructs the keyboard on first focus, which stalls the first
 * tap and logs "System gesture gate timed out". Focusing a hidden field after
 * the login screen mounts pays that cost before the user taps.
 */
function KeyboardWarmup(): ReactElement | null {
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (Platform.OS !== "ios") {
      return;
    }

    const frame = requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.blur();
    });

    return () => cancelAnimationFrame(frame);
  }, []);

  if (Platform.OS !== "ios") {
    return null;
  }

  return (
    <TextInput
      ref={inputRef}
      caretHidden
      autoCorrect={false}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={styles.warmup}
    />
  );
}

export function AuthShell({
  visible,
  title,
  children,
}: AuthShellProps): ReactElement | null {
  const { width, height } = useWindowDimensions();

  if (!visible) {
    return null;
  }

  return (
    <View style={[styles.root, { width, height }]}>
      <KeyboardWarmup />
      <GridBackground />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
      >
        <View style={modalStyles.card}>
          <View style={styles.marker} />
          <ThemedText type="display" accessibilityRole="header">
            {title}
          </ThemedText>
          {children}
        </View>
      </ScrollView>
    </View>
  );
}

export function AuthError({ children }: { children: ReactNode }): ReactElement {
  return (
    <ThemedText accessibilityRole="alert" style={styles.error}>
      {children}
    </ThemedText>
  );
}

export const authStyles = StyleSheet.create({
  fields: {
    gap: Spacing.md,
  },
  links: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: Spacing.md,
    paddingTop: Spacing.lg,
    borderTopWidth: 1,
    borderTopColor: Palette.hairline,
  },
});

const styles = StyleSheet.create({
  root: {
    position: "absolute",
    top: 0,
    left: 0,
    backgroundColor: Palette.obsidian,
  },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: Spacing.lg,
    paddingVertical: 48,
  },
  marker: {
    width: 32,
    height: 4,
    backgroundColor: Palette.acid,
  },
  error: {
    color: Palette.negative,
    fontSize: FontSize.sm,
    lineHeight: 18,
  },
  warmup: {
    position: "absolute",
    width: 1,
    height: 1,
    opacity: 0,
  },
});
