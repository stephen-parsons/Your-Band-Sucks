import {
  AudioContext,
  AudioManager,
  type AnalyserNode,
  type AudioEventSubscription,
  type AudioTagHandle,
} from "react-native-audio-api";

const INTERRUPTION_RESUME_DELAY_MS = 1000;

/**
 * Native node methods live on the JSI HostObject. `createMediaElementSource`
 * keeps a raw pointer to the file source and crashes when that source is freed,
 * so the engine wires the file source to the analyser directly.
 */
interface NativeAudioNode {
  connect: (destination: object) => void;
  disconnect: () => void;
}

/** Runtime ref method; the package types hide it on `AudioTagHandle`. */
type RoutableAudioHandle = AudioTagHandle & {
  getFileSourceNode: () => NativeAudioNode | null;
};

function nativeNode(node: AnalyserNode): NativeAudioNode {
  return (node as unknown as { node: NativeAudioNode }).node;
}

export interface AudioGraph {
  context: AudioContext;
  analyser: AnalyserNode;
}

export interface AudioSession {
  /** Unique per mounted post, since one song can be open in two places. */
  key: string;
  postId: number;
  graph: AudioGraph;
}

export interface AudioSessionControls {
  /** Pauses playback and returns whether it was active. */
  interrupt: () => boolean;
  resume: () => void;
  fail: (error: Error) => void;
}

export interface AudioEngine {
  subscribe: (listener: () => void) => () => void;
  getSession: () => AudioSession | null;
  /** Makes this post the only active session. Throws if audio is unavailable. */
  claim: (key: string, postId: number) => void;
  /** Releases the active session, optionally only if it matches. */
  release: (match?: { key?: string; postId?: number }) => void;
  bindControls: (key: string, controls: AudioSessionControls) => () => void;
  /**
   * Routes the tag through the analyser. Call again after `play()`, which
   * reconnects the file source to the destination. Throws if the tag is not ready.
   */
  attachSource: (key: string, handle: AudioTagHandle) => void;
  detachSource: (key: string) => void;
  resumeContext: () => Promise<void>;
  suspendContext: () => void;
  start: () => () => void;
}

interface AttachedSource {
  key: string;
  handle: AudioTagHandle;
  fileSource: NativeAudioNode;
}

export function createAudioEngine(): AudioEngine {
  const listeners = new Set<() => void>();
  let graph: AudioGraph | null = null;
  let session: AudioSession | null = null;
  let source: AttachedSource | null = null;
  let controls: { key: string; controls: AudioSessionControls } | null = null;
  let queue: Promise<void> = Promise.resolve();
  let interruption: AudioEventSubscription | undefined;
  let resumeTimer: ReturnType<typeof setTimeout> | null = null;
  let interruptedKey: string | null = null;

  const setSession = (next: AudioSession | null): void => {
    session = next;
    listeners.forEach((listener) => listener());
  };

  const enqueue = (operation: () => Promise<unknown>): Promise<void> => {
    const result = queue.then(async (): Promise<void> => {
      await operation();
    });
    queue = result.catch((error: unknown) => {
      console.warn("Audio context transition failed", error);
    });
    return result;
  };

  const resumeContext = (): Promise<void> => {
    const current = graph;
    if (!current) return Promise.reject(new Error("Audio engine is closed"));
    return enqueue(async () => {
      if (graph !== current) throw new Error("Audio engine is closed");
      await current.context.resume();
    });
  };

  const suspendContext = (): void => {
    const current = graph;
    if (!current) return;
    enqueue(async () => {
      if (graph === current) await current.context.suspend();
    }).catch(() => undefined);
  };

  const dropSource = (): void => {
    if (!source) return;
    const { handle, fileSource } = source;
    source = null;
    try {
      handle.pause();
      fileSource.disconnect();
    } catch (error) {
      console.warn("Failed to detach audio source", error);
    }
  };

  const routeFileSource = (
    handle: AudioTagHandle,
    analyser: AnalyserNode,
  ): NativeAudioNode => {
    const fileSource = (handle as RoutableAudioHandle).getFileSourceNode();
    if (!fileSource) {
      throw new Error("Audio tag source is not ready");
    }
    // `play()` reconnects the file source to the destination, so drop every
    // edge before sending it through the analyser.
    fileSource.disconnect();
    fileSource.connect(nativeNode(analyser));
    return fileSource;
  };

  const clearInterruption = (): void => {
    if (resumeTimer) clearTimeout(resumeTimer);
    resumeTimer = null;
    interruptedKey = null;
  };

  const stopObserving = (): void => {
    clearInterruption();
    if (!interruption) return;
    interruption.remove();
    interruption = undefined;
    AudioManager.observeAudioInterruptions(false);
  };

  // Observed only while a session exists, because observing takes audio focus on Android.
  const startObserving = (): void => {
    if (interruption) return;
    AudioManager.observeAudioInterruptions(true);
    interruption = AudioManager.addSystemEventListener(
      "interruption",
      ({ type, shouldResume }) => {
        if (type === "began") {
          const pendingKey = resumeTimer ? interruptedKey : null;
          clearInterruption();
          if (!controls) return;
          const wasActive = controls.controls.interrupt();
          interruptedKey = wasActive ? controls.key : pendingKey;
          return;
        }
        const key = interruptedKey;
        clearInterruption();
        if (!shouldResume || !key) return;
        interruptedKey = key;
        resumeTimer = setTimeout(() => {
          clearInterruption();
          if (controls?.key === key) controls.controls.resume();
        }, INTERRUPTION_RESUME_DELAY_MS);
      },
    );
  };

  const ensureGraph = (): AudioGraph => {
    if (graph) return graph;
    const context = new AudioContext();
    const analyser = context.createAnalyser();
    analyser.connect(context.destination);
    context.onerror = () => {
      controls?.controls.fail(new Error("Audio output failed"));
    };
    graph = { context, analyser };
    return graph;
  };

  const release: AudioEngine["release"] = (match) => {
    if (!session) return;
    if (match?.key !== undefined && match.key !== session.key) return;
    if (match?.postId !== undefined && match.postId !== session.postId) return;
    dropSource();
    stopObserving();
    setSession(null);
    suspendContext();
  };

  return {
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSession: () => session,
    claim: (key, postId) => {
      if (session?.key === key) return;
      const current = ensureGraph();
      dropSource();
      clearInterruption();
      startObserving();
      setSession({ key, postId, graph: current });
    },
    release,
    bindControls: (key, next) => {
      const binding = { key, controls: next };
      controls = binding;
      return () => {
        if (controls === binding) controls = null;
      };
    },
    attachSource: (key, handle) => {
      if (!graph || session?.key !== key) {
        throw new Error("Audio session is no longer active");
      }
      if (source && source.handle !== handle) {
        try {
          source.fileSource.disconnect();
        } catch (error) {
          console.warn("Failed to detach audio source", error);
        }
        source = null;
      }
      const fileSource = routeFileSource(handle, graph.analyser);
      source = { key, handle, fileSource };
    },
    detachSource: (key) => {
      if (source?.key === key) dropSource();
    },
    resumeContext,
    suspendContext,
    start: () => {
      AudioManager.setSystemOptions({ ios: { category: "playback" } });
      return () => {
        dropSource();
        stopObserving();
        controls = null;
        setSession(null);
        const current = graph;
        graph = null;
        if (current) {
          current.context.onerror = null;
          enqueue(() => current.context.close()).catch(() => undefined);
        }
      };
    },
  };
}
