import { useAuthenticator } from "@aws-amplify/ui-react-native";
import { resetPassword } from "aws-amplify/auth";
import { useState, type ReactElement } from "react";
import { Controller, useForm } from "react-hook-form";
import {
  Pressable,
  type PressableProps,
  type TextInputProps,
  View,
  type ViewProps,
} from "react-native";
import AnimatedTextInput from "../AnimatedTextInput";
import { useLoadingContext } from "../PageLoader";
import { ThemedText } from "../themed-text";
import { Button, ButtonText } from "../ui/Button";
import { getAuthErrorMessage } from "./authErrors";
import { AuthError, AuthShell, authStyles } from "./AuthShell";
import { ConfirmResetPasswordScreen } from "./ConfirmResetPassword";

const usernameInputProps: TextInputProps = {
  autoCorrect: false,
  autoCapitalize: "none",
  textContentType: "username",
  autoComplete: "username",
};

interface ForgotPasswordFormValues {
  username: string;
}

interface PendingReset {
  username: string;
  deliveryHint: string | null;
}

export default function ForgotPassword(): ReactElement {
  const { toSignIn } = useAuthenticator();
  const [pendingReset, setPendingReset] = useState<PendingReset | null>(null);
  const [isModalVisible, setModalVisible] = useState(true);
  const { setIsLoading } = useLoadingContext();
  const [error, setError] = useState<string | null>(null);

  const {
    control,
    formState: { errors, isValid },
    getValues,
  } = useForm<ForgotPasswordFormValues>({
    mode: "onChange",
    defaultValues: { username: "" },
  });

  const handleResetPassword = async (): Promise<void> => {
    const username = getValues().username.trim();

    try {
      setError(null);
      setIsLoading(true);
      setModalVisible(false);
      const result = await resetPassword({ username });

      if (result.nextStep.resetPasswordStep === "DONE") {
        setIsLoading(false);
        toSignIn();
        return;
      }

      const destination = result.nextStep.codeDeliveryDetails?.destination;
      setPendingReset({
        username,
        deliveryHint: destination
          ? `Check ${destination} for the reset code.`
          : "Check your email for the reset code.",
      });
      setIsLoading(false);
    } catch (caughtError: unknown) {
      setModalVisible(true);
      setIsLoading(false);
      setError(getAuthErrorMessage(caughtError));
    }
  };

  if (pendingReset) {
    return (
      <ConfirmResetPasswordScreen
        username={pendingReset.username}
        deliveryHint={pendingReset.deliveryHint}
      />
    );
  }

  return (
    <AuthShell visible={isModalVisible} title="Reset your password">
      <View style={authStyles.fields}>
        <Controller
          control={control}
          name="username"
          rules={{ required: "We need to know who you are!" }}
          render={({ field: { value, onChange } }) => (
            <AnimatedTextInput
              error={errors.username?.message}
              onChangeText={onChange}
              label="username or email"
              value={value}
              {...usernameInputProps}
            />
          )}
        />
      </View>

      <Button disabled={!isValid} onPress={handleResetPassword}>
        <ButtonText>Send code</ButtonText>
      </Button>

      {error ? <AuthError>Uh oh! Try again. {error}</AuthError> : null}

      <LinksContainer style={authStyles.links}>
        <LinkButton onPress={toSignIn}>
          <ThemedText type="label">Back to sign in</ThemedText>
        </LinkButton>
      </LinksContainer>
    </AuthShell>
  );
}

function LinksContainer({
  children,
  style,
  ...props
}: ViewProps): ReactElement {
  return (
    <View {...props} style={[style]}>
      {children}
    </View>
  );
}

function LinkButton(props: PressableProps): ReactElement {
  return <Pressable accessibilityRole="link" hitSlop={10} {...props} />;
}
