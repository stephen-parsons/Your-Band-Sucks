import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";
import {
  DEFAULT_VISUALIZER_MODE,
  isVisualizerMode,
  type VisualizerMode,
} from "./config";

const STORAGE_KEY = "visualizer-mode";

const listeners = new Set<() => void>();
let mode: VisualizerMode = DEFAULT_VISUALIZER_MODE;
let hasUserSelection = false;
let hydrationStarted = false;

function update(next: VisualizerMode): void {
  if (next === mode) return;
  mode = next;
  listeners.forEach((listener) => listener());
}

async function hydrate(): Promise<void> {
  try {
    const stored = await AsyncStorage.getItem(STORAGE_KEY);
    if (!hasUserSelection && isVisualizerMode(stored)) update(stored);
  } catch (error) {
    console.warn("Failed to load visualizer mode", error);
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (!hydrationStarted) {
    hydrationStarted = true;
    void hydrate();
  }
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): VisualizerMode {
  return mode;
}

export function setVisualizerMode(next: VisualizerMode): void {
  hasUserSelection = true;
  if (next === mode) return;
  update(next);
  AsyncStorage.setItem(STORAGE_KEY, next).catch((error: unknown) => {
    console.warn("Failed to save visualizer mode", error);
  });
}

export function useVisualizerMode(): VisualizerMode {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
