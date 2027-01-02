import { autoSignIn, confirmSignUp, resendSignUpCode } from "aws-amplify/auth";
import { useRouter } from "expo-router";
import { Dispatch, SetStateAction, useCallback, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Pressable, PressableProps, View, ViewProps } from "react-native";
import AnimatedTextInput from "../AnimatedTextInput";
import { useLoadingContext } from "../PageLoader";
import { Button, ButtonText } from "../ui/Button";
import { AuthError, AuthShell, authStyles } from "./AuthShell";

export default function ConfirmSignUp({
  username,
  setShowSignInScreen,
}: {
  username: string;
  setShowSignInScreen?: Dispatch<SetStateAction<boolean>>;
}) {
  const [isModalVisible, setModalVisible] = useState(true);
  const { setIsLoading } = useLoadingContext();
  const router = useRouter();
  const [error, setError] = useState(false);
  const fields = [
    {
      name: "username",
      rules: { required: "We need to know who you are!" },
      defaultValue: username,
    },
    { name: "code", rules: { required: "Check your email for the code" } },
  ];
  const {
    control,
    formState: { errors, isValid },
    getValues,
  } = useForm({ mode: "onChange" });

  const handleConfirmSignUp = useCallback(
    async (username: string, confirmationCode: string) => {
      try {
        setIsLoading(true);
        setModalVisible(false);
        // Call the confirmSignUp API with the username and confirmation code
        const result = await confirmSignUp({ username, confirmationCode });

        // Check the next step in the result
        if (result.isSignUpComplete) {
          console.log("Sign up complete, signing user in.");
          try {
            await autoSignIn();
            router.push("/profile");
          } catch (e: any) {
            //if not able to auto-sign in, render sign in screen
            console.error(e);
            setModalVisible(false);
            setShowSignInScreen?.(true);
          }
        }
      } catch (error: any) {
        setModalVisible(true);
        setIsLoading(false);
        setError(error.message);
        console.error("Error confirming sign up:", error);
        // Handle specific errors, e.g., incorrect code, user not found, etc.
      }
    },
    [],
  );

  return (
    <AuthShell visible={isModalVisible} title="Let's make sure we got it right">
      <View style={authStyles.fields}>
        {fields.map(({ name, rules, defaultValue }) => (
          <Controller
            control={control}
            rules={rules}
            name={name}
            key={name}
            defaultValue={defaultValue}
            render={({ field: { value, onChange } }) => {
              return (
                <AnimatedTextInput
                  error={errors[name]?.message?.toString()}
                  onChangeText={onChange}
                  key={name}
                  label={name}
                  value={value}
                  //disable the username field
                  editable={name !== "username"}
                />
              );
            }}
          ></Controller>
        ))}
      </View>

      <Button
        disabled={!isValid}
        onPress={async () => {
          const { code } = getValues();
          await handleConfirmSignUp(username, code);
        }}
      >
        <ButtonText>I&apos;m ready to party!</ButtonText>
      </Button>

      <Button
        disabled={!isValid}
        onPress={async () => {
          await resendSignUpCode({ username });
        }}
        variant="secondary"
      >
        <ButtonText>Resend code</ButtonText>
      </Button>

      {error ? <AuthError>Uh oh! Try again.</AuthError> : null}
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
