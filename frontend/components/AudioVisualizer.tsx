import { Palette } from "@/constants/theme";
import {
  Canvas,
  createPicture,
  Picture,
  type SkCanvas,
  type SkPicture,
} from "@shopify/react-native-skia";
import React, {
  useCallback,
  useEffect,
  useRef,
  type ReactElement,
} from "react";
import { StyleSheet, View, type LayoutChangeEvent } from "react-native";
import type { AnalyserNode } from "react-native-audio-api";
import {
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
} from "react-native-reanimated";
import type { VisualizerMode } from "./visualizer/config";
import { drawBars, drawOrbit, drawWave } from "./visualizer/draw";
import {
  createVisualizerEngine,
  type VisualizerEngine,
} from "./visualizer/engine";
import { useVisualizerMode } from "./visualizer/store";
import { VisualizerSwitcher } from "./visualizer/VisualizerSwitcher";

interface AudioVisualizerProps {
  isPlaying: boolean;
  analyser: AnalyserNode | null;
}

interface VisualizerFrame {
  mode: VisualizerMode;
  data: number[];
}

interface EngineState {
  engine: VisualizerEngine;
  mode: VisualizerMode;
  active: boolean;
}

export default function AudioVisualizer({
  isPlaying,
  analyser,
}: AudioVisualizerProps): ReactElement {
  const mode = useVisualizerMode();
  const reducedMotion = useReducedMotion();
  const size = useSharedValue({ width: 0, height: 0 });
  const frame = useSharedValue<VisualizerFrame>({ mode: "wave", data: [] });
  const stateRef = useRef<EngineState | null>(null);

  // Measure the wrapper: Skia 2.2's `onSize` can crash natively when a
  // canvas is torn down, e.g. while the feed remounts on refresh.
  const onLayout = useCallback(
    (event: LayoutChangeEvent): void => {
      const { width, height } = event.nativeEvent.layout;
      size.set({ width, height });
    },
    [size],
  );

  useEffect(() => {
    let state = stateRef.current;
    if (!state || state.mode !== mode) {
      const engine = state?.engine ?? createVisualizerEngine();
      state = { engine, mode, active: false };
      stateRef.current = state;
      frame.set({ mode, data: engine.reset(mode) });
    }
    const current = state;
    current.engine.setReducedMotion(reducedMotion);

    // Idle visualizers in the feed should not start a loop.
    if (!isPlaying && !current.active) return;

    let raf = 0;
    let last = performance.now();

    const tick = (now: number): void => {
      const input = isPlaying ? analyser : null;
      const running = current.engine.step(input, (now - last) / 1000);
      last = now;
      if (mode !== "wave" || input) {
        frame.set({ mode, data: current.engine.frame() });
      }
      current.active = running;
      if (running || isPlaying) raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, analyser, mode, reducedMotion, frame]);

  const picture = useDerivedValue<SkPicture>(() => {
    const { width, height } = size.get();
    const { mode: drawnMode, data } = frame.get();
    return createPicture(
      (canvas: SkCanvas) => {
        "worklet";
        if (width <= 0 || height <= 0) return;
        if (drawnMode === "bars") drawBars(canvas, data, width, height);
        else if (drawnMode === "orbit") drawOrbit(canvas, data, width, height);
        else drawWave(canvas, data, width, height);
      },
      { width: Math.max(1, width), height: Math.max(1, height) },
    );
  });

  return (
    <View style={styles.container} onLayout={onLayout}>
      {mode === "wave" ? (
        <View pointerEvents="none" style={styles.axis} />
      ) : null}
      <Canvas style={styles.container}>
        <Picture picture={picture} />
      </Canvas>
      <VisualizerSwitcher mode={mode} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  axis: {
    position: "absolute",
    left: 0,
    right: 0,
    top: "50%",
    height: 1,
    backgroundColor: Palette.hairline,
  },
});
