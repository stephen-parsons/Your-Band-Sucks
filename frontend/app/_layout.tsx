import { ThemeProvider } from "@react-navigation/native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import "react-native-reanimated";

import { LikeNotificationBanner } from "@/components/LikeNotificationBanner";
import { AudioEngineProvider } from "@/audio/AudioEngineProvider";
import { PostContextProvider } from "@/components/PostProvider";
import { WebSocketProvider } from "@/components/WebSocketProvider";
import { amplifyTheme, navigationTheme } from "@/constants/appThemes";
import { Palette } from "@/constants/theme";
import {
  ThemeProvider as AmplifyThemeProvider,
  Authenticator,
} from "@aws-amplify/ui-react-native";
import { Amplify } from "aws-amplify";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AWSConfig } from "@/app.config";
import { AppUserProvider } from "@/components/AppUserProvider";
import { AuthContainer } from "@/components/auth/AuthContainer";
import ConfirmResetPassword from "@/components/auth/ConfirmResetPassword";
import ForgotPassword from "@/components/auth/ForgotPassword";
import SignIn from "@/components/auth/SignIn";
import SignUp from "@/components/auth/SignUp";
import PageLoader from "@/components/PageLoader";
import Constants from "expo-constants";
import { Appearance } from "react-native";
import AuthProvider from "./auth";

const {
  userPoolId,
  userPoolClientId,
  identityPoolId,
  awsRegion,
  imagesBucket,
} = Constants.expoConfig?.extra as AWSConfig;

if (
  !userPoolId ||
  !userPoolClientId ||
  !identityPoolId ||
  !imagesBucket ||
  !awsRegion
)
  throw new Error("Missing required AWS configs!!");

Amplify.configure({
  Auth: {
    Cognito: {
      userPoolId,
      userPoolClientId,
      identityPoolId,
    },
  },
  Storage: {
    S3: {
      region: awsRegion,
      buckets: {
        [imagesBucket]: {
          bucketName: imagesBucket,
          region: awsRegion,
        },
      },
    },
  },
});

export const unstable_settings = {
  anchor: "(tabs)",
};

Appearance.setColorScheme("dark");

const rootStyle = { flex: 1, backgroundColor: Palette.obsidian };

export default function RootLayout() {
  return (
    <ThemeProvider value={navigationTheme}>
      <GestureHandlerRootView style={rootStyle}>
        <SafeAreaProvider>
          <PageLoader>
            <AmplifyThemeProvider colorMode="dark" theme={amplifyTheme}>
              <Authenticator.Provider>
                <Authenticator
                  loginMechanisms={["email", "username"]}
                  signUpAttributes={["email"]}
                  Container={(props) => (
                    <AuthContainer {...props} style={rootStyle} />
                  )}
                  components={{
                    SignIn: SignIn,
                    SignUp: SignUp,
                    ForgotPassword: ForgotPassword,
                    ConfirmResetPassword: ConfirmResetPassword,
                  }}
                >
                  <AuthProvider>
                    <AppUserProvider>
                      <WebSocketProvider>
                        <AudioEngineProvider>
                          <PostContextProvider>
                            <Stack>
                              <Stack.Screen
                                name="(tabs)"
                                options={{ headerShown: false, animation: "fade" }}
                              />
                            </Stack>
                            <LikeNotificationBanner />
                          </PostContextProvider>
                        </AudioEngineProvider>
                      </WebSocketProvider>
                    </AppUserProvider>
                  </AuthProvider>
                </Authenticator>
              </Authenticator.Provider>
            </AmplifyThemeProvider>
          </PageLoader>
        </SafeAreaProvider>
        <StatusBar style="light" />
      </GestureHandlerRootView>
    </ThemeProvider>
  );
}
