import type { AudioEngine } from './engine';
import { levelTo, loudness } from './loudness';
import type { Vec3 } from './synth';
import { huelle, huelleBei, type Huelle, type Lippen } from '../world/style/lippen';

/**
 * Sprechstimmen aller Figuren: fertige Aufnahmen `public/voice/<sprache>/<zeilen-id>.mp3` (Liste in
 * `public/voice/manifest.json`), räumlich an der Quelle, mit Klangfarbe je Figur. Doku: docs/voices.md.
 * Die Stimme des Betriebssystems (Web Speech) wird nie benutzt. Zeilen ohne Aufnahme murmeln nur (babble.ts),
 * deshalb gehört Veränderliches ({n}, {prozent}) in eckige Klammern: Es steht im Untertitel, wird aber nicht gesprochen.
 */
export type Lang = 'de' | 'en';

export interface SpeakRequest {
  id: string;
  speaker: string;
  text: string;
  /** Geschätzte Länge aus dem Skript (Sekunden). */
  seconds: number;
  lang: Lang;
  at: Vec3 | null;
  /** 1 = so laut wie die Figur spricht. Die Regler aus den Einstellungen wirken erst auf dem Bus. */
  volume: number;
  /** Bis zu diesem Abstand (Meter) bleibt die Stimme voll laut. Standard 2.5; größer für eine Saalanlage. */
  carry?: number;
}

interface Profile {
  /** Ziel-Lautheit in LUFS, auf die jede Aufnahme der Figur gebracht wird (loudness.ts). */
  loud: number;
  /** Klangfarbe bei fertigen Aufnahmen */
  lo: number; hi: number; echo: number; double: number;
}

/** Eine Stimme je Figur. Die falsche Juna klingt absichtlich genau wie Juna. */
export const PROFILES: Record<string, Profile> = {
  JUNA: { loud: -20, lo: 120, hi: 9000, echo: 0, double: 0 },
  FALSCHE_JUNA: { loud: -20, lo: 120, hi: 9000, echo: 0, double: 0 },
  HAUS: { loud: -20.5, lo: 380, hi: 3400, echo: 0.12, double: 0 },
  NACHHALL: { loud: -21.5, lo: 200, hi: 5000, echo: 0.25, double: 0.5 },
  MORGENROTH: { loud: -20, lo: 100, hi: 4200, echo: 0, double: 0 },
  ANDENKEN: { loud: -21.5, lo: 250, hi: 6000, echo: 0.1, double: 0 },
  RADIO: { loud: -22, lo: 600, hi: 2600, echo: 0, double: 0 },
  // Story Fassung 2: Sprecher des Begrüßungsfilms (Fernseher) und Margit Sander (Diktiergerät)
  FILM: { loud: -19, lo: 500, hi: 3000, echo: 0, double: 0 },
  VORGAENGER: { loud: -21, lo: 400, hi: 3200, echo: 0, double: 0 },
};
PROFILES.juna = PROFILES.JUNA;
PROFILES.nachhall = PROFILES.NACHHALL;

