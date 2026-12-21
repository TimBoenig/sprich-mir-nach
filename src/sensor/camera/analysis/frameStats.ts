/**
 * Whole-picture statistics from a tiny downscaled frame (e.g. 64x48 RGBA).
 * Pure functions: no DOM access, so they are unit-testable.
 */

export interface FrameStats {
  /** 0..1 mean luma. */
  brightness: number;
  /** 0..1 luma standard deviation (0.5 would be a perfect black/white checkerboard). */
  contrast: number;
  /** 0..1 mean absolute luma difference to the previous frame (0 for the first frame). */
  diff: number;
}

/**
 * Computes frame stats. `prevLuma` is updated in place with this frame's luma
 * (allocate it once with `new Float32Array(width * height)`; pass the same
 * array every frame). `hasPrev` says whether prevLuma holds a valid frame.
 */
export function computeFrameStats(
  rgba: Uint8ClampedArray | Uint8Array,
  prevLuma: Float32Array,
  hasPrev: boolean,
): FrameStats {
  const n = prevLuma.length;
  if (rgba.length < n * 4) throw new Error('rgba buffer smaller than luma buffer');
  let sum = 0;
  let sumSq = 0;
  let diffSum = 0;
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    // Rec. 601 luma, 0..1
    const y = (0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2]) / 255;
    sum += y;
    sumSq += y * y;
    if (hasPrev) diffSum += Math.abs(y - prevLuma[i]);
    prevLuma[i] = y;
  }
  const mean = sum / n;
  const variance = Math.max(0, sumSq / n - mean * mean);
  return {
    brightness: mean,
    contrast: Math.sqrt(variance),
    diff: hasPrev ? diffSum / n : 0,
  };
}
