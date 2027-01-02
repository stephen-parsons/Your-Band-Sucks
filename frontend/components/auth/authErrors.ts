const AUTH_ERROR_MESSAGES: Record<string, string> = {
  CodeMismatchException:
    "That code does not match. Try again or resend a new code.",
  ExpiredCodeException: "That code expired. Request a new one.",
  InvalidPasswordException:
    "That password does not meet the account requirements.",
  InvalidParameterException:
    "This account needs a verified email before the password can be reset.",
  LimitExceededException: "Too many attempts. Wait a bit and try again.",
  TooManyFailedAttemptsException:
    "Too many attempts. Wait a bit and try again.",
  TooManyRequestsException: "Too many attempts. Wait a bit and try again.",
  UserNotConfirmedException:
    "Confirm your email before resetting your password.",
};

interface NamedError {
  name?: unknown;
  message?: unknown;
}

function asNamedError(error: unknown): NamedError | null {
  if (typeof error !== "object" || error === null) {
    return null;
  }

  return error as NamedError;
}

export function getAuthErrorMessage(error: unknown): string {
  const namedError = asNamedError(error);
  const name = namedError?.name;
  if (typeof name === "string" && AUTH_ERROR_MESSAGES[name]) {
    return AUTH_ERROR_MESSAGES[name];
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  const message = namedError?.message;
  if (typeof message === "string" && message.length > 0) {
    return message;
  }

  return "Please try again.";
}
