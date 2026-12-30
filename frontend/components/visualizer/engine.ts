import type { AnalyserNode } from "react-native-audio-api";
import { configureAnalyser } from "./analyser";
import {
  BAND_COUNT,
  FRAME_BASS,
  FRAME_LENGTH,
  FRAME_LEVELS,
  FRAME_PEAKS,
  FRAME_ROTATION,
  FRAME_WAVE,
  MAX_HZ,
  MIN_HZ,
  ORBIT_WAVE_POINTS,
  SPECTRUM_FFT_SIZE,
  WAVE_FFT_SIZE,
  type VisualizerMode,
} from "./config";

const SILENCE_DB = -120;
const NOISE_FLOOR_DB = -95;
const RANGE_DB = 42;
const TILT_DB_PER_OCTAVE = 3;
const CEILING_MIN_DB = -52;
const CEILING_MAX_DB = -14;
const CEILING_DECAY_DB_PER_S = 6;
const CEILING_HEADROOM_DB = 4;

const SPRING_STIFFNESS = 420;
const SPRING_DAMPING = 17;
const MAX_SUBSTEP = 1 / 240;
const REDUCED_MOTION_RATE = 14;

const PEAK_HOLD_S = 0.45;
const PEAK_GRAVITY = 2.4;

const BASS_BANDS = 6;
const ROTATION_SPEED = 0.18;
const WAVE_GAIN = 3;
const MAX_DT = 1 / 20;
const SETTLE_EPSILON = 0.004;

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

function follow(
  current: number,
  target: number,
  rate: number,
  dt: number,
): number {
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}

interface BandLayout {
  sampleRate: number;
  start: Float32Array;
  end: Float32Array;
  tilt: Float32Array;
}

function createBandLayout(sampleRate: number): BandLayout {
  const binHz = sampleRate / SPECTRUM_FFT_SIZE;
  const octaves = Math.log2(MAX_HZ / MIN_HZ);
  const start = new Float32Array(BAND_COUNT);
  const end = new Float32Array(BAND_COUNT);
  const tilt = new Float32Array(BAND_COUNT);
  for (let i = 0; i < BAND_COUNT; i++) {
    const low = MIN_HZ * 2 ** ((octaves * i) / BAND_COUNT);
    const high = MIN_HZ * 2 ** ((octaves * (i + 1)) / BAND_COUNT);
    start[i] = low / binHz;
    end[i] = high / binHz;
    tilt[i] = Math.log2(Math.sqrt(low * high) / 500) * TILT_DB_PER_OCTAVE;
  }
  return { sampleRate, start, end, tilt };
}

function safeDb(value: number): number {
  return Number.isFinite(value) && value > SILENCE_DB ? value : SILENCE_DB;
}

function bandDb(spectrum: Float32Array, start: number, end: number): number {
  const last = spectrum.length - 1;
  if (end - start < 1) {
    // Narrow bass bands interpolate between neighbouring bins.
    const center = clamp((start + end) / 2, 1, last - 1);
    const index = Math.floor(center);
    const a = safeDb(spectrum[index]);
    const b = safeDb(spectrum[index + 1]);
    return a + (b - a) * (center - index);
  }
  let peak = SILENCE_DB;
  const to = Math.min(last, Math.ceil(end) - 1);
  for (let i = Math.max(1, Math.ceil(start)); i <= to; i++) {
    const db = safeDb(spectrum[i]);
    if (db > peak) peak = db;
  }
  return peak;
}

export interface VisualizerEngine {
  reset: (mode: VisualizerMode) => number[];
  /** Advances one frame. Returns false once a paused visualizer has settled. */
  step: (analyser: AnalyserNode | null, dt: number) => boolean;
  frame: () => number[];
  setReducedMotion: (reduced: boolean) => void;
}

