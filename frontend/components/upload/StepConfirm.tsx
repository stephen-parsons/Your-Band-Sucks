import { ThemedText } from "@/components/themed-text";
import Tag from "@/components/ui/Tag";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { formatFileSize } from "./constants";
import { Button, ButtonText } from "@/components/ui/Button";
import { reveal } from "@/constants/motion";
import { Surface } from "@/components/ui/Surface";
import { Palette, Spacing } from "@/constants/theme";
import { uploadStyles } from "./styles";

interface StepConfirmProps {
  title: string;
  description: string;
  tags: string[];
  fileName: string;
  fileSize?: number;
  uploading: boolean;
  onEditForm: () => void;
  onEditTags: () => void;
  onEditFile: () => void;
  onUpload: () => void;
}

export function StepConfirm({
  title,
  description,
  tags,
  fileName,
  fileSize,
  uploading,
  onEditForm,
  onEditTags,
  onEditFile,
  onUpload,
}: StepConfirmProps) {
  if (uploading) {
    return (
      <Animated.View
        key="uploading"
        entering={FadeIn.duration(360)}
        exiting={FadeOut.duration(240)}
        style={styles.loaderWrap}
      >
        <ActivityIndicator size="large" color={Palette.acid} />
        <ThemedText type="subtitle">Uploading your track...</ThemedText>
        <ThemedText type="muted" style={styles.loaderSub}>
          Hang tight — this usually takes a moment.
        </ThemedText>
      </Animated.View>
    );
  }

  return (
    <Animated.View
      key="confirm"
      entering={reveal()}
      exiting={FadeOut.duration(240)}
      style={uploadStyles.container}
    >
      <View style={uploadStyles.intro}>
        <ThemedText type="display">Looking good?</ThemedText>
        <ThemedText type="muted">
          Double-check the details before we send it up.
        </ThemedText>
      </View>

      <Surface style={styles.card}>
        <DetailRow label="Title" value={title} />
        <DetailRow label="Description" value={description} />
        <View style={styles.row}>
          <ThemedText type="label">Tags</ThemedText>
          <View style={uploadStyles.tags}>
            {tags.map((tag, idx) => (
              <Tag
                key={`${tag}-${idx}`}
                tag={tag}
                idx={idx}
                showCloseIcon={false}
              />
            ))}
          </View>
        </View>
        <DetailRow label="File" value={fileName} />
        <DetailRow label="Size" value={formatFileSize(fileSize)} />
      </Surface>

      <View style={styles.editRow}>
        <Button
          onPress={onEditForm}
          variant="secondary"
          style={styles.secondaryButton}
        >
          <ButtonText>Edit form</ButtonText>
        </Button>
        <Button
          onPress={onEditTags}
          variant="secondary"
          style={styles.secondaryButton}
        >
          <ButtonText>Edit tags</ButtonText>
        </Button>
        <Button
          onPress={onEditFile}
          variant="secondary"
          style={styles.secondaryButton}
        >
          <ButtonText>Edit file</ButtonText>
        </Button>
      </View>

      <Button onPress={onUpload}>
        <ButtonText>Upload</ButtonText>
      </Button>
    </Animated.View>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <ThemedText type="label">{label}</ThemedText>
      <ThemedText>{value}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: "100%",
    gap: Spacing.lg,
  },
  row: {
    gap: Spacing.xs,
  },
  editRow: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  secondaryButton: {
    flex: 1,
    paddingHorizontal: Spacing.xs,
  },
  loaderWrap: {
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.md,
    paddingVertical: Spacing.xxl,
  },
  loaderSub: {
    textAlign: "center",
  },
});
