export type VoiceClass = 'silent' | 'breath' | 'whisper' | 'speech' | 'shout' | 'noise';
/** ok: Signale gültig. muted/lost/denied: Mechaniken müssen den Sensorausfall-Pfad nehmen (kein "Stille = Sieg"). */
export type SensorState = 'ok' | 'muted' | 'lost' | 'denied' | 'idle';

export interface MicSignals {
  t: number; dt: number;
  /** Rohpegel dBFS dieses Frames (DC-bereinigt). */
  rawDb: number;
  /** Geglätteter Pegel dBFS (Attack ~40 ms, Release ~350 ms). */
  levelDb: number;
  peakDb: number;
  /** levelDb minus kalibrierter Ruhepegel. Hauptgröße für Mechaniken. */
  relDb: number;
  /** relDb ohne die Unruhe, die der Raum von selbst hat (Straße, Mitbewohner). Damit misst, wer Stille verlangt. */
  overRoom: number;
  /** 0..1 zwischen Ruhepegel und Schrei-Pegel. */
  loudness: number;
  voicing: number; f0: number | null; zcr: number;
  cls: VoiceClass;
  /** whisper/speech/shout aktiv (entprellt). */
  vocal: boolean;
  /** In der letzten Sekunde war sicher eine Stimme mit Grundton zu hören, auch wenn sie für `vocal` zu leise ist. */
  voiceSeen: boolean;
  /** Klingt nach Flüstern, ohne sicher zu sein. Nur als Nachsicht benutzen, wenn das Spiel gerade um die Stimme gebeten hat. */
  whisperish: boolean;
  /** Klingender Laut von der Länge eines kurzen Wortes. Dieselbe Regel: nur, wenn das Spiel um die Stimme gebeten hat. */
  toneish: boolean;
  /** Stimme oder Flüstern, das im Rauschen des Raums steckt und kaum lauter ist als er. Dieselbe Regel. */
  buried: boolean;
  /** Wie `buried`, noch unsicherer: erst nach ein paar Sekunden Bitten gelten lassen. */
  buriedHint: boolean;
  /** So viel leiser als die eigene Sprechstimme war die letzte Sekunde (dB). 0, solange die Stimme nicht bekannt ist. */
  below: number;
  /** Im Hintergrund klingt seit einer Weile etwas wie eine Stimme (Fernseher, Musik): sein Abstand zur eigenen Stimme (dB), sonst null. */
  murmur: number | null;
  /** Der Raum ist so laut, dass Leises darin untergeht (oder die eigene Stimme ist noch nicht bekannt). */
  noisyRoom: boolean;
  /** Sekunden ohne Pegel über quietRel (Atmen erlaubt, Geräusche/Sprechen setzen zurück). */
  quietFor: number;
  /** Sekunden praktisch lautlos (relDb < silentRel, auch Atmen bricht es meist). */
  silentFor: number;
  vocalFor: number;
  /** Sekunden seit dem letzten Laut, ohne Glättung: Damit endet eine Aufnahme gleich nach dem Satz. */
  pauseFor: number;
  /** In diesem Frame wurde ein plötzliches unstimmhaftes Geräusch erkannt. */
  spike: boolean;
  /** Gehaltener, stabiler Ton (Summen, „Aaa“): Tonhöhe schwankt < 1,5 Halbtöne über ~0,3 s. */
  humming: boolean;
  /** Tonhöhe in Halbtönen relativ A4=440 Hz (nur bei voicing, sonst null). */
  semitone: number | null;
  /** Sekunden seit letztem erkannten Atemzug (unzuverlässig). */
  sinceBreath: number;
  breathsPerMin: number | null;
  sensor: SensorState;
  /** Sekunden digitale Stille (exakt 0-Signal) – Hinweis auf Mute. */
  mutedFor: number;
  /** Pegel deutlich UNTER kalibriertem Ruhepegel über Sekunden: Mic evtl. abgedeckt. */
  coveredSuspect: boolean;
  clipping: boolean;
  calibrated: boolean;
  simulated: boolean;
}

export type MicEvent =
  | { type: 'vocal-start'; t: number; cls: VoiceClass }
  | { type: 'vocal-end'; t: number; durationS: number; peakCls: VoiceClass }
  | { type: 'class'; t: number; from: VoiceClass; to: VoiceClass }
  | { type: 'spike'; t: number; relDb: number }
  | { type: 'shout'; t: number; relDb: number }
  | { type: 'breath'; t: number; relDb: number }
  | { type: 'sensor'; t: number; from: SensorState; to: SensorState }
  | { type: 'covered'; t: number; covered: boolean };

export interface SourceState {
  permission?: 'granted' | 'denied' | 'prompt';
  trackMuted?: boolean; trackEnabled?: boolean; ended?: boolean;
  simulated?: boolean; error?: string;
}

export interface MicSource {
  readonly kind: 'web' | 'keyboard';
  start(onFrame: (samples: Float32Array, sampleRate: number) => void, onState: (s: SourceState) => void): Promise<void>;
  stop(): void;
}

/** Persönliches Pegelprofil aus der Kalibrierung (alle Werte dBFS). */
export interface MicProfile {
  floorDb: number; floorSpreadDb: number;
  whisperDb: number; speechDb: number; shoutDb: number;
  /** 0..1: wie viel wurde wirklich gemessen (Raum, Sprache, Flüstern). */
  confidence: number;
  measured: { room: boolean; speech: boolean; whisper: boolean };
}
export const DEFAULT_PROFILE: MicProfile = {
  floorDb: -60, floorSpreadDb: 2, whisperDb: -48, speechDb: -34, shoutDb: -20,
  confidence: 0, measured: { room: false, speech: false, whisper: false },
};
