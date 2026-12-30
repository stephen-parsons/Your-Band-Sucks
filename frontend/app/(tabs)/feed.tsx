import AudioProvider from "@/audio/AudioManager";
import { AudioPost } from "@/components/AudioPost";
import { ErrorModal } from "@/components/ErrorModal";
import { usePostContext } from "@/components/PostProvider";
import { ThemedText } from "@/components/themed-text";
import { Header } from "@/components/ui/Header";
import { Loader } from "@/components/ui/Loader";
import { Palette, Spacing, Tints } from "@/constants/theme";
import { useErrorRetry } from "@/hooks/use-error-retry";
import { Post } from "@/service/posts";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  FlatList,
  LayoutChangeEvent,
  ListRenderItem,
  Pressable,
  StyleSheet,
  View,
  ViewabilityConfig,
  ViewabilityConfigCallbackPair,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const keyExtractor = (post: Post): string => post.id.toString();

const REFRESH_ERROR_MESSAGE = "Couldn't refresh. Try again.";
const REFRESH_ERROR_DURATION_MS = 3000;

export default function Feed() {
  const { posts, isLoading, isRefreshing, error, retry, refresh } =
    usePostContext();
  const { retryCount, onRetry } = useErrorRetry();

  //track the current item in order to determine scroll enabling
  const [currentItem, setCurrentItem] = useState<Post["id"]>(0);

  const viewabilityConfigCallback = useRef<
    ViewabilityConfigCallbackPair["onViewableItemsChanged"]
  >(({ changed }) => {
    changed.forEach((item) => {
      //clear the audio player when the post moves out of view
      //TODO: reset the ui for that player that is not visible anymore
      item.isViewable === false && AudioProvider.clearActivePlayer();
      item.isViewable === true && setCurrentItem((item.item as Post).id);
    });
  });

  const viewabilityConfig: ViewabilityConfig = {
    itemVisiblePercentThreshold: 50, // Item is considered viewable if 50% is visible
  };

  const currentPost = useMemo(
    () => posts && posts.find((item) => item.id === currentItem),
    [posts, currentItem],
  );

  /**
   * Only enable scrolling if the user has voted on the current psot.
   */
  const shouldScrollEnable = useMemo(
    () => (posts ? typeof currentPost?.like === "string" : false),
    [posts, currentPost],
  );

  // Each post fills exactly the space between the header and the tab bar.
  const [pageHeight, setPageHeight] = useState<number>(0);

  const onViewportLayout = useCallback((event: LayoutChangeEvent): void => {
    setPageHeight(event.nativeEvent.layout.height);
  }, []);

  const renderItem = useCallback<ListRenderItem<Post>>(
    ({ item }) => <AudioPost {...item} pageHeight={pageHeight} />,
    [pageHeight],
  );

  const getItemLayout = useCallback(
    (_data: ArrayLike<Post> | null | undefined, index: number) => ({
      length: pageHeight,
      offset: pageHeight * index,
      index,
    }),
    [pageHeight],
  );

  // Bumped after each refresh to remount the list at the top with reset posts.
  const [feedVersion, setFeedVersion] = useState<number>(0);
  const [refreshFailed, setRefreshFailed] = useState<boolean>(false);

  useEffect(() => {
    if (!refreshFailed) return;
    const timeout = setTimeout(
      () => setRefreshFailed(false),
      REFRESH_ERROR_DURATION_MS,
    );
    return () => clearTimeout(timeout);
  }, [refreshFailed]);

  const onRefresh = useCallback(async (): Promise<void> => {
    setRefreshFailed(false);
    const result = await refresh();
    if (result.status === "skipped") return;
    if (result.status === "failed") {
      setRefreshFailed(true);
      AccessibilityInfo.announceForAccessibility(REFRESH_ERROR_MESSAGE);
      return;
    }
    AudioProvider.clearActivePlayer();
    setCurrentItem(result.posts[0]?.id ?? 0);
    setFeedVersion((version) => version + 1);
  }, [refresh]);

  return (
    <SafeAreaView
      edges={{ top: "additive", bottom: "off" }}
      style={styles.container}
    >
      <ErrorModal
        visible={error !== null}
        error={error}
        retryCount={retryCount}
        onRetry={() => onRetry(retry)}
      />
      {isLoading ? <Loader /> : null}
      {!isLoading && !error && posts ? (
        <>
          <View style={styles.header}>
            <Header
              text={"Fresh tracks. Your call."}
              action={
                <Pressable
                  style={({ pressed }) => [
                    styles.refreshButton,
                    pressed ? styles.refreshButtonPressed : null,
                  ]}
                  hitSlop={8}
                  disabled={isRefreshing}
                  accessibilityRole="button"
                  accessibilityLabel="Refresh feed"
                  accessibilityState={{
                    disabled: isRefreshing,
                    busy: isRefreshing,
                  }}
                  onPress={onRefresh}
                >
                  {isRefreshing ? (
                    <ActivityIndicator size="small" color={Palette.acid} />
                  ) : (
                    <MaterialCommunityIcons
                      name="refresh"
                      size={20}
                      color={Palette.bone}
                    />
                  )}
                </Pressable>
              }
            />
          </View>
          <View style={styles.viewport} onLayout={onViewportLayout}>
            {pageHeight > 0 ? (
              <FlatList
                key={feedVersion}
                // Votes cast mid-refresh could be missing from the new feed.
                pointerEvents={isRefreshing ? "none" : "auto"}
                data={posts}
                keyExtractor={keyExtractor}
                renderItem={renderItem}
                onViewableItemsChanged={viewabilityConfigCallback.current}
                viewabilityConfig={viewabilityConfig}
                pagingEnabled
                disableIntervalMomentum={true} // Prevents skipping multiple items on hard swipes
                showsVerticalScrollIndicator={false}
                //don't scroll if the song has has no like status
                scrollEnabled={shouldScrollEnable}
                getItemLayout={getItemLayout}
              />
            ) : null}
            {refreshFailed ? (
              <View style={styles.refreshError} pointerEvents="none">
                <ThemedText type="label" style={styles.refreshErrorText}>
                  {REFRESH_ERROR_MESSAGE}
                </ThemedText>
              </View>
            ) : null}
          </View>
        </>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Palette.obsidian,
  },
  header: {
    paddingHorizontal: Spacing.lg,
  },
  viewport: {
    flex: 1,
  },
  refreshButton: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Palette.hairline,
    backgroundColor: Palette.surface,
  },
  refreshButtonPressed: {
    borderColor: Palette.acid,
    backgroundColor: Palette.elevated,
  },
  refreshError: {
    position: "absolute",
    top: Spacing.md,
    alignSelf: "center",
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderWidth: 1,
    borderColor: Tints.negativeBorder,
    backgroundColor: Palette.surface,
  },
  refreshErrorText: {
    color: Palette.negative,
  },
});
