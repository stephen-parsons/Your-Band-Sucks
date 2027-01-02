import { ThemedText } from "@/components/themed-text";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Modal, StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";
import { Button, ButtonText } from "@/components/ui/Button";
import { reveal } from "@/constants/motion";
import { modalStyles } from "@/components/ui/Surface";
import { Palette, Spacing } from "@/constants/theme";

interface UploadCancelModalProps {
  visible: boolean;
  onConfirm: () => void;
  onDismiss: () => void;
}

export function UploadCancelModal({
  visible,
  onConfirm,
  onDismiss,
}: UploadCancelModalProps) {
  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onDismiss}
    >
      <View style={modalStyles.overlay}>
        <Animated.View entering={reveal()} style={modalStyles.card}>
          <View>
            <MaterialCommunityIcons
              name="alert-outline"
              size={36}
              color={Palette.negative}
            />
          </View>

          <ThemedText type="display">Cancel this upload?</ThemedText>
          <ThemedText type="muted">
            This will reset the upload. Your selected file, title, description,
            and tags will be discarded.
          </ThemedText>

          <View style={styles.actions}>
            <Button onPress={onConfirm} variant="destructive">
              <ButtonText>Reset upload</ButtonText>
            </Button>
            <Button onPress={onDismiss} variant="secondary">
              <ButtonText>Keep going</ButtonText>
            </Button>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  actions: {
    gap: Spacing.sm,
  },
});
