import { Synth } from './synth';
import type { MicFailure } from '@core/types';
import { MicSource, SourceState } from './types';

const WORKLET = `class Tap extends AudioWorkletProcessor{process(i){const c=i[0]&&i[0][0];if(c)this.port.postMessage(c.slice());return true;}}registerProcessor('mic-tap',Tap);`;

/** Echtes Mikrofon. Rausch- und Pegelautomatik aus, sonst sind Pegel und Stille bedeutungslos. Echounterdrückung an, sonst hört das Mikro die Spiellautsprecher mit. Nur Browser, hier nicht in Node testbar. */
export class WebMicSource implements MicSource {
  readonly kind = 'web' as const;
  ctx: AudioContext | null = null;
  analyser: AnalyserNode | null = null;
  private stream: MediaStream | null = null; private node: AudioNode | null = null;
  /** Gewähltes Mikrofon, leer = Standard. Gilt ab dem nächsten start(). */
  constructor(private frameSize = 1024, public deviceId?: string) {}

  private open(deviceId?: string): Promise<MediaStream> {
    return navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false, channelCount: 1, ...(deviceId ? { deviceId: { exact: deviceId } } : {}) },
    });
  }

  /** Läuft das Mikro noch wirklich? */
  get alive(): boolean { return this.trackAlive && this.ctx?.state === 'running'; }
  /** Das Gerät liefert noch (auch wenn der Browser den Ton gerade angehalten hat). */
  get trackAlive(): boolean { return this.stream?.getAudioTracks()[0]?.readyState === 'live'; }
  /** Name des Geräts, sobald der Browser ihn verrät. */
  get label(): string { return this.stream?.getAudioTracks()[0]?.label ?? ''; }
  /** Kennung des Geräts, das wirklich läuft. */
  get runningId(): string { return this.stream?.getAudioTracks()[0]?.getSettings().deviceId ?? ''; }
  /** Vom Browser angehaltenen Ton wieder starten (Ruhezustand, Kopfhörerwechsel). */
  wake(): void { if (this.ctx && this.ctx.state !== 'running' && this.ctx.state !== 'closed') void this.ctx.resume().catch(() => {}); }

  private source: MediaStreamAudioSourceNode | null = null;
  /** Firefox verbindet nur bei gleicher Abtastrate. Weicht das Mikro ab (Bluetooth-Headset), bekommt der Ton dessen Rate. */
  private connect(stream: MediaStream): AudioContext {
    let ctx = new AudioContext({ latencyHint: 'interactive' });
    try { this.source = ctx.createMediaStreamSource(stream); } catch (e) {
      void ctx.close();
      const rate = stream.getAudioTracks()[0]?.getSettings().sampleRate;
      const rates = [rate, 48000, 44100, 16000].filter((r): r is number => !!r);
      let ok = false;
      for (const sampleRate of rates) {
        ctx = new AudioContext({ latencyHint: 'interactive', sampleRate });
        try { this.source = ctx.createMediaStreamSource(stream); ok = true; break; } catch { void ctx.close(); }
      }
      if (!ok) throw e;
    }
    return (this.ctx = ctx);
  }

  async start(onFrame: (s: Float32Array, sr: number) => void, onState: (s: SourceState) => void) {
    try {
      this.stream = await this.open(this.deviceId).catch((e: any) => {
        // abgezogen oder neue Kennung: lieber das Standard-Mikrofon als gar keins
        if (this.deviceId && (e?.name === 'OverconstrainedError' || e?.name === 'NotFoundError')) return this.open();
        throw e;
      });
    } catch (e: any) {
      onState({ permission: e?.name === 'NotAllowedError' || e?.name === 'SecurityError' ? 'denied' : 'prompt', error: String(e?.name ?? e) });
      throw e;
    }
    onState({ permission: 'granted', ended: false });
    const track = this.stream.getAudioTracks()[0];
    const push = () => onState({ trackMuted: track.muted, trackEnabled: track.enabled, ended: track.readyState === 'ended' });
    track.onmute = push; track.onunmute = push; track.onended = push; push();

    const ctx = this.connect(this.stream);
    if (ctx.state === 'suspended') await Promise.race([ctx.resume().catch(() => {}), new Promise((r) => setTimeout(r, 1500))]); // resume() kann ohne Tonausgabe ewig warten
    const src = this.source!;
    this.analyser = ctx.createAnalyser(); this.analyser.fftSize = 1024; src.connect(this.analyser);
    const buf = new Float32Array(this.frameSize); let fill = 0;
    const feed = (c: Float32Array) => {
      for (let i = 0; i < c.length; i++) { buf[fill++] = c[i]; if (fill === buf.length) { onFrame(Float32Array.from(buf), ctx.sampleRate); fill = 0; } }
    };
    try {
      const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
      await ctx.audioWorklet.addModule(url); URL.revokeObjectURL(url);
      const n = new AudioWorkletNode(ctx, 'mic-tap', { numberOfOutputs: 0 });
      n.port.onmessage = (e) => feed(e.data as Float32Array);
      src.connect(n); this.node = n;
    } catch {
      const sp = ctx.createScriptProcessor(this.frameSize, 1, 1); // Fallback
      sp.onaudioprocess = (e) => feed(e.inputBuffer.getChannelData(0));
      const mute = ctx.createGain(); mute.gain.value = 0;
      src.connect(sp); sp.connect(mute).connect(ctx.destination); this.node = sp;
    }
  }
  stop() {
    this.node?.disconnect(); this.stream?.getTracks().forEach((t) => t.stop());
    if (this.ctx && this.ctx.state !== 'closed') void this.ctx.close().catch(() => {});
    this.ctx = null; this.stream = null; this.source = null; this.node = null; this.analyser = null;
  }
}

