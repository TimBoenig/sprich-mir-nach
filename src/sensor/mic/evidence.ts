import { clamp, percentile } from './dsp';

/**
 * Woran man eine Stimme erkennt, auch wenn sie leise ist. Lautstärke allein reicht nicht: Atem, Kleidung, Stuhl, Tastatur
 * und Lüfter liegen genauso weit über dem Raum wie ein leiser Satz. Gemessen an Sprachaufnahmen und Geräuschen, Werte in docs/mic.md.
 *
 * Sprechen: ein Grundton, der mehrere Tonstücke am Stück anhält und sich dabei bewegt (ein Gerät brummt auf einer festen Höhe).
 * Flüstern: Rauschen, dessen Klangfarbe von Laut zu Laut wechselt (Atem und Rascheln werden nur lauter und leiser).
 */
const WINDOW_S = 1;
/** So viel klingende Stimme muss im letzten Augenblick zu hören gewesen sein. */
const VOICED_S = 0.12;
/** Kürzere Töne sind Klopfen oder Tasten. */
const STRETCH_S = 0.06;
/** Mindestens ein Vokal ist länger als der Nachklang einer Taste. */
const VOWEL_S = 0.08;
/** So weit muss sich die Tonhöhe bewegen (Halbtöne). */
const PITCH_MOVE = 0.5;
/** So viel Klang hat auch ein kurzes Wort. */
const WORD_S = 0.1;
const WHISPER_S = 0.3;
/** So stark muss die Klangfarbe schwanken (dB, Mittel über die Bänder). Geräusche im Prüfstand bleiben unter 1, Flüstern liegt bei 1,8 bis 3,5. */
const COLOR_MOVE = 1.7;
/** Reicht als Hinweis, wenn das Spiel gerade um Flüstern oder Sprechen gebeten hat und nichts Klareres kommt. */
const COLOR_HINT = 1.35, COLOR_BURIED = 1.55;
export const VOICE_BANDS = [700, 1200, 2000, 3200, 5000, 8000];

export interface EvidenceFrame { dt: number; rel: number; voicing: number; semitone: number | null; f0: number | null; }

interface Entry { dt: number; rel: number; st: number | null; bands: number[] | null; }

export class VoiceEvidence {
  private hist: Entry[] = [];
  private span = 0;
  /** Sprechen (mit Grundton) bzw. Flüstern in der letzten Sekunde belegt. */
  voiced = false;
  whispered = false;
  /** Klingt nach Flüstern, ist aber nicht sicher. */
  get whisperish(): boolean { return this.color >= COLOR_HINT; }
  /** Dasselbe für Stimmen im Raumgeräusch: Atmen und Rascheln kommen dort bis 1,5. */
  get maybeWhisper(): boolean { return this.color >= COLOR_BURIED; }
  private color = 0;
  /**
   * Ein kurzer klingender Laut, dem nur die Bewegung der Tonhöhe fehlt: ein einzelnes Wort („Ja“, „Hallo“) oder ein Piepsen.
   * Reicht, wenn das Spiel gerade um die Stimme gebeten hat, sonst nicht.
   */
  toneish = false;

  reset() { this.hist = []; this.span = 0; this.voiced = this.whispered = this.toneish = false; this.color = 0; }

  /** Seit wann (s) die Laute reichen, die den Beleg liefern: So lange spricht der Spieler schon. */
  get since(): number {
    const i = this.hist.findIndex((h) => (this.voiced ? h.st !== null : h.bands !== null));
    return i < 0 ? 0 : this.hist.slice(i).reduce((a, h) => a + h.dt, 0);
  }

  /** `color`: schon gemessene Klangfarbe, sonst wird sie aus dem Tonstück berechnet. */
  push(x: Float32Array, sr: number, f: EvidenceFrame, color?: { bands: number[]; above300: number }) {
    const tonal = f.rel > 6 && f.voicing >= 0.6 && f.semitone !== null && f.f0 !== null && f.f0 >= 70;
    const airy = f.rel > 6 && f.voicing < 0.6;
    const spec = tonal || airy ? color ?? bandLevels(x, sr) : null;
    // Ein Schlag auf den Tisch oder das Anfassen des Mikrofons hat fast nur Tiefen.
    this.hist.push({ dt: f.dt, rel: f.rel, st: tonal && spec!.above300 > -12 ? f.semitone : null, bands: airy && spec!.above300 > -6 ? spec!.bands : null });
    this.span += f.dt;
    while (this.span > WINDOW_S && this.hist.length > 1) this.span -= this.hist.shift()!.dt;
    this.voiced = this.checkVoiced();
    this.color = this.voiced ? 0 : this.colorMove();
    this.whispered = this.color >= COLOR_MOVE;
  }

