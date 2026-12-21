/**
 * Persönliche Statistik: zählt, was das Spiel vom Spieler mitbekommt (Blinzeln, Augen zu, Schreie, ...).
 * Nur Zahlen. Keine Bilder, kein Ton, nichts verlässt das Gerät. Wird mit dem Spielstand gespeichert
 * (save.data.modules.stats) und am Ende als „Protokoll“ im Abspann gezeigt.
 */
export interface StatsData {
  blinks: number;
  eyesClosedSec: number;
  longestEyesClosedSec: number;
  screams: number;
  loudestDb: number | null;
  smileSec: number;
  longestSmileSec: number;
  speakingSec: number;
  humSec: number;
  longestQuietSec: number;
  lookAwayCount: number;
  lookAwaySec: number;
  noFaceSec: number;
  coveredCam: number;
  mutedMic: number;
  grimaces: number;
  secondFaceSec: number;
  /** Sekunden, in denen die Kamera lief (Grundlage für „pro Minute“). */
  watchedSec: number;
}

export interface StatsSnapshot extends StatsData {
  playSec: number;
  failures: number;
  completeness: number;
  /** true, wenn die Werte von der Tastatur kamen (Trockenlauf) statt von Kamera/Mikro. */
  mock: boolean;
}

export interface Sample {
  camera: { status: string; faceVisible: boolean; faceCount: number; eyesClosed: boolean; smiling: boolean; lookingAway: boolean };
  mic: { status: string; speaking: boolean; humming: boolean; quietFor: number; db: number };
}

export function emptyStats(): StatsData {
  return {
    blinks: 0, eyesClosedSec: 0, longestEyesClosedSec: 0, screams: 0, loudestDb: null,
    smileSec: 0, longestSmileSec: 0, speakingSec: 0, humSec: 0, longestQuietSec: 0,
    lookAwayCount: 0, lookAwaySec: 0, noFaceSec: 0, coveredCam: 0, mutedMic: 0, grimaces: 0,
    secondFaceSec: 0, watchedSec: 0,
  };
}

/** Übernimmt gespeicherte Werte, ignoriert alles, was keine Zahl ist. */
export function sanitize(raw: unknown): StatsData {
  const base = emptyStats();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, unknown>;
  const out = base as unknown as Record<string, number | null>;
  for (const k of Object.keys(base)) {
    const v = r[k];
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
  }
  return base;
}

const active = (s: string) => s === 'live' || s === 'mock';

export class StatsTracker {
  data: StatsData;
  private eyesRun = 0;
  private smileRun = 0;
  private awayPrev = false;

  constructor(data?: unknown) { this.data = sanitize(data); }

  reset(): void { this.data = emptyStats(); this.eyesRun = this.smileRun = 0; this.awayPrev = false; }

  blink(): void { this.data.blinks++; }
  scream(db: number): void {
    this.data.screams++;
    if (Number.isFinite(db) && (this.data.loudestDb === null || db > this.data.loudestDb)) this.data.loudestDb = db;
  }
  lost(kind: 'camera' | 'mic'): void { if (kind === 'camera') this.data.coveredCam++; else this.data.mutedMic++; }
  grimace(): void { this.data.grimaces++; }

  /** Jeden Spielframe aufrufen (dt in Sekunden Spielzeit, nicht in Pausen). */
  tick(dt: number, s: Sample): void {
    const d = this.data;
    if (dt <= 0) return;
    const cam = active(s.camera.status);
    if (cam) {
      d.watchedSec += dt;
      if (!s.camera.faceVisible) d.noFaceSec += dt;
      if (s.camera.faceCount > 1) d.secondFaceSec += dt;
      if (s.camera.eyesClosed && s.camera.faceVisible) {
        this.eyesRun += dt; d.eyesClosedSec += dt;
        if (this.eyesRun > d.longestEyesClosedSec) d.longestEyesClosedSec = this.eyesRun;
      } else this.eyesRun = 0;
      if (s.camera.smiling) {
        this.smileRun += dt; d.smileSec += dt;
        if (this.smileRun > d.longestSmileSec) d.longestSmileSec = this.smileRun;
      } else this.smileRun = 0;
      const away = s.camera.lookingAway && s.camera.faceVisible;
      if (away) { d.lookAwaySec += dt; if (!this.awayPrev) d.lookAwayCount++; }
      this.awayPrev = away;
    }
    if (active(s.mic.status)) {
      if (s.mic.speaking) d.speakingSec += dt;
      if (s.mic.humming) d.humSec += dt;
      if (s.mic.quietFor > d.longestQuietSec) d.longestQuietSec = s.mic.quietFor;
    }
  }
}
