import { Motion } from "@/constants/theme";
import { useCallback, useEffect } from "react";
import {
  cancelAnimation,
  ReduceMotion,
  SharedValue,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useDebouncedCallback } from "use-debounce";

export const VotePromptConfig = {
  /** Vertical travel before a drag counts as a scroll attempt. */
  activationOffset: 20,
  /** Horizontal travel that cancels detection. */
  failOffset: 20,
  /** Quiet period required before the prompt can play again. */
  debounceMs: 1200,
  riseMs: Motion.fast,
  fallMs: 300,
  peakScale: 1.03,
} as const;

const DEBOUNCE_OPTIONS = { leading: true, trailing: false } as const;

const RISE = {
  duration: VotePromptConfig.riseMs,
  reduceMotion: ReduceMotion.Never,
};
const FALL = {
  duration: VotePromptConfig.fallMs,
  reduceMotion: ReduceMotion.Never,
};
const REDUCED_FALL = {
  duration: VotePromptConfig.riseMs + VotePromptConfig.fallMs * 2,
  reduceMotion: ReduceMotion.Never,
};

interface UseVotePromptResult {
  intensity: SharedValue<number>;
  trigger: () => void;
}

export function useVotePrompt(enabled: boolean): UseVotePromptResult {
  const intensity = useSharedValue(0);
  const reduceMotion = useReducedMotion();

  const debouncedPulse = useDebouncedCallback(
    (): void => {
      intensity.set(
        reduceMotion
          ? withSequence(
              ReduceMotion.Never,
              withTiming(1, RISE),
              withTiming(0, REDUCED_FALL),
            )
          : withSequence(
              withTiming(1, RISE),
              withTiming(0, FALL),
              withTiming(1, RISE),
              withTiming(0, FALL),
            ),
      );
    },
    VotePromptConfig.debounceMs,
    DEBOUNCE_OPTIONS,
  );

  const trigger = useCallback((): void => {
    if (!enabled) return;
    debouncedPulse();
  }, [enabled, debouncedPulse]);

  useEffect(() => {
    if (enabled) return;
    debouncedPulse.cancel();
    cancelAnimation(intensity);
    intensity.set(0);
  }, [enabled, debouncedPulse, intensity]);

  return { intensity, trigger };
}
