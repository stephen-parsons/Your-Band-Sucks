import type { ReactElement } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { Palette } from "@/constants/theme";

interface LoaderProps {
  style?: StyleProp<ViewStyle>;
}

/** Spinner centered in the available space. */
export function Loader({ style }: LoaderProps): ReactElement {
  return (
    <View style={[styles.container, style]}>
      <ActivityIndicator
        size="large"
        color={Palette.acid}
        accessibilityLabel="Loading"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
