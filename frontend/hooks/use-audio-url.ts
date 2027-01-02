import { shouldRenewAudioUrl } from "@/audio/audioUrl";
import { usePostContext } from "@/components/PostProvider";
import { useCallback, useEffect, useRef, useState } from "react";

interface UseAudioUrlArgs {
  songId: number;
  url: string;
  urlExpiresAt?: string;
}

interface UseAudioUrlResult {
  url: string;
  ensureFreshUrl: () => Promise<string>;
}

/**
 * Keeps a playable audio URL and renews it when it is missing, expired, or
 * about to expire.
 */
export default function useAudioUrl({
  songId,
  url,
  urlExpiresAt,
}: UseAudioUrlArgs): UseAudioUrlResult {
  const { service } = usePostContext();
  const [currentUrl, setCurrentUrl] = useState(url);
  const expiresAtRef = useRef(urlExpiresAt);
  const urlRef = useRef(url);
  const pendingRef = useRef<Promise<string> | null>(null);

  useEffect(() => {
    urlRef.current = url;
    expiresAtRef.current = urlExpiresAt;
    setCurrentUrl(url);
  }, [url, urlExpiresAt]);

  const ensureFreshUrl = useCallback(async (): Promise<string> => {
    if (!shouldRenewAudioUrl(expiresAtRef.current)) {
      return urlRef.current;
    }
    if (pendingRef.current) {
      return pendingRef.current;
    }

    const request = service.getAudioUrl(songId).then((fresh) => {
      if (!fresh.url || !fresh.urlExpiresAt) {
        throw new Error("Failed to refresh audio url");
      }
      urlRef.current = fresh.url;
      expiresAtRef.current = fresh.urlExpiresAt;
      setCurrentUrl(fresh.url);
      return fresh.url;
    });
    pendingRef.current = request;
    try {
      return await request;
    } finally {
      pendingRef.current = null;
    }
  }, [service, songId]);

  return { url: currentUrl, ensureFreshUrl };
}
