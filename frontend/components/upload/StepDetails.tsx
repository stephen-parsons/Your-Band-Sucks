import { ThemedText } from "@/components/themed-text";
import { useMemo } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";
import { Button, ButtonText } from "@/components/ui/Button";
import { reveal } from "@/constants/motion";
import { Palette, Spacing, Tints } from "@/constants/theme";
import { uploadStyles } from "./styles";

interface StepDetailsProps {
  fileName: string;
  title: string;
  description: string;
  textInputBackgroundColor: string;
  onTitleChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onContinue: () => void;
}

export function StepDetails({
  fileName,
  title,
  description,
  textInputBackgroundColor,
  onTitleChange,
  onDescriptionChange,
  onContinue,
}: StepDetailsProps) {
  const showDescription = title.trim().length > 0;
  const canContinue = title.trim().length > 0 && description.trim().length > 0;

  const visibleFieldCount = 1 + (showDescription ? 1 : 0);

  const inputSize = useMemo(() => {
    if (visibleFieldCount === 1) {
      return { fontSize: 22, paddingVertical: 16, paddingHorizontal: 16 };
    }
    return { fontSize: 18, paddingVertical: 12, paddingHorizontal: 14 };
  }, [visibleFieldCount]);

  return (
    <Animated.View
      layout={LinearTransition.springify()}
      style={uploadStyles.container}
    >
      <Animated.View entering={reveal()} style={uploadStyles.intro}>
        <ThemedText type="display">Tell us about it</ThemedText>
        <View style={styles.fileChip}>
          <ThemedText type="mono" style={styles.fileChipText} numberOfLines={1}>
            {fileName}
          </ThemedText>
        </View>
      </Animated.View>

      <Animated.View
        layout={LinearTransition.springify()}
        style={uploadStyles.field}
      >
        <ThemedText type="label">Title</ThemedText>
        <TextInput
          style={[
            uploadStyles.input,
            {
              backgroundColor: textInputBackgroundColor,
              fontSize: inputSize.fontSize,
              paddingVertical: inputSize.paddingVertical,
              paddingHorizontal: inputSize.paddingHorizontal,
            },
          ]}
          value={title}
          placeholder="What's your song called?"
          placeholderTextColor={Palette.muted}
          selectionColor={Palette.acid}
          keyboardAppearance="dark"
          onChangeText={onTitleChange}
        />
      </Animated.View>

      {showDescription && (
        <Animated.View
          entering={reveal()}
          layout={LinearTransition.springify()}
          style={uploadStyles.field}
        >
          <ThemedText type="label">Description</ThemedText>
          <TextInput
            style={[
              uploadStyles.input,
              styles.multiline,
              {
                backgroundColor: textInputBackgroundColor,
                fontSize: inputSize.fontSize,
                paddingVertical: inputSize.paddingVertical,
                paddingHorizontal: inputSize.paddingHorizontal,
              },
            ]}
            value={description}
            placeholder="Tell us about your new tune"
            placeholderTextColor={Palette.muted}
            selectionColor={Palette.acid}
            keyboardAppearance="dark"
            multiline
            onChangeText={onDescriptionChange}
          />
        </Animated.View>
      )}

      {canContinue && (
        <Animated.View entering={reveal()}>
          <Button onPress={onContinue}>
            <ButtonText>Continue</ButtonText>
          </Button>
        </Animated.View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fileChip: {
    alignSelf: "flex-start",
    maxWidth: "100%",
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    backgroundColor: Tints.acidFaint,
    borderWidth: 1,
    borderColor: Tints.acidBorder,
  },
  fileChipText: {
    color: Palette.acid,
  },
  multiline: {
    minHeight: 96,
    textAlignVertical: "top",
  },
});
