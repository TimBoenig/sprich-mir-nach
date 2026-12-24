import type { AudioEngine } from './engine';
import { loudness } from './loudness';
import { Vec3, clamp, rand } from './synth';
import { huelle, huelleBei, type Huelle, type Lippen } from '../world/style/lippen';

/** Lautheit der eigenen Stimme des Spielers beim Abspielen (LUFS), kaum lauter als die Figuren. */
const OWN_LOUD = -18;
/** Trägt so weit wie die Stimmen der Figuren (speech.ts), sonst ist sie schon am Wandlautsprecher unter der Musik verschwunden. */
const OWN_SPACE = { bus: 'voice', refDistance: 2.5, rolloff: 0.35 } as const;

export type VoiceMode =
  | 'plain' // so, wie aufgenommen (Mischpult: der Vergleich darf nichts anderes verändern)
  | 'whisper' // leise, heiser, hinter dem Spieler
  | 'mimic' // leicht tiefer, verzögert, falsch
  | 'reverse' // rückwärts
  | 'demon' // zwei Oktaven runter, Ringmodulation
  | 'stutter' // zerhackt
  | 'choir' // mehrere verstimmte Kopien im Raum
  | 'child'; // höher, kindlich

export interface VoicePlayOpts {
  mode?: VoiceMode;
  at?: Vec3;
  gain?: number;
  delay?: number;
  /** Abtastrate der übergebenen Samples (Standard: Kontext) */
  sampleRate?: number;
}

const WORKLET = `
class Rec extends AudioWorkletProcessor {
  constructor(){ super(); this.buf = new Float32Array(2048); this.n = 0; }
  process(inputs){
    const ch = inputs[0] && inputs[0][0];
    if (!ch) return true;
    for (let i=0;i<ch.length;i++){
      this.buf[this.n++] = ch[i];
      if (this.n === this.buf.length){ this.port.postMessage(this.buf.slice(0)); this.n = 0; }
    }
    return true;
  }
}
registerProcessor('voice-rec', Rec);
`;

/**
 * Nimmt die Spielerstimme lokal auf (nur im Arbeitsspeicher, nichts wird gesendet) und spielt Schnipsel verfremdet zurück.
 * Hinweis: Wiedergabe ist für Kopfhörer gedacht. `isPlaying` lässt sich im Mic-Modul
 * nutzen, um die Eingangsschwelle während der Wiedergabe anzuheben (Rückkopplung).
 */
export class VoiceEcho {
  private ctx: AudioContext;
  private node?: AudioWorkletNode;
  private srcNode?: MediaStreamAudioSourceNode;
  private ring: Float32Array;
  private head = 0;
  private filled = 0;
  private seconds = 30;
  /** Sprachsegmente (Start/Ende in Samples im absoluten Zähler) */
  private total = 0;
  private segStart = -1;
  private lastLoud = 0;
  private segments: { start: number; end: number; peak: number }[] = [];
  private threshold = 0.02;
  private playingUntil = 0;

  constructor(private engine: AudioEngine) {
    this.ctx = engine.ctx;
    this.ring = new Float32Array(this.ctx.sampleRate * this.seconds);
  }

  get isPlaying(): boolean {
    return this.ctx.currentTime < this.playingUntil;
  }

  private laeuft: { h: Huelle; ab: number; tempo: number } | null = null;
  /** Wo der zuletzt abgespielte Schnipsel gerade ist (erste Stimme, ohne die Echos), für die Lippen der Figuren. */
  lippen(): Lippen | null {
    const l = this.laeuft;
    if (!l || !this.isPlaying) return null;
    return huelleBei(l.h, (this.ctx.currentTime - l.ab) * l.tempo);
  }

  /** Anzahl erkannter, abspielbarer Sprachschnipsel. */
  get snippetCount(): number {
    return this.segments.length;
  }

  /** Mit dem Mikrofon-Stream verbinden (derselbe, den das Mic-Modul bereits hat). */
  async attach(stream: MediaStream): Promise<void> {
    this.detach();
    const ctx = this.ctx;
    const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
    await ctx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    this.node = new AudioWorkletNode(ctx, 'voice-rec', { numberOfOutputs: 0 });
    this.node.port.onmessage = (e: MessageEvent<Float32Array>) => this.feed(e.data, ctx.sampleRate);
    this.srcNode = ctx.createMediaStreamSource(stream);
    this.srcNode.connect(this.node);
  }