  private checkVoiced(): boolean {
    let total = 0, run: number[] = [], runS = 0, longest = 0;
    const calm: number[] = [];
    const close = () => {
      if (runS >= STRETCH_S) { total += runS; longest = Math.max(longest, runS);
        // Median über drei: Rauschen lässt auch einen festen Ton ein wenig zittern.
        for (let i = 0; i + 3 <= run.length; i++) calm.push(percentile(run.slice(i, i + 3), 0.5)); }
      run = []; runS = 0;
    };
    for (const h of this.hist) {
      if (h.st === null || (run.length && Math.abs(h.st - run[run.length - 1]) > 2)) close();
      if (h.st !== null) { run.push(h.st); runS += h.dt; }
    }
    close();
    // Vor und nach einem Wort ist es still. Ein Gerät klingt die ganze Sekunde.
    this.toneish = total >= WORD_S && this.hist.reduce((a, h) => a + (h.rel > 6 ? h.dt : 0), 0) < this.span * 0.6;
    if (!calm.length) return false;
    // Wer schon spricht, muss es nicht jede Sekunde neu beweisen: Zwischen zwei Betonungen reicht ein kurzer Vokal.
    if (this.voiced) return Math.max(...calm) - Math.min(...calm) >= PITCH_MOVE / 2;
    return total >= VOICED_S && longest >= VOWEL_S && Math.max(...calm) - Math.min(...calm) >= PITCH_MOVE;
  }

  private colorMove(): number {
    // Nur die lauten Stellen: Der Nachhall eines Klopfens wechselt auch die Klangfarbe, ist aber gleich wieder leise.
    const top = Math.max(...this.hist.map((h) => h.rel)) - 12;
    const rows = this.hist.filter((h) => h.bands && h.rel > top).map((h) => h.bands!);
    if (rows.length * (this.span / this.hist.length) < WHISPER_S) return 0;
    const n = rows[0].length;
    if (n < 2) return 0;
    // Je drei Tonstücke gemittelt, sonst schwankt schon reines Rauschen.
    const avg: number[][] = [];
    for (let i = 0; i + 3 <= rows.length; i += 3) avg.push(rows[0].map((_, b) => (rows[i][b] + rows[i + 1][b] + rows[i + 2][b]) / 3));
    let sum = 0;
    for (let b = 0; b < n; b++) {
      const m = avg.reduce((a, r) => a + r[b], 0) / avg.length;
      sum += Math.sqrt(avg.reduce((a, r) => a + (r[b] - m) ** 2, 0) / avg.length);
    }
    return sum / n;
  }
}

/** Klangfarbe: Pegel der Bänder gegeneinander (dB, Mittel 0) und Anteil über 300 Hz (dB, 0 = alles). */
export function bandLevels(x: Float32Array, sr: number): { bands: number[]; above300: number } {
  const n = 2 ** Math.floor(Math.log2(x.length)), off = x.length - n;
  const re = new Float64Array(n), im = new Float64Array(n);
  for (let i = 0; i < n; i++) re[i] = x[off + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
  fft(re, im);
  const power = (lo: number, hi: number) => {
    let p = 1e-14;
    for (let i = Math.max(1, Math.ceil((lo * n) / sr)); i < Math.min(n / 2, (hi * n) / sr); i++) p += re[i] * re[i] + im[i] * im[i];
    return p;
  };
  const db = (p: number) => 10 * Math.log10(p);
  const bands: number[] = [];
  for (let k = 0; k + 1 < VOICE_BANDS.length && VOICE_BANDS[k + 1] <= sr / 2; k++) bands.push(db(power(VOICE_BANDS[k], VOICE_BANDS[k + 1])));
  const mean = bands.reduce((a, b) => a + b, 0) / Math.max(1, bands.length);
  return { bands: bands.map((b) => b - mean), above300: db(power(300, 8000) / power(60, 8000)) };
}

export function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { const a = re[i], b = im[i]; re[i] = re[j]; im[i] = im[j]; re[j] = a; im[j] = b; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const half = len / 2;
    for (let k = 0; k < half; k++) {
      const c = Math.cos((2 * Math.PI * k) / len), s = -Math.sin((2 * Math.PI * k) / len);
      for (let p = k; p < n; p += len) {
        const q = p + half, a = re[q] * c - im[q] * s, b = re[q] * s + im[q] * c;
        re[q] = re[p] - a; im[q] = im[p] - b; re[p] += a; im[p] += b;
      }
    }
  }
}

