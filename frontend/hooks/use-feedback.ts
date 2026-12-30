import { usePostContext } from "@/components/PostProvider";
import { Feedback } from "@/service/posts";
import { HttpError } from "@/util/httpError";
import { sanitizeFeedback } from "@/util/sanitizeFeedback";
import { useCallback, useEffect, useRef, useState } from "react";

const FORBIDDEN = 403;
const LIMIT_REACHED = 409;

interface FeedbackState {
  items: Feedback[];
  nextCursor: number | null;
  canLeaveFeedback: boolean;
  remaining: number;
  limit: number;
}

interface UseFeedbackResult {
  feedback: FeedbackState | null;
  loadError: string | null;
  isLoadingMore: boolean;
  loadMoreError: string | null;
  isSubmitting: boolean;
  submitError: string | null;
  retry: () => void;
  loadMore: () => void;
  /** Resolves true when the feedback was saved. */
  submit: (draft: string) => Promise<boolean>;
  clearSubmitError: () => void;
}

function errorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof HttpError) || error.status >= 500) return fallback;
  const body = error.body as { error?: unknown } | undefined;
  return typeof body?.error === "string" ? body.error : fallback;
}

function mergeUnique(first: Feedback[], second: Feedback[]): Feedback[] {
  const seen = new Set(first.map((item) => item.id));
  return first.concat(second.filter((item) => !seen.has(item.id)));
}

/** Loads, paginates and submits feedback for one song. */
export default function useFeedback(songId: number): UseFeedbackResult {
  const { service } = usePostContext();
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState<number>(0);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const serviceRef = useRef(service);
  const loadingMoreRef = useRef<boolean>(false);
  const submittingRef = useRef<boolean>(false);

  useEffect(() => {
    serviceRef.current = service;
  }, [service]);

  useEffect(() => {
    let cancelled = false;
    serviceRef.current
      .getFeedback(songId)
      .then((page) => {
        if (!cancelled) setFeedback(page);
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setLoadError(errorMessage(error, "Couldn't load feedback."));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [songId, attempt]);

  const retry = useCallback((): void => {
    setLoadError(null);
    setAttempt((prev) => prev + 1);
  }, []);

  const nextCursor = feedback?.nextCursor ?? null;

  const loadMore = useCallback((): void => {
    if (nextCursor === null || loadingMoreRef.current) return;
    loadingMoreRef.current = true;
    setIsLoadingMore(true);
    setLoadMoreError(null);
    serviceRef.current
      .getFeedback(songId, nextCursor)
      .then((page) => {
        setFeedback((prev) =>
          prev
            ? {
                ...prev,
                items: mergeUnique(prev.items, page.items),
                nextCursor: page.nextCursor,
              }
            : prev,
        );
      })
      .catch((error: unknown) => {
        setLoadMoreError(errorMessage(error, "Couldn't load more feedback."));
      })
      .finally(() => {
        loadingMoreRef.current = false;
        setIsLoadingMore(false);
      });
  }, [songId, nextCursor]);

  const submit = useCallback(
    async (draft: string): Promise<boolean> => {
      if (submittingRef.current) return false;
      const sanitized = sanitizeFeedback(draft);
      if (!sanitized.ok) {
        setSubmitError(sanitized.error);
        return false;
      }

      submittingRef.current = true;
      setIsSubmitting(true);
      setSubmitError(null);
      try {
        const created = await serviceRef.current.createFeedback(
          songId,
          sanitized.value,
        );
        setFeedback((prev) =>
          prev
            ? {
                ...prev,
                items: mergeUnique([created.feedback], prev.items),
                remaining: created.remaining,
              }
            : prev,
        );
        return true;
      } catch (error) {
        const status = error instanceof HttpError ? error.status : 0;
        if (status === FORBIDDEN || status === LIMIT_REACHED) {
          setFeedback((prev) =>
            prev
              ? {
                  ...prev,
                  canLeaveFeedback: status !== FORBIDDEN,
                  remaining: 0,
                }
              : prev,
          );
          return false;
        }
        setSubmitError(
          errorMessage(error, "Couldn't send feedback. Try again."),
        );
        return false;
      } finally {
        submittingRef.current = false;
        setIsSubmitting(false);
      }
    },
    [songId],
  );

  const clearSubmitError = useCallback((): void => setSubmitError(null), []);

  return {
    feedback,
    loadError,
    isLoadingMore,
    loadMoreError,
    isSubmitting,
    submitError,
    retry,
    loadMore,
    submit,
    clearSubmitError,
  };
}
