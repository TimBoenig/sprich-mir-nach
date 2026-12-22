/**
 * Reduces MediaPipe FaceLandmarker output for one face to a small set of raw
 * numbers (FaceRaw). Pure: takes plain arrays, so it can be unit-tested with
 * fixtures and reused by the mock sensor.
 */

export interface Point3 {
  x: number;
  y: number;
  z?: number;
}

export interface BlendshapeCategory {
  categoryName: string;
  score: number;
}

/** Raw per-frame face measurement. Angles in degrees, player's perspective (see types.ts). */
export interface FaceRaw {
  /** eyeBlinkLeft / eyeBlinkRight blendshapes 0..1 (subject's left/right). */
  blinkL: number;
  blinkR: number;
  /**
   * Eye opening from the landmarks: lid distance / eye width, mean of both eyes. About 0.3 open, 0.2 looking
   * down, below 0.05 closed. Independent of the blink score, which is already half way up when looking down.
   */
  lidGap?: number;
  /** Eye-only gaze in blendshape units (≈ -0.8..0.8). +x = player's right, +y = up. */
  gazeX: number;
  gazeY: number;
  yaw: number;
  pitch: number;
  roll: number;
  smile: number;
  mouthOpen: number;
  browUp: number;
  frown: number;
  cheekPuff: number;
  /** Kiss mouth. */
  pucker: number;
  /** Outer brows raised (with browUp = "eyebrows up"). */
  browOuterUp: number;
  /** Face centre in the mirrored frame, 0..1. */
  x: number;
  y: number;
  /** Face width / frame width. */
  size: number;
}

// Face mesh landmark indices (MediaPipe 468/478 topology).
const NOSE_TIP = 1;
const CHEEK_R = 234; // subject's right cheek (image left in an unmirrored frame)
const CHEEK_L = 454; // subject's left cheek
const FOREHEAD = 10;
const CHIN = 152;
const EYE_R_OUTER = 33;
const EYE_L_OUTER = 263;

/** [upper lid, lower lid, outer corner, inner corner] */
const LIDS = [[159, 145, 33, 133], [386, 374, 263, 362]] as const;

const RAD = 180 / Math.PI;

function lidGap(lm: readonly Point3[], aspect: number): number | undefined {
  if (lm.length < 468) return undefined;
  const dist = (a: number, b: number) => Math.hypot((lm[a].x - lm[b].x) * aspect, lm[a].y - lm[b].y);
  let sum = 0;
  for (const [up, low, outer, inner] of LIDS) sum += dist(up, low) / Math.max(1e-6, dist(outer, inner));
  return sum / LIDS.length;
}

export function blendshapeMap(cats: readonly BlendshapeCategory[] | undefined): Record<string, number> {
  const m: Record<string, number> = {};
  if (cats) for (const c of cats) m[c.categoryName] = c.score;
  return m;
}

/**
 * Head pose from MediaPipe's facial transformation matrix (4x4, column-major,
 * canonical face -> camera space; camera space is x right, y up, z towards the
 * viewer, in the UNMIRRORED image).
 * Returns degrees in the player's perspective.
 */
export function headPoseFromMatrix(m: ArrayLike<number>): { yaw: number; pitch: number; roll: number } {
  // r(row, col) = m[col * 4 + row]
  const r00 = m[0], r10 = m[1], r20 = m[2];
  const r01 = m[4], r11 = m[5], r21 = m[6];
  const r02 = m[8], r12 = m[9], r22 = m[10];
  // Remove scale (the matrix can carry a uniform scale).
  const sx = Math.hypot(r00, r10, r20) || 1;
  const sy = Math.hypot(r01, r11, r21) || 1;
  const sz = Math.hypot(r02, r12, r22) || 1;
  // R = Ry(yaw) * Rx(pitch) * Rz(roll)
  const pitchCam = Math.asin(Math.max(-1, Math.min(1, -r12 / sz)));
  const yawCam = Math.atan2(r02 / sz, r22 / sz);
  const rollCam = Math.atan2(r10 / sx, r11 / sy);
  // Camera space -> player's perspective. In the unmirrored camera image the
  // player's right is the image's left (-x). A head turning to the player's
  // right rotates the face normal (+z) towards -x, i.e. a negative rotation
  // about +y. Tilting the head up rotates +z towards +y: negative about +x.
  // Tilting towards the right shoulder rotates +y towards -x: positive about +z.
  // Verified with a rendered 3D face at known poses (tools/realtest): signs correct,
  // magnitudes ~85-100 % of the true angle.
  return { yaw: -yawCam * RAD, pitch: -pitchCam * RAD, roll: rollCam * RAD };
}

/**
 * Head pose from 2D landmark geometry only (fallback when no matrix). Rough
 * magnitudes, but the signs are unambiguous. Input landmarks are normalised
 * image coordinates of the UNMIRRORED frame (x right, y down). `aspect` is
 * frame width / height, to make x and y distances comparable.
 */
