import { useAuthenticator } from "@aws-amplify/ui-react-native";
import { signIn } from "aws-amplify/auth";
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

export default function SignIn() {
  const [showConfirmation, setShowConfirmation] = useState(false);
  const { toSignUp, toForgotPassword } = useAuthenticator();
  const [isModalVisible, setModalVisible] = useState(true);
  const { setIsLoading } = useLoadingContext();
  const router = useRouter();
  const [error, setError] = useState<Error | null>(null);
  const fields = [
    {
      name: "username",
      rules: { required: "We need to know who you are!" },
      label: "username or email",
    },
    { name: "password", rules: { required: "What's the password?" } },
  ];

  const {
    control,
    formState: { errors, isValid },
    getValues,
  } = useForm({ mode: "onChange" });

  if (showConfirmation) {
    //if they have not previously confirmed thier email
    //they need to do it here before they can sign in
    //they may need to revisit this screen after confirming
    return (
      <ConfirmSignUp
        username={getValues().username}
        setShowSignInScreen={() => setModalVisible(true)}
      />
    );
  }

  return (
    <AuthShell visible={isModalVisible} title="Sign in to check out new music!">
      <View style={authStyles.fields}>
        {fields.map(({ name, rules, label }) => (
          <Controller
            control={control}
            rules={rules}
            name={name}
            key={name}
            render={({ field: { value, onChange } }) => {
              const passwordProps = {
                autoCorrect: false, // Recommended to disable autocorrect for passwords
                textContentType: "password", // Helps with autofill/keychain integration (iOS)
                autoComplete: "current-password", // Helps with autofill (Android & cross-platform)
              };
              return (
                <AnimatedTextInput
                  error={errors[name]?.message}
                  onChangeText={onChange}
                  key={name}
                  label={label || name}
                  value={value}
                  isPassword={name === "password"}
                  {...(name === "password" && (passwordProps as any))}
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
            const { username, password } = getValues();
            setIsLoading(true);
            setModalVisible(false);
            const response = await signIn({
              username,
              password,
              options: { authFlowType: "USER_SRP_AUTH" },
            });
            if (response.nextStep.signInStep === "CONFIRM_SIGN_UP") {
              console.log("Confirm sign up");
              setShowConfirmation(true);
              setIsLoading(false);
              return;
            }
            if (response.nextStep.signInStep === "RESET_PASSWORD") {
              setIsLoading(false);
              toForgotPassword();
              return;
            }
            if (response.isSignedIn == true) router.push("/profile");
          } catch (e: any) {
            console.error(e);
            console.error(e.underlyingError);
            setModalVisible(true);
            setIsLoading(false);
            setError(e);
          }
        }}
      >
        <ButtonText>Log in</ButtonText>
      </Button>

      {error ? <AuthError>Uh oh! Try again. {error.message}</AuthError> : null}

      <LinksContainer style={authStyles.links}>
        <LinkButton onPress={toForgotPassword}>
          <ThemedText type="label">Forgot Password?</ThemedText>
        </LinkButton>
        <LinkButton onPress={toSignUp}>
          <ThemedText type="label">Sign Up</ThemedText>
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
