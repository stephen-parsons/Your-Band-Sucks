import { reveal } from "@/constants/motion";
import { Palette, Spacing } from "@/constants/theme";
import { FontAwesome5, MaterialCommunityIcons } from "@expo/vector-icons";
import { signOut } from "aws-amplify/auth";
import { useState, type ReactNode } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";
import { ThemedText } from "../themed-text";
import { Button, ButtonText } from "./Button";
import { modalStyles } from "./Surface";

const ENTERING = reveal();

export function Header({
  text,
  signOut: showSignOut,
  action,
}: {
  text: string;
  signOut?: boolean;
  /** Optional control shown at the trailing edge. */
  action?: ReactNode;
}) {
  const [isModalVisible, setModalVisible] = useState(false);
  return (
    <>
      <View style={styles.header}>
        <View style={styles.marker} />
        <ThemedText
          type="subtitle"
          accessibilityRole="header"
          style={styles.title}
        >
          {text}
        </ThemedText>
        {action}
        {showSignOut ? (
          <Pressable
            style={styles.iconButton}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Sign out"
            onPress={() => {
              setModalVisible(true);
            }}
          >
            <FontAwesome5 name="sign-out-alt" size={16} color={Palette.bone} />
          </Pressable>
        ) : null}
      </View>

      {showSignOut ? (
        <Modal
          visible={isModalVisible}
          animationType="fade"
          transparent={true}
          onRequestClose={() => setModalVisible(false)}
        >
          <View style={modalStyles.overlay}>
            <Animated.View entering={ENTERING} style={modalStyles.card}>
              <View style={modalStyles.header}>
                <ThemedText type="subtitle" style={modalStyles.title}>
                  Do you want to sign out?
                </ThemedText>
                <Pressable
                  onPress={() => setModalVisible(false)}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel="Close"
                >
                  <MaterialCommunityIcons
                    name="close"
                    color={Palette.muted}
                    size={22}
                  />
                </Pressable>
              </View>

              <Button
                //TODO: show loader
                onPress={() => signOut()}
              >
                <ButtonText>See ya!</ButtonText>
              </Button>
            </Animated.View>
          </View>
        </Modal>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    minHeight: 56,
    paddingVertical: Spacing.md,
    backgroundColor: Palette.obsidian,
    borderBottomWidth: 1,
    borderBottomColor: Palette.hairline,
  },
  marker: {
    width: 8,
    height: 8,
    backgroundColor: Palette.acid,
  },
  title: {
    flex: 1,
    textTransform: "uppercase",
    letterSpacing: -0.4,
  },
  iconButton: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Palette.hairline,
    backgroundColor: Palette.surface,
  },
});
