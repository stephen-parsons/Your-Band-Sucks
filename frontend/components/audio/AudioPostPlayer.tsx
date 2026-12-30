import type { AudioSession } from "@/audio/audioEngine";
import { useAudioEngine } from "@/audio/AudioEngineProvider";
import {
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ReactElement,
  type Ref,
} from "react";
import { StyleSheet, View } from "react-native";
import {
  Audio,
  useAudioTagContext,
  type AudioTagHandle,
  type AudioTagPlaybackState,
} from "react-native-audio-api";

export type PlaybackStatus =
  "idle" | "loading" | "playing" | "paused" | "buffering" | "error";

const LOAD_TIMEOUT_MS = 20000;
const STALL_TIMEOUT_MS = 15000;
const SEEK_SETTLE_MS = 600;
const SEEK_TOLERANCE_S = 1;
const END_MARGIN_S = 0.25;
const OUTPUT_THRESHOLD = 0.001;

export interface AudioPostPlayerHandle {
  play: () => void;
  pause: (options?: { suspend?: boolean }) => void;
  /** Seeks and resumes playback. */
  seek: (seconds: number) => void;
}

interface PlayerCallbacks {
  onStatusChange: (status: PlaybackStatus) => void;
  onDurationChange: (seconds: number) => void;
  onPositionChange: (seconds: number) => void;
  onError: (error: Error) => void;
}

interface AudioPostPlayerProps extends PlayerCallbacks {
  session: AudioSession;
  url: string;
  ref: Ref<AudioPostPlayerHandle>;
}

/** `<Audio>` only exposes duration and stall state through its context. */
function AudioTagBridge({
  onDuration,
  onPlaybackState,
}: {
  onDuration: (seconds: number) => void;
  onPlaybackState: (state: AudioTagPlaybackState) => void;
}): null {
  const { ready, duration, playbackState } = useAudioTagContext();
  useEffect(() => {
    if (ready) onDuration(duration);
  }, [ready, duration, onDuration]);
  useEffect(() => {
    onPlaybackState(playbackState);
  }, [playbackState, onPlaybackState]);
  return null;
}

function toError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

/**
 * Rendered before `<Audio>` so it unmounts first and detaches the media element
 * before the tag lets go of its file source.
 */
function SourceGuard({ onUnmount }: { onUnmount: () => void }): null {
  const callbackRef = useRef(onUnmount);
  useEffect(() => {
    callbackRef.current = onUnmount;
  }, [onUnmount]);
  useEffect(
    () => () => {
      callbackRef.current();
    },
    [],
  );
  return null;
}

