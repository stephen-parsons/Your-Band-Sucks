import { createContext, use, type ReactElement } from "react";
import {
  Pressable,
  StyleSheet,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { ThemedText, type ThemedTextProps } from "@/components/themed-text";
import { Palette, Radius, Spacing, Tints } from "@/constants/theme";

export type ButtonVariant = "primary" | "secondary" | "destructive";

const ButtonContext = createContext<ButtonVariant>("primary");

export const ButtonForeground: Record<ButtonVariant, string> = {
  primary: Palette.obsidian,
  secondary: Palette.bone,
  destructive: Palette.negative,
};

interface ButtonProps extends Omit<PressableProps, "style"> {
  variant?: ButtonVariant;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  variant = "primary",
  style,
  disabled,
  children,
  ...rest
}: ButtonProps): ReactElement {
  return (
    <ButtonContext value={variant}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: Boolean(disabled) }}
        disabled={disabled}
        style={({ pressed }) => [
          styles.base,
          variantStyles[variant],
          style,
          pressed ? pressedStyles[variant] : null,
          disabled ? styles.disabled : null,
        ]}
        {...rest}
      >
        {children}
      </Pressable>
    </ButtonContext>
  );
}

export function ButtonText({ style, ...rest }: ThemedTextProps): ReactElement {
  const variant = use(ButtonContext);
  return (
    <ThemedText
      type="label"
      weight="semibold"
      style={[textStyles[variant], style]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderWidth: 1,
    borderRadius: Radius.none,
  },
  disabled: {
    opacity: 0.4,
  },
});

const variantStyles = StyleSheet.create({
  primary: { backgroundColor: Palette.acid, borderColor: Palette.acid },
  secondary: {
    backgroundColor: Palette.surface,
    borderColor: Palette.hairline,
  },
  destructive: {
    backgroundColor: Palette.surface,
    borderColor: Tints.negativeBorder,
  },
});

const pressedStyles = StyleSheet.create({
  primary: { backgroundColor: Palette.bone, borderColor: Palette.bone },
  secondary: { backgroundColor: Palette.elevated, borderColor: Palette.acid },
  destructive: {
    backgroundColor: Palette.elevated,
    borderColor: Palette.negative,
  },
});

const textStyles = StyleSheet.create({
  primary: { color: ButtonForeground.primary, textAlign: "center" },
  secondary: { color: ButtonForeground.secondary, textAlign: "center" },
  destructive: { color: ButtonForeground.destructive, textAlign: "center" },
});
