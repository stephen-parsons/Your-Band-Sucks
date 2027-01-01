import { useAuthContext } from "@/app/auth";
import { ErrorModal } from "@/components/ErrorModal";
import { Loader } from "@/components/ui/Loader";
import { Palette } from "@/constants/theme";
import { useErrorRetry } from "@/hooks/use-error-retry";
import { UserService } from "@/service/user";
import { HttpError } from "@/util/httpError";
import {
  PropsWithChildren,
  ReactElement,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { StyleSheet, View } from "react-native";

/**
 * Resolves or creates the app User, then mounts children that require a userId.
 */
export function AppUserProvider({
  children,
}: PropsWithChildren): ReactElement {
  const { apiClient, isAuthenticated, getIdToken, getAccessToken } =
    useAuthContext();
  const [isReady, setIsReady] = useState<boolean>(false);
  const [error, setError] = useState<Error | null>(null);
  const { retryCount, onRetry } = useErrorRetry();
  const bootstrapInFlightRef = useRef<boolean>(false);
  const isMountedRef = useRef<boolean>(true);
  const service = useMemo(() => new UserService(apiClient), [apiClient]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const idToken = getIdToken();
  const accessToken = getAccessToken();
  const hasTokens = Boolean(idToken && accessToken);

  const bootstrap = useCallback(async (): Promise<void> => {
    if (bootstrapInFlightRef.current) {
      return;
    }

    const currentIdToken = getIdToken();
    if (!currentIdToken) {
      setError(new Error("Something went wrong."));
      return;
    }

    bootstrapInFlightRef.current = true;
    try {
      console.info("Bootstrapping app user...");
      const existing = await service.getUserProfile();
      if (existing === null) {
        try {
          await service.createNewUser(currentIdToken);
        } catch (e) {
          if (!(e instanceof HttpError) || e.status !== 409) {
            throw e;
          }
        }

        const created = await service.getUserProfile();
        if (created === null) {
          throw new Error("Failed to create user.");
        }
      }

      if (!isMountedRef.current) {
        return;
      }
      setError(null);
      setIsReady(true);
    } catch (e) {
      console.error(e);
      if (isMountedRef.current) {
        setError(e as Error);
      }
    } finally {
      bootstrapInFlightRef.current = false;
    }
  }, [service, getIdToken]);

  useEffect(() => {
    if (!isAuthenticated || !hasTokens || isReady || error) {
      return;
    }
    void bootstrap();
  }, [isAuthenticated, hasTokens, isReady, error, bootstrap]);

  if (isReady) {
    return <>{children}</>;
  }

  return (
    <View style={styles.container}>
      <ErrorModal
        visible={error !== null}
        error={error}
        retryCount={retryCount}
        onRetry={() => onRetry(() => setError(null))}
      />
      {error === null ? <Loader /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Palette.obsidian,
  },
});
