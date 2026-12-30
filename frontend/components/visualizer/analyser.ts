import type { AnalyserNode } from "react-native-audio-api";
import { ANALYSER_CONFIG, type VisualizerMode } from "./config";

export function configureAnalyser(
  analyser: AnalyserNode,
  mode: VisualizerMode,
): void {
  const { fftSize, smoothing } = ANALYSER_CONFIG[mode];
  if (analyser.fftSize !== fftSize) analyser.fftSize = fftSize;
  analyser.smoothingTimeConstant = smoothing;
}
