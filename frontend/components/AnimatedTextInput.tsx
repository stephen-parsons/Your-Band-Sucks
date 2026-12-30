import { ThemedText } from "@/components/themed-text";
import { RevealEasing } from "@/constants/motion";
import {
  FontFamily,
  FontSize,
  Motion,
  Palette,
  Radius,
  Spacing,
} from "@/constants/theme";
import { useThemeColor } from "@/hooks/use-theme-color";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import React, { memo, useEffect, useState } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  TextInputProps,
  type TextStyle,
  View,
} from "react-native";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

const TIMING = { duration: Motion.base, easing: RevealEasing };

const AnimatedTextInput = ({
  label,
  value,
  error,
  onChangeText,
  isPassword,
  ...props
}: {
  label: string;
  value: any;
  error?: string;
  isPassword?: boolean;
} & TextInputProps) => {
  const textInputBackgroundColor = useThemeColor(
    {},
    "textInputBackgroundColor",
  );
  const [isFocused, setIsFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const animation = useSharedValue(value ? 1 : 0);
  const focus = useSharedValue(0);

  useEffect(() => {
    animation.set(withTiming(isFocused || value ? 1 : 0, TIMING));
    focus.set(withTiming(isFocused ? 1 : 0, TIMING));
  }, [value, isFocused, animation, focus]);

  const labelStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(animation.get(), [0, 1], [0, -13]) },
      { scale: interpolate(animation.get(), [0, 1], [1, 0.8]) },
    ],
  }));

  const focusStyle = useAnimatedStyle(() => ({ opacity: focus.get() }));

  return (
    <View style={styles.wrapper}>
      <View
        style={[
          styles.inputContainer,
          { backgroundColor: textInputBackgroundColor },
          error ? styles.inputContainerError : null,
        ]}
      >
        {error ? null : (
          <Animated.View
            pointerEvents="none"
            style={[styles.focusBorder, focusStyle]}
          />
        )}

        {/* Floating Label */}
        <Animated.Text
          pointerEvents="none"
          numberOfLines={1}
          style={[
            styles.label,
            isFocused ? styles.labelFocused : null,
            error ? styles.labelError : null,
            labelStyle,
          ]}
        >
          {label}
        </Animated.Text>

        <View style={styles.innerRow}>
          <TextInput
            style={[styles.input, Platform.OS === "web" ? webInputStyle : null]}
            accessibilityLabel={label}
            selectionColor={Palette.acid}
            keyboardAppearance="dark"
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            value={value}
            onChangeText={onChangeText}
            secureTextEntry={isPassword && !showPassword}
            autoCapitalize={"none"}
            {...props}
          />

          {isPassword ? (
            <Pressable
              onPress={() => setShowPassword((prev) => !prev)}
              style={styles.iconContainer}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={
                showPassword ? "Hide password" : "Show password"
              }
            >
              <MaterialCommunityIcons
                name={showPassword ? "eye-off" : "eye"}
                size={20}
                color={isFocused ? Palette.acid : Palette.muted}
              />
            </Pressable>
          ) : null}
        </View>
      </View>

      {error ? <ThemedText style={styles.errorText}>{error}</ThemedText> : null}
    </View>
  );
};

const webInputStyle = { outlineStyle: "none" } as unknown as TextStyle;

const styles = StyleSheet.create({
  wrapper: {
    width: "100%",
    gap: Spacing.xs,
  },
  inputContainer: {
    height: 56,
    paddingHorizontal: Spacing.md,
    borderWidth: 1,
    borderColor: Palette.hairline,
    borderRadius: Radius.none,
    justifyContent: "center",
  },
  inputContainerError: {
    borderColor: Palette.negative,
  },
  focusBorder: {
    position: "absolute",
    top: -1,
    right: -1,
    bottom: -1,
    left: -1,
    borderWidth: 1,
    borderColor: Palette.acid,
  },
  innerRow: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: Spacing.sm,
  },
  label: {
    position: "absolute",
    left: Spacing.md,
    right: 44,
    fontFamily: FontFamily.mono.medium,
    fontSize: FontSize.sm,
    lineHeight: 18,
    letterSpacing: 1,
    textTransform: "uppercase",
    color: Palette.muted,
    transformOrigin: "left center",
  },
  labelFocused: {
    color: Palette.acid,
  },
  labelError: {
    color: Palette.negative,
  },
  input: {
    flex: 1,
    height: "100%",
    fontFamily: FontFamily.sans.regular,
    fontSize: 16,
    color: Palette.bone,
    paddingTop: 20,
    paddingBottom: 4,
    paddingHorizontal: 0,
  },
  iconContainer: {
    height: "100%",
    justifyContent: "center",
  },
  errorText: {
    color: Palette.negative,
    fontSize: FontSize.sm,
    lineHeight: 18,
  },
});

export default memo(AnimatedTextInput);
