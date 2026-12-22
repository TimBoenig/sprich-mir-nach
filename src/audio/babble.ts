import { splitAfter } from '../ui/captions';
import type { AudioEngine } from './engine';
import { noiseSource, rand, type Vec3 } from './synth';

/**
 * Sprechstimmen ohne Aufnahmen: eine kurze, gemurmelte „Silbensprache“ je Sprecher,
 * so lang wie die Zeile und dort im Raum, wo die Quelle hängt (Lautsprecher, Radio, Figur).
 * Sie trägt keine Worte (die stehen im Untertitel), sondern sagt dem Ohr: wer, wo, in welcher Laune.
 * Juna hell und warm, die Durchsage flach, Dr. Morgenroth tief mit Bandrauschen,
 * der Nachhall zerhackt und doppelt, das Andenken mit kurzem Echo.
 */
export type BabbleVoice = 'juna' | 'haus' | 'nachhall' | 'morgenroth' | 'andenken' | 'radio';

interface VoiceSpec {
  base: number; range: number; type: OscillatorType; gain: number;
  lo: number; hi: number; hiss: number; gaps: number; double: number; echo: number;
}

const SPEC: Record<BabbleVoice, VoiceSpec> = {
  juna: { base: 285, range: 0.22, type: 'sawtooth', gain: 0.16, lo: 320, hi: 3600, hiss: 0.006, gaps: 0.04, double: 0, echo: 0 },
  haus: { base: 165, range: 0.06, type: 'sawtooth', gain: 0.15, lo: 450, hi: 2600, hiss: 0.01, gaps: 0.02, double: 0, echo: 0.12 },
  nachhall: { base: 140, range: 0.45, type: 'sawtooth', gain: 0.15, lo: 250, hi: 3000, hiss: 0.012, gaps: 0.28, double: 0.5, echo: 0.22 },
  morgenroth: { base: 108, range: 0.14, type: 'sawtooth', gain: 0.17, lo: 160, hi: 2300, hiss: 0.02, gaps: 0.06, double: 0, echo: 0 },
  andenken: { base: 205, range: 0.18, type: 'sawtooth', gain: 0.14, lo: 280, hi: 3400, hiss: 0.004, gaps: 0.08, double: 0, echo: 0.09 },
  radio: { base: 300, range: 0.2, type: 'sawtooth', gain: 0.12, lo: 650, hi: 2300, hiss: 0.03, gaps: 0.04, double: 0, echo: 0 },
};

/** Vokal-Formanten (F1, F2) grob nach deutschen Vokalen. */
const VOWELS: [number, number][] = [[750, 1250], [450, 1900], [300, 2250], [480, 900], [320, 800], [600, 1600]];

export const BABBLE_BY_SPEAKER: Record<string, BabbleVoice | undefined> = {
  JUNA: 'juna', FALSCHE_JUNA: 'juna', HAUS: 'haus', NACHHALL: 'nachhall', MORGENROTH: 'morgenroth',
  ANDENKEN: 'andenken', RADIO: 'radio', FILM: 'radio', VORGAENGER: 'andenken', juna: 'juna', nachhall: 'nachhall',
};

/** Silben aus dem Text: Vokalgruppen zählen, Satzzeichen werden Pausen. */
export function syllables(text: string): { pause: boolean; vowel: number; stress: boolean; question: boolean }[] {
  const out: { pause: boolean; vowel: number; stress: boolean; question: boolean }[] = [];
  const sentences = splitAfter(text, /[.!?…]\s+/g);
  for (const sentence of sentences) {
    const question = /\?\s*$/.test(sentence);
    for (const part of sentence.split(/[,;:–—]+/)) {
      const words = part.toLowerCase().match(/[a-zäöüß]+/g) ?? [];
      for (const w of words) {
        const groups = w.match(/[aeiouäöüy]+/g) ?? ['a'];
        groups.forEach((g, i) => out.push({ pause: false, vowel: 'aeiouä'.indexOf(g[0]) >= 0 ? 'aeiouä'.indexOf(g[0]) : 1, stress: i === 0, question }));
      }
      out.push({ pause: true, vowel: 0, stress: false, question });
    }
  }
  return out;
}

export class Babble {
  private current: (() => void) | null = null;

  constructor(private engine: AudioEngine) {}

