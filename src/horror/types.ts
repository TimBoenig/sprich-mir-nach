/**
 * Horror-Schicht: Ein- und Ausgabe-Verträge.
 *
 * Die Horror-Logik liest pro Bild genau EINEN `SensorSnapshot` und gibt `HorrorEvent`s
 * aus. Sie greift selbst nie auf Kamera, Mikro, Three.js oder das DOM zu. Die Brücke
 * zum Spielkern (ctx.sensors, Bus, killPlayer) steckt allein in `module.ts`.
 * Dadurch ist alles hier ohne Browser testbar.
 */

export interface CameraSnapshot {
  /** Kamera läuft (live oder Tastatur-Ersatz). */
  available: boolean;
  /** Abgedeckt / schwarz / eingefroren, oder der Kern meldet sensor:lost. */
  covered: boolean;
  faceVisible: boolean;
  /** Zu dunkel, um jemanden zu sehen: Das fehlende Gesicht sagt nichts. */
  blind?: boolean;
  /** Das Gesicht fehlt, aber Tasten oder Maus bewegen sich: Der Spieler ist da. */
  present?: boolean;
  /** Anzahl Gesichter, falls die Kamera das liefert (sonst 1 bzw. 0). */
  faceCount: number;
  /** 0 = Augen offen, 1 = Augen zu. Möglichst UNENTPRELLT, sonst gehen Lidschläge verloren. */
  eyesClosed: number;
  /** Monotoner Lidschlag-Zähler der Kamera (zusätzliche Quelle neben eyesClosed). */
  blinkCount: number;
  /** Kopf/Blick zeigt sicher vom Bildschirm weg (falls die Kamera das selbst entscheidet). */
  lookingAway: boolean;
  /** Grad, links negativ / unten negativ. */
  headYaw: number;
  headPitch: number;
  handRaised: boolean;
  smiling: boolean;
  /** Bewegung vor der Kamera 0..1 (fehlt: 0). */
  motion?: number;
  /** Erkannter Gesichtsausdruck/Geste für die Ausgangstür (z. B. 'wink', 'puff', 'kiss', 'brows_up'). */
  expression: string | null;
  brightness: number;
  confidence: number;
}

export interface MicSnapshot {
  available: boolean;
  muted: boolean;
  /** Pegel in dBFS. */
  levelDb: number;
  /** Pegel minus kalibrierter Ruhepegel (vom Mikro-Modul). null = selbst aus Profil rechnen. */
  relDb: number | null;
  /** Stimme aktiv (Flüstern, Sprechen, Schreien). */
  voice: boolean;
  whisper: boolean;
  shout: boolean;
  humming: boolean;
  /** Plötzliches unstimmhaftes Geräusch in diesem Bild. */
  transient: boolean;
}

export interface SensorSnapshot {
  /** Sekunden seit Spielstart, monoton (Spielzeit). */
  t: number;
  camera: CameraSnapshot;
  mic: MicSnapshot;
  simulated: boolean;
}

/**
 * Was der Spieler dem Nachhall "gegeben" hat (story.md, Abschnitt 12).
 * Die Namen sind zugleich die i18n-Schlüssel der UI: `give.<kind>` und `cause.<kind>`.
 */
export type GiveKind =
  | 'eyesOpen' | 'noise' | 'scream' | 'blink' | 'reached' | 'covered' | 'muted'
  | 'smile' | 'fakeJuna' | 'looked' | 'voice' | 'copied' | 'left' | 'moved' | 'full';

/** UI-Schadensarten (src/ui/types.ts DamageKind). */
export type UiDamage = 'flicker' | 'distort' | 'tapeTear' | 'completenessUp' | 'blackout' | 'taskCorrupt';

import type { Wucht } from './bogen';

export type TensionPhase = 'calm' | 'build' | 'peak' | 'relax';
export type VoiceClipId = string;
export type EchoTransform = 'none' | 'reverse' | 'demon' | 'child' | 'ring' | 'stutter' | 'whisper' | 'echo' | 'crush';

export type HorrorEvent =
  // Regie / Atmosphäre
  | { type: 'decay'; target: number; instant?: boolean }
  | { type: 'tension'; value: number; phase: TensionPhase }
  | { type: 'eyelid'; amount: number }
  | { type: 'breath'; amount: number }
  | { type: 'glitch'; strength: number; duration: number }
  | { type: 'flash'; color: 'coral' | 'ink' | 'paper'; duration: number }
  | { type: 'damage'; kind: UiDamage; intensity: number }
  // Schock: kurz, hart, immer mit Ursache
  | { type: 'shock'; id: string; intensity: number; cause: GiveKind | 'scripted'; art: Wucht }
  // Audio
  /** `angle` in Grad um den Spieler: 0 vorn, 90 rechts, 180 hinten. Sonst zählt `pan` (-1 links, 1 rechts). */
  | { type: 'sound'; cue: string; pan?: number; angle?: number; distance?: number; gain?: number; /** Laufende Nummer in einer Folge (Band löschen). */ step?: number }
  | { type: 'voice_echo'; clip: VoiceClipId; pan: number; distance: number; transform: EchoTransform }
  | { type: 'silence'; duration: number }
  /** Bitte ans Mikro: die nächsten `seconds` als Clip `clip` im Speicher halten (nie speichern/hochladen). */
  | { type: 'record_voice'; clip: VoiceClipId; seconds: number }
  // Welt
  | { type: 'entity'; id: string; action: 'spawn' | 'step' | 'despawn' | 'lunge' | 'freeze' | 'sleep' | 'wake'; progress?: number; angle?: number; distance?: number }
  | { type: 'lamp'; id: string; on: boolean }
  | { type: 'eye_sign'; open: boolean }
  | { type: 'door'; id: string; open: boolean }
  | { type: 'mirror'; action: 'show' | 'intrude' | 'hide'; figure?: string; side?: -1 | 0 | 1 }
  | { type: 'copy_expression'; expression: string; delay: number }
  // Oberfläche (Text-IDs: die Story/UI übersetzt; `text` ist deutscher Platzhalter)
  | { type: 'line'; id: string; text: string; speaker?: 'juna' | 'nachhall' | 'self' | 'system' }
  | { type: 'meter'; id: 'noise' | 'stare' | 'smile' | 'voice' | 'erase'; value: number; visible: boolean }
  | { type: 'lockdown'; active: boolean; reason: 'camera' | 'mic' | 'both' | null }
  | { type: 'completeness'; value: number; delta: number; kind: GiveKind | 'erase' }
  /** Story-Zeile (ID aus docs/story-lines.json oder eigene `horror.*`-ID mit Platzhaltertext). */
  // Spielfluss
  | { type: 'mechanic'; id: string; state: 'started' | 'passed' | 'failed' | 'aborted' }
  | { type: 'death'; cause: GiveKind; card: FailReplayCard }
  | { type: 'full' };

export interface ProtocolEntry { tMs: number; kindKey: string; gave: number }

export interface FailReplayCard {
  cause: GiveKind;
  causeKey: string;
  /** Ein Satz in Klartext (Deutsch), warum es schiefging. */
  reason: string;
  hint: string;
  /** Abgleichsprotokoll: was dem Nachhall gegeben wurde. */
  protocol: ProtocolEntry[];
  completeness: number;
  /** Letzte Sekunden (10/s): ms relativ zum Ende. */
  samples: ReplaySample[];
}

export interface ReplaySample {
  t: number;
  micLevel: number;
  eyesClosed: boolean;
  gazeOnTarget: boolean;
  eventKey?: string;
}
