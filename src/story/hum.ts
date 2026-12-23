/**
 * The Morgenlied (story.md §6): three tones like "Mor-gen-rot", semitones 0 −3 −7 (Sol Mi Do), ~0.7 s each,
 * last tone double. False version falls too far at the end (−9, Sol Mi Sib) and sounds sour. Juna hums whenever she starts to speak
 * (see Vorsummen): this is a game rule, so the hum must exist even without the audio module (synth fallback here).
 * The audio module can replace it by providing sounds 'hum.full' | 'hum.two' | 'hum.wrong' | 'hum.broken'.
 */
import type { GameContext } from '@core';

export type HumKind = 'full' | 'two' | 'wrong' | 'broken';
export const MORGENLIED = [0, -3, -7];
export const MORGENLIED_WRONG = [0, -3, -9];
/** Seconds per tone of the full hum (the last tone is twice as long). */
export const TONE = 0.7;

export function humNotes(kind: HumKind): number[] {
  switch (kind) {
    case 'full': return MORGENLIED;
    case 'wrong': return MORGENLIED_WRONG;
    case 'two': return [0, -3];
    case 'broken': return [0, -3];
  }
}

export function humSeconds(kind: HumKind): number {
  const n = humNotes(kind).length;
  return kind === 'full' || kind === 'wrong' ? (n + 1) * TONE : n * TONE * 0.8;
}

/** Hier gibt sich eine andere Stimme als Juna aus, oder ihr Summen entscheidet, was man tun soll: Sie summt vor jedem Satz, mit Untertitel. */
export const SUMMT_IMMER: ReadonlySet<string> = new Set([
  'act3.lures', 'act3.fakejuna', 'act3.show', 'act3.blindwalk', 'act3.decoy', 'act3.dontlook',
  'act4.stairs', 'act4.memory', 'act4.room', 'act4.return', 'act4.corridor', 'act4.morning',
]);
/** Nach so vielen Sekunden Schweigen meldet sie sich neu und summt wieder. */
export const NEU_NACH = 14;

/**
 * Wann Juna vorher summt. Die Regel „Was nicht summt, bin nicht ich“ bleibt wahr: Sie summt immer, wenn sie anfängt zu reden.
 * Redet sie einfach weiter, summt sie nicht vor jedem Satz neu (vorher 204-mal im Spiel, jedes Mal gut eine Sekunde Warten).
 * Hat inzwischen jemand anderes gesprochen, muss sie sich wieder ausweisen.
 */
export class Vorsummen {
  private phase = '';
  private bis = -Infinity;
  /** Vor einer Zeile von Juna: Muss sie jetzt summen? */
  noetig(phase: string, now: number): boolean {
    return SUMMT_IMMER.has(phase) || phase !== this.phase || now > this.bis + NEU_NACH || now < this.bis - 60;
  }
  /** Eine Zeile beginnt. `ende`: wann sie voraussichtlich vorbei ist. */
  gesprochen(speaker: string, phase: string, ende: number): void {
    if (speaker === 'JUNA') { this.phase = phase; this.bis = ende; } else this.phase = '';
  }
}

let ownCtx: AudioContext | null = null;

/** Play the hum. Resolves when finished. */
export async function hum(ctx: GameContext, kind: HumKind, opts: { volume?: number; baseHz?: number; tag?: string } = {}): Promise<void> {
  playHum(ctx, kind, opts);
  await ctx.timers.wait(humSeconds(kind), opts.tag);
}

/** Only the sound, without waiting (also works while the game is paused, e.g. in the folder). */
export function playHum(ctx: GameContext, kind: HumKind, opts: { volume?: number; baseHz?: number } = {}): void {
  const handle = ctx.services.tryGet('audio')?.play(`hum.${kind}`, { bus: 'voice', volume: opts.volume ?? 1 });
  if (!handle) synth(ctx, kind, opts);
}

function synth(ctx: GameContext, kind: HumKind, opts: { volume?: number; baseHz?: number }): void {
  const ac = ctx.services.tryGet('audio')?.context ?? (typeof AudioContext !== 'undefined' ? (ownCtx ??= new AudioContext()) : null);
  if (!ac) return;
  const notes = humNotes(kind);
  const base = opts.baseHz ?? 392; // G4
  const vol = (opts.volume ?? 1) * 0.12 * ctx.settings.masterVolume;
  const step = kind === 'two' || kind === 'broken' ? TONE * 0.8 : TONE;
  let t = ac.currentTime + 0.03;
  const out = ac.createGain();
  out.gain.value = vol;
  // soft "closed mouth" hum: triangle through a lowpass, slight vibrato
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 900;
  lp.connect(out).connect(ac.destination);
  notes.forEach((semi, i) => {
    const last = i === notes.length - 1 && (kind === 'full' || kind === 'wrong');
    const len = last ? step * 2 : step;
    const osc = ac.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = base * Math.pow(2, semi / 12);
    const vib = ac.createOscillator();
    const vibGain = ac.createGain();
    vib.frequency.value = 5.2;
    vibGain.gain.value = 3;
    vib.connect(vibGain).connect(osc.frequency);
    const g = ac.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(1, t + 0.06);
    const cut = kind === 'broken' && i === notes.length - 1;
    g.gain.setValueAtTime(1, t + len * (cut ? 0.4 : 0.85));
    g.gain.linearRampToValueAtTime(0, t + len * (cut ? 0.42 : 1));
    osc.connect(g).connect(lp);
    osc.start(t); vib.start(t);
    osc.stop(t + len + 0.05); vib.stop(t + len + 0.05);
    t += len;
  });
}