  detach(): void {
    this.srcNode?.disconnect();
    this.node?.disconnect();
    this.srcNode = undefined;
    this.node = undefined;
  }

  /** Alternativ: Samples direkt einspeisen (mono). */
  feed(samples: Float32Array, _sampleRate = this.ctx.sampleRate): void {
    const n = this.ring.length;
    let peak = 0;
    for (let i = 0; i < samples.length; i++) {
      const v = samples[i];
      this.ring[this.head] = v;
      this.head = (this.head + 1) % n;
      peak = Math.max(peak, Math.abs(v));
    }
    this.total += samples.length;
    this.filled = Math.min(n, this.filled + samples.length);
    // Einfache Sprach-Erkennung
    const loud = peak > this.threshold;
    if (loud) {
      this.lastLoud = this.total;
      if (this.segStart < 0) this.segStart = this.total - samples.length;
    }
    if (this.segStart >= 0) {
      const sr = this.ctx.sampleRate;
      const silent = (this.total - this.lastLoud) / sr;
      const len = (this.total - this.segStart) / sr;
      if (silent > 0.45 || len > 8) {
        if (len - silent > 0.35) this.segments.push({ start: this.segStart, end: this.lastLoud, peak });
        this.segStart = -1;
        // Nur Segmente behalten, die noch im Ringpuffer liegen
        this.segments = this.segments.filter((s) => this.total - s.start < n - sr).slice(-8);
      }
    }
  }

  /** Empfindlichkeit der Sprach-Erkennung (aus der Kalibrierung: Ruhepegel * ~3). */
  setThreshold(rms: number): void {
    this.threshold = clamp(rms, 0.004, 0.3);
  }

  private extract(start: number, end: number): Float32Array {
    const n = this.ring.length;
    const len = Math.max(1, Math.min(n, end - start));
    const out = new Float32Array(len);
    const absHead = this.total; // entspricht this.head
    for (let i = 0; i < len; i++) {
      const abs = start + i;
      const idx = (((this.head - (absHead - abs)) % n) + n) % n;
      out[i] = this.ring[idx];
    }
    return out;
  }

  /** Letzter erkannter Satz, oder `null`. */
  lastSnippet(): Float32Array | null {
    const s = this.segments[this.segments.length - 1];
    if (!s) return null;
    return this.extract(s.start - Math.floor(this.ctx.sampleRate * 0.05), s.end + Math.floor(this.ctx.sampleRate * 0.1));
  }

  /** Zufälliger älterer Schnipsel (besonders unheimlich: etwas, das man vor Minuten sagte). */
  randomSnippet(): Float32Array | null {
    if (!this.segments.length) return null;
    const s = this.segments[Math.floor(Math.random() * this.segments.length)];
    return this.extract(s.start, s.end);
  }

