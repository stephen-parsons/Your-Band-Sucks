import { useState, type ReactElement } from "react";
import { Keyboard, StyleSheet, TextInput, View } from "react-native";
import { ThemedText } from "@/components/themed-text";
import { Button, ButtonText } from "@/components/ui/Button";
import { FontFamily, FontSize, Palette, Spacing } from "@/constants/theme";
import {
  FEEDBACK_LIMITS,
  feedbackLength,
  sanitizeFeedback,
} from "@/util/sanitizeFeedback";

interface FeedbackComposerProps {
  remaining: number;
  limit: number;
  isSubmitting: boolean;
  error: string | null;
  onSubmit: (draft: string) => Promise<boolean>;
  onEdit: () => void;
}

/** Ignores whitespace and compatibility-form differences in the preview. */
function normalizeForCompare(text: string): string {
  return text.normalize("NFKC").replace(/\s+/g, " ").trim();
}

export function FeedbackComposer({
  remaining,
  limit,
  isSubmitting,
  error,
  onSubmit,
  onEdit,
}: FeedbackComposerProps): ReactElement {
  const [draft, setDraft] = useState<string>("");
  const length = feedbackLength(draft);
  const sanitized = sanitizeFeedback(draft);
  const preview =
    sanitized.ok &&
    normalizeForCompare(sanitized.value) !== normalizeForCompare(draft)
      ? sanitized.value
      : null;
  const validationError =
    !sanitized.ok && draft.trim().length > 0 ? sanitized.error : null;
  const message = error ?? validationError;

  const handleChange = (text: string): void => {
    setDraft(text);
    if (error) onEdit();
  };

  const handleSubmit = async (): Promise<void> => {
    if (await onSubmit(draft)) {
      setDraft("");
      Keyboard.dismiss();
    }
  };

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.input}
        value={draft}
        onChangeText={handleChange}
        placeholder="Leave feedback on this track..."
        placeholderTextColor={Palette.muted}
        selectionColor={Palette.acid}
        accessibilityLabel="Feedback"
        multiline
        maxLength={FEEDBACK_LIMITS.maxLength}
        editable={!isSubmitting}
        textAlignVertical="top"
      />
      {message ? (
        <ThemedText
          style={styles.error}
          accessibilityLiveRegion="polite"
          accessibilityRole="alert"
        >
          {message}
        </ThemedText>
      ) : preview ? (
        <ThemedText type="muted" numberOfLines={3} style={styles.preview}>
          {`Will post as: ${preview}`}
        </ThemedText>
      ) : null}
      <View style={styles.footer}>
        <View style={styles.counts}>
          <ThemedText type="mono" style={styles.count}>
            {`${length}/${FEEDBACK_LIMITS.maxLength}`}
          </ThemedText>
          <ThemedText type="label">{`${remaining} of ${limit} left`}</ThemedText>
        </View>
        <Button onPress={handleSubmit} disabled={isSubmitting || !sanitized.ok}>
          <ButtonText>{isSubmitting ? "Sending..." : "Send"}</ButtonText>
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.sm,
  },
  input: {
    minHeight: 72,
    maxHeight: 120,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.sm,
    fontFamily: FontFamily.sans.regular,
    fontSize: FontSize.md,
    color: Palette.bone,
    backgroundColor: Palette.elevated,
    borderWidth: 1,
    borderColor: Palette.hairline,
  },
  error: {
    color: Palette.negative,
    fontSize: FontSize.sm,
    lineHeight: 18,
  },
  preview: {
    fontSize: FontSize.sm,
    lineHeight: 18,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Spacing.md,
  },
  counts: {
    flex: 1,
  },
  count: {
    color: Palette.muted,
    fontSize: FontSize.xs,
  },
});
