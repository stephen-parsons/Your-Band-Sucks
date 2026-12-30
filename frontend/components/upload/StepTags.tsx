import Autocomplete from "@/components/AutoComplete";
import { ThemedText } from "@/components/themed-text";
import Tag from "@/components/ui/Tag";
import { Dispatch, SetStateAction } from "react";
import { StyleSheet } from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";
import { Button, ButtonText } from "@/components/ui/Button";
import { reveal } from "@/constants/motion";
import { uploadStyles } from "./styles";

interface StepTagsProps {
  tags: string[];
  tagOptions: string[];
  setTags: Dispatch<SetStateAction<string[]>>;
  onAddTag: (tag: string) => void;
  onContinue: () => void;
}

export function StepTags({
  tags,
  tagOptions,
  setTags,
  onAddTag,
  onContinue,
}: StepTagsProps) {
  const canContinue = tags.length > 0;

  return (
    <Animated.View
      layout={LinearTransition.springify()}
      style={uploadStyles.container}
    >
      <Animated.View entering={reveal()} style={uploadStyles.intro}>
        <ThemedText type="display">Tag it up</ThemedText>
        <ThemedText type="muted">
          Add at least one tag so people can find your track.
        </ThemedText>
      </Animated.View>

      <Animated.View
        entering={reveal(1)}
        layout={LinearTransition.springify()}
        style={[uploadStyles.field, styles.fieldBlock]}
      >
        <ThemedText type="label">Search tags</ThemedText>
        <Autocomplete
          placeholder="Search or add a new tag"
          options={tagOptions}
          onSelect={(item) => {
            if (item) {
              onAddTag(item);
            }
          }}
        />
      </Animated.View>

      {tags.length > 0 && (
        <Animated.View
          entering={reveal()}
          layout={LinearTransition.springify()}
          style={uploadStyles.tags}
        >
          {tags.map((tag, idx) => (
            <Tag
              showCloseIcon
              tag={tag}
              idx={idx}
              key={`${tag}-${idx}`}
              onPress={() => {
                setTags((curr) => curr.filter((_, i) => i !== idx));
              }}
            />
          ))}
        </Animated.View>
      )}

      {canContinue && (
        <Animated.View
          entering={reveal()}
          layout={LinearTransition.springify()}
        >
          <Button onPress={onContinue}>
            <ButtonText>Continue</ButtonText>
          </Button>
        </Animated.View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fieldBlock: {
    zIndex: 10,
  },
});
