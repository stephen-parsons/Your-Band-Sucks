import { ThemedText } from "@/components/themed-text";
import { Button, ButtonText } from "@/components/ui/Button";
import { reveal } from "@/constants/motion";
import { modalStyles } from "@/components/ui/Surface";
import { Palette, Spacing, Tints } from "@/constants/theme";
import { MAX_ERROR_RETRIES } from "@/hooks/use-error-retry";
import { HttpError } from "@/util/httpError";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Modal, StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";

interface ErrorModalProps {
  visible: boolean;
  error: Error | null;
  retryCount: number;
  onRetry: () => void;
}

export function ErrorModal({
  visible,
  error,
  retryCount,
  onRetry,
}: ErrorModalProps) {
  const canDismiss = retryCount < MAX_ERROR_RETRIES;
  const statusCode = error instanceof HttpError ? error.status : undefined;

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={canDismiss ? onRetry : () => undefined}
    >
      <View style={modalStyles.overlay}>
        <Animated.View
          entering={reveal()}
          style={[modalStyles.card, styles.card]}
        >
          <View>
            <MaterialCommunityIcons
              name="alert-outline"
              size={36}
              color={Palette.negative}
            />
          </View>

          <ThemedText type="display">Something went wrong</ThemedText>
          {statusCode !== undefined && (
            <ThemedText type="label" style={styles.status}>
              Status {statusCode}
            </ThemedText>
          )}
          <ThemedText type="muted">
            {canDismiss
              ? "We couldn't load this page. Close to try again. If this keeps happening, close the app and reopen it."
              : "We couldn't load this page. Close the app and reopen it."}
          </ThemedText>
          {__DEV__ && error?.message ? (
            <ThemedText type="mono" style={styles.devMessage}>
              {error.message}
            </ThemedText>
          ) : null}

          {canDismiss ? (
            <Button onPress={onRetry}>
              <ButtonText>Close</ButtonText>
            </Button>
          ) : null}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.md,
    borderColor: Tints.negativeBorder,
  },
  status: {
    color: Palette.negative,
  },
  devMessage: {
    color: Palette.muted,
  },
});
