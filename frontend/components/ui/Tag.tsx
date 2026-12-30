import { ThemedText } from "@/components/themed-text";
import { Palette, Radius, Spacing } from "@/constants/theme";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Pressable, StyleSheet, View } from "react-native";

export default function Tag({
  tag,
  idx,
  onPress,
  showCloseIcon = true,
}: {
  tag: string;
  idx?: number;
  onPress?: () => void;
  showCloseIcon?: boolean;
}) {
  return (
    <View style={styles.tag}>
      <ThemedText type="mono" style={styles.hashtag}>
        #
      </ThemedText>
      <ThemedText type="mono" numberOfLines={1} style={styles.tagText}>
        {tag}
      </ThemedText>
      {showCloseIcon ? (
        <Pressable
          key={idx}
          onPress={onPress}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={`Remove ${tag}`}
        >
          <MaterialCommunityIcons
            name="close"
            size={14}
            color={Palette.muted}
          />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: Spacing.xs,
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    backgroundColor: Palette.elevated,
    borderWidth: 1,
    borderColor: Palette.hairline,
    borderRadius: Radius.sharp,
    maxWidth: "100%",
  },
  hashtag: {
    color: Palette.acid,
  },
  tagText: {
    flexShrink: 1,
  },
});
