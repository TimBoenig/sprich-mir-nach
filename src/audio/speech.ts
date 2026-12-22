import type { AudioEngine } from './engine';
import type { Vec3 } from './synth';

/**
 * Echte Sprechstimmen für alle Figuren.
 *
 * Reihenfolge je Zeile:
 *  1. Fertige Aufnahme `public/voice/<sprache>/<zeilen-id>.mp3` (steht in `public/voice/manifest.json`),
 *     erzeugt mit `npm run voice` (tools/voice/generate.mjs). Räumlich an der Quelle, mit Klangfarbe je Figur.
 *  2. Sonst die Stimmen des Systems (Web Speech, bei der Desktop-App die Windows-/macOS-Stimmen),
 *     je Figur mit eigener Tonhöhe, Tempo und Geschlecht.
 *  3. Sonst nichts: der Aufrufer fällt auf das Silben-Gemurmel zurück (babble.ts).
 *
 * Neue oder geänderte Zeilen: Skript neu laufen lassen, es erzeugt nur, was fehlt oder sich geändert hat.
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
  /** 0..1 */
  volume: number;
  /** Nur für die System-Stimme: Stimmen-Regler (Aufnahmen laufen über den Stimmen-Kanal). */
  systemVolume?: number;
}

interface Profile {
  gender: 'f' | 'm';
  pitch: number; rate: number; vol: number;
  /** Klangfarbe bei fertigen Aufnahmen */
  lo: number; hi: number; echo: number; double: number;
}

/** Eine Stimme je Figur. Die falsche Juna klingt absichtlich genau wie Juna. */
export const PROFILES: Record<string, Profile> = {
  JUNA: { gender: 'f', pitch: 1.08, rate: 1.0, vol: 1, lo: 120, hi: 9000, echo: 0, double: 0 },
  FALSCHE_JUNA: { gender: 'f', pitch: 1.08, rate: 1.0, vol: 1, lo: 120, hi: 9000, echo: 0, double: 0 },
  HAUS: { gender: 'm', pitch: 0.82, rate: 0.93, vol: 1, lo: 380, hi: 3400, echo: 0.12, double: 0 },
  NACHHALL: { gender: 'f', pitch: 0.55, rate: 0.78, vol: 0.9, lo: 200, hi: 5000, echo: 0.25, double: 0.5 },
  MORGENROTH: { gender: 'm', pitch: 0.7, rate: 0.86, vol: 1, lo: 100, hi: 4200, echo: 0, double: 0 },
  ANDENKEN: { gender: 'f', pitch: 1.45, rate: 0.9, vol: 0.85, lo: 250, hi: 6000, echo: 0.1, double: 0 },
  RADIO: { gender: 'm', pitch: 1.0, rate: 1.08, vol: 0.9, lo: 600, hi: 2600, echo: 0, double: 0 },
  // Story Fassung 2: Sprecher des Begrüßungsfilms (Fernseher) und Margit Sander (Diktiergerät)
  FILM: { gender: 'm', pitch: 1.05, rate: 1.05, vol: 0.9, lo: 500, hi: 3000, echo: 0, double: 0 },
  VORGAENGER: { gender: 'f', pitch: 0.9, rate: 0.92, vol: 0.9, lo: 400, hi: 3200, echo: 0, double: 0 },
};
PROFILES.juna = PROFILES.JUNA;
PROFILES.nachhall = PROFILES.NACHHALL;

const FEMALE = /katja|hedda|marlene|vicki|anna|petra|zira|hazel|susan|samantha|aria|jenny|libby|sonia|female|weiblich|amala|elke|helena|karen|serena|victoria|fiona|moira|tessa|ava|emma|nicole|michelle/i;
const MALE = /stefan|conrad|killian|markus|hans|yannick|david|mark|george|guy|ryan|daniel|alex|fred|thomas|male|männlich|bernd|jonas|christopher|eric|roger|steffan|james|richard|lee|oliver/i;

