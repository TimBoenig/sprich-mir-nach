/**
 * Was das Spiel über einen Durchgang mitzählt (nur Zahlen, im Spielstand unter modules.extras).
 * Für die "Woher weiß er das?"-Sätze und für die Statistik am Ende (Ereignis 'extras:stats',
 * Service 'playerStats').
 */
export interface RunStats {
  /** Blinks seen by the camera. */
  blinks: number;
  /** Seconds with both eyes closed. */
  eyesClosedSec: number;
  /** Times the player turned away from the screen. */
  lookAways: number;
  /** Smiles (rising edges) in act 1 / from act 2 on. */
  smilesAct1: number;
  smilesLater: number;
  screams: number;
  /** Loudest moment, dBFS. */
  loudestDb: number;
  /** Alt-Tab / window hidden during play, and seconds away. */
  tabOuts: number;
  awaySec: number;
  /** Times the face was gone for over 20 s (stood up / left). */
  leftSeat: number;
  /** Most faces in frame at once. */
  maxFaces: number;
  /** Seconds in play (game time, acts 1–4). */
  playSec: number;
  /** Real start of the run, ms epoch. */
  startedAt: number;
}

export function emptyStats(now: number): RunStats {
  return { blinks: 0, eyesClosedSec: 0, lookAways: 0, smilesAct1: 0, smilesLater: 0, screams: 0, loudestDb: -100, tabOuts: 0, awaySec: 0, leftSeat: 0, maxFaces: 0, playSec: 0, startedAt: now };
}

export function sanitizeStats(raw: unknown, now: number): RunStats {
  const d = emptyStats(now);
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Record<string, unknown>;
  for (const k of Object.keys(d) as (keyof RunStats)[]) {
    const v = r[k];
    if (typeof v === 'number' && isFinite(v)) d[k] = v;
  }
  return d;
}

/** Camera/mic frame input for the tracker (subset of CameraState/MicState). */
export interface Frame {
  live: boolean;
  act: string;
  dt: number;
  eyesClosed: boolean;
  lookingAway: boolean;
  smiling: boolean;
  faceVisible: boolean;
  covered: boolean;
  faceCount: number;
  db: number;
}

export class StatsTracker {
  private was = { away: false, smile: false };
  private noFace = 0;
  private counted = false;
  constructor(public s: RunStats) {}

  frame(f: Frame): void {
    const s = this.s;
    s.playSec += f.dt;
    if (!f.live) return;
    if (f.eyesClosed && f.faceVisible) s.eyesClosedSec += f.dt;
    if (f.lookingAway && !this.was.away) s.lookAways++;
    this.was.away = f.lookingAway;
    if (f.smiling && !this.was.smile) { if (f.act === 'act1') s.smilesAct1++; else s.smilesLater++; }
    this.was.smile = f.smiling;
    s.maxFaces = Math.max(s.maxFaces, f.faceCount);
    if (f.db > s.loudestDb) s.loudestDb = f.db;
    if (!f.faceVisible && !f.covered && !f.eyesClosed) {
      this.noFace += f.dt;
      if (this.noFace > 20 && !this.counted) { this.counted = true; s.leftSeat++; }
    } else { this.noFace = 0; this.counted = false; }
  }

  blink(): void { this.s.blinks++; }
  scream(): void { this.s.screams++; }
  away(sec: number): void { this.s.tabOuts++; this.s.awaySec += sec; }
}
