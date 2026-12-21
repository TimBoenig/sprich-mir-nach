/**
 * „Heutiger Ablauf“: der Tagesplan des Aufnahmetags (Akt 1). Erledigtes wird abgehakt.
 * Ab Akt 2 bleibt nur noch ein Punkt übrig, den das Haus bei Schocks verfälscht (UI: taskCorrupt).
 */
import type { HudTask } from '../ui/types';
import { tr } from '../i18n/lang';

const DAY: { id: string; text: string; phase: string }[] = [
  { id: 'ank', text: tr('Ankommen'), phase: 'act1.start' },
  { id: 'emp', text: tr('Empfang: Name und Lächelfoto'), phase: 'act1.reception' },
  { id: 'war', text: tr('Wartezimmer'), phase: 'act1.waiting' },
  { id: 'sti', text: tr('Stimmkabine: Sprachaufnahme'), phase: 'act1.booth' },
  { id: 'lic', text: tr('Lichtstudio: Gesichtsaufnahme'), phase: 'act1.light' },
  { id: 'tee', text: tr('Teepause'), phase: 'act1.tea' },
  { id: 'abg', text: tr('Abgleich'), phase: 'act1.mirror' },
];

export function agendaFor(phase: string): HudTask[] {
  if (phase.startsWith('act1.')) {
    const i = DAY.findIndex((d) => d.phase === phase);
    // Kurz halten: zuletzt erledigt, jetzt, als Nächstes, Feierabend.
    const all: HudTask[] = [
      ...DAY.map((d, k): HudTask => ({ id: d.id, textKey: d.text, state: k < i ? 'done' : 'open' })),
      { id: 'fei', textKey: tr('Feierabend'), state: 'open' },
    ];
    const keep = new Set([i - 1, i, i + 1, all.length - 1]);
    return all.filter((_, k) => keep.has(k));
  }
  if (phase.startsWith('act2.') || phase.startsWith('act3.') || phase.startsWith('act4.')) {
    return [{ id: 'abg', textKey: tr('Abgleich'), state: 'done' }, { id: 'fei', textKey: tr('Feierabend'), state: 'open' }];
  }
  return [];
}
