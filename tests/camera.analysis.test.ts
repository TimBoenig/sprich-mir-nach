import { describe, expect, it } from 'vitest';
import { computeFrameStats } from '../src/sensor/camera/analysis/frameStats';
import { Debounced, DebouncedBool, ema, WindowCounter } from '../src/sensor/camera/analysis/filters';
import { headPoseFromLandmarks, headPoseFromMatrix, reduceFace, reduceFaceDetail, type Point3 } from '../src/sensor/camera/analysis/face';
import { extendedFingers, gestureFromFingers, reduceHand } from '../src/sensor/camera/analysis/hand';

describe('frame stats', () => {
  it('brightness, contrast and diff', () => {
    const n = 4;
    const luma = new Float32Array(n);
    const gray = new Uint8ClampedArray(n * 4).fill(128);
    const a = computeFrameStats(gray, luma, false);
    expect(a.brightness).toBeCloseTo(128 / 255, 3);
    expect(a.contrast).toBeCloseTo(0, 5);
    expect(a.diff).toBe(0);
    const checker = new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255, 0, 0, 0, 255, 255, 255, 255, 255]);
    const b = computeFrameStats(checker, luma, true);
    expect(b.brightness).toBeCloseTo(0.5, 2);
    expect(b.contrast).toBeCloseTo(0.5, 2);
    expect(b.diff).toBeCloseTo(0.5, 2);
  });
});

describe('filters', () => {
  it('ema is frame-rate independent', () => {
    let a = 0, b = 0;
    for (let i = 0; i < 10; i++) a = ema(a, 1, 10, 50);
    b = ema(b, 1, 100, 50);
    expect(a).toBeCloseTo(b, 5);
  });

  it('debounce needs the value to persist', () => {
    const d = new DebouncedBool(100, 50);
    expect(d.update(true, 0)).toBe(false);
    expect(d.update(true, 90)).toBe(false);
    expect(d.update(true, 100)).toBe(true);
    expect(d.update(false, 120)).toBe(true);
    expect(d.update(true, 140)).toBe(true); // flicker resets the candidate
    expect(d.update(false, 150)).toBe(true);
    expect(d.update(false, 200)).toBe(false);
    const g = new Debounced<string>('a', 30);
    g.update('b', 0);
    g.update('c', 20); // different candidate restarts
    expect(g.update('c', 40)).toBe('a');
    expect(g.update('c', 50)).toBe('c');
  });

  it('window counter', () => {
    const w = new WindowCounter(60_000);
    for (let i = 0; i < 15; i++) w.add(i * 4000);
    expect(w.ratePerMinute(60_000)).toBeCloseTo(15, 0);
    expect(w.ratePerMinute(130_000)).toBe(0);
  });
});

// -------- head pose

function rotY(a: number) {
  const c = Math.cos(a), s = Math.sin(a);
  return [[c, 0, s], [0, 1, 0], [-s, 0, c]];
}
function rotX(a: number) {
  const c = Math.cos(a), s = Math.sin(a);
  return [[1, 0, 0], [0, c, -s], [0, s, c]];
}
function rotZ(a: number) {
  const c = Math.cos(a), s = Math.sin(a);
  return [[c, -s, 0], [s, c, 0], [0, 0, 1]];
}
function mul(a: number[][], b: number[][]) {
  return a.map((r, i) => b[0].map((_, j) => r.reduce((acc, _v, k) => acc + a[i][k] * b[k][j], 0)));
}
/** Column-major 4x4 like MediaPipe. */
function mat(r: number[][], scale = 1): number[] {
  const m = new Array(16).fill(0);
  for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) m[col * 4 + row] = r[row][col] * scale;
  m[15] = 1;
  return m;
}

describe('head pose from matrix', () => {
  it('round-trips yaw/pitch/roll (R = Ry·Rx·Rz) with the documented sign flip', () => {
    const D = Math.PI / 180;
    const r = mul(mul(rotY(20 * D), rotX(-10 * D)), rotZ(5 * D));
    const p = headPoseFromMatrix(mat(r, 3.2));
    expect(p.yaw).toBeCloseTo(-20, 3);
    expect(p.pitch).toBeCloseTo(10, 3);
    expect(p.roll).toBeCloseTo(5, 3);
  });
});

/** Minimal synthetic face: only the landmarks the code reads. */
function synthFace(o: { noseDx?: number; noseDy?: number; eyeTilt?: number } = {}): Point3[] {
  const lm: Point3[] = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  lm[234] = { x: 0.4, y: 0.5 }; // subject's right cheek (image left)
  lm[454] = { x: 0.6, y: 0.5 };
  lm[10] = { x: 0.5, y: 0.35 };
  lm[152] = { x: 0.5, y: 0.65 };
  lm[1] = { x: 0.5 + (o.noseDx ?? 0), y: 0.505 + (o.noseDy ?? 0) };
  lm[33] = { x: 0.43, y: 0.45 + (o.eyeTilt ?? 0) };
  lm[263] = { x: 0.57, y: 0.45 - (o.eyeTilt ?? 0) };
  return lm;
}

