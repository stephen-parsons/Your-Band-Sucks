import { ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { reveal } from "@/constants/motion";
import { Spacing } from "@/constants/theme";
import Animated, { FadeOut } from "react-native-reanimated";
import { UploadStep } from "./constants";

const ENTERING = reveal();

interface UploadStepShellProps {
  step: UploadStep;
  children: ReactNode;
}

export function UploadStepShell({ step, children }: UploadStepShellProps) {
  return (
    <View style={styles.outer}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Animated.View
          key={step}
          entering={ENTERING}
          exiting={FadeOut.duration(280)}
          style={styles.inner}
        >
          {children}
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    flex: 1,
    width: "100%",
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: Spacing.xl,
  },
  inner: {
    width: "100%",
    maxWidth: 520,
    alignItems: "center",
    justifyContent: "center",
  },
});
