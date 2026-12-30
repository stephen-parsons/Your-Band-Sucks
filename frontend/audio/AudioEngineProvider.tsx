import {
  createContext,
  use,
  useEffect,
  useState,
  useSyncExternalStore,
  type PropsWithChildren,
  type ReactElement,
} from "react";
import {
  createAudioEngine,
  type AudioEngine,
  type AudioSession,
} from "./audioEngine";

const AudioEngineContext = createContext<AudioEngine | null>(null);

export function AudioEngineProvider({
  children,
}: PropsWithChildren): ReactElement {
  const [engine] = useState(createAudioEngine);
  const { start } = engine;

  useEffect(() => start(), [start]);

  return <AudioEngineContext value={engine}>{children}</AudioEngineContext>;
}

export function useAudioEngine(): AudioEngine {
  const engine = use(AudioEngineContext);
  if (!engine) {
    throw new Error("useAudioEngine must be used within AudioEngineProvider");
  }
  return engine;
}

/** Returns the session only for the post that owns it. */
export function useAudioSession(key: string): AudioSession | null {
  const { subscribe, getSession } = useAudioEngine();
  const getSnapshot = (): AudioSession | null => {
    const session = getSession();
    return session?.key === key ? session : null;
  };
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
