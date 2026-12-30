import { ThemedText } from "@/components/themed-text";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Modal, StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";
import { Button, ButtonText } from "@/components/ui/Button";
import { reveal } from "@/constants/motion";
import { modalStyles } from "@/components/ui/Surface";
import { Palette, Spacing } from "@/constants/theme";
import { UploadOutcome } from "./constants";

interface UploadResultModalProps {
  outcome: UploadOutcome;
  errorMessage?: string;
  onCloseSuccess: () => void;
  onRestart: () => void;
  onDismissError: () => void;
}

export function UploadResultModal({
  outcome,
  errorMessage,
  onCloseSuccess,
  onRestart,
  onDismissError,
}: UploadResultModalProps) {
  const visible = outcome === "success" || outcome === "error";
  const isSuccess = outcome === "success";

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={isSuccess ? onCloseSuccess : onDismissError}
    >
      <View style={modalStyles.overlay}>
        <Animated.View entering={reveal()} style={modalStyles.card}>
          <View>
            <MaterialCommunityIcons
              name={isSuccess ? "check" : "alert-outline"}
              size={36}
              color={isSuccess ? Palette.acid : Palette.negative}
            />
          </View>

          <ThemedText type="display">
            {isSuccess ? "Upload successful!" : "Something went wrong"}
          </ThemedText>
          <ThemedText type="muted">
            {isSuccess
              ? "Your track is live. Head to your profile to see it in Recently uploaded."
              : errorMessage ||
                "Something went wrong while uploading. You can try again from the start."}
          </ThemedText>

          {isSuccess ? (
            <Button onPress={onCloseSuccess}>
              <ButtonText>View on Profile</ButtonText>
            </Button>
          ) : (
            <View style={styles.errorActions}>
              <Button onPress={onRestart}>
                <ButtonText>Start over</ButtonText>
              </Button>
              <Button onPress={onDismissError} variant="secondary">
                <ButtonText>Stay here</ButtonText>
              </Button>
            </View>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  errorActions: {
    gap: Spacing.sm,
  },
});