/** Was davon gesprochen wird: ohne [Klammern], Silbentrenner und reine Regieanweisungen. Leer: nichts zu sprechen. */
export function speakable(text: string): string {
  const out = text
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\s*\/\s*/g, ', ')
    .replace(/[*_~`]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return /^\(.*\)$/.test(out) || !/\p{L}/u.test(out) ? '' : out;
}

interface Manifest { [lang: string]: { [id: string]: { s: number; h?: string } } }

/** So viele entpackte Aufnahmen bleiben im Speicher. Alle zusammen wären über 300 MB; gebraucht wird fast jede nur einmal. */
const KEEP_CLIPS = 8;

export class Speech {
  enabled = true;
  private manifest: Manifest = {};
  private buffers = new Map<string, Promise<AudioBuffer | null>>();
  private stopClip: (() => void) | null = null;
  /** Bricht das Sicherheitsnetz ab, das eine hängende Aufnahme beendet. */
  private safety: (() => void) | null = null;
  private _busy = false;
  /** Eine Zeile ist bis zum Ende gesprochen (nicht abgebrochen). */
  onSpoken: ((id: string) => void) | null = null;
  private base: string;
  constructor(private getEngine: () => AudioEngine | null, base = '/') {
    this.base = base.endsWith('/') ? base : `${base}/`;
    void this.loadManifest();
  }

  private async loadManifest(): Promise<void> {
    try {
      const r = await fetch(`${this.base}voice/manifest.json`);
      if (r.ok) this.manifest = (await r.json()) as Manifest;
    } catch { /* keine Aufnahmen: Gemurmel */ }
  }

  /** Musik und Raumton weichen aus, solange gesprochen wird. */
  private setBusy(on: boolean): void {
    this._busy = on;
    this.getEngine()?.setSpeaking(on);
  }

  /** Läuft gerade eine Stimme? Die Story wartet darauf, bis die Zeile zu Ende gesprochen ist. */
  get busy(): boolean { return this._busy; }

  hasClip(lang: Lang, id: string): boolean { return !!this.manifest[lang]?.[id]; }

  /** Grobe Länge einer Zeile, damit Untertitel nicht vor dem Ende verschwinden. */
  estimate(req: Pick<SpeakRequest, 'id' | 'text' | 'lang'>): number {
    const clip = this.manifest[req.lang]?.[req.id];
    if (clip) return clip.s;
    return speakable(req.text).length / 14 + 0.4;
  }

  /** Spricht die Zeile. Gibt false zurück, wenn es keine Aufnahme gibt (dann Gemurmel). */
  speak(req: SpeakRequest): boolean {
    this.stop();
    const prof = PROFILES[req.speaker];
    if (!this.enabled || !prof || !speakable(req.text)) return false;
    if (!this.hasClip(req.lang, req.id) || !this.getEngine()) return false;
    this.setBusy(true);
    void this.playClip(req, prof);
    return true;
  }

  private async clip(lang: Lang, id: string): Promise<AudioBuffer | null> {
    const key = `${lang}/${id}`;
    let p = this.buffers.get(key);
    if (!p) {
      p = (async () => {
        const e = this.getEngine();
        if (!e) return null;
        try {
          const r = await fetch(`${this.base}voice/${lang}/${id}.mp3`);
          if (!r.ok) return null;
          return await e.ctx.decodeAudioData(await r.arrayBuffer());
        } catch { return null; }
      })();
    } else this.buffers.delete(key); // hinten wieder anhängen: zuletzt gebraucht
    this.buffers.set(key, p);
    for (const old of this.buffers.keys()) { if (this.buffers.size <= KEEP_CLIPS) break; this.buffers.delete(old); }
    return p;
  }

  private huellen = new WeakMap<AudioBuffer, Huelle>();
  private laeuft: { h: Huelle; ab: number } | null = null;
  /** Wo die Aufnahme gerade ist, null solange nichts zu hören ist. */
  lippen(): Lippen | null {
    const e = this.getEngine(), l = this.laeuft;
    return e && l ? huelleBei(l.h, e.ctx.currentTime - l.ab) : null;
  }

  private measured = new WeakMap<AudioBuffer, Map<string, number>>();
  private measure(buf: AudioBuffer, speaker: string, prof: Profile): number {
    let m = this.measured.get(buf);
    if (!m) this.measured.set(buf, (m = new Map()));
    let l = m.get(speaker);
    if (l === undefined) m.set(speaker, (l = loudness(buf.getChannelData(0), buf.sampleRate, prof)));
    return l;
  }

  private async playClip(req: SpeakRequest, prof: Profile): Promise<void> {
    const token = {};
    this.token = token;
    const buf = await this.clip(req.lang, req.id);
    if (this.token !== token) return;
    const e = this.getEngine();
    if (!e) { this.finish(); return; }
    // Datei fehlt oder nicht lesbar: so lange warten, wie die Zeile dauert, damit man den Untertitel lesen kann.
    if (!buf) { this.safety = e.clock.after(this.estimate(req) * 1000, () => { if (this.token === token) this.finish(); }); return; }
    const ctx = e.ctx;
    const src = ctx.createBufferSource(); src.buffer = buf;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = prof.lo;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = prof.hi;
    // Konsonanten etwas nach vorn: Daran erkennt man Wörter, auch leise und über Laptop-Lautsprecher.
    const near = ctx.createBiquadFilter(); near.type = 'peaking'; near.frequency.value = 2700; near.Q.value = 0.8; near.gain.value = 3;
    const out = ctx.createGain(); out.gain.value = req.volume * levelTo(prof.loud, this.measure(buf, req.speaker, prof));
    src.connect(hp).connect(lp).connect(near).connect(out);
    const nodes: AudioNode[] = [src, hp, lp, near, out];
    let sink: AudioNode = e.buses.voice.input;
    let emitter: ReturnType<AudioEngine['createEmitter']> | null = null;
    if (req.at) { emitter = e.createEmitter(req.at, { bus: 'voice', refDistance: req.carry ?? 2.5, rolloff: 0.35 }); sink = emitter.input; }
    out.connect(sink);
    const stops: AudioBufferSourceNode[] = [src];
    if (prof.double > 0) {
      // Nachhall: eine zweite, tiefere Stimme knapp dahinter.
      const s2 = ctx.createBufferSource(); s2.buffer = buf; s2.playbackRate.value = 0.93;
      const g2 = ctx.createGain(); g2.gain.value = prof.double * 0.6;
      s2.connect(g2).connect(hp); stops.push(s2); nodes.push(s2, g2);
      s2.start(ctx.currentTime + 0.05 + 0.09);
    }
    if (prof.echo > 0) {
      const d = ctx.createDelay(1); d.delayTime.value = 0.17;
      const g = ctx.createGain(); g.gain.value = prof.echo;
      out.connect(d).connect(g).connect(sink); nodes.push(d, g);
    }
    src.start(ctx.currentTime + 0.05);
    let h = this.huellen.get(buf);
    if (!h) this.huellen.set(buf, (h = huelle(buf.getChannelData(0), buf.sampleRate)));
    this.laeuft = { h, ab: ctx.currentTime + 0.05 };
    src.onended = () => { if (this.token !== token) return; this.finish(); this.onSpoken?.(req.id); };
    this.stopClip = () => {
      for (const s of stops) { try { s.stop(); } catch { /* schon beendet */ } }
      for (const n of nodes) { try { n.disconnect(); } catch { /* schon getrennt */ } }
    };
    this.safety = e.clock.after((buf.duration + 3) * 1000, () => { if (this.token === token) this.finish(); });
  }

  private token: object | null = null;

  private finish(): void {
    this.safety?.(); this.safety = null;
    this.stopClip?.(); this.stopClip = null;
    this.token = null; this.laeuft = null;
    this.setBusy(false);
  }

  stop(): void { this.finish(); }
}
