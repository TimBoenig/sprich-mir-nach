/**
 * Übersetzt rohe Sensorwerte in verlässliche Spielsignale.
 *
 * Grundsätze (Fairness):
 * - Alles ist relativ zum Spielerprofil (Raum, Gesicht), nie absolut.
 * - Hysterese und Mindestdauern: Ein einzelnes verrauschtes Bild bestraft nie.
 * - Unsichere Gesichtswerte (confidence < 0.5) zählen als "nicht gesehen",
 *   erst nach einer Gnadenzeit als "weggesehen".
 * - Abgedeckte Kamera / stummes Mikro sind kein Vorteil: Sie gelten als
 *   "Augen dauerhaft zu / weggesehen" bzw. lösen den Sensor-Lockdown aus.
 */
import type { PlayerProfile } from './profile';
import type { SensorSnapshot } from './types';

export interface Signals {
  t: number;
  dt: number;
  /** Kamera ist nutzbar (läuft, nicht abgedeckt). */
  cameraOk: boolean;
  micOk: boolean;
  /** Gesicht sicher erkannt. */
  seen: boolean;
  /** 0..1 auf die persönliche Skala umgerechnet (0 = offen, 1 = zu). */
  eyes: number;
  eyesClosed: boolean;
  /** Sekunden, seit die Augen ununterbrochen zu sind (0 wenn offen). */
  eyesClosedFor: number;
  /** Sekunden, seit die Augen ununterbrochen offen sind. */
  eyesOpenFor: number;
  /** In diesem Bild ist ein Lidschlag abgeschlossen worden (zu -> auf, kurz). */
  blink: boolean;
  /** Blick ist weg vom Bildschirm (inkl. Gesicht verloren nach Gnadenzeit). */
  away: boolean;
  awayFor: number;
  /** Lautstärke relativ zur Schwelle: 0 = Raumruhe, 1 = genau an der Schwelle. */
  noise: number;
  loud: boolean;
  loudFor: number;
  quietFor: number;
  voice: boolean;
  voiceFor: number;
  /** Sekunden ohne Stimme. */
  voiceSilentFor: number;
  transient: boolean;
  /** Kopfnicken / Kopfschütteln in diesem Bild erkannt. */
  nod: boolean;
  shake: boolean;
  handRaised: boolean;
  smiling: boolean;
  /** Sekunden ununterbrochen gelächelt (kurze Aussetzer < 0,3 s überbrückt). */
  smilingFor: number;
  /** Sekunden, seit das Lächeln weg ist (0 solange gelächelt wird). */
  smileLostFor: number;
  expression: string | null;
  /** Flüstern (Stimme, aber leise). */
  whisper: boolean;
  /** Ein Schrei hat in diesem Bild begonnen (Flanke). */
  scream: boolean;
  hum: boolean;
  humFor: number;
  /** Rohwert relDb (dB über Raumruhe), für Mechaniken mit eigener Schwelle. */
  relDb: number;
  /** Mehr als ein Gesicht, stabil seit n Sekunden. */
  extraFaceFor: number;
  brightness: number;
  /** Gesicht nicht im Bild, aber Tasten oder Maus bewegen sich: Der Spieler ist da. */
  present: boolean;
  /** Bewegung vor der Kamera 0..1. */
  motion: number;
  /** Wie lange Sensoren schon ausgefallen sind. */
  cameraLostFor: number;
  micLostFor: number;
  simulated: boolean;
}

export interface SignalTuning {
  /** Ab diesem Anteil der persönlichen Skala gelten Augen als zu / wieder offen (Hysterese). */
  closeAt: number;
  openAt: number;
  /** Lidschlag = zu für höchstens so lange. Länger = bewusst geschlossen. */
  blinkMaxS: number;
  blinkMinS: number;
  /** Gnadenzeit, bevor ein verlorenes Gesicht als "weggesehen" zählt. */
  faceLostGraceS: number;
  /** Grad Kopfdrehung ab Ruhehaltung, die als weggesehen zählt. */
  awayYawDeg: number;
  awayPitchDeg: number;
  /** dB über Raumruhe, ab der es "laut" ist (Standard; Mechaniken können eigene Schwellen nehmen).
   *  mic.md empfiehlt 4 bis 8 dB für "Stille halten". */
  loudMarginDb: number;
  loudMinS: number;
  extraFaceMinConfidenceS: number;
}

export const DEFAULT_TUNING: SignalTuning = {
  closeAt: 0.6,
  openAt: 0.4,
  blinkMaxS: 0.45,
  blinkMinS: 0.04,
  faceLostGraceS: 0.6,
  awayYawDeg: 28,
  awayPitchDeg: 25,
  loudMarginDb: 7,
  loudMinS: 0.15,
  extraFaceMinConfidenceS: 1.5,
};

