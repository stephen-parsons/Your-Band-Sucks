import {
  Authenticator,
  useAuthenticator,
} from "@aws-amplify/ui-react-native";
import type { ReactElement, ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";

const CUSTOM_AUTH_ROUTES = new Set([
  "signIn",
  "signUp",
  "confirmSignUp",
  "forgotPassword",
  "confirmResetPassword",
]);

interface AuthContainerProps {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function AuthContainer({
  children,
  style,
}: AuthContainerProps): ReactElement {
  const { route } = useAuthenticator();

  if (CUSTOM_AUTH_ROUTES.has(route)) {
    return <View style={style}>{children}</View>;
  }

  return (
    <Authenticator.Container style={style}>{children}</Authenticator.Container>
  );
}
