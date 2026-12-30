import { Palette } from "@/constants/theme";
import {
  PaintStyle,
  Skia,
  StrokeJoin,
  type SkCanvas,
  type SkPaint,
} from "@shopify/react-native-skia";
import {
  BAND_COUNT,
  FRAME_BASS,
  FRAME_LENGTH,
  FRAME_LEVELS,
  FRAME_PEAKS,
  FRAME_ROTATION,
  FRAME_WAVE,
  ORBIT_WAVE_POINTS,
  SWITCHER_INSET,
} from "./config";

const ACID = Palette.acid;
const BONE = Palette.bone;
const OBSIDIAN = Palette.obsidian;
const UNLIT = "#1C1C22";

const BAR_PADDING = 12;
const ACCENT_FROM = 0.65;
const MAX_ROWS = 36;

function makePaint(color: string, alpha: number, strokeWidth: number): SkPaint {
  "worklet";
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color(color));
  paint.setAlphaf(alpha);
  if (strokeWidth > 0) {
    paint.setStyle(PaintStyle.Stroke);
    paint.setStrokeWidth(strokeWidth);
  }
  return paint;
}

export function drawWave(
  canvas: SkCanvas,
  frame: number[],
  width: number,
  height: number,
): void {
  "worklet";
  const count = frame.length;
  if (count === 0) return;
  const path = Skia.Path.Make();
  const slice = width / count;
  for (let i = 0; i < count; i++) {
    const x = i * slice;
    const y = (frame[i] / 255) * height;
    if (i === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  }
  canvas.drawPath(path, makePaint(ACID, 1, 2));
}

export function drawBars(
  canvas: SkCanvas,
  frame: number[],
  width: number,
  height: number,
): void {
  "worklet";
  if (frame.length !== FRAME_LENGTH) return;
  const available = height - SWITCHER_INSET - BAR_PADDING / 2;
  if (available <= 0 || width <= BAR_PADDING * 2) return;

  const pitch = (width - BAR_PADDING * 2) / BAND_COUNT;
  const gap = Math.max(1.5, pitch * 0.22);
  const cell = pitch - gap;
  const rows = Math.min(MAX_ROWS, Math.floor(available / pitch));
  if (rows < 2) return;

  const left = BAR_PADDING + gap / 2;
  const bottom = height - BAR_PADDING / 2;
  const top = bottom - rows * pitch;
  const accentRow = Math.round(rows * ACCENT_FROM);
  const rect = Skia.XYWHRect(0, 0, 0, 0);

  const unlit = makePaint(UNLIT, 1, 0);
  const lit = makePaint(BONE, 0.85, 0);
  const accent = makePaint(ACID, 1, 0);
  const cap = makePaint(ACID, 1, 0);

  // Columns are drawn as solid strips, then cut into blocks below.
  for (let i = 0; i < BAND_COUNT; i++) {
    const x = left + i * pitch;
    const litRows = Math.min(rows, Math.round(frame[FRAME_LEVELS + i] * rows));
    const baseRows = Math.min(litRows, accentRow);

    rect.setXYWH(x, top, cell, rows * pitch);
    canvas.drawRect(rect, unlit);
    if (baseRows > 0) {
      rect.setXYWH(x, bottom - baseRows * pitch, cell, baseRows * pitch);
      canvas.drawRect(rect, lit);
    }
    if (litRows > accentRow) {
      rect.setXYWH(
        x,
        bottom - litRows * pitch,
        cell,
        (litRows - accentRow) * pitch,
      );
      canvas.drawRect(rect, accent);
    }
    const peakRows = Math.min(rows, Math.round(frame[FRAME_PEAKS + i] * rows));
    if (peakRows > litRows) {
      rect.setXYWH(x, bottom - peakRows * pitch, cell, pitch);
      canvas.drawRect(rect, cap);
    }
  }

  const mask = makePaint(OBSIDIAN, 1, gap);
  const right = width - BAR_PADDING;
  for (let row = 0; row < rows; row++) {
    const y = top + row * pitch + gap / 2;
    canvas.drawLine(BAR_PADDING, y, right, y, mask);
  }
}

export function drawOrbit(
  canvas: SkCanvas,
  frame: number[],
  width: number,
  height: number,
): void {
  "worklet";
  if (frame.length !== FRAME_LENGTH) return;
  const available = height - SWITCHER_INSET;
  const outer = Math.min(width, available) / 2 - 8;
  if (outer <= 10) return;

  const cx = width / 2;
  const cy = SWITCHER_INSET + available / 2;
  const bass = frame[FRAME_BASS];
  const rotation = frame[FRAME_ROTATION] - Math.PI / 2;
  const ring = outer * (0.42 + bass * 0.1);
  const spokeStart = ring + outer * 0.05;
  const spokeMax = outer - spokeStart;
  const spokes = BAND_COUNT * 2;
  const strokeWidth = Math.max(1.5, ((Math.PI * 2 * ring) / spokes) * 0.45);

  canvas.drawCircle(cx, cy, outer, makePaint(BONE, 0.08, 1));

  const quiet = Skia.Path.Make();
  const loud = Skia.Path.Make();
  for (let i = 0; i < spokes; i++) {
    const band = i < BAND_COUNT ? i : spokes - 1 - i;
    const level = Math.min(1, frame[FRAME_LEVELS + band]);
    const angle = rotation + ((i + 0.5) / spokes) * Math.PI * 2;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const end = spokeStart + 2 + level * (spokeMax - 2);
    const path = level > 0.6 ? loud : quiet;
    path.moveTo(cx + dx * spokeStart, cy + dy * spokeStart);
    path.lineTo(cx + dx * end, cy + dy * end);
  }
  const quietPaint = makePaint(BONE, 0.7, strokeWidth);
  const loudPaint = makePaint(ACID, 1, strokeWidth);
  canvas.drawPath(quiet, quietPaint);
  canvas.drawPath(loud, loudPaint);

  canvas.drawCircle(cx, cy, ring, makePaint(ACID, 0.06 + bass * 0.14, 0));
  canvas.drawCircle(cx, cy, ring, makePaint(ACID, 1, 1.5 + bass * 2));

  // Mirror the samples so the inner ring closes without a seam.
  const points = ORBIT_WAVE_POINTS;
  const half = points / 2;
  const base = ring * 0.68;
  const amplitude = ring * 0.22;
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i < points; i++) {
    const index = (i < half ? i : points - 1 - i) * 2;
    const prev = frame[FRAME_WAVE + Math.max(0, index - 2)];
    const next = frame[FRAME_WAVE + Math.min(points - 1, index + 2)];
    const sample = (prev + 2 * frame[FRAME_WAVE + index] + next) / 4;
    const radius = base + sample * amplitude;
    const angle = rotation + (i / points) * Math.PI * 2;
    xs.push(cx + Math.cos(angle) * radius);
    ys.push(cy + Math.sin(angle) * radius);
  }
  const inner = Skia.Path.Make();
  inner.moveTo((xs[points - 1] + xs[0]) / 2, (ys[points - 1] + ys[0]) / 2);
  for (let i = 0; i < points; i++) {
    const j = (i + 1) % points;
    inner.quadTo(xs[i], ys[i], (xs[i] + xs[j]) / 2, (ys[i] + ys[j]) / 2);
  }
  inner.close();
  const innerPaint = makePaint(BONE, 0.9, 1.5);
  innerPaint.setStrokeJoin(StrokeJoin.Round);
  canvas.drawPath(inner, innerPaint);
}
