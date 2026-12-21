/**
 * Spielweite Sprache (Deutsch / Englisch).
 * - Deutsch ist die Quellsprache: Code und Skript enthalten deutsche Texte.
 * - `tr('deutscher Text')` liefert bei Englisch die Übersetzung aus src/i18n/en.ts, sonst den Text selbst.
 *   Fehlt eine Übersetzung, bleibt der deutsche Text stehen (Test tests/i18n.test.ts listet solche Lücken im Code).
 * - Die Sprache wird beim Start aus den gespeicherten Einstellungen gelesen (src/i18n/boot.ts) und ändert sich
 *   danach nur über das Einstellungsmenü; Welt und Schilder werden beim Start in dieser Sprache gebaut.
 */
import { EN } from './en';
import storyEn from '../../docs/story-lines.en.json';

export type Lang = 'de' | 'en';

let current: Lang = 'de';

export function getLang(): Lang { return current; }
export function setGameLang(l: Lang): void { current = l === 'en' ? 'en' : 'de'; }

/** Platzhalter {name} ersetzen. */
function fillVars(s: string, vars?: Record<string, string | number>): string {
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s;
}

/** Übersetzt einen deutschen Text. Gleiche Schlüssel wie im Quelltext, auch mit {platzhalter}. */
export function tr(de: string, vars?: Record<string, string | number>): string {
  const out = current === 'en' ? (EN[de] ?? de) : de;
  return fillVars(out, vars);
}

/** Wie tr, aber ohne Rückfall: undefined, wenn es keine englische Fassung gibt. */
export function hasTranslation(de: string): boolean { return de in EN; }

const STORY_EN = (storyEn as { lines: Record<string, string> }).lines;

/** Story-Zeile (Skript-ID) in der aktuellen Sprache. Fehlt die englische Fassung, bleibt der deutsche Text. */
export function storyText(id: string, de: string): string {
  return current === 'en' ? (STORY_EN[id] ?? de) : de;
}
export function hasStoryTranslation(id: string): boolean { return id in STORY_EN; }
