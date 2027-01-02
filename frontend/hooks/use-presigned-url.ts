import { getUrl } from "aws-amplify/storage";
import { useEffect, useState } from "react";

const DEFAULT_PRESIGNED_URL_EXPIRATION = 3600;

export default function usePresignedUrl(
  bucket: string,
  key: string,
  expiration?: number,
) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function getPresignedUrl(nextKey: string): Promise<void> {
      try {
        setIsLoading(true);
        setError(null);
        setUrl(null);
        const result = await getUrl({
          path: nextKey,
          options: {
            bucket,
            // Optional: validate existence and customize URL expiry
            validateObjectExistence: true, // Check if the object exists
            expiresIn: expiration || DEFAULT_PRESIGNED_URL_EXPIRATION,
          },
        });
        if (cancelled) {
          return;
        }
        setUrl(result.url.toString());
      } catch (e) {
        console.error(e);
        if (!cancelled) {
          setError(e as Error);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    if (key) {
      void getPresignedUrl(key);
    } else {
      setUrl(null);
      setError(null);
      setIsLoading(false);
    }

    return () => {
      cancelled = true;
    };
  }, [bucket, expiration, key]);

  return { url, error, isLoading };
}
