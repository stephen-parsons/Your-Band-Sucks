import { ThemedText } from "@/components/themed-text";
import { GridBackground } from "@/components/ui/GridBackground";
import { modalStyles } from "@/components/ui/Surface";
import { reveal } from "@/constants/motion";
import { FontSize, Palette, Spacing } from "@/constants/theme";
import type { ReactElement, ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import Animated from "react-native-reanimated";

const ENTERING = reveal();

interface AuthShellProps {
  visible: boolean;
  title: string;
  children: ReactNode;
}

export function AuthShell({
  visible,
  title,
  children,
}: AuthShellProps): ReactElement {
  return (
    <Modal visible={visible} animationType="fade" transparent={true}>
      <View style={styles.root}>
        <GridBackground />
        <KeyboardAvoidingView
          style={styles.root}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            <Animated.View entering={ENTERING} style={modalStyles.card}>
              <View style={styles.marker} />
              <ThemedText type="display" accessibilityRole="header">
                {title}
              </ThemedText>
              {children}
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </Modal>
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
    flex: 1,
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
});
