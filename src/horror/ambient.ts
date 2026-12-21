/**
 * Kleine Grusel-Momente zwischen den Situationen. Leise, kurz, nie strafend.
 * Viele benutzen, was im Aufnahmetag (Akt 1) aufgenommen wurde. Clip-IDs wie in story.md:
 * NAME, S1..S7, FLUESTERN, LAUT, SUMMEN, LACHEN, SCHREI_n.
 */
import type { AmbientCue } from './director';
import { tr } from '../i18n/lang';

/** Von der Seite, auf die der Spieler gewohnheitsmäßig wegsieht. Dort fühlt er sich sicher. */
const habitPan = (side: -1 | 0 | 1, jitter: number) => (side === 0 ? jitter : side * 0.85);
const has = (clip: string) => (p: { voiceClips: string[] }) => p.voiceClips.includes(clip);

export const AMBIENT: AmbientCue[] = [
  // --- Akt 1: kaum merkliche Risse in der heilen Welt ---
  { id: 'juna_laugh_long', minAct: 1, maxAct: 1, play: () => [{ type: 'sound', cue: 'juna_laugh_too_long', gain: 0.6 }] },
  { id: 'radio_detune', minAct: 1, maxAct: 1, play: () => [{ type: 'sound', cue: 'radio_morgenlied_detuned', gain: 0.4 }] },
  { id: 'record_lamp_click', minAct: 1, play: () => [{ type: 'sound', cue: 'record_lamp_click', gain: 0.3 }] },
  // --- ab Akt 2 ---
  { id: 'lamp_flicker', minAct: 2, play: ({ rng }) => [{ type: 'glitch', strength: 0.08, duration: rng.range(0.1, 0.25) }, { type: 'sound', cue: 'lamp_buzz', gain: 0.3 }] },
  { id: 'barefoot_habit_side', minAct: 2, play: ({ rng, profile }) => [{ type: 'sound', cue: 'barefoot_steps', pan: habitPan(profile.lookAwaySide, rng.range(-1, 1)), distance: rng.range(3, 6) }] },
  { id: 'snippets_strangers', minAct: 2, play: ({ rng }) => [{ type: 'sound', cue: 'nachhall_snippets', pan: rng.range(-1, 1), distance: rng.range(4, 9) }] },
  { id: 'tape_rewind', minAct: 2, play: () => [{ type: 'sound', cue: 'tape_rewind_far', distance: 10 }] },
  { id: 'monitor_percent', minAct: 2, play: () => [{ type: 'line', id: 'amb.monitor', text: tr('ANDENKEN 0417'), speaker: 'system' }] },
  // --- ab Akt 3: es benutzt dich ---
  { id: 'echo_name', minAct: 3, when: has('NAME'), play: ({ rng, profile }) => [{ type: 'voice_echo', clip: 'NAME', pan: habitPan(profile.lookAwaySide, rng.range(-1, 1)), distance: 6, transform: 'stutter' }] },
  { id: 'echo_laugh', minAct: 3, when: has('LACHEN'), play: ({ rng }) => [{ type: 'voice_echo', clip: 'LACHEN', pan: rng.range(-1, 1), distance: 9, transform: 'echo' }] },
  { id: 'echo_sentence', minAct: 3, when: has('S2'), play: ({ rng }) => [{ type: 'voice_echo', clip: rng.pick(['S1', 'S2', 'S3']), pan: rng.range(-1, 1), distance: 7, transform: 'ring' }] },
  { id: 'whisper_ear', minAct: 3, when: has('FLUESTERN'), play: ({ profile }) => [{ type: 'voice_echo', clip: 'FLUESTERN', pan: profile.lookAwaySide === 0 ? 0.9 : -profile.lookAwaySide * 0.9, distance: 0.3, transform: 'none' }] },
  { id: 'mirror_glance', minAct: 3, play: () => [{ type: 'mirror', action: 'show' }, { type: 'sound', cue: 'room_tone_drop', gain: 0.5 }] },
  // --- Akt 4: er summt ---
  { id: 'hum_wrong', minAct: 4, play: () => [{ type: 'sound', cue: 'morgenlied_wrong_far', distance: 8 }] },
  { id: 'echo_hum', minAct: 4, when: has('SUMMEN'), play: () => [{ type: 'voice_echo', clip: 'SUMMEN', pan: 0, distance: 5, transform: 'demon' }] },
];