  /** Spricht `text` mit der Stimme `voice` für etwa `seconds` Sekunden. Eine neue Zeile beendet die alte. */
  speak(voice: BabbleVoice, text: string, seconds: number, at: Vec3 | null): void {
    this.stop();
    const e = this.engine, ctx = e.ctx, sp = SPEC[voice];
    const t0 = ctx.currentTime + 0.04;
    let syl = syllables(text);
    if (!syl.length) return;
    // Auf die Zeilenlänge bringen: höchstens ~7 Silben pro Sekunde, sonst ausdünnen.
    const speakTime = Math.max(0.6, seconds * 0.92);
    const maxSyl = Math.floor(speakTime * 7);
    if (syl.length > maxSyl) { const k = syl.length / maxSyl; syl = syl.filter((_, i) => Math.floor(i / k) !== Math.floor((i - 1) / k)); }
    const units = syl.reduce((n, s) => n + (s.pause ? 1.6 : 1), 0);
    const u = Math.min(0.24, speakTime / units);

    const out = ctx.createGain();
    out.gain.value = sp.gain;
    let emitter: ReturnType<AudioEngine['createEmitter']> | null = null;
    if (at) { emitter = e.createEmitter(at, { bus: 'voice', refDistance: 1.6, rolloff: 0.9 }); out.connect(emitter.input); }
    else out.connect(e.buses.voice.input);

    // Lautsprecher-Klang: Band begrenzen
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = sp.lo;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = sp.hi;
    hp.connect(lp).connect(out);
    if (sp.echo > 0) {
      const d = ctx.createDelay(1); d.delayTime.value = sp.echo;
      const fb = ctx.createGain(); fb.gain.value = 0.35;
      lp.connect(d); d.connect(fb).connect(d); d.connect(out);
    }

    const env = ctx.createGain(); env.gain.value = 0;
    const f1 = ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.Q.value = 7;
    const f2 = ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.Q.value = 9;
    const g2 = ctx.createGain(); g2.gain.value = 0.55;
    const pre = ctx.createGain(); pre.gain.value = 1;
    pre.connect(f1).connect(env); pre.connect(f2).connect(g2).connect(env);
    env.connect(hp);

    const osc = ctx.createOscillator(); osc.type = sp.type; osc.frequency.value = sp.base;
    osc.connect(pre);
    let osc2: OscillatorNode | null = null;
    if (sp.double > 0) {
      osc2 = ctx.createOscillator(); osc2.type = 'square'; osc2.frequency.value = sp.base * 0.5;
      const g = ctx.createGain(); g.gain.value = sp.double * 0.5; osc2.connect(g).connect(pre);
    }
    // leichtes Vibrato
    const vib = ctx.createOscillator(); vib.frequency.value = 5.2;
    const vibG = ctx.createGain(); vibG.gain.value = sp.base * 0.012;
    vib.connect(vibG).connect(osc.frequency);

    let hiss: AudioBufferSourceNode | null = null;
    if (sp.hiss > 0) {
      hiss = noiseSource(ctx, 'pink');
      const hg = ctx.createGain(); hg.gain.value = 0;
      hg.gain.setValueAtTime(0, t0); hg.gain.linearRampToValueAtTime(sp.hiss / sp.gain, t0 + 0.05);
      hg.gain.setValueAtTime(sp.hiss / sp.gain, t0 + speakTime); hg.gain.linearRampToValueAtTime(0, t0 + speakTime + 0.15);
      hiss.connect(hg).connect(hp);
      hiss.start(t0); hiss.stop(t0 + speakTime + 0.3);
    }

    let t = t0;
    const n = syl.length;
    syl.forEach((s, i) => {
      if (s.pause) { t += u * 1.6; return; }
      if (Math.random() < sp.gaps) { t += u; return; }
      const len = u * rand(0.8, 1.2);
      const fall = 1 - 0.12 * (i / n); // Satzmelodie fällt
      const rise = s.question && i > n - 4 ? 1.18 : 1;
      const jump = voice === 'nachhall' && Math.random() < 0.25 ? rand(0.6, 1.6) : 1;
      const f = sp.base * fall * rise * jump * (1 + (s.stress ? sp.range * 0.6 : 0) + rand(-sp.range, sp.range) * 0.5);
      osc.frequency.setTargetAtTime(f, t, 0.025);
      osc2?.frequency.setTargetAtTime(f * 0.5, t, 0.025);
      const [a, b] = VOWELS[s.vowel] ?? VOWELS[0];
      f1.frequency.setTargetAtTime(a, t, 0.02);
      f2.frequency.setTargetAtTime(b, t, 0.02);
      const peak = s.stress ? 1 : 0.75;
      env.gain.setTargetAtTime(peak, t, 0.012);
      env.gain.setTargetAtTime(0.08, t + len * 0.7, 0.025);
      t += len;
    });
    const end = Math.min(t, t0 + seconds + 0.3);
    env.gain.setTargetAtTime(0, end, 0.04);
    for (const o of [osc, osc2, vib]) { if (!o) continue; o.start(t0); o.stop(end + 0.4); }

    const nodes: AudioNode[] = [out, hp, lp, env, f1, f2, g2, pre];
    let done = false;
    const cleanup = (): void => {
      if (done) return; done = true;
      for (const nd of nodes) { try { nd.disconnect(); } catch { /* schon getrennt */ } }
      emitter?.disposeAfter(0);
    };
    const timer = window.setTimeout(cleanup, (end - ctx.currentTime + 1.2) * 1000);
    this.current = () => {
      window.clearTimeout(timer);
      const now = ctx.currentTime;
      env.gain.cancelScheduledValues(now); env.gain.setTargetAtTime(0, now, 0.03);
      for (const o of [osc, osc2, vib, hiss]) { try { o?.stop(now + 0.15); } catch { /* schon gestoppt */ } }
      window.setTimeout(cleanup, 300);
    };
  }

  stop(): void { const c = this.current; this.current = null; c?.(); }
}