function AudioPostPlayerComponent({
  session,
  url,
  ref,
  onStatusChange,
  onDurationChange,
  onPositionChange,
  onError,
}: AudioPostPlayerProps): ReactElement {
  const engine = useAudioEngine();
  // A refreshed presigned URL must not restart a stream that is already open.
  const [streamUrl] = useState(url);
  const audioRef = useRef<AudioTagHandle | null>(null);
  const callbacksRef = useRef<PlayerCallbacks>({
    onStatusChange,
    onDurationChange,
    onPositionChange,
    onError,
  });
  useEffect(() => {
    callbacksRef.current = {
      onStatusChange,
      onDurationChange,
      onPositionChange,
      onError,
    };
  }, [onStatusChange, onDurationChange, onPositionChange, onError]);

  const [player] = useState(() => {
    const { key } = session;
    let disposed = false;
    let loaded = false;
    let duration = 0;
    let wantsPlay = true;
    let started = false;
    let attempt = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let pendingSeek: { target: number; until: number } | null = null;
    let nativeBuffering = false;
    let outputWatch: number | null = null;
    let timeDomain: Float32Array | null = null;
    let acceptPosition = true;

    const clearTimer = (): void => {
      if (timer) clearTimeout(timer);
      timer = null;
    };

    const stopOutputWatch = (): void => {
      if (outputWatch !== null) cancelAnimationFrame(outputWatch);
      outputWatch = null;
    };

    const analyserHasOutput = (): boolean => {
      const { analyser } = session.graph;
      const size = analyser.fftSize;
      if (!timeDomain || timeDomain.length !== size) {
        timeDomain = new Float32Array(size);
      }
      analyser.getFloatTimeDomainData(timeDomain);
      for (let i = 0; i < timeDomain.length; i++) {
        if (Math.abs(timeDomain[i] ?? 0) > OUTPUT_THRESHOLD) return true;
      }
      return false;
    };

    const startOutputWatch = (): void => {
      stopOutputWatch();
      const tick = (): void => {
        outputWatch = null;
        if (!isLive() || !started || !wantsPlay) return;
        if (analyserHasOutput()) {
          markPlaying();
          return;
        }
        outputWatch = requestAnimationFrame(tick);
      };
      outputWatch = requestAnimationFrame(tick);
    };

    const markPlaying = (): void => {
      if (!isLive() || !started || !wantsPlay) return;
      nativeBuffering = false;
      stopOutputWatch();
      clearTimer();
      setStatus("playing");
    };

    const markBuffering = (): void => {
      if (!isLive() || !started || !wantsPlay) return;
      setStatus("buffering");
      armTimer(STALL_TIMEOUT_MS, "Audio stream stalled");
      startOutputWatch();
    };

    const isLive = (): boolean => !disposed && engine.getSession()?.key === key;

    const setStatus = (status: PlaybackStatus): void => {
      if (isLive()) callbacksRef.current.onStatusChange(status);
    };

    const fail = (error: unknown): void => {
      if (!isLive()) return;
      disposed = true;
      attempt++;
      stopOutputWatch();
      clearTimer();
      engine.detachSource(key);
      callbacksRef.current.onError(toError(error));
    };

    const armTimer = (ms: number, message: string): void => {
      clearTimer();
      timer = setTimeout(() => fail(new Error(message)), ms);
    };

    const startPlayback = (): void => {
      const current = ++attempt;
      engine.resumeContext().then(
        async () => {
          if (!isLive() || current !== attempt || !wantsPlay) return;
          try {
            await audioRef.current?.play();
            if (!isLive() || current !== attempt || !wantsPlay) return;
            if (!audioRef.current) {
              throw new Error("Audio tag source is not ready");
            }
            // `play()` reconnects the file source to the destination.
            engine.attachSource(key, audioRef.current);
            started = true;
            acceptPosition = true;
            nativeBuffering = false;
            // Stay on the loader until the analyser actually receives samples.
            setStatus("buffering");
            armTimer(STALL_TIMEOUT_MS, "Audio stream stalled");
            startOutputWatch();
          } catch (error) {
            fail(error);
          }
        },
        (error: unknown) => {
          if (current === attempt) fail(error);
        },
      );
    };

    const play = (): void => {
      if (!isLive() || wantsPlay) return;
      wantsPlay = true;
      if (loaded) {
        setStatus("buffering");
        startPlayback();
      } else setStatus("loading");
    };

    const pause = (suspend: boolean = true): void => {
      if (!isLive() || !wantsPlay) return;
      wantsPlay = false;
      attempt++;
      nativeBuffering = false;
      stopOutputWatch();
      if (loaded) clearTimer();
      if (started) audioRef.current?.pause();
      started = false;
      setStatus("paused");
      if (suspend) engine.suspendContext();
    };

    const seek = (seconds: number): void => {
      if (!isLive() || !loaded) return;
      if (duration > 0 && seconds >= duration) {
        pendingSeek = null;
        acceptPosition = false;
        wantsPlay = false;
        started = false;
        attempt++;
        nativeBuffering = false;
        stopOutputWatch();
        clearTimer();
        audioRef.current?.pause();
        audioRef.current?.seekToTime(0);
        callbacksRef.current.onPositionChange(0);
        setStatus("paused");
        engine.suspendContext();
        return;
      }
      const target = Math.max(0, Math.min(seconds, duration - END_MARGIN_S));
      acceptPosition = true;
      pendingSeek = { target, until: Date.now() + SEEK_SETTLE_MS };
      audioRef.current?.seekToTime(target);
      if (wantsPlay && started) {
        nativeBuffering = false;
        setStatus("buffering");
        armTimer(STALL_TIMEOUT_MS, "Audio stream stalled");
        startOutputWatch();
      }
      play();
    };

    return {
      play,
      pause,
      seek,
      fail,
      interrupt: (): boolean => {
        const wasActive = wantsPlay;
        pause(true);
        return wasActive;
      },
      mount: (): (() => void) => {
        disposed = false;
        if (!loaded) armTimer(LOAD_TIMEOUT_MS, "Timed out loading audio");
        return () => {
          disposed = true;
          attempt++;
          stopOutputWatch();
          clearTimer();
          engine.detachSource(key);
        };
      },
      onLoad: (): void => {
        if (!isLive() || !audioRef.current) return;
        try {
          // Fires again after each natural end, when `<Audio>` replaces its source.
          engine.attachSource(key, audioRef.current);
        } catch (error) {
          fail(error);
          return;
        }
        clearTimer();
        if (loaded && wantsPlay) startPlayback();
      },
      onDuration: (seconds: number): void => {
        if (!isLive()) return;
        // The native decoder reports a zero duration when it cannot open a file.
        if (!Number.isFinite(seconds) || seconds <= 0) {
          fail(new Error("Unable to open audio stream"));
          return;
        }
        duration = seconds;
        callbacksRef.current.onDurationChange(seconds);
        if (loaded) return;
        loaded = true;
        if (wantsPlay) startPlayback();
      },
      onPosition: (seconds: number): void => {
        if (!isLive() || !acceptPosition) return;
        if (pendingSeek) {
          const isStale =
            Date.now() < pendingSeek.until &&
            Math.abs(seconds - pendingSeek.target) > SEEK_TOLERANCE_S;
          if (isStale) return;
          pendingSeek = null;
        }
        callbacksRef.current.onPositionChange(seconds);
        // Position events stop during a stall, so any update means audio is moving.
        if (!started || !wantsPlay || pendingSeek) return;
        markPlaying();
      },
      onEnded: (): void => {
        if (!isLive()) return;
        // Seeking to the end while paused can report ended before play() resumes.
        if (pendingSeek && !started) return;
        // `<Audio>` replaces its file source right after this callback.
        engine.detachSource(key);
        wantsPlay = false;
        started = false;
        attempt++;
        pendingSeek = null;
        nativeBuffering = false;
        stopOutputWatch();
        clearTimer();
        // The tag reports the end duration after this callback; keep the
        // reset at the start so a paused thumb does not sit on the end.
        acceptPosition = false;
        callbacksRef.current.onPositionChange(0);
        setStatus("paused");
        engine.suspendContext();
      },
      onWaiting: (): void => {
        nativeBuffering = true;
        markBuffering();
      },
      onPlaying: (): void => {
        markPlaying();
      },
      onPlaybackState: (state: AudioTagPlaybackState): void => {
        if (state === "buffering") {
          nativeBuffering = true;
          markBuffering();
          return;
        }
        if (state === "playing" && nativeBuffering) markPlaying();
      },
    };
  });

  const { bindControls, detachSource } = engine;
  const { key } = session;
  const { mount, interrupt, play, pause, seek, fail } = player;
  const pausePlayback = useCallback(
    (options?: { suspend?: boolean }): void => {
      pause(options?.suspend ?? true);
    },
    [pause],
  );
  const detach = useCallback(
    (): void => detachSource(key),
    [detachSource, key],
  );

  useEffect(() => {
    const unmount = mount();
    const unbind = bindControls(key, { interrupt, resume: play, fail });
    return () => {
      unbind();
      unmount();
    };
  }, [mount, bindControls, key, interrupt, play, fail]);

  useImperativeHandle(ref, () => ({ play, pause: pausePlayback, seek }), [
    play,
    pausePlayback,
    seek,
  ]);

  return (
    <View pointerEvents="none" style={styles.host}>
      <SourceGuard onUnmount={detach} />
      <Audio
        ref={audioRef}
        source={streamUrl}
        context={session.graph.context}
        preload="auto"
        autoPlay={false}
        controls={false}
        onLoad={player.onLoad}
        onError={fail}
        onPositionChange={player.onPosition}
        onEnded={player.onEnded}
        onWaiting={player.onWaiting}
        onPlaying={player.onPlaying}
      >
        <AudioTagBridge
          onDuration={player.onDuration}
          onPlaybackState={player.onPlaybackState}
        />
      </Audio>
    </View>
  );
}

export const AudioPostPlayer = memo(AudioPostPlayerComponent);

const styles = StyleSheet.create({
  host: {
    position: "absolute",
    width: 0,
    height: 0,
    overflow: "hidden",
  },
});
