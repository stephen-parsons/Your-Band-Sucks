import { useAuthenticator } from "@aws-amplify/ui-react-native";
import { confirmResetPassword, resetPassword } from "aws-amplify/auth";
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

const PASSWORD_PATTERN =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;

const PASSWORD_RULE_MESSAGE =
  "Password must be at least 8 characters, with 1 uppercase, 1 lowercase, 1 number, and 1 symbol (@$!%*?&)";

const newPasswordProps: TextInputProps = {
  autoCorrect: false,
  textContentType: "newPassword",
  autoComplete: "new-password",
  importantForAutofill: "yes",
};

const confirmPasswordProps: TextInputProps = {
  autoCorrect: false,
  textContentType: "oneTimeCode",
  autoComplete: "off",
  importantForAutofill: "no",
};

const codeInputProps: TextInputProps = {
  autoCorrect: false,
  autoCapitalize: "none",
  keyboardType: "number-pad",
  textContentType: "oneTimeCode",
  autoComplete: "one-time-code",
};

interface ConfirmResetPasswordFormValues {
  username: string;
  code: string;
  password: string;
  "confirm password": string;
}

interface ConfirmResetPasswordScreenProps {
  username?: string;
  deliveryHint?: string | null;
}

export function ConfirmResetPasswordScreen({
  username: usernameProp,
  deliveryHint,
}: ConfirmResetPasswordScreenProps): ReactElement {
  const { toSignIn, username: authenticatorUsername } = useAuthenticator();
  const username = usernameProp ?? authenticatorUsername ?? "";
  const [isModalVisible, setModalVisible] = useState(true);
  const { setIsLoading } = useLoadingContext();
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    deliveryHint ?? null,
  );

  const {
    control,
    formState: { errors, isValid },
    getValues,
  } = useForm<ConfirmResetPasswordFormValues>({
    mode: "onChange",
    defaultValues: {
      username,
      code: "",
      password: "",
      "confirm password": "",
    },
  });

  const handleConfirmResetPassword = async (): Promise<void> => {
    const { code, password } = getValues();

    try {
      setError(null);
      setIsLoading(true);
      setModalVisible(false);
      await confirmResetPassword({
        username,
        confirmationCode: code,
        newPassword: password,
      });
      setIsLoading(false);
      toSignIn();
    } catch (caughtError: unknown) {
      setModalVisible(true);
      setIsLoading(false);
      setError(getAuthErrorMessage(caughtError));
    }
  };

  const handleResendCode = async (): Promise<void> => {
    try {
      setError(null);
      setIsLoading(true);
      const result = await resetPassword({ username });
      const destination = result.nextStep.codeDeliveryDetails?.destination;
      setStatusMessage(
        destination
          ? `Check ${destination} for a new code.`
          : "A new code is on the way.",
      );
    } catch (caughtError: unknown) {
      setError(getAuthErrorMessage(caughtError));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthShell visible={isModalVisible} title="Set a new password">
      {statusMessage ? (
        <ThemedText type="muted">{statusMessage}</ThemedText>
      ) : null}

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
              editable={false}
            />
          )}
        />
        <Controller
          control={control}
          name="code"
          rules={{ required: "Check your email for the code" }}
          render={({ field: { value, onChange } }) => (
            <AnimatedTextInput
              error={errors.code?.message}
              onChangeText={onChange}
              label="code"
              value={value}
              {...codeInputProps}
            />
          )}
        />
        <Controller
          control={control}
          name="password"
          rules={{
            required: "Make it a good one!",
            pattern: {
              value: PASSWORD_PATTERN,
              message: PASSWORD_RULE_MESSAGE,
            },
          }}
          render={({ field: { value, onChange } }) => (
            <AnimatedTextInput
              error={errors.password?.message}
              onChangeText={onChange}
              label="password"
              value={value}
              isPassword
              {...newPasswordProps}
            />
          )}
        />
        <Controller
          control={control}
          name="confirm password"
          rules={{
            required: "Make sure you've got it right",
            validate: (value: string) =>
              value === getValues().password || "Passwords do not match",
          }}
          render={({ field: { value, onChange } }) => (
            <AnimatedTextInput
              error={errors["confirm password"]?.message}
              onChangeText={onChange}
              label="confirm password"
              value={value}
              isPassword
              {...confirmPasswordProps}
            />
          )}
        />
      </View>

      <Button disabled={!isValid} onPress={handleConfirmResetPassword}>
        <ButtonText>Reset password</ButtonText>
      </Button>

      <Button onPress={handleResendCode} variant="secondary">
        <ButtonText>Resend code</ButtonText>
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

export default function ConfirmResetPassword(): ReactElement {
  return <ConfirmResetPasswordScreen />;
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
