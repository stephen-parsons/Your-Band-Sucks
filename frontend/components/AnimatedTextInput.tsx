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
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

const TIMING = { duration: Motion.base, easing: RevealEasing };

const toInputValue = (value: unknown): string =>
  typeof value === "string" ? value : "";

const AnimatedTextInput = ({
  label,
  value,
  error,
  onChangeText,
  onChange,
  isPassword,
  onFocus,
  onBlur,
  ...props
}: {
  label: string;
  value?: string | null;
  error?: string;
  isPassword?: boolean;
} & TextInputProps) => {
  const textInputBackgroundColor = useThemeColor(
    {},
    "textInputBackgroundColor",
  );
  const [showPassword, setShowPassword] = useState(false);
  const textValue = toInputValue(value);

  const animation = useSharedValue(textValue ? 1 : 0);
  const focus = useSharedValue(0);

  useEffect(() => {
    if (textValue) {
      animation.set(withTiming(1, TIMING));
    }
  }, [textValue, animation]);

  const labelStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(animation.get(), [0, 1], [0, -13]) },
      { scale: interpolate(animation.get(), [0, 1], [1, 0.8]) },
    ],
    color: interpolateColor(
      focus.get(),
      [0, 1],
      [Palette.muted, Palette.acid],
    ),
  }));

  const focusStyle = useAnimatedStyle(() => ({ opacity: focus.get() }));

  const handleFocus: NonNullable<TextInputProps["onFocus"]> = (event) => {
    focus.set(withTiming(1, TIMING));
    animation.set(withTiming(1, TIMING));
    onFocus?.(event);
  };

  const emitChange = (nextValue: unknown): void => {
    onChangeText?.(toInputValue(nextValue));
  };

  const handleChangeText = (text: string): void => {
    emitChange(text);
  };

  const handleChange: NonNullable<TextInputProps["onChange"]> = (event) => {
    emitChange(event.nativeEvent.text);
    onChange?.(event);
  };

  const readNativeText = (nativeEvent: { text?: string }): string =>
    toInputValue(nativeEvent.text ?? textValue);

  const handleEndEditing: NonNullable<TextInputProps["onEndEditing"]> = (
    event,
  ) => {
    emitChange(readNativeText(event.nativeEvent));
  };

  const handleBlur: NonNullable<TextInputProps["onBlur"]> = (event) => {
    const nextValue = readNativeText(event.nativeEvent as { text?: string });
    focus.set(withTiming(0, TIMING));
    animation.set(withTiming(nextValue ? 1 : 0, TIMING));
    emitChange(nextValue);
    onBlur?.(event);
  };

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
            labelStyle,
            error ? styles.labelError : null,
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
            value={textValue}
            secureTextEntry={isPassword && !showPassword}
            autoCapitalize={"none"}
            {...props}
            onFocus={handleFocus}
            onBlur={handleBlur}
            onEndEditing={handleEndEditing}
            onChangeText={handleChangeText}
            onChange={handleChange}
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
                color={Palette.muted}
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
