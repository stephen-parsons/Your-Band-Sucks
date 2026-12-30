export const VISUALIZER_MODES = ["wave", "bars", "orbit"] as const;

export type VisualizerMode = (typeof VISUALIZER_MODES)[number];

export const DEFAULT_VISUALIZER_MODE: VisualizerMode = "wave";

interface AnalyserConfig {
  fftSize: number;
  smoothing: number;
}

export const WAVE_FFT_SIZE = 512;
export const SPECTRUM_FFT_SIZE = 2048;

export const ANALYSER_CONFIG: Record<VisualizerMode, AnalyserConfig> = {
  wave: { fftSize: WAVE_FFT_SIZE, smoothing: 0.8 },
  bars: { fftSize: SPECTRUM_FFT_SIZE, smoothing: 0.5 },
  orbit: { fftSize: SPECTRUM_FFT_SIZE, smoothing: 0.5 },
};

export const BAND_COUNT = 32;
export const MIN_HZ = 40;
export const MAX_HZ = 16000;

export const ORBIT_WAVE_POINTS = 64;

/** Offsets into the packed frame sent to the UI thread in spectrum modes. */
export const FRAME_LEVELS = 0;
export const FRAME_PEAKS = BAND_COUNT;
export const FRAME_BASS = BAND_COUNT * 2;
export const FRAME_ROTATION = FRAME_BASS + 1;
export const FRAME_WAVE = FRAME_ROTATION + 1;
export const FRAME_LENGTH = FRAME_WAVE + ORBIT_WAVE_POINTS;

/** Vertical space kept clear below the overlaid switcher. */
export const SWITCHER_INSET = 44;

export function isVisualizerMode(value: unknown): value is VisualizerMode {
  return VISUALIZER_MODES.some((mode) => mode === value);
}
