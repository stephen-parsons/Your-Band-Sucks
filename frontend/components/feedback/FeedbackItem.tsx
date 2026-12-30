import { memo, type ReactElement } from "react";
import { StyleSheet, View } from "react-native";
import S3Image from "@/components/S3Image";
import { ThemedText } from "@/components/themed-text";
import { Palette, Spacing } from "@/constants/theme";
import { censorProfanity } from "@/util/sanitizeFeedback";

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
});

interface FeedbackItemProps {
  name: string;
  avatar?: string;
  body: string;
  createdAt: string;
}

function FeedbackItemComponent({
  name,
  avatar,
  body,
  createdAt,
}: FeedbackItemProps): ReactElement {
  const date = new Date(createdAt);
  return (
    <View style={styles.row}>
      {avatar ? (
        <S3Image source={avatar} style={styles.avatar} />
      ) : (
        <View style={[styles.avatar, styles.placeholder]}>
          <ThemedText type="label" weight="bold" style={styles.initial}>
            {name.charAt(0)}
          </ThemedText>
        </View>
      )}
      <View style={styles.content}>
        <View style={styles.meta}>
          <ThemedText
            type="defaultSemiBold"
            numberOfLines={1}
            style={styles.name}
          >
            {name}
          </ThemedText>
          {Number.isNaN(date.getTime()) ? null : (
            <ThemedText type="label">{dateFormatter.format(date)}</ThemedText>
          )}
        </View>
        {/* Rendered as plain text only. */}
        <ThemedText>{censorProfanity(body)}</ThemedText>
      </View>
    </View>
  );
}

export const FeedbackItem = memo(FeedbackItemComponent);

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: Spacing.md,
    padding: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: Palette.hairline,
  },
  avatar: {
    width: 36,
    height: 36,
  },
  placeholder: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Palette.elevated,
    borderWidth: 1,
    borderColor: Palette.hairline,
  },
  initial: {
    color: Palette.acid,
  },
  content: {
    flex: 1,
    gap: Spacing.xs,
  },
  meta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Spacing.sm,
  },
  name: {
    flex: 1,
  },
});
