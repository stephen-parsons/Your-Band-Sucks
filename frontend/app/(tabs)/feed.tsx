import AudioProvider from "@/audio/AudioManager";
import { AudioPost } from "@/components/AudioPost";
import { ErrorModal } from "@/components/ErrorModal";
import { usePostContext } from "@/components/PostProvider";
import { Header } from "@/components/ui/Header";
import { Loader } from "@/components/ui/Loader";
import { Palette, Spacing } from "@/constants/theme";
import { useErrorRetry } from "@/hooks/use-error-retry";
import { Post } from "@/service/posts";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  FlatList,
  LayoutChangeEvent,
  ListRenderItem,
  StyleSheet,
  View,
  ViewabilityConfig,
  ViewabilityConfigCallbackPair,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const keyExtractor = (post: Post): string => post.id.toString();

export default function Feed() {
  const { posts, isLoading, error, retry } = usePostContext();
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
            <Header text={"Fresh tracks. Your call."} />
          </View>
          <View style={styles.viewport} onLayout={onViewportLayout}>
            {pageHeight > 0 ? (
              <FlatList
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
});
