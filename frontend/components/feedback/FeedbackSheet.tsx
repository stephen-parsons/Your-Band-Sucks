import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRef, useState, type ReactElement } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type ListRenderItemInfo,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemedText } from "@/components/themed-text";
import { Button, ButtonText } from "@/components/ui/Button";
import { Palette, Spacing } from "@/constants/theme";
import useFeedback from "@/hooks/use-feedback";
import { Feedback } from "@/service/posts";
import { FeedbackComposer } from "./FeedbackComposer";
import { FeedbackItem } from "./FeedbackItem";

const SKELETON_ROWS = [0, 1, 2, 3];

function keyExtractor(item: Feedback): string {
  return String(item.id);
}

function renderItem({ item }: ListRenderItemInfo<Feedback>): ReactElement {
  return (
    <FeedbackItem
      name={item.user.name}
      avatar={item.user.avatar}
      body={item.body}
      createdAt={item.createdAt}
    />
  );
}

function FeedbackSkeleton(): ReactElement {
  return (
    <View accessible accessibilityLabel="Loading feedback">
      {SKELETON_ROWS.map((row) => (
        <View key={row} style={styles.skeletonRow}>
          <View style={[styles.skeletonBlock, styles.skeletonAvatar]} />
          <View style={styles.skeletonLines}>
            <View style={[styles.skeletonBlock, styles.skeletonShort]} />
            <View style={styles.skeletonBlock} />
          </View>
        </View>
      ))}
    </View>
  );
}

interface FeedbackSheetProps {
  songId: number;
  title: string;
  onClose: () => void;
}

/** Mount only while open so feedback is fetched on demand. */
export function FeedbackSheet({
  songId,
  title,
  onClose,
}: FeedbackSheetProps): ReactElement {
  const {
    feedback,
    loadError,
    isLoadingMore,
    loadMoreError,
    isSubmitting,
    submitError,
    retry,
    loadMore,
    submit,
    clearSubmitError,
  } = useFeedback(songId);
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<Feedback>>(null);
  const { height: windowHeight } = useWindowDimensions();
  const [sheetHeight, setSheetHeight] = useState<number>(0);
  // Keyboard coordinates are screen-relative, but an iOS page sheet starts
  // below the top of the screen.
  const keyboardOffset =
    Platform.OS === "ios" && sheetHeight > 0
      ? Math.max(0, windowHeight - sheetHeight)
      : 0;

  const handleLayout = (event: LayoutChangeEvent): void => {
    setSheetHeight(event.nativeEvent.layout.height);
  };

  const handleSubmit = async (draft: string): Promise<boolean> => {
    const saved = await submit(draft);
    if (saved) listRef.current?.scrollToOffset({ offset: 0, animated: true });
    return saved;
  };

  const handleEndReached = (): void => {
    if (!loadMoreError) loadMore();
  };

  return (
    <Modal
      visible
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior="padding"
        keyboardVerticalOffset={keyboardOffset}
        onLayout={handleLayout}
        style={[
          styles.container,
          // iOS page sheets already sit below the status bar.
          { paddingTop: Platform.OS === "ios" ? 0 : insets.top },
        ]}
      >
        <View style={styles.header}>
          <View style={styles.headerText}>
            <ThemedText
              type="subtitle"
              style={styles.title}
              accessibilityRole="header"
            >
              Feedback
            </ThemedText>
            <ThemedText type="label" numberOfLines={1}>
              {title}
            </ThemedText>
          </View>
          <Pressable
            onPress={onClose}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Close feedback"
          >
            <MaterialCommunityIcons
              name="close"
              size={24}
              color={Palette.bone}
            />
          </Pressable>
        </View>

        {loadError ? (
          <View style={styles.centered}>
            <ThemedText type="muted">{loadError}</ThemedText>
            <Button variant="secondary" onPress={retry}>
              <ButtonText>Retry</ButtonText>
            </Button>
          </View>
        ) : !feedback ? (
          <FeedbackSkeleton />
        ) : (
          <>
            <FlatList
              ref={listRef}
              style={styles.list}
              contentContainerStyle={styles.listContent}
              data={feedback.items}
              keyExtractor={keyExtractor}
              renderItem={renderItem}
              onEndReached={handleEndReached}
              onEndReachedThreshold={0.5}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              ListEmptyComponent={
                <View style={styles.centered}>
                  <ThemedText type="label">No feedback yet</ThemedText>
                  {feedback.canLeaveFeedback ? (
                    <ThemedText type="muted">
                      Be the first to share your thoughts.
                    </ThemedText>
                  ) : null}
                </View>
              }
              ListFooterComponent={
                isLoadingMore ? (
                  <ActivityIndicator
                    color={Palette.acid}
                    style={styles.listFooter}
                  />
                ) : loadMoreError ? (
                  <View style={styles.listFooter}>
                    <ThemedText type="muted">{loadMoreError}</ThemedText>
                    <Button variant="secondary" onPress={loadMore}>
                      <ButtonText>Retry</ButtonText>
                    </Button>
                  </View>
                ) : null
              }
            />
            <View
              style={[
                styles.footer,
                { paddingBottom: Math.max(insets.bottom, Spacing.lg) },
              ]}
            >
              {!feedback.canLeaveFeedback ? (
                <ThemedText type="muted">
                  You can&apos;t leave feedback on your own post.
                </ThemedText>
              ) : feedback.remaining <= 0 ? (
                <ThemedText type="muted">
                  {`You've reached the limit of ${feedback.limit} pieces of feedback on this post.`}
                </ThemedText>
              ) : (
                <FeedbackComposer
                  remaining={feedback.remaining}
                  limit={feedback.limit}
                  isSubmitting={isSubmitting}
                  error={submitError}
                  onSubmit={handleSubmit}
                  onEdit={clearSubmitError}
                />
              )}
            </View>
          </>
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Palette.obsidian,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    padding: Spacing.lg,
    backgroundColor: Palette.surface,
    borderBottomWidth: 1,
    borderBottomColor: Palette.hairline,
  },
  headerText: {
    flex: 1,
  },
  title: {
    textTransform: "uppercase",
  },
  list: {
    flex: 1,
  },
  listContent: {
    flexGrow: 1,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.md,
    padding: Spacing.xl,
  },
  listFooter: {
    alignItems: "center",
    gap: Spacing.sm,
    padding: Spacing.lg,
  },
  footer: {
    padding: Spacing.lg,
    backgroundColor: Palette.surface,
    borderTopWidth: 1,
    borderTopColor: Palette.hairline,
  },
  skeletonRow: {
    flexDirection: "row",
    gap: Spacing.md,
    padding: Spacing.lg,
  },
  skeletonBlock: {
    height: 14,
    backgroundColor: Palette.elevated,
  },
  skeletonAvatar: {
    width: 36,
    height: 36,
  },
  skeletonLines: {
    flex: 1,
    gap: Spacing.sm,
  },
  skeletonShort: {
    width: "40%",
  },
});
