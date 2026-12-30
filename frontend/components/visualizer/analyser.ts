import AudioProvider from "@/audio/AudioManager";
import type { AnalyserNode } from "react-native-audio-api";
import { ANALYSER_CONFIG, type VisualizerMode } from "./config";

/** Single access point for the analyser feeding a post's visualizer. */
export function getAnalyser(postId: number): AnalyserNode | null {
  if (AudioProvider.playerNode?.id !== postId) return null;
  return AudioProvider.analyzer;
}

export function configureAnalyser(
  analyser: AnalyserNode,
  mode: VisualizerMode,
): void {
  const { fftSize, smoothing } = ANALYSER_CONFIG[mode];
  if (analyser.fftSize !== fftSize) analyser.fftSize = fftSize;
  analyser.smoothingTimeConstant = smoothing;
}
