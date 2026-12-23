/**
 * Lichtregie für gruselige Momente, reine Rechnung ohne three.js (tests/grusellicht.test.ts). Doku: docs/grusellicht.md.
 *
 * Jeder Moment ist eine Kurve aus Stützstellen [Sekunde, Taschenlampe, Hauslicht, Zucken]:
 * Taschenlampe und Hauslicht sind Anteile (1 normal), Zucken ist die tote Deckenlampe hinter der Figur (0 aus, 1 hell).
 * Zwischen zwei Stützstellen gilt der frühere Wert, so entstehen harte Aussetzer; nur die letzte Strecke blendet weich zurück.
 * Lichtempfindlichkeit: Auch ohne die Einstellung geht nie mehr als dreimal je Sekunde etwas an (Test).
 */
import type { Stufe } from '../horror/bogen';

export type Moment = 'auftritt' | 'schlag' | 'stich' | 'loch' | 'zeichen' | 'wackler';
type Punkt = readonly [t: number, fackel: number, haus: number, zucken: number];

export const MOMENTE: Record<Moment, readonly Punkt[]> = {
  // Jemand steht im Licht: Die Lampe gibt nach, hinter ihm springt die Deckenlampe an. Drei Umrisse, dann ist man mit ihm im Halbdunkel.
  auftritt: [
    [0, 0.5, 0.4, 0], [0.14, 0.08, 0.1, 0.9], [0.32, 0.08, 0.1, 0], [0.62, 0.42, 0.3, 0], [0.8, 0.05, 0.1, 1], [1.0, 0.05, 0.1, 0],
    [1.3, 0.4, 0.3, 0], [1.75, 0.12, 0.1, 0.7], [2.15, 0.45, 0.35, 0], [3.6, 0.45, 0.35, 0], [5.6, 1, 1, 0],
  ],
  // Nach dem vollen Schlag ist es kurz ganz dunkel, dann fängt sich die Lampe mühsam
  schlag: [[0, 1, 1, 0], [0.2, 0, 0, 0], [0.55, 0.5, 0.4, 0], [0.7, 0.05, 0.1, 0], [1.15, 0.6, 0.5, 0], [1.3, 0.2, 0.3, 0], [1.5, 0.6, 0.6, 0], [3.2, 1, 1, 0]],
  stich: [[0, 0.25, 0.3, 0], [0.16, 0.8, 0.8, 0], [0.5, 0.4, 0.5, 0], [0.62, 0.75, 0.75, 0], [1.8, 1, 1, 0]],
  // Kein Flackern: Das Licht sackt weg wie der Raumton
  loch: [[0, 0.4, 0.4, 0], [2.2, 0.4, 0.4, 0], [5, 1, 1, 0]],
  // Klopfen, Schritte, Kratzen: Die Lampe zögert einmal
  zeichen: [[0, 0.45, 0.6, 0], [0.12, 0.85, 0.9, 0], [0.5, 0.6, 0.7, 0], [0.62, 0.85, 0.9, 0], [1.6, 1, 1, 0]],
  // Wackelkontakt ohne Anlass
  wackler: [[0, 0.55, 1, 0], [0.09, 1, 1, 0], [0.6, 0.35, 0.7, 0], [0.72, 1, 1, 0], [0.8, 1, 1, 0]],
};

/** Grundlicht je Stufe des Spannungsbogens: so hell ist die Lampe, so wenig zeigt sie von Figuren, so oft wackelt sie (Sekunden, 0 nie). */
export const GRUND: Record<Stufe, { fackel: number; scheu: number; wackeln: number }> = {
  ruhe: { fackel: 1, scheu: 0.45, wackeln: 0 },
  erholung: { fackel: 0.92, scheu: 0.7, wackeln: 0 },
  aufbau: { fackel: 0.82, scheu: 1, wackeln: 45 },
  spitze: { fackel: 0.78, scheu: 1, wackeln: 0 },
};

/** Vorrang: Ein stärkerer Moment löst einen schwächeren ab, nie umgekehrt. */
const RANG: Record<Moment, number> = { wackler: 0, zeichen: 1, stich: 2, loch: 2, auftritt: 3, schlag: 4 };
/** Solange der Spieler in einer Situation etwas leisten muss, darf ihm höchstens ein verdienter Schreck das Licht nehmen. */
const IN_SITUATION = new Set<Moment>(['schlag', 'stich', 'loch']);

export interface Licht { fackel: number; haus: number; zucken: number; scheu: number }
export interface Lage {
  /** Es ist Nacht im Haus, der Raum ist nicht sicher. Sonst bleibt alles normal hell. */
  aktiv: boolean;
  stufe: Stufe;
  /** Eine Situation der Horror-Schicht läuft. */
  situation: boolean;
  /** Der Raum ist schon von sich aus fast schwarz (world/game/finster.ts): Dort bleibt die Lampe kräftig, sonst findet man nichts mehr. */
  finster?: boolean;
  /** Flackern und Blitze reduzieren. */
  ruhig: boolean;
}