export function createVisualizerEngine(): VisualizerEngine {
  const waveData = new Uint8Array(WAVE_FFT_SIZE);
  const spectrum = new Float32Array(SPECTRUM_FFT_SIZE / 2);
  const timeData = new Float32Array(SPECTRUM_FFT_SIZE);
  const raw = new Float32Array(BAND_COUNT);
  const targets = new Float32Array(BAND_COUNT);
  const levels = new Float32Array(BAND_COUNT);
  const velocities = new Float32Array(BAND_COUNT);
  const peaks = new Float32Array(BAND_COUNT);
  const peakHold = new Float32Array(BAND_COUNT);
  const peakVelocity = new Float32Array(BAND_COUNT);
  const wave = new Float32Array(ORBIT_WAVE_POINTS);
  const waveTargets = new Float32Array(ORBIT_WAVE_POINTS);

  let mode: VisualizerMode = "wave";
  let frame: number[] = [];
  let layout = createBandLayout(48000);
  let configured: AnalyserNode | null = null;
  let reducedMotion = false;
  let ceiling = -30;
  let bass = 0;
  let rotation = 0;

  const reset = (next: VisualizerMode): number[] => {
    mode = next;
    configured = null;
    [targets, levels, velocities, peaks, peakHold, peakVelocity, wave].forEach(
      (buffer) => buffer.fill(0),
    );
    waveTargets.fill(0);
    bass = 0;
    rotation = 0;
    frame = next === "wave" ? [] : new Array<number>(FRAME_LENGTH).fill(0);
    return frame.slice();
  };

  const readBands = (analyser: AnalyserNode, dt: number): void => {
    const sampleRate = analyser.context.sampleRate || 48000;
    if (sampleRate !== layout.sampleRate) layout = createBandLayout(sampleRate);
    analyser.getFloatFrequencyData(spectrum);

    let loudest = SILENCE_DB;
    for (let i = 0; i < BAND_COUNT; i++) {
      const db = bandDb(spectrum, layout.start[i], layout.end[i]);
      raw[i] = db <= NOISE_FLOOR_DB ? SILENCE_DB : db + layout.tilt[i];
      if (raw[i] > loudest) loudest = raw[i];
    }

    // Adaptive ceiling keeps quiet and loud masters in a similar range.
    const desired = clamp(
      loudest + CEILING_HEADROOM_DB,
      CEILING_MIN_DB,
      CEILING_MAX_DB,
    );
    ceiling =
      desired > ceiling
        ? follow(ceiling, desired, 8, dt)
        : Math.max(desired, ceiling - CEILING_DECAY_DB_PER_S * dt);

    const floor = ceiling - RANGE_DB;
    for (let i = 0; i < BAND_COUNT; i++) {
      const level = clamp((raw[i] - floor) / RANGE_DB, 0, 1);
      targets[i] = level * level * (1.6 - 0.6 * level);
    }
  };

  const stepSprings = (dt: number): void => {
    if (reducedMotion || mode === "orbit") {
      for (let i = 0; i < BAND_COUNT; i++) {
        const rising = targets[i] > levels[i];
        const rate = reducedMotion ? REDUCED_MOTION_RATE : rising ? 30 : 9;
        levels[i] = follow(levels[i], targets[i], rate, dt);
        velocities[i] = 0;
      }
      return;
    }
    const steps = Math.max(1, Math.ceil(dt / MAX_SUBSTEP));
    const h = dt / steps;
    for (let i = 0; i < BAND_COUNT; i++) {
      let x = levels[i];
      let v = velocities[i];
      for (let s = 0; s < steps; s++) {
        v += (SPRING_STIFFNESS * (targets[i] - x) - SPRING_DAMPING * v) * h;
        x += v * h;
        if (x < 0) {
          x = 0;
          v = Math.abs(v) * 0.25;
        }
      }
      levels[i] = x;
      velocities[i] = v;
    }
  };

  const stepPeaks = (dt: number): void => {
    for (let i = 0; i < BAND_COUNT; i++) {
      const level = Math.min(1, levels[i]);
      if (level >= peaks[i]) {
        peaks[i] = level;
        peakHold[i] = PEAK_HOLD_S;
        peakVelocity[i] = 0;
      } else if (peakHold[i] > 0) {
        peakHold[i] -= dt;
      } else {
        peakVelocity[i] += PEAK_GRAVITY * dt;
        peaks[i] = Math.max(level, peaks[i] - peakVelocity[i] * dt);
      }
    }
  };

  const readWave = (analyser: AnalyserNode): void => {
    analyser.getFloatTimeDomainData(timeData);
    const span = SPECTRUM_FFT_SIZE / 2;
    const stride = Math.floor(span / ORBIT_WAVE_POINTS);
    for (let i = 0; i < ORBIT_WAVE_POINTS; i++) {
      let sum = 0;
      for (let j = 0; j < stride; j++) sum += timeData[i * stride + j];
      waveTargets[i] = clamp((sum / stride) * WAVE_GAIN, -1, 1);
    }
  };

  const stepOrbit = (active: boolean, dt: number): void => {
    let sum = 0;
    for (let i = 0; i < BASS_BANDS; i++) sum += levels[i];
    const target = sum / BASS_BANDS;
    bass = follow(bass, target, target > bass ? 25 : 8, dt);
    if (reducedMotion) rotation = 0;
    else if (active) {
      rotation =
        (rotation + (ROTATION_SPEED + bass * 0.3) * dt) % (Math.PI * 2);
    }
    for (let i = 0; i < ORBIT_WAVE_POINTS; i++) {
      wave[i] = follow(wave[i], waveTargets[i], active ? 40 : 12, dt);
      frame[FRAME_WAVE + i] = wave[i];
    }
    frame[FRAME_BASS] = bass;
    frame[FRAME_ROTATION] = rotation;
  };

  const isSettled = (): boolean => {
    if (bass > SETTLE_EPSILON) return false;
    for (let i = 0; i < BAND_COUNT; i++) {
      if (levels[i] > SETTLE_EPSILON || peaks[i] > SETTLE_EPSILON) return false;
      if (Math.abs(velocities[i]) > 0.05) return false;
    }
    for (let i = 0; i < ORBIT_WAVE_POINTS; i++) {
      if (Math.abs(wave[i]) > SETTLE_EPSILON) return false;
    }
    return true;
  };

  const step = (analyser: AnalyserNode | null, delta: number): boolean => {
    // The analyser is shared, so another post may have reconfigured it.
    if (!analyser) configured = null;
    if (analyser && analyser !== configured) {
      configureAnalyser(analyser, mode);
      configured = analyser;
    }

    if (mode === "wave") {
      if (!analyser) return false;
      analyser.getByteTimeDomainData(waveData);
      if (frame.length !== WAVE_FFT_SIZE) {
        frame = new Array<number>(WAVE_FFT_SIZE);
      }
      for (let i = 0; i < WAVE_FFT_SIZE; i++) frame[i] = waveData[i];
      return true;
    }

    const dt = clamp(delta, 0, MAX_DT);
    if (analyser) {
      readBands(analyser, dt);
      if (mode === "orbit") readWave(analyser);
    } else {
      targets.fill(0);
      waveTargets.fill(0);
    }

    stepSprings(dt);
    if (mode === "bars") stepPeaks(dt);
    else stepOrbit(analyser !== null, dt);

    for (let i = 0; i < BAND_COUNT; i++) {
      frame[FRAME_LEVELS + i] = levels[i];
      frame[FRAME_PEAKS + i] = peaks[i];
    }

    if (analyser || !isSettled()) return true;
    const keptRotation = rotation;
    reset(mode);
    rotation = keptRotation;
    frame[FRAME_ROTATION] = rotation;
    return false;
  };

  return {
    reset,
    step,
    // A fresh copy is required for Reanimated to transfer the values.
    frame: () => frame.slice(),
    setReducedMotion: (reduced: boolean) => {
      reducedMotion = reduced;
    },
  };
}
