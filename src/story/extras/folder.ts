/**
 * Fassung 4: Die Mappe lügt. Während der Spieler im Schneideraum festsitzt, kommen drei Notizen dazu, die er nicht geschrieben hat.
 * In Stimmkabine 2 merkt Juna es, und er streicht, was nicht stimmen kann. Falsch gestrichene Notizen sind weg, stehen gebliebene
 * Lügen bleiben und können ihn später etwas kosten. In Akt 4 kommt noch eine dazu (F4), ohne dass jemand warnt.
 * Dazu die Regel für das blasse Andenken, das ab hier frei herumläuft (src/dread, „pale“).
 */
import type { Script } from '../script';
import { shuffle } from './util';

export const FORGED = ['F1', 'F2', 'F3'] as const;
export const REAL = ['SUMMEN', 'BLINZELN', 'LAMPE', 'AUGEN'] as const;

export function forgeNotes(s: Script): void {
  if (s.ctx.flags.get('mappe_geprueft')) return;
  for (const id of FORGED) s.ctx.services.tryGet('mappe')?.forge(id);
}

/** true, wenn das Blatt gerade geprüft wurde (sonst war es schon erledigt). */
export async function auditFolder(s: Script): Promise<boolean> {
  const { ctx } = s;
  const mappe = ctx.services.tryGet('mappe');
  if (ctx.flags.get('mappe_geprueft') || !mappe) return false;
  forgeNotes(s);
  await s.sayAll('A3_MAP_01', 'A3_MAP_02');
  const struck = await mappe.audit(shuffle([...FORGED, ...REAL]), FORGED.length);
  s.check();
  for (const id of struck) mappe.strike(id);
  const lost = struck.filter((id) => (REAL as readonly string[]).includes(id)).length;
  // In der Kabine steht die Vollständigkeit still, für dieses Blatt zählt sie.
  const frozen = ctx.completeness.frozen;
  ctx.completeness.frozen = false;
  if (lost) ctx.completeness.give('give.notes', lost * 4); else ctx.completeness.erase(4);
  ctx.completeness.frozen = frozen;
  ctx.flags.set('mappe_geprueft', true);
  await s.say(lost ? 'A3_MAP_04' : 'A3_MAP_03');
  return true;
}