/** Ohne Flackern braucht auch der kürzeste Moment Zeit, sonst wäre das Absinken selbst ein Flackern. */
export const dauer = (m: Moment, ruhig = false): number => Math.max(ruhig && m !== 'wackler' ? 2.4 : 0, MOMENTE[m][MOMENTE[m].length - 1][0]);

/** Wert der Kurve zur Zeit t. Mit `ruhig` ein einziges weiches Absinken, ohne Aussetzer und ohne zuckende Lampe. */
export function kurve(m: Moment, t: number, ruhig: boolean): { fackel: number; haus: number; zucken: number } {
  const k = MOMENTE[m], ende = dauer(m, ruhig);
  if (t >= ende) return { fackel: 1, haus: 1, zucken: 0 };
  if (ruhig) {
    if (m === 'wackler') return { fackel: 1, haus: 1, zucken: 0 };
    const w = Math.sin(Math.PI * (t / ende)) ** 2 * 0.45;
    return { fackel: 1 - w, haus: 1 - w, zucken: 0 };
  }
  let i = 0;
  while (i < k.length - 2 && t >= k[i + 1][0]) i++;
  const a = k[i];
  if (i < k.length - 2) return { fackel: a[1], haus: a[2], zucken: a[3] };
  const b = k[i + 1], u = (t - a[0]) / (b[0] - a[0]), s = u * u * (3 - 2 * u);
  return { fackel: a[1] + (b[1] - a[1]) * s, haus: a[2] + (b[2] - a[2]) * s, zucken: 0 };
}

export class Lichtregie {
  readonly licht: Licht = { fackel: 1, haus: 1, zucken: 0, scheu: 0 };
  laufend: Moment | null = null;
  private t = 0;
  private grund = 1;
  private bisWackler = 20;

  constructor(private readonly zufall: () => number = Math.random) {}

  /** Löst einen Moment aus. false, wenn gerade etwas Stärkeres läuft oder die Lage es verbietet. */
  start(m: Moment, lage: Lage): boolean {
    if (!lage.aktiv || (lage.situation && !IN_SITUATION.has(m))) return false;
    if (this.laufend && RANG[this.laufend] > RANG[m]) return false;
    this.laufend = m;
    this.t = 0;
    return true;
  }

  stop(): void { this.laufend = null; }

  update(dt: number, lage: Lage): Licht {
    const l = this.licht, g = GRUND[lage.stufe];
    const ziel = lage.aktiv ? Math.max(g.fackel, lage.finster ? 0.95 : lage.situation ? 0.85 : 0) : 1;
    const k = 1 - Math.exp(-dt * 0.8);
    this.grund += (ziel - this.grund) * k;
    l.scheu += ((lage.aktiv ? g.scheu : 0) - l.scheu) * (1 - Math.exp(-dt * 2));
    if (!lage.aktiv) this.laufend = null;
    if (lage.aktiv && g.wackeln && !lage.situation && !this.laufend && (this.bisWackler -= dt) <= 0) {
      this.bisWackler = g.wackeln * (0.6 + this.zufall() * 0.8);
      this.start('wackler', lage);
    }
    let m = { fackel: 1, haus: 1, zucken: 0 };
    if (this.laufend) {
      m = kurve(this.laufend, this.t, lage.ruhig);
      if ((this.t += dt) >= dauer(this.laufend, lage.ruhig)) this.laufend = null;
    }
    l.fackel = this.grund * m.fackel;
    l.haus = m.haus;
    l.zucken = m.zucken;
    return l;
  }
}

/**
 * Die Deckenlampe, vor der die Figur zum Umriss wird: am liebsten hinter ihr, höchstens knapp davor, nie weit daneben.
 * -1, wenn keine passt; dann gibt nur die Taschenlampe nach.
 */
export function lampeHinter(auge: { x: number; z: number }, figur: { x: number; z: number }, lampen: readonly { x: number; z: number }[]): number {
  const dx = figur.x - auge.x, dz = figur.z - auge.z, d = Math.hypot(dx, dz) || 1;
  let best = -1, wert = Infinity;
  lampen.forEach((l, i) => {
    const vor = ((l.x - figur.x) * dx + (l.z - figur.z) * dz) / d, quer = Math.abs((l.x - figur.x) * dz - (l.z - figur.z) * dx) / d;
    if (vor < -0.3 || vor > 6 || quer > 3) return;
    const w = Math.abs(vor - 1.4) + quer * 0.8;
    if (w < wert) { wert = w; best = i; }
  });
  return best;
}