describe('head pose from landmarks (fallback)', () => {
  it('signs follow the player perspective', () => {
    // Player turns to THEIR right: in the unmirrored image the nose moves left (-x).
    expect(headPoseFromLandmarks(synthFace({ noseDx: -0.04 })).yaw).toBeGreaterThan(10);
    expect(headPoseFromLandmarks(synthFace({ noseDx: 0.04 })).yaw).toBeLessThan(-10);
    // Looking up: nose tip moves up in the image.
    expect(headPoseFromLandmarks(synthFace({ noseDy: -0.04 })).pitch).toBeGreaterThan(10);
    // Tilt to the right shoulder: subject's right eye (image left) drops.
    expect(headPoseFromLandmarks(synthFace({ eyeTilt: 0.02 })).roll).toBeGreaterThan(5);
    expect(Math.abs(headPoseFromLandmarks(synthFace()).yaw)).toBeLessThan(1);
  });

  it('reduceFace maps blendshapes and mirrors position', () => {
    const lm = synthFace();
    lm[0] = { x: 0.2, y: 0.3 };
    const f = reduceFace(lm, [
      { categoryName: 'eyeBlinkLeft', score: 0.7 },
      { categoryName: 'eyeLookOutLeft', score: 0.5 }, // subject's left eye looks to their left
      { categoryName: 'eyeLookInRight', score: 0.5 },
      { categoryName: 'mouthSmileLeft', score: 0.6 },
      { categoryName: 'mouthSmileRight', score: 0.4 },
      { categoryName: 'mouthPucker', score: 0.9 },
    ], undefined);
    expect(f.blinkL).toBe(0.7);
    expect(f.gazeX).toBeLessThan(0); // player's left
    expect(f.smile).toBeCloseTo(0.5);
    expect(f.pucker).toBe(0.9);
    expect(f.x).toBeGreaterThan(0.5); // landmark at image x=0.2 is on the mirrored right... centre of bbox
    const d = reduceFaceDetail(lm, [{ categoryName: 'jawOpen', score: 0.3 }]);
    expect(d.blendshapes.jawOpen).toBe(0.3);
    // subject's left eye (image right, x≈0.57) appears on the mirrored left
    expect(d.regions.leftEye.x).toBeLessThan(0.5);
    expect(d.regions.rightEye.x + d.regions.rightEye.w).toBeGreaterThan(0.5);
  });
});

// -------- hands

/** Hand pointing up, wrist at bottom. `ext` = which of the 5 fingers are extended. */
function synthHand(ext: boolean[], thumbUp = false): Point3[] {
  const lm: Point3[] = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.8 }));
  lm[0] = { x: 0.5, y: 0.8 };
  const bases = [0.42, 0.46, 0.5, 0.54, 0.58]; // thumb..pinky columns
  // thumb: 1 cmc, 2 mcp, 3 ip, 4 tip
  lm[1] = { x: 0.45, y: 0.76 };
  lm[2] = { x: 0.41, y: 0.72 };
  if (thumbUp) {
    lm[3] = { x: 0.41, y: 0.66 };
    lm[4] = { x: 0.41, y: 0.6 };
  } else if (ext[0]) {
    lm[3] = { x: 0.37, y: 0.69 };
    lm[4] = { x: 0.33, y: 0.66 };
  } else {
    lm[3] = { x: 0.44, y: 0.7 };
    lm[4] = { x: 0.47, y: 0.7 };
  }
  for (let f = 1; f < 5; f++) {
    const x = bases[f];
    const mcp = 1 + f * 4; // 5, 9, 13, 17
    lm[mcp] = { x, y: 0.68 };
    if (ext[f]) {
      lm[mcp + 1] = { x, y: 0.6 };
      lm[mcp + 2] = { x, y: 0.54 };
      lm[mcp + 3] = { x, y: 0.49 };
    } else {
      lm[mcp + 1] = { x, y: 0.62 };
      lm[mcp + 2] = { x, y: 0.66 };
      lm[mcp + 3] = { x, y: 0.7 };
    }
  }
  return lm;
}

describe('hand geometry', () => {
  it('counts fingers and names gestures', () => {
    const palm = synthHand([true, true, true, true, true]);
    expect(extendedFingers(palm)).toEqual([true, true, true, true, true]);
    expect(gestureFromFingers(extendedFingers(palm), palm)).toBe('open_palm');
    const fist = synthHand([false, false, false, false, false]);
    expect(extendedFingers(fist).filter(Boolean)).toHaveLength(0);
    expect(gestureFromFingers(extendedFingers(fist), fist)).toBe('fist');
    const v = synthHand([false, true, true, false, false]);
    expect(gestureFromFingers(extendedFingers(v), v)).toBe('victory');
    const point = synthHand([false, true, false, false, false]);
    expect(gestureFromFingers(extendedFingers(point), point)).toBe('point_up');
  });

  it('prefers a confident recognizer category, mirrors position', () => {
    const palm = synthHand([true, true, true, true, true]);
    expect(reduceHand(palm, { categoryName: 'Thumb_Up', score: 0.8 }).gesture).toBe('thumbs_up');
    expect(reduceHand(palm, { categoryName: 'None', score: 0.9 }).gesture).toBe('open_palm');
    const h = reduceHand(palm);
    expect(h.fingers).toBe(5);
    expect(h.x).toBeGreaterThan(0.5); // hand slightly left of centre in the image = right in the mirror
    expect(h.wristY).toBe(0.8);
  });
});