  /** Spielt den letzten (oder angegebenen) Schnipsel verfremdet ab. Gibt false zurück, wenn nichts aufgenommen wurde. */
  playBack(opts: VoicePlayOpts = {}, snippet?: Float32Array | null): boolean {
    const sn = snippet ?? this.lastSnippet();
    if (!sn || sn.length < (opts.sampleRate ?? this.ctx.sampleRate) * 0.15) return false;
    const ctx = this.ctx;
    const mode = opts.mode ?? 'whisper';
    const buf = ctx.createBuffer(1, sn.length, opts.sampleRate ?? ctx.sampleRate);
    const data = buf.getChannelData(0);
    // So laut wie die Figuren, egal wie weit weg das Mikrofon stand. Die Spitze bleibt unter der Vollaussteuerung.
    let peak = 0;
    for (let i = 0; i < sn.length; i++) peak = Math.max(peak, Math.abs(sn[i]));
    const k = peak > 0 ? Math.min(0.95 / peak, 10 ** ((OWN_LOUD - loudness(sn, opts.sampleRate ?? ctx.sampleRate)) / 20)) : 1;
    for (let i = 0; i < sn.length; i++) data[i] = sn[i] * k;
    if (mode === 'reverse') data.reverse();

    this.laeuft = null;
    let end = 0;
    const start = ctx.currentTime + (opts.delay ?? 0);
    const g = opts.gain ?? 1;
    const spawn = (rate: number, at: Vec3 | undefined, gain: number, delay: number, extraNodes?: (src: AudioBufferSourceNode, out: AudioNode) => AudioNode) => {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = rate;
      const gn = ctx.createGain();
      gn.gain.value = gain;
      let node: AudioNode = src;
      if (extraNodes) node = extraNodes(src, gn);
      node.connect(gn);
      if (at) {
        const e = this.engine.createEmitter(at, OWN_SPACE);
        gn.connect(e.input);
        e.disposeAfter(buf.duration / rate + delay + 4);
      } else {
        gn.connect(this.engine.buses.voice.input);
      }
      src.start(start + delay);
      this.laeuft ??= { h: huelle(data, buf.sampleRate), ab: start + delay, tempo: rate };
      end = Math.max(end, start - ctx.currentTime + delay + buf.duration / rate);
      this.playingUntil = Math.max(this.playingUntil, ctx.currentTime + end);
    };
    const behind = opts.at ?? this.engine.behind(rand(0.5, 1.4), rand(-0.5, 0.5), 0.2);

    switch (mode) {
      case 'plain':
        spawn(1, opts.at, 0.9 * g, 0, (s) => this.filterChain(s, 7000));
        break;
      case 'whisper':
        spawn(0.92, behind, 0.9 * g, 0, (s) => this.whisperChain(s));
        break;
      case 'mimic':
        spawn(0.88, behind, 0.8 * g, 0.4, (s) => this.filterChain(s, 2800));
        break;
      case 'reverse':
        spawn(0.9, behind, 0.8 * g, 0, (s) => this.filterChain(s, 3500));
        break;
      case 'demon':
        spawn(0.5, undefined, 0.9 * g, 0, (s) => this.ringChain(s, 38));
        spawn(0.45, undefined, 0.5 * g, 0.02, (s) => this.filterChain(s, 600));
        break;
      case 'stutter': {
        const parts = 5;
        for (let i = 0; i < parts; i++) spawn(rand(0.8, 1.1), behind, 0.7 * g, i * rand(0.12, 0.3), (s) => this.filterChain(s, 3000));
        break;
      }
      case 'child':
        spawn(1.45, behind, 0.8 * g, 0, (s) => this.filterChain(s, 5000));
        break;
      case 'choir':
        for (let i = 0; i < 6; i++) {
          const at = this.engine.around(i * 60 + rand(-15, 15), rand(2.5, 6), rand(-0.3, 0.8));
          spawn(rand(0.8, 1.05), at, 0.3 * g, i * rand(0.05, 0.4), (s) => this.filterChain(s, rand(1800, 3500)));
        }
        break;
    }
    this.engine.yieldToEcho(end);
    return true;
  }

  private filterChain(src: AudioNode, cutoff: number): AudioNode {
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cutoff;
    src.connect(f);
    return f;
  }

  private whisperChain(src: AudioNode): AudioNode {
    // Stimmhaftes Signal mit Rauschen modulieren: klingt wie Geflüster
    const ctx = this.ctx;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 900;
    const sh = ctx.createWaveShaper();
    const c = new Float32Array(256);
    for (let i = 0; i < 256; i++) c[i] = Math.tanh(((i / 255) * 2 - 1) * 6);
    sh.curve = c;
    src.connect(hp).connect(sh);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 5500;
    sh.connect(lp);
    return lp;
  }

  private ringChain(src: AudioNode, hz: number): AudioNode {
    const ctx = this.ctx;
    const mod = ctx.createGain();
    mod.gain.value = 0;
    const osc = ctx.createOscillator();
    osc.frequency.value = hz;
    osc.type = 'square';
    osc.connect(mod.gain);
    osc.start();
    osc.stop(ctx.currentTime + 30);
    src.connect(mod);
    return this.filterChain(mod, 1800);
  }
}