/** Übersetzt den Fehler des Browsers in einen Grund, zu dem es eine Hilfe gibt. */
export function micFailure(e: unknown): MicFailure {
  if (!(globalThis.isSecureContext ?? true)) return 'insecure';
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return 'unsupported';
  const { name = '', message = '' } = (e ?? {}) as { name?: string; message?: string };
  if (name === 'NotAllowedError' || name === 'SecurityError') return /system/i.test(message) ? 'system' : 'denied';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'missing';
  if (name === 'NotReadableError' || name === 'AbortError') return 'busy';
  return 'error';
}

export interface KeyMap { whisper: string; speak: string; shout: string; breath: string; bang: string; mute: string; }
export const DEFAULT_KEYS: KeyMap = { whisper: 'KeyJ', speak: 'KeyK', shout: 'KeyL', breath: 'KeyH', bang: 'KeyU', mute: 'KeyI' };

/** Tastatur-Ersatz: erzeugt synthetische Frames, die durch dieselbe Analyse laufen wie echtes Audio. */
export class KeyboardMicSource implements MicSource {
  readonly kind = 'keyboard' as const;
  readonly keys: KeyMap;
  private held = new Set<string>(); private bangs = 0; private muted = false;
  private synth: Synth; private timer: any = null; private onFrame?: (s: Float32Array, sr: number) => void; private onState?: (s: SourceState) => void;
  /** Level in dBFS der simulierten Zustände (passend zum Standardprofil). */
  levels = { room: -60, whisper: -47, speak: -34, shout: -16, breath: -53, bang: -22 };
  constructor(private target: Pick<EventTarget, 'addEventListener' | 'removeEventListener'> | null = typeof window !== 'undefined' ? window : null,
    keys: Partial<KeyMap> = {}, public sampleRate = 48000, public frameSize = 1024, seed = 42) {
    this.keys = { ...DEFAULT_KEYS, ...keys }; this.synth = new Synth(sampleRate, seed);
  }
  private down = (e: Event) => { const k = (e as KeyboardEvent).code; if ((e as KeyboardEvent).repeat) return; this.press(k); };
  private up = (e: Event) => { this.release((e as KeyboardEvent).code); };
  press(code: string) {
    if (code === this.keys.mute) { this.muted = !this.muted; this.onState?.({ trackMuted: this.muted }); return; }
    if (code === this.keys.bang) this.bangs++; else this.held.add(code);
  }
  release(code: string) { this.held.delete(code); }

  /** Einen Frame erzeugen (von start() per Timer, in Tests direkt aufrufbar). */
  step(): Float32Array {
    const n = this.frameSize, k = this.keys, L = this.levels;
    let x: Float32Array;
    if (this.muted) x = this.synth.silence(n);
    else {
      x = this.synth.room(n, L.room);
      let add: Float32Array | null = null;
      if (this.bangs > 0) { this.bangs--; add = this.synth.click(n, L.bang); }
      else if (this.held.has(k.shout)) add = this.synth.voiced(n, L.shout, 210);
      else if (this.held.has(k.speak)) add = this.synth.voiced(n, L.speak, 130);
      else if (this.held.has(k.whisper)) add = this.synth.whisper(n, L.whisper);
      else if (this.held.has(k.breath)) add = this.synth.breath(n, L.breath, 3.5);
      if (add) for (let i = 0; i < n; i++) x[i] += add[i];
    }
    return x;
  }
  async start(onFrame: (s: Float32Array, sr: number) => void, onState: (s: SourceState) => void) {
    this.onFrame = onFrame; this.onState = onState;
    this.target?.addEventListener('keydown', this.down); this.target?.addEventListener('keyup', this.up);
    onState({ permission: 'granted', simulated: true, trackMuted: false, ended: false });
    this.timer = setInterval(() => onFrame(this.step(), this.sampleRate), (this.frameSize / this.sampleRate) * 1000);
  }
  stop() { clearInterval(this.timer); this.target?.removeEventListener('keydown', this.down); this.target?.removeEventListener('keyup', this.up); }
}