export class SignalInterpreter {
  private last?: Signals;
  private closedSince = -1;
  private openSince = 0;
  private unseenSince = -1;
  private awaySince = -1;
  private loudSince = -1;
  private quietSince = 0;
  private voiceSince = -1;
  private voiceSilentSince = 0;
  private extraFaceSince = -1;
  private camLostSince = -1;
  private micLostSince = -1;
  private eyesClosedState = false;
  private yawHist: { t: number; v: number }[] = [];
  private pitchHist: { t: number; v: number }[] = [];
  private lastGesture = -10;
  private smileSince = -1;
  private smileGoneSince = 0;
  private humSince = -1;
  private wasShout = false;
  private lastBlinkCount = -1;
  private lastBlinkT = -10;

  constructor(public profile: PlayerProfile, public tuning: SignalTuning = DEFAULT_TUNING) {}

  /** Wandelt dB in die 0..1+ Skala relativ zur Schwelle um. */
  relDb(levelDb: number, relDb: number | null) { return relDb ?? levelDb - this.profile.noiseFloorDb; }

  update(s: SensorSnapshot): Signals {
    const p = this.profile, k = this.tuning, t = s.t;
    const dt = this.last ? Math.max(0, t - this.last.t) : 0;
    const cam = s.camera, mic = s.mic;

    const cameraOk = cam.available && !cam.covered;
    const micOk = mic.available && !mic.muted;
    if (!cameraOk) { if (this.camLostSince < 0) this.camLostSince = t; } else this.camLostSince = -1;
    if (!micOk) { if (this.micLostSince < 0) this.micLostSince = t; } else this.micLostSince = -1;

    const seen = cameraOk && cam.faceVisible && cam.confidence >= 0.5;
    if (seen) this.unseenSince = -1; else if (this.unseenSince < 0) this.unseenSince = t;
    const unseenFor = this.unseenSince < 0 ? 0 : t - this.unseenSince;

    // --- Augen (persönliche Skala) ---
    const span = Math.max(0.15, p.eyesClosedBaseline - p.eyesOpenBaseline);
    let eyes = seen ? clamp01((cam.eyesClosed - p.eyesOpenBaseline) / span) : this.last?.eyes ?? 0;
    // Abgedeckte Kamera = Augen gelten als zu (bringt in Augen-zu-Phasen nichts extra,
    // aber der Blinzel-Verfolger darf sich dann frei bewegen).
    if (!cameraOk) eyes = 1;
    const wasClosed = this.eyesClosedState;
    if (!wasClosed && eyes >= k.closeAt) this.eyesClosedState = true;
    else if (wasClosed && eyes <= k.openAt) this.eyesClosedState = false;
    // Gesicht nur kurz verloren: Zustand halten, nicht raten.
    const eyesClosed = this.eyesClosedState;
    let blink = false;
    if (eyesClosed && !wasClosed) this.closedSince = t;
    if (!eyesClosed && wasClosed) {
      const dur = t - this.closedSince;
      blink = dur >= k.blinkMinS && dur <= k.blinkMaxS;
      this.openSince = t;
      this.closedSince = -1;
    }
    // Zweite Quelle: Lidschlag-Zähler der Kamera (fängt Blinzler, die das Augen-Signal verschluckt).
    if (cameraOk && this.lastBlinkCount >= 0 && cam.blinkCount > this.lastBlinkCount && t - this.lastBlinkT > 0.3 && !eyesClosed) blink = true;
    if (cameraOk) this.lastBlinkCount = cam.blinkCount;
    if (blink) this.lastBlinkT = t;
    const eyesClosedFor = eyesClosed && this.closedSince >= 0 ? t - this.closedSince : 0;
    const eyesOpenFor = eyesClosed ? 0 : t - this.openSince;

    // --- Wegsehen ---
    const yaw = cam.headYaw - p.neutralYaw, pitch = cam.headPitch - p.neutralPitch;
    const turned = seen && (cam.lookingAway || Math.abs(yaw) > k.awayYawDeg || Math.abs(pitch) > k.awayPitchDeg);
    const away = !cameraOk || turned || (!seen && !cam.blind && unseenFor > k.faceLostGraceS);
    if (away) { if (this.awaySince < 0) this.awaySince = t; } else this.awaySince = -1;
    const awayFor = away ? t - this.awaySince : 0;

    // --- Ton ---
    const rel = micOk ? this.relDb(mic.levelDb, mic.relDb) : -60;
    const noise = micOk ? Math.max(0, rel) / k.loudMarginDb : 0;
    const loudRaw = micOk && noise >= 1;
    if (loudRaw) { if (this.loudSince < 0) this.loudSince = t; this.quietSince = -1; }
    else { this.loudSince = -1; if (this.quietSince < 0) this.quietSince = t; }
    const loudFor = this.loudSince < 0 ? 0 : t - this.loudSince;
    const loud = loudFor >= k.loudMinS || (micOk && mic.transient);
    const quietFor = this.quietSince < 0 ? 0 : t - this.quietSince;
    const voice = micOk && mic.voice;
    if (voice) { if (this.voiceSince < 0) this.voiceSince = t; this.voiceSilentSince = -1; }
    else { this.voiceSince = -1; if (this.voiceSilentSince < 0) this.voiceSilentSince = t; }

    // --- Lächeln (kurze Aussetzer überbrückt, sonst ist die Schleuse unfair) ---
    const smileRaw = seen && cam.smiling;
    if (smileRaw) { if (this.smileSince < 0) this.smileSince = t; this.smileGoneSince = -1; }
    else if (this.smileGoneSince < 0) this.smileGoneSince = t;
    if (!smileRaw && this.smileSince >= 0 && t - this.smileGoneSince > 0.3) this.smileSince = -1;
    const smiling = this.smileSince >= 0;
    // --- Summen / Schrei ---
    const hum = micOk && mic.humming;
    if (hum) { if (this.humSince < 0) this.humSince = t; } else this.humSince = -1;
    const scream = micOk && mic.shout && !this.wasShout;
    this.wasShout = micOk && mic.shout;

    // --- Gesten (Nicken / Schütteln) ---
    let nod = false, shake = false;
    if (seen) {
      this.yawHist.push({ t, v: yaw }); this.pitchHist.push({ t, v: pitch });
      const cut = t - 1.2;
      while (this.yawHist[0] && this.yawHist[0].t < cut) this.yawHist.shift();
      while (this.pitchHist[0] && this.pitchHist[0].t < cut) this.pitchHist.shift();
      if (t - this.lastGesture > 1.0) {
        const sw = swings(this.yawHist.map(h => h.v), 8);
        const nw = swings(this.pitchHist.map(h => h.v), 6);
        if (sw >= 2 && sw > nw) { shake = true; this.lastGesture = t; this.yawHist = []; this.pitchHist = []; }
        else if (nw >= 2) { nod = true; this.lastGesture = t; this.yawHist = []; this.pitchHist = []; }
      }
    }

    // --- Zweites Gesicht (jemand sieht mit zu) ---
    if (cameraOk && cam.faceCount >= 2 && cam.confidence >= 0.6) { if (this.extraFaceSince < 0) this.extraFaceSince = t; }
    else this.extraFaceSince = -1;

    const out: Signals = {
      t, dt, cameraOk, micOk, seen, eyes, eyesClosed, eyesClosedFor, eyesOpenFor, blink,
      away, awayFor, noise, loud, loudFor, quietFor, voice,
      voiceFor: this.voiceSince < 0 ? 0 : t - this.voiceSince,
      voiceSilentFor: this.voiceSilentSince < 0 ? 0 : t - this.voiceSilentSince,
      transient: micOk && mic.transient,
      nod, shake,
      handRaised: seen && cam.handRaised,
      smiling, smilingFor: smiling ? t - this.smileSince : 0,
      smileLostFor: smiling ? 0 : this.smileGoneSince < 0 ? 0 : t - this.smileGoneSince,
      expression: seen ? cam.expression : null,
      whisper: micOk && mic.whisper, scream, hum, humFor: this.humSince < 0 ? 0 : t - this.humSince,
      relDb: rel,
      extraFaceFor: this.extraFaceSince < 0 ? 0 : t - this.extraFaceSince,
      brightness: cam.brightness, present: cam.present ?? false,
      motion: cameraOk ? cam.motion ?? 0 : 0,
      cameraLostFor: this.camLostSince < 0 ? 0 : t - this.camLostSince,
      micLostFor: this.micLostSince < 0 ? 0 : t - this.micLostSince,
      simulated: s.simulated,
    };
    this.last = out;
    return out;
  }
}

/** Zählt Richtungswechsel mit mindestens `amp` Grad Ausschlag. */
function swings(vals: number[], amp: number): number {
  if (vals.length < 3) return 0;
  let count = 0, dir = 0, ext = vals[0]!;
  for (const v of vals) {
    if (dir >= 0 && v < ext - amp) { if (dir > 0) count++; dir = -1; ext = v; }
    else if (dir <= 0 && v > ext + amp) { if (dir < 0) count++; dir = 1; ext = v; }
    else if ((dir > 0 && v > ext) || (dir < 0 && v < ext) || dir === 0) ext = dir === 0 ? ext : v;
  }
  return count;
}

function clamp01(v: number) { return Math.min(1, Math.max(0, v)); }
