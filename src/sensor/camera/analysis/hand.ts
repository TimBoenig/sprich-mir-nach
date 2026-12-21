/**
 * Hand analysis from 21 MediaPipe hand landmarks (+ optional recognizer
 * category). Pure functions.
 */
import type { GestureName } from '../types';
import type { Point3 } from './face';

export interface HandRaw {
  gesture: GestureName;
  /** Confidence of the gesture 0..1. */
  score: number;
  fingers: number;
  /** Wrist/centre in the mirrored frame, 0..1. */
  x: number;
  y: number;
  /** Wrist y (image, 0 = top). */
  wristY: number;
}

const WRIST = 0;
const THUMB = { mcp: 2, ip: 3, tip: 4 };
const FINGERS = [
  { pip: 6, tip: 8, mcp: 5 }, // index
  { pip: 10, tip: 12, mcp: 9 }, // middle
  { pip: 14, tip: 16, mcp: 13 }, // ring
  { pip: 18, tip: 20, mcp: 17 }, // pinky
];

function d(a: Point3, b: Point3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0));
}

/** Which fingers are extended: [thumb, index, middle, ring, pinky]. */
export function extendedFingers(lm: readonly Point3[]): boolean[] {
  const w = lm[WRIST];
  const out: boolean[] = [];
  // Thumb: tip clearly away from the index/pinky base, and straighter than bent.
  const palm = d(w, lm[9]) || 1e-6;
  const thumbOut = d(lm[THUMB.tip], lm[17]) > d(lm[THUMB.ip], lm[17]) * 1.05 && d(lm[THUMB.tip], lm[5]) > palm * 0.45;
  out.push(thumbOut);
  for (const f of FINGERS) {
    // Extended when the tip is clearly farther from the wrist than the PIP joint.
    out.push(d(lm[f.tip], w) > d(lm[f.pip], w) * 1.12 && d(lm[f.tip], w) > d(lm[f.mcp], w) * 1.3);
  }
  return out;
}

const RECOGNIZER_MAP: Record<string, GestureName> = {
  None: 'none',
  Closed_Fist: 'fist',
  Open_Palm: 'open_palm',
  Pointing_Up: 'point_up',
  Thumb_Down: 'thumbs_down',
  Thumb_Up: 'thumbs_up',
  Victory: 'victory',
  ILoveYou: 'i_love_you',
};

/** Geometry-only gesture guess, used when the recognizer says "None" or is unsure. */
export function gestureFromFingers(ext: boolean[], lm: readonly Point3[]): GestureName {
  const [th, ix, mi, ri, pi] = ext;
  const count = ext.filter(Boolean).length;
  if (count === 0) return 'fist';
  if (ix && mi && ri && pi) return 'open_palm';
  if (ix && mi && !ri && !pi) return 'victory';
  if (ix && !mi && !ri && pi && th) return 'i_love_you';
  if (ix && !mi && !ri && !pi && lm[8].y < lm[0].y) return 'point_up';
  if (th && !ix && !mi && !ri && !pi) {
    return lm[THUMB.tip].y < lm[THUMB.mcp].y ? 'thumbs_up' : 'thumbs_down';
  }
  return 'none';
}

/**
 * Reduce one hand. `lm` are unmirrored normalised image landmarks.
 * `category` is the GestureRecognizer's top category for that hand, if any.
 */
export function reduceHand(lm: readonly Point3[], category?: { categoryName: string; score: number }): HandRaw {
  const ext = extendedFingers(lm);
  const fingers = ext.filter(Boolean).length;
  let gesture: GestureName = 'none';
  let score = 0;
  const mapped = category ? RECOGNIZER_MAP[category.categoryName] : undefined;
  if (mapped && mapped !== 'none' && category!.score >= 0.5) {
    gesture = mapped;
    score = category!.score;
  } else {
    gesture = gestureFromFingers(ext, lm);
    score = gesture === 'none' ? 0 : 0.5;
  }
  let sx = 0, sy = 0;
  for (const p of lm) {
    sx += p.x;
    sy += p.y;
  }
  return { gesture, score, fingers, x: 1 - sx / lm.length, y: sy / lm.length, wristY: lm[WRIST].y };
}
