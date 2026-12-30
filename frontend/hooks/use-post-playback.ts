import type { AudioSession } from "@/audio/audioEngine";
import { useAudioEngine, useAudioSession } from "@/audio/AudioEngineProvider";
import type {
  AudioPostPlayerHandle,
  PlaybackStatus,
} from "@/components/audio/AudioPostPlayer";
import { useIsFocused } from "@react-navigation/native";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type RefObject,
} from "react";
import { useSharedValue, type SharedValue } from "react-native-reanimated";

export interface PostPlayback {
  session: AudioSession | null;
  status: PlaybackStatus;
  duration: number;
  /** Whole seconds, for the time label. */
  elapsed: number;
  position: SharedValue<number>;
  durationValue: SharedValue<number>;
  isSeeking: SharedValue<boolean>;
  playerRef: RefObject<AudioPostPlayerHandle | null>;
  toggle: () => void;
  beginSeek: () => void;
  seek: (seconds: number) => void;
  onStatusChange: (status: PlaybackStatus) => void;
  onDurationChange: (seconds: number) => void;
  onPositionChange: (seconds: number) => void;
  onError: (error: Error) => void;
}

export function usePostPlayback(postId: number): PostPlayback {
  const key = useId();
  const { claim, release } = useAudioEngine();
  const session = useAudioSession(key);
  const isFocused = useIsFocused();
  const playerRef = useRef<AudioPostPlayerHandle | null>(null);
  const seekingRef = useRef(false);

  const [playerStatus, setPlayerStatus] = useState<PlaybackStatus>("loading");
  const [hasError, setHasError] = useState(false);
  const [duration, setDuration] = useState(0);
  const [elapsed, setElapsed] = useState(0);

  const position = useSharedValue(0);
  const durationValue = useSharedValue(0);
  const isSeeking = useSharedValue(false);

  const status: PlaybackStatus = session
    ? playerStatus
    : hasError
      ? "error"
      : "idle";

  useEffect(() => () => release({ key }), [release, key]);

  const onError = useCallback(
    (error: Error): void => {
      console.warn("Audio playback failed:", error.message);
      setHasError(true);
      isSeeking.set(false);
      release({ key });
    },
    [release, key, isSeeking],
  );

  const onDurationChange = useCallback(
    (seconds: number): void => {
      durationValue.set(seconds);
      setDuration(seconds);
    },
    [durationValue],
  );

  const onPositionChange = useCallback(
    (seconds: number): void => {
      if (seekingRef.current) return;
      position.set(seconds);
      setElapsed(Math.floor(seconds));
    },
    [position],
  );

  const pause = useCallback((): void => {
    playerRef.current?.pause();
  }, []);

  const beginSeek = useCallback((): void => {
    seekingRef.current = true;
    playerRef.current?.pause({ suspend: false });
  }, []);

  const seek = useCallback(
    (seconds: number): void => {
      seekingRef.current = false;
      if (duration > 0 && seconds >= duration) {
        setElapsed(0);
        position.set(0);
        setPlayerStatus("paused");
        playerRef.current?.seek(seconds);
        return;
      }
      setElapsed(Math.floor(seconds));
      setPlayerStatus("buffering");
      playerRef.current?.seek(seconds);
    },
    [duration, position],
  );

  useEffect(() => {
    if (!isFocused && session) pause();
  }, [isFocused, session, pause]);

  const toggle = useCallback((): void => {
    if (status === "loading") return;
    if (status === "playing" || status === "buffering") {
      pause();
      return;
    }
    if (status === "paused") {
      playerRef.current?.play();
      return;
    }
    setHasError(false);
    setPlayerStatus("loading");
    setDuration(0);
    setElapsed(0);
    position.set(0);
    durationValue.set(0);
    isSeeking.set(false);
    seekingRef.current = false;
    try {
      claim(key, postId);
    } catch (error) {
      onError(error instanceof Error ? error : new Error(String(error)));
    }
  }, [
    status,
    pause,
    position,
    durationValue,
    isSeeking,
    claim,
    key,
    postId,
    onError,
  ]);

  return {
    session,
    status,
    duration: session ? duration : 0,
    elapsed: session ? elapsed : 0,
    position,
    durationValue,
    isSeeking,
    playerRef,
    toggle,
    beginSeek,
    seek,
    onStatusChange: setPlayerStatus,
    onDurationChange,
    onPositionChange,
    onError,
  };
}