/** So lange kann der Ton des Spiels bis ins Mikrofon brauchen (Ausgabe, Raum, Aufnahme). */
const ECHO_S = 0.35;
/** So alt muss der Ausgabepegel mindestens sein, damit er beim Lernen sicher schon angekommen ist. */
const ARRIVED_S = 0.2;
const LEARN_MIN = 45, LEARN_MAX = 700;
/** So viele laute Tonstücke braucht das Urteil, ob Lautsprecher zu hören sind. */
const DUE_MIN = 12;
/** Leiser spielt das Spiel praktisch nichts. */
const PLAYS_DB = -50;

/**
 * Ton des Spiels, der aus den Lautsprechern zurück ins Mikrofon kommt. Lernt nebenbei, wie laut er dort ankommt, und sagt voraus,
 * bis zu welchem Pegel ein Laut gerade das Spiel selbst sein kann. Mit Kopfhörern kommt nichts an, dann ist die Grenze -Infinity.
 */
export class SpeakerLeak {
  private ring: { age: number; out: number; mic: number }[] = [];
  private now = -Infinity;
  private seen: { out: number; mic: number; floor: number }[] = [];
  private gain: number | null = null;
  private acc = 0;
  /** Bis hierhin (dBFS) erklärt das Spiel selbst einen Laut, auch über der Obergrenze von `push`. */
  reach = -Infinity;

  /** Hört das Mikrofon das Spiel deutlich mit? Dann laufen Lautsprecher und keine Kopfhörer. */
  get audible(): boolean { return this.gain !== null; }

  /** Pegel, den das Spiel gerade ausgibt (dBFS). */
  playing(db: number) { this.now = Math.max(this.now, db); }

  /** Je Tonstück des Mikrofons: liefert die Grenze in dBFS. */
  push(micDb: number, floorDb: number, dt: number, capDb: number): number {
    for (const r of this.ring) r.age += dt;
    this.ring.push({ age: 0, out: this.now, mic: micDb });
    this.now = -Infinity;
    while (this.ring[0].age > ECHO_S) this.ring.shift();
    const max = (v: number[]) => v.reduce((a, b) => Math.max(a, b), -Infinity);
    const arrived = max(this.ring.filter((r) => r.age >= ARRIVED_S).map((r) => r.out));
    if (arrived > PLAYS_DB) {
      const mic = max(this.ring.map((r) => r.mic));
      this.seen.push({ out: arrived, mic, floor: floorDb });
      if (this.seen.length > LEARN_MAX) this.seen.shift();
      if ((this.acc += dt) > 0.25) { this.acc = 0; this.learn(); }
    }
    const out = max(this.ring.map((r) => r.out));
    this.reach = this.gain === null || out <= PLAYS_DB ? -Infinity : out + this.gain + 4;
    return Math.min(this.reach, capDb);
  }

  private learn() {
    if (this.seen.length < LEARN_MIN) return;
    const loudest = percentile(this.seen.map((s) => s.out), 0.95);
    // Ein Dauerton des Spiels gilt dem Mikrofon bald als Raum. Zu erkennen sind Lautsprecher dann nur an dem, was darüber hinausragt:
    // Ist der Weg schon bekannt, zählen die Stellen, die zu hören sein müssten. Gibt es davon keine, bleibt es beim Gelernten.
    const known = this.gain, due = known === null ? this.seen.filter((s) => s.out > loudest - 5) : this.seen.filter((s) => s.out + known > s.floor + 9);
    if (due.length < DUE_MIN) return;
    const heard = due.filter((s) => s.mic > s.floor + 6);
    // Meist unhörbar trotz lautem Spiel: Kopfhörer, oder die Echounterdrückung des Browsers schafft es allein.
    this.gain = heard.length < due.length * 0.4 ? null : clamp(percentile(heard.map((s) => s.mic - s.out), 0.7), -70, 20);
  }
}