export function headPoseFromLandmarks(lm: readonly Point3[], aspect = 4 / 3): { yaw: number; pitch: number; roll: number } {
  const nose = lm[NOSE_TIP], cr = lm[CHEEK_R], cl = lm[CHEEK_L], top = lm[FOREHEAD], chin = lm[CHIN];
  const er = lm[EYE_R_OUTER], el = lm[EYE_L_OUTER];
  const halfW = Math.max(1e-6, Math.abs(cl.x - cr.x) / 2);
  const midX = (cl.x + cr.x) / 2;
  // Player turning to their right moves the nose towards the image's left (-x).
  const yaw = Math.asin(Math.max(-1, Math.min(1, ((midX - nose.x) / halfW) * 0.5))) * RAD;
  const halfH = Math.max(1e-6, Math.abs(chin.y - top.y) / 2);
  const midY = (chin.y + top.y) / 2;
  // Looking up moves the nose tip up in the image (-y). Neutral sits slightly below the midpoint.
  const pitch = Math.asin(Math.max(-1, Math.min(1, ((midY - nose.y) / halfH + 0.05) * 1.8))) * RAD;
  // Roll: the eye line. Unmirrored: subject's right eye is on the image left.
  // Tilt towards the player's right shoulder lowers the subject's right eye -> er.y grows.
  const roll = Math.atan2((er.y - el.y), (el.x - er.x) * aspect) * RAD;
  return { yaw, pitch, roll };
}

/** Reduce one face. `landmarks` are from the UNMIRRORED frame. */
export function reduceFace(
  landmarks: readonly Point3[],
  blendshapes: readonly BlendshapeCategory[] | undefined,
  matrix: ArrayLike<number> | undefined,
  aspect = 4 / 3,
): FaceRaw {
  const b = blendshapeMap(blendshapes);
  const g = (k: string) => b[k] ?? 0;

  let minX = 1, maxX = 0, minY = 1, maxY = 0;
  for (const p of landmarks) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  const pose = matrix && matrix.length >= 16 ? headPoseFromMatrix(matrix) : headPoseFromLandmarks(landmarks, aspect);

  return {
    blinkL: g('eyeBlinkLeft'),
    blinkR: g('eyeBlinkRight'),
    lidGap: lidGap(landmarks, aspect),
    // Subject's left eye looking "out" = towards the player's left.
    gazeX: (g('eyeLookOutRight') + g('eyeLookInLeft') - g('eyeLookOutLeft') - g('eyeLookInRight')) / 2,
    gazeY: (g('eyeLookUpLeft') + g('eyeLookUpRight') - g('eyeLookDownLeft') - g('eyeLookDownRight')) / 2,
    yaw: pose.yaw,
    pitch: pose.pitch,
    roll: pose.roll,
    smile: (g('mouthSmileLeft') + g('mouthSmileRight')) / 2,
    mouthOpen: g('jawOpen'),
    browUp: g('browInnerUp'),
    frown: (g('mouthFrownLeft') + g('mouthFrownRight') + g('browDownLeft') + g('browDownRight')) / 4,
    cheekPuff: g('cheekPuff'),
    pucker: g('mouthPucker'),
    browOuterUp: (g('browOuterUpLeft') + g('browOuterUpRight')) / 2,
    x: 1 - (minX + maxX) / 2,
    y: (minY + maxY) / 2,
    size: maxX - minX,
  };
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Detailed face data for effects (mimicry, cropping eyes/mouth onto monitors). */
export interface FaceDetail {
  /** All 52 ARKit-style blendshapes, 0..1. Left/Right = the player's own side. */
  blendshapes: Record<string, number>;
  /** Rects in the MIRRORED frame (0..1), padded. leftEye = the player's own left eye. */
  regions: { face: Rect; leftEye: Rect; rightEye: Rect; mouth: Rect };
}

const LEFT_EYE = [263, 362, 386, 374, 385, 380, 387, 373, 282, 295]; // subject's left (+ brow)
const RIGHT_EYE = [33, 133, 159, 145, 158, 153, 160, 144, 52, 65];
const MOUTH = [61, 291, 0, 17, 13, 14, 78, 308, 40, 270, 91, 321];

function rectOf(lm: readonly Point3[], idx: readonly number[] | null, pad: number): Rect {
  let minX = 1, maxX = 0, minY = 1, maxY = 0;
  const n = idx ? idx.length : lm.length;
  for (let i = 0; i < n; i++) {
    const p = lm[idx ? idx[i] : i];
    if (!p) continue;
    // mirror
    const x = 1 - p.x;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const w = maxX - minX, h = maxY - minY;
  const px = w * pad, py = h * pad;
  const x0 = Math.max(0, minX - px), y0 = Math.max(0, minY - py);
  return { x: x0, y: y0, w: Math.min(1, maxX + px) - x0, h: Math.min(1, maxY + py) - y0 };
}

export function reduceFaceDetail(landmarks: readonly Point3[], blendshapes: readonly BlendshapeCategory[] | undefined): FaceDetail {
  return {
    blendshapes: blendshapeMap(blendshapes),
    regions: {
      face: rectOf(landmarks, null, 0.05),
      leftEye: rectOf(landmarks, LEFT_EYE, 0.35),
      rightEye: rectOf(landmarks, RIGHT_EYE, 0.35),
      mouth: rectOf(landmarks, MOUTH, 0.3),
    },
  };
}

export interface FaceBox { x: number; y: number; w: number }

export function faceBox(lm: readonly Point3[]): FaceBox {
  let x0 = 1, x1 = 0, y0 = 1, y1 = 0;
  for (const p of lm) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0 };
}

/**
 * Player plus real other people. In dark pictures the detector sometimes reports a second, ghostly face on top
 * of the player or a tiny one in the noise; those must not become "someone is standing behind you".
 */
export function countFaces(boxes: readonly FaceBox[], player: number): number {
  const p = boxes[player];
  return 1 + boxes.filter((b, i) => i !== player && b.w >= Math.max(0.05, p.w * 0.25) && Math.hypot(b.x - p.x, b.y - p.y) > (b.w + p.w) * 0.45).length;
}
