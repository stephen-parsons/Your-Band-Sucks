import { Palette, Spacing } from "@/constants/theme";
import { useWebSocketContext } from "@/components/WebSocketProvider";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useCallback, useEffect, useRef } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  FadeInUp,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemedText } from "./themed-text";

const AUTO_DISMISS_MS = 3000;
const SWIPE_UP_THRESHOLD = 40;
const EXIT_DURATION_MS = 500;
const SWIPE_UP_SPEED_THRESHOLD = 500; // pixels per second

//TODO: consider using a modal instead of a banner to take advantage of swiping to dismiss
export function LikeNotificationBanner() {
  const { notifications, dismissNotification } = useWebSocketContext();
  const insets = useSafeAreaInsets();
  const current = notifications[0];
  const currentIdRef = useRef<string | undefined>(current?.id);
  currentIdRef.current = current?.id;

  const translateY = useSharedValue(0);
  const opacity = useSharedValue(1);
  const isExiting = useSharedValue(false);

  const removeCurrent = useCallback(() => {
    const id = currentIdRef.current;
    isExiting.set(false);
    if (id) {
      dismissNotification(id);
    }
  }, [dismissNotification, isExiting]);

  const animateOutAndDismiss = useCallback(() => {
    if (isExiting.get()) {
      return;
    }
    isExiting.set(true);
    opacity.set(withTiming(0, { duration: EXIT_DURATION_MS }));
    translateY.set(
      withTiming(-200, { duration: EXIT_DURATION_MS }, (finished) => {
        if (finished) {
          runOnJS(removeCurrent)();
        }
      }),
    );
  }, [isExiting, opacity, removeCurrent, translateY]);

  useEffect(() => {
    if (!current) {
      return;
    }
    isExiting.set(false);
    translateY.set(0);
    opacity.set(1);
    const timer = setTimeout(animateOutAndDismiss, AUTO_DISMISS_MS);
    return () => clearTimeout(timer);
  }, [current?.id, animateOutAndDismiss, isExiting, opacity, translateY]);

  const panGesture = Gesture.Pan()
    .activeOffsetY(-10)
    .failOffsetX([-20, 20])
    .onUpdate((event) => {
      if (isExiting.get()) {
        return;
      }
      translateY.set(Math.min(0, event.translationY));
    })
    .onEnd((event) => {
      if (isExiting.get()) {
        return;
      }
      // If the user has swiped up enough or is swiping up fast enough, dismiss the notification
      if (
        event.translationY <= -SWIPE_UP_THRESHOLD ||
        event.velocityY >= -SWIPE_UP_SPEED_THRESHOLD
      ) {
        runOnJS(animateOutAndDismiss)();
        return;
      }
      // Otherwise, spring back to the original position
      translateY.set(withSpring(0));
    });

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ translateY: translateY.get() }],
  }));

  if (!current) {
    return null;
  }

  return (
    <View
      pointerEvents="box-none"
      style={[styles.container, { top: insets.top + 8 }]}
    >
      <GestureDetector gesture={panGesture}>
        <Animated.View
          key={current.id}
          entering={FadeInUp}
          style={[styles.banner, animatedStyle]}
        >
          <View style={styles.marker} />
          <View style={styles.textWrap}>
            <ThemedText type="label" style={styles.title}>
              New like
            </ThemedText>
            <ThemedText style={styles.message}>{current.message}</ThemedText>
          </View>
          <Pressable
            onPress={animateOutAndDismiss}
            accessibilityLabel="Dismiss notification"
            hitSlop={12}
          >
            <MaterialCommunityIcons
              name="close"
              color={Palette.muted}
              size={20}
            />
          </Pressable>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    left: Spacing.lg,
    right: Spacing.lg,
    zIndex: 1000,
  },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    backgroundColor: Palette.elevated,
    borderWidth: 1,
    borderColor: Palette.hairline,
    padding: Spacing.lg,
    boxShadow: "0 8px 24px rgba(0, 0, 0, 0.6)",
  },
  marker: {
    width: 8,
    height: 8,
    backgroundColor: Palette.acid,
  },
  textWrap: {
    flex: 1,
    gap: Spacing.xs,
  },
  title: {
    color: Palette.acid,
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
  },
});
