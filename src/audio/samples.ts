/**
 * Echte Aufnahmen (public/sound/, gebaut mit tools/sound/build.py). Alles hier ist Zugabe:
 * Fehlt eine Datei oder ist sie noch nicht geladen, spielt sfx.ts den erzeugten Klang.
 */
export interface Shot { buffer: AudioBuffer; offset: number; duration: number }
export interface LoopClip { buffer: AudioBuffer; start: number; end: number }
export interface SoundManifest { shots: Record<string, [number, number][]>; loops: Record<string, [number, number]>; scores?: Record<string, number> }

/** Zuerst, was man in den ersten Minuten hört oder was im Schreckmoment sofort da sein muss. */
const FIRST = ['steps_gravel', 'steps_carpet', 'door_open', 'door_close', 'switch', 'door_locked', 'steps_tile', 'steps_wood', 'hit', 'scream', 'static_hit', 'door_slam', 'sub_boom', 'breath', 'creak', 'knock'];
/** Reicht für Raumklang und Schritte und spart ein Drittel Speicher gegenüber 48 kHz. */
const RATE = 32000;
const PARALLEL = 4;
/** So viele Schleifen (je 4 bis 16 MB entpackt) bleiben höchstens liegen, wenn sie niemand mehr spielt. */
const KEEP_LOOPS = 6;
/** Endszene und Abspann liegen zugleich bereit. */
const KEEP_SCORES = 2;

/** Zieht Varianten wie aus einem gemischten Stapel: nie zweimal dieselbe hintereinander. */
export class Deck {
  private left: number[] = [];
  private last = -1;
  constructor(private n: number, private random: () => number = Math.random) {}
  next(): number {
    if (this.n <= 1) return 0;
    if (!this.left.length) {
      this.left = Array.from({ length: this.n }, (_, i) => i);
      for (let i = this.n - 1; i > 0; i--) { const j = Math.floor(this.random() * (i + 1)); [this.left[i], this.left[j]] = [this.left[j], this.left[i]]; }
      // gezogen wird von hinten: liegt dort die zuletzt gespielte, nach vorn damit
      if (this.left[this.n - 1] === this.last) this.left.unshift(this.left.pop()!);
    }
    return (this.last = this.left.pop()!);
  }
}

export class Samples {
  private manifest: SoundManifest = { shots: {}, loops: {} };
  private shots = new Map<string, AudioBuffer>();
  private loops = new Map<string, Promise<LoopClip | null>>();
  private scores = new Map<string, Promise<AudioBuffer | null>>();
  private decks = new Map<string, Deck>();
  /** Bleibt bestehen: Räumt der Browser den Kontext weg, während er noch entpackt, kommt nie eine Antwort. */
  private decoder: OfflineAudioContext | null = null;
  private index: Promise<void> | null = null;
  private ready: Promise<void> | null = null;
  /** Zum Messen und als Notausgang: nur erzeugte Klänge. */
  enabled = true;

  constructor(private ctx: BaseAudioContext, private base = './') {
    if (!this.base.endsWith('/')) this.base += '/';
  }

  private loadIndex(): Promise<void> {
    return (this.index ??= (async () => {
      try {
        const r = await fetch(`${this.base}sound/manifest.json`);
        if (r.ok) this.manifest = (await r.json()) as SoundManifest;
      } catch { /* keine Aufnahmen: alles bleibt erzeugt */ }
    })());
  }

  /** Lädt alle Einzelklänge im Hintergrund. */
  start(): Promise<void> {
    return (this.ready ??= (async () => {
      await this.loadIndex();
      const names = Object.keys(this.manifest.shots);
      const queue = [...FIRST.filter((n) => names.includes(n)), ...names.filter((n) => !FIRST.includes(n))];
      await Promise.all(Array.from({ length: PARALLEL }, async () => {
        for (let n = queue.shift(); n; n = queue.shift()) {
          const b = await this.load(n);
          if (b) this.shots.set(n, b);
        }
      }));
    })());
  }

  private async load(name: string): Promise<AudioBuffer | null> {
    try {
      const r = await fetch(`${this.base}sound/${name}.mp3`);
      if (!r.ok) return null;
      const data = await r.arrayBuffer();
      try {
        return await (this.decoder ??= new OfflineAudioContext(1, 1, RATE)).decodeAudioData(data.slice(0));
      } catch {
        return await this.ctx.decodeAudioData(data);
      }
    } catch { return null; }
  }

  has(name: string): boolean { return this.enabled && this.shots.has(name); }

  /** Nächste Variante, oder null, solange nichts geladen ist. */
  shot(name: string): Shot | null {
    const buffer = this.enabled ? this.shots.get(name) : undefined;
    const marks = this.manifest.shots[name];
    if (!buffer || !marks?.length) return null;
    let deck = this.decks.get(name);
    if (!deck) this.decks.set(name, (deck = new Deck(marks.length)));
    const [offset, duration] = marks[deck.next()];
    return { buffer, offset, duration };
  }

  /** Einmaliges Stück. Bleibt nach dem Laden liegen, bis das nächste geholt wird. */
  async score(name: string): Promise<AudioBuffer | null> {
    await this.loadIndex();
    if (!this.enabled || !this.manifest.scores?.[name]) return null;
    let p = this.scores.get(name);
    if (!p) {
      p = this.load(name).then((b) => { if (!b) this.scores.delete(name); return b; });
      this.scores.set(name, p);
      for (const old of this.scores.keys()) { if (this.scores.size <= KEEP_SCORES) break; this.scores.delete(old); }
    }
    return p;
  }

  /** Nahtlose Schleife. Wird erst geladen, wenn sie jemand braucht. */
  async loop(name: string): Promise<LoopClip | null> {
    await this.loadIndex();
    const mark = this.manifest.loops[name];
    if (!this.enabled || !mark) return null;
    let p = this.loops.get(name);
    if (p) this.loops.delete(name); // hinten anhängen: zuletzt gebraucht
    else p = this.load(name).then((buffer) => {
      if (!buffer) { this.loops.delete(name); return null; }
      // Der Anfang wiederholt sich hinter dem Ende, deshalb passt jede Stelle im Vorlauf.
      const start = mark[0] / 2;
      return { buffer, start, end: Math.min(buffer.duration, start + mark[1]) };
    });
    this.loops.set(name, p);
    for (const old of this.loops.keys()) { if (this.loops.size <= KEEP_LOOPS) break; this.loops.delete(old); }
    return p;
  }
}
