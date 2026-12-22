/**
 * Untertitel lesbar machen (ohne DOM, getestet in tests/captions.test.ts):
 * lange Zeilen in Seiten teilen und jeder Seite genug Lesezeit geben.
 */

/** Höchstens so viele Zeichen je Seite (etwa zwei Zeilen), je nach Schriftgröße (1 = normal). */
export const pageChars = (scale: number): number => Math.round(Math.min(125, Math.max(76, 120 - (scale - 1) * 45)));
/** Angenehmes Lesetempo in Zeichen pro Sekunde. */
const READ_CPS = 16;

/**
 * Teilt hinter jedem Treffer und lässt die Leerzeichen weg. Ersetzt /(?<=…)\s+/: Safari vor 16.4 kennt kein
 * Zurückschauen in Suchmustern und verweigert dann das ganze Spiel (Syntaxfehler beim Laden).
 */
export function splitAfter(text: string, ends: RegExp): string[] {
  const out: string[] = [];
  let from = 0;
  for (const m of text.matchAll(ends)) {
    const to = m.index + m[0].length;
    out.push(text.slice(from, to).trimEnd());
    from = to;
  }
  out.push(text.slice(from));
  return out;
}

/** Teilt an Satzenden, sonst an Kommas, sonst an Wortgrenzen. Kein Zeichen geht verloren. */
export function paginate(text: string, max: number): string[] {
  const clean = text.trim();
  if (clean.length <= max) return [clean];
  const pages: string[] = [];
  let cur = '';
  const push = () => { if (cur) pages.push(cur); cur = ''; };
  for (const sentence of splitAfter(clean, /[.!?…:]["“”’»]?\s+/g)) {
    if (cur && cur.length + 1 + sentence.length > max) push();
    if (sentence.length <= max) { cur = cur ? `${cur} ${sentence}` : sentence; continue; }
    for (const part of splitLong(sentence, max)) {
      if (cur && cur.length + 1 + part.length > max) push();
      cur = cur ? `${cur} ${part}` : part;
    }
  }
  push();
  return pages;
}

/** Ein Satz, der allein zu lang ist: möglichst gleich lange Teile, am liebsten nach einem Komma. */
function splitLong(s: string, max: number): string[] {
  const out: string[] = [];
  let rest = s;
  while (rest.length > max) {
    const parts = Math.ceil(rest.length / max);
    const ideal = rest.length / parts;
    let best = -1, bestCost = Infinity;
    for (let i = 1; i <= Math.min(max, rest.length - 1); i++) {
      if (rest[i] !== ' ') continue;
      const cost = Math.abs(i - ideal) - (/[,;–]/.test(rest[i - 1]) ? max * 0.25 : 0);
      if (cost < bestCost) { bestCost = cost; best = i; }
    }
    if (best < 0) best = max;
    out.push(rest.slice(0, best).trim());
    rest = rest.slice(best).trim();
  }
  if (rest) out.push(rest);
  return out;
}

export function readSeconds(text: string): number { return 1 + text.length / READ_CPS; }

/** Einblendungen unten rechts: kurze bleiben knapp, ganze Sätze lang genug zum Lesen. */
export function noticeSeconds(text: string): number { return Math.min(9, Math.max(1.8, 1.2 + text.length / READ_CPS)); }

/**
 * Dauer jeder Seite. Die Seiten wechseln im Tempo der Stimme (`spoken` s für alles), überzählige Zeit
 * (`total` − `spoken`) bekommt die letzte Seite, damit der Text der Stimme nie hinterherläuft.
 */
export function pageSeconds(pages: string[], spoken: number, total: number): number[] {
  const chars = pages.reduce((n, p) => n + p.length, 0) || 1;
  const out = pages.map((p) => (p.length / chars) * spoken);
  out[out.length - 1] += Math.max(0, total - spoken);
  return out;
}
