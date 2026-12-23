/**
 * Technik-Bericht: Bildrate je Abschnitt, Hänger, Grafikkarte und Fehler als Text, den der Spieler mit einem Klick kopiert.
 * Nichts davon verlässt das Gerät von selbst. Keine Namen, keine Gerätenamen, nichts aus Kamera oder Mikro.
 * Die Zahlen bleiben über das Neuladen hinweg in localStorage, solange Fassung und Grafikkarte dieselben sind.
 */
const KEY = 'horrorgame.technik.v1';
const MAX_STALLS = 12, MAX_NOTES = 12;
/** Ab hier merkt man ein einzelnes Bild als Hänger. */
const STALL_MS = 200;
/** Obere Grenzen der Zählfächer in Millisekunden, fein genug für „1 % der Bilder langsamer als“. */
const EDGES = [5, 7, 8.5, 10, 12, 14, 15.5, 17.5, 20, 23, 26, 30, 34, 40, 50, 67, 100, 200, 500, Infinity];

interface Stat {
  /** Bilder und Zeit (ms) insgesamt, davon Rechenzeit des Spiels. */
  n: number; ms: number; cpu: number;
  bins: number[];
  /** Längstes Bild. */
  max: number;
}
interface Saved { key: string; phases: Record<string, Stat>; stalls: string[]; notes: string[] }

/** Unter diesem Tempo (Bilder je Sekunde) liegt das langsamste Hundertstel. */
export function lowFps(s: Pick<Stat, 'n' | 'bins'>): number {
  let left = s.n * 0.01;
  for (let i = s.bins.length - 1; i >= 0; i--) {
    left -= s.bins[i];
    if (left < 0 || i === 0) return 1000 / (i === 0 ? EDGES[0] : EDGES[i - 1]);
  }
  return 0;
}

export class TechReport {
  private data: Saved;
  private skip = 2;

  /** `key`: Fassung und Grafikkarte. Ändert sich eines, fängt die Messung neu an. */
  constructor(key: string, private store: () => Storage = () => localStorage) {
    this.data = { key, phases: {}, stalls: [], notes: [] };
    try {
      const old = JSON.parse(store().getItem(KEY) ?? 'null') as Saved | null;
      if (old?.key === key && old.phases && Object.values(old.phases).every((p) => p.bins?.length === EDGES.length)) this.data = { ...this.data, ...old };
    } catch { /* gesperrt oder beschädigt: neu anfangen */ }
  }

  /** Das nächste Bild zählt nicht (Fenster war im Hintergrund, Pause). */
  gap(): void { this.skip = 2; }

  /** Ein gezeichnetes Bild: Abstand zum vorigen und Rechenzeit des Spiels, in Millisekunden. */
  frame(phase: string, ms: number, cpu: number, inPhase: number): void {
    if (this.skip > 0) { this.skip--; return; }
    const s = this.data.phases[phase] ??= { n: 0, ms: 0, cpu: 0, bins: EDGES.map(() => 0), max: 0 };
    s.n++; s.ms += ms; s.cpu += cpu;
    s.bins[EDGES.findIndex((e) => ms <= e)]++;
    s.max = Math.max(s.max, ms);
    if (ms < STALL_MS) return;
    this.data.stalls.push(`${phase} nach ${Math.round(inPhase)} s: ${Math.round(ms)} ms (Rechenzeit des Bildes ${Math.round(cpu)} ms)`);
    if (this.data.stalls.length > MAX_STALLS) this.data.stalls.shift();
  }

  note(text: string): void {
    this.data.notes.push(text);
    if (this.data.notes.length > MAX_NOTES) this.data.notes.shift();
  }

  save(): void { try { this.store().setItem(KEY, JSON.stringify(this.data)); } catch { /* voll oder gesperrt */ } }

  text(head: string[], errors: string[]): string {
    const all: Stat = { n: 0, ms: 0, cpu: 0, bins: EDGES.map(() => 0), max: 0 };
    const rows = Object.entries(this.data.phases).filter(([, s]) => s.n > 0);
    for (const [, s] of rows) { all.n += s.n; all.ms += s.ms; all.cpu += s.cpu; all.max = Math.max(all.max, s.max); s.bins.forEach((b, i) => { all.bins[i] += b; }); }
    const fps = (x: number): string => (x < 10 ? x.toFixed(1) : String(Math.round(x)));
    const line = (s: Stat): string => `${fps((s.n * 1000) / s.ms)} Bilder/s, langsamstes Prozent ${fps(lowFps(s))}, Rechenzeit ${(s.cpu / s.n).toFixed(1)} ms, längstes Bild ${Math.round(s.max)} ms`;
    const out = ['SPRICH MIR NACH · Technik-Bericht / tech report', ...head, ''];
    out.push(all.n ? `Gesamt (${Math.round(all.ms / 60000)} min): ${line(all)}` : 'Noch keine Bilder gemessen.');
    // Die langsamsten Abschnitte zuerst
    for (const [id, s] of rows.sort((a, b) => lowFps(a[1]) - lowFps(b[1]) || a[1].n / a[1].ms - b[1].n / b[1].ms)) out.push(`  ${id}: ${line(s)}`);
    const list = (title: string, items: string[]): void => { if (items.length) out.push('', title, ...items.map((x) => `  ${x}`)); };
    list('Hänger:', this.data.stalls);
    list('Hinweise:', this.data.notes);
    list('Fehler:', errors);
    return out.join('\n');
  }
}

/** Text in die Zwischenablage. Geht der neue Weg nicht (alter Browser, gesperrt), dann der alte. */
export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* alter Weg */ }
  const area = document.createElement('textarea'), before = document.activeElement as HTMLElement | null;
  area.value = text;
  area.style.cssText = 'position:fixed;left:-9999px;opacity:0';
  document.body.append(area);
  area.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { /* geht nicht */ }
  area.remove();
  before?.focus?.();
  return ok;
}

/** Name des gebauten Skripts, zum Beispiel index-Dg2iv8Ve: sagt, welche Fassung gespielt wurde. */
export function buildName(): string {
  if (typeof document === 'undefined') return '?';
  for (const s of document.querySelectorAll<HTMLScriptElement>('script[type=module][src]')) { const m = /([\w-]+)\.js/.exec(s.src); if (m) return m[1]; }
  return 'dev';
}
