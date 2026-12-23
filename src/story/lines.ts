/** Story text lines (docs/story-lines.json, generated from docs/story-skript.md, never edit by hand). */
import data from '../../docs/story-lines.json';
import { storyText, tr } from '../i18n/lang';

export type Speaker = 'JUNA' | 'UI' | 'SCHILD' | 'NACHHALL' | 'HAUS' | 'ANDENKEN' | 'DU_CLIP' | 'FALSCHE_JUNA' | 'MORGENROTH' | 'RADIO' | 'FILM' | 'VORGAENGER';

export interface Line {
  id: string;
  speaker: Speaker;
  text: string;
  section: string;
  direction?: string;
  hum?: boolean;
  clip?: string;
  streamOnly?: boolean;
}

const LINES = new Map<string, Line>();
for (const l of (data as { lines: Line[] }).lines) LINES.set(l.id, { ...l, text: storyText(l.id, l.text) });

export function line(id: string): Line {
  const l = LINES.get(id);
  if (!l) {
    console.warn(`[story] unknown line ${id}`);
    return { id, speaker: 'UI', text: `[${id}]`, section: '' };
  }
  return l;
}

export function hasLine(id: string): boolean { return LINES.has(id); }

/** Replace {n}, {prozent} and friends. */
export function fill(text: string, vars: Record<string, string | number> = {}): string {
  return text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}

/** What the subtitle shows as speaker. The false Juna must look exactly like Juna. */
export const SPEAKER_LABEL: Record<Speaker, string | undefined> = {
  JUNA: 'Juna', FALSCHE_JUNA: 'Juna', NACHHALL: tr('Nachhall'), HAUS: tr('Durchsage'), ANDENKEN: tr('Deine Kopie'),
  DU_CLIP: tr('Du'), MORGENROTH: 'Dr. Morgenroth', RADIO: 'Radio', UI: undefined, SCHILD: undefined,
  FILM: tr('Werbefilm'), VORGAENGER: 'Margit (0416)',
};

/** Rough spoken duration in seconds. Nachhall syllables (a / b) are slower. */
export function speakSeconds(l: Line): number {
  const words = l.text.split(/\s+/).filter(Boolean).length;
  const slashes = (l.text.match(/\//g) ?? []).length;
  return Math.max(1.4, words * 0.36 + slashes * 0.25 + 0.4);
}
