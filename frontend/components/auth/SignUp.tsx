import { useAuthenticator } from "@aws-amplify/ui-react-native";
import { signUp } from "aws-amplify/auth";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Pressable, PressableProps, View, ViewProps } from "react-native";
import AnimatedTextInput from "../AnimatedTextInput";
import { useLoadingContext } from "../PageLoader";
import { ThemedText } from "../themed-text";
import { Button, ButtonText } from "../ui/Button";
import { AuthError, AuthShell, authStyles } from "./AuthShell";
import ConfirmSignUp from "./ConfirmSignUp";

export default function SignUp() {
  const { toSignIn, toForgotPassword, codeDeliveryDetails } =
    useAuthenticator();
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [isModalVisible, setModalVisible] = useState(true);
  const { setIsLoading } = useLoadingContext();
  const router = useRouter();
  const [error, setError] = useState(false);
  const fields = [
    {
      name: "email",
      rules: {
        required: "We need to know who you are!",
        pattern: {
          value: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
          message: "Come on man, that's not email!",
        },
      },
    },
    {
      name: "password",
      rules: {
        required: "Make it a good one!",
        pattern: {
          value:
            /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/,
          message:
            "Password must be at least 8 characters, with 1 uppercase, 1 lowercase, 1 number, and 1 symbol (@$!%*?&)",
        },
      },
    },
    {
      name: "confirm password",
      rules: {
        required: "Make sure you got it right",
        validate: (value: string) =>
          value === getValues().password || "Passwords do not match",
      },
    },
    { name: "username", rules: { required: "Just for fun!" } },
    { name: "name", rules: { required: "Please provide your full name" } },
  ];
  const {
    control,
    formState: { errors, isValid },
    getValues,
  } = useForm({ mode: "onChange" });

  if (showConfirmation) {
    return <ConfirmSignUp username={getValues().username} />;
  }

  return (
    <AuthShell visible={isModalVisible} title="Nice to meet you!">
      <View style={authStyles.fields}>
        {fields.map(({ name, rules }) => (
          <Controller
            control={control}
            name={name}
            rules={rules}
            key={name}
            render={({ field: { value, onChange } }) => {
              const passwordProps = {
                autoCorrect: false, // Recommended to disable autocorrect for passwords
                textContentType: "password", // Helps with autofill/keychain integration (iOS)
                autoComplete: "current-password", // Helps with autofill (Android & cross-platform)
              };
              const isPassword =
                name === "password" || name === "confirm password";
              return (
                <AnimatedTextInput
                  error={errors[name]?.message}
                  onChangeText={onChange}
                  key={name}
                  value={value}
                  label={name}
                  isPassword={isPassword}
                  {...(isPassword && (passwordProps as any))}
                />
              );
            }}
          ></Controller>
        ))}
      </View>

      <Button
        disabled={!isValid}
        onPress={async () => {
          try {
            const { email, password, username, name } = getValues();
            setIsLoading(true);
            setModalVisible(false);
            const response = await signUp({
              username,
              password,
              options: {
                autoSignIn: true,
                userAttributes: { email, name },
              },
            });
            if (response.isSignUpComplete == true) router.push("/profile");
            else if (response.nextStep.signUpStep === "CONFIRM_SIGN_UP") {
              console.log("Confirm sign up");
              setIsLoading(false);
              setShowConfirmation(true);
            }
          } catch (e: any) {
            setError(e.message);
            setModalVisible(true);
            setIsLoading(false);
          }
        }}
      >
        <ButtonText>Let&apos;s go!</ButtonText>
      </Button>

      {error ? <AuthError>Uh oh! Try again. {error}</AuthError> : null}

      <LinksContainer style={authStyles.links}>
        <LinkButton onPress={toSignIn}>
          <ThemedText type="label">Back to sign in</ThemedText>
        </LinkButton>
        <LinkButton onPress={toForgotPassword}>
          <ThemedText type="label">I forgot my Password</ThemedText>
        </LinkButton>
      </LinksContainer>
    </AuthShell>
  );
}

export function LinksContainer({ children, style, ...props }: ViewProps) {
  return (
    <View {...props} style={[style]}>
      {children}
    </View>
  );
}

export function LinkButton(props: PressableProps) {
  return <Pressable accessibilityRole="link" hitSlop={10} {...props} />;
}