/** Text für die Stimme: Silbentrenner und Regieanweisungen raus, Pausen rein. */
export function speakable(text: string): string {
  return text
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\s*\/\s*/g, ', ')
    .replace(/[*_~`]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Wählt unter den System-Stimmen die passende (Sprache, Geschlecht, natürlich klingend). */
export function pickVoice(voices: readonly SpeechSynthesisVoice[], lang: Lang, gender: 'f' | 'm'): SpeechSynthesisVoice | null {
  const pool = voices.filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith(lang));
  if (!pool.length) return null;
  const score = (v: SpeechSynthesisVoice) => {
    let s = 0;
    if (/natural|neural|online|premium|enhanced/i.test(v.name)) s += 4;
    if (lang === 'en' && /en-(us|gb)/i.test(v.lang)) s += 1;
    if (lang === 'de' && /de-de/i.test(v.lang)) s += 1;
    const female = FEMALE.test(v.name), male = MALE.test(v.name);
    if ((gender === 'f' && female) || (gender === 'm' && male)) s += 6;
    if ((gender === 'f' && male) || (gender === 'm' && female)) s -= 6;
    if (v.localService) s += 0.5;
    return s;
  };
  return [...pool].sort((a, b) => score(b) - score(a))[0];
}

interface Manifest { [lang: string]: { [id: string]: { s: number; h?: string } } }

/** So viele entpackte Aufnahmen bleiben im Speicher. Alle zusammen wären über 300 MB; gebraucht wird fast jede nur einmal. */
const KEEP_CLIPS = 8;

export class Speech {
  enabled = true;
  private manifest: Manifest = {};
  private buffers = new Map<string, Promise<AudioBuffer | null>>();
  private stopClip: (() => void) | null = null;
  private utter: SpeechSynthesisUtterance | null = null;
  private safety: ReturnType<typeof setTimeout> | null = null;
  private voices: SpeechSynthesisVoice[] = [];
  private _busy = false;
  private base: string;
  /** Systemstimmen erst nach der Einwilligung (Formular). Vorher bleibt es still bzw. beim Gemurmel. */
  canUseSystemVoice: () => boolean = () => true;

  constructor(private getEngine: () => AudioEngine | null, base = '/') {
    this.base = base.endsWith('/') ? base : `${base}/`;
    const synth = this.synth;
    if (synth) {
      const load = () => { this.voices = synth.getVoices(); };
      load();
      synth.addEventListener?.('voiceschanged', load);
    }
    void this.loadManifest();
  }

  private get synth(): SpeechSynthesis | null {
    return typeof speechSynthesis !== 'undefined' ? speechSynthesis : null;
  }

  private async loadManifest(): Promise<void> {
    try {
      const r = await fetch(`${this.base}voice/manifest.json`);
      if (r.ok) this.manifest = (await r.json()) as Manifest;
    } catch { /* keine Aufnahmen: System-Stimme */ }
  }

  /** Musik und Raumton weichen aus, solange gesprochen wird. */
  private setBusy(on: boolean): void {
    this._busy = on;
    this.getEngine()?.setSpeaking(on);
  }

  /** Läuft gerade eine Stimme? Die Story wartet darauf, bis die Zeile zu Ende gesprochen ist. */
  get busy(): boolean { return this._busy; }

  hasClip(lang: Lang, id: string): boolean { return !!this.manifest[lang]?.[id]; }
  hasSystemVoice(lang: Lang): boolean { return this.voices.some((v) => v.lang.toLowerCase().startsWith(lang)); }

  /** Grobe Länge einer Zeile, damit Untertitel nicht vor dem Ende verschwinden. */
  estimate(req: Pick<SpeakRequest, 'id' | 'text' | 'lang' | 'speaker'>): number {
    const clip = this.manifest[req.lang]?.[req.id];
    if (clip) return clip.s;
    const p = PROFILES[req.speaker];
    return (speakable(req.text).length / 14) / (p?.rate ?? 1) + 0.4;
  }

  /** Spricht die Zeile. Gibt false zurück, wenn es keine Stimme gibt (dann Gemurmel). */
  speak(req: SpeakRequest): boolean {
    this.stop();
    const prof = PROFILES[req.speaker];
    if (!this.enabled || !prof || !speakable(req.text)) return false;
    if (this.hasClip(req.lang, req.id) && this.getEngine()) {
      this.setBusy(true);
      void this.playClip(req, prof);
      return true;
    }
    return this.speakSystem(req, prof);
  }

  private speakSystem(req: SpeakRequest, prof: Profile): boolean {
    if (!this.canUseSystemVoice()) return false;
    const synth = this.synth;
    if (!synth) return false;
    if (!this.voices.length) this.voices = synth.getVoices();
    const voice = pickVoice(this.voices, req.lang, prof.gender);
    if (!voice) return false;
    const u = new SpeechSynthesisUtterance(speakable(req.text));
    u.voice = voice;
    u.lang = voice.lang;
    u.pitch = Math.min(2, Math.max(0, prof.pitch));
    u.rate = Math.min(2, Math.max(0.5, prof.rate));
    u.volume = Math.min(1, Math.max(0, req.volume * prof.vol * (req.systemVolume ?? 1)));
    const done = () => { if (this.utter === u) this.finish(); };
    u.onend = done; u.onerror = done;
    this.utter = u;
    this.setBusy(true);
    this.safety = setTimeout(done, Math.max(8, this.estimate(req) * 3) * 1000);
    synth.cancel();
    synth.speak(u);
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

  private async playClip(req: SpeakRequest, prof: Profile): Promise<void> {
    const token = {};
    this.token = token;
    const buf = await this.clip(req.lang, req.id);
    if (this.token !== token) return;
    const e = this.getEngine();
    if (!buf || !e) {
      // Datei fehlt oder nicht lesbar: auf die System-Stimme ausweichen.
      this.setBusy(false);
      if (!this.speakSystem(req, prof)) this.finish();
      return;
    }
    const ctx = e.ctx;
    const src = ctx.createBufferSource(); src.buffer = buf;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = prof.lo;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = prof.hi;
    const out = ctx.createGain(); out.gain.value = Math.min(1.4, req.volume * prof.vol * 1.1);
    src.connect(hp).connect(lp).connect(out);
    const nodes: AudioNode[] = [src, hp, lp, out];
    let sink: AudioNode = e.buses.voice.input;
    let emitter: ReturnType<AudioEngine['createEmitter']> | null = null;
    if (req.at) { emitter = e.createEmitter(req.at, { bus: 'voice', refDistance: 1.6, rolloff: 0.9 }); sink = emitter.input; }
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
    src.onended = () => { if (this.token === token) this.finish(); };
    this.stopClip = () => {
      for (const s of stops) { try { s.stop(); } catch { /* schon beendet */ } }
      for (const n of nodes) { try { n.disconnect(); } catch { /* schon getrennt */ } }
    };
    this.safety = setTimeout(() => { if (this.token === token) this.finish(); }, (buf.duration + 3) * 1000);
  }

  private token: object | null = null;

  private finish(): void {
    if (this.safety) { clearTimeout(this.safety); this.safety = null; }
    this.stopClip?.(); this.stopClip = null;
    this.utter = null;
    this.token = null;
    this.setBusy(false);
  }

  stop(): void {
    this.finish();
    this.synth?.cancel();
  }

  pause(): void { this.synth?.pause(); }
  resume(): void { this.synth?.resume(); }
}
