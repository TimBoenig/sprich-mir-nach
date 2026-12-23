import { describe, expect, it } from 'vitest';
import { NOTE_AFTER } from '../src/story/extras/clues';
import { FUNDE } from '../src/story/extras/mappe';
import { PHASE_ORDER } from '../src/story/extras/order';
import { recapFor, whoFor, ZWECK, zweckFor } from '../src/story/extras/recap';
import { hasLine, line } from '../src/story/lines';

describe('Fassung 9: Warum du hier bist', () => {
  it('führt M. S. vom Formular bis zur Karteikarte auf Margit Sander', () => {
    for (const id of ['A0_FORM_08', 'FUND_01_D', 'FUND_01_N', 'A2_KUE_11', 'FUND_M1_N', 'WER_MARGIT', 'A4_ZEU_W9']) expect(line(id).text, id).toContain('M. S.');
    expect(line('A2_KUE_11').text).toContain('Margit Sander');
    expect(line('A4_ARC_09').text).toContain('Empfohlen von: 0416');
    expect(line('FUND_23_D').text).toContain('Sander, Margit');
  });
  it('verrät vor der Teeküche nicht, wer M. S. ist', () => {
    const vorher = PHASE_ORDER.slice(0, PHASE_ORDER.indexOf('act2.kitchen') + 1).flatMap((p) => [...recapFor(p), ...whoFor(p)]);
    for (const id of vorher) expect(line(id).text, id).not.toMatch(/M\. S\.|Margit/);
  });
});

describe('Fassung 9: Wohin und wozu', () => {
  it('nennt in jedem Abschnitt genau einen Zweck, und nur mit vorhandenem Text', () => {
    for (const p of PHASE_ORDER) expect(hasLine(zweckFor(p) ?? ''), p).toBe(true);
    expect(zweckFor('act1.tea')).toBe('ZWECK_1');
    expect(zweckFor('act3.boiler')).toBe('ZWECK_3');
    expect(zweckFor('act4.door')).toBe(ZWECK[ZWECK.length - 1][1]);
  });
  it('sagt erst ab Akt 3, dass Morgenroth Junas Vater ist', () => {
    expect(whoFor('act3.tv')).not.toContain('WER_VATER');
    expect(whoFor('act3.lures')).toContain('WER_VATER');
    expect(line('WER_MORGENROTH').text).not.toContain('Vater');
  });
  it('hat zu den neuen Fundstücken und Zeilen alle Texte', () => {
    for (const f of ['22', '23'] as const) { expect(FUNDE).toContain(f); for (const x of 'TDN') expect(hasLine(`FUND_${f}_${x}`)).toBe(true); }
    for (const z of ['A3_ZIE_01', 'A3_PLN_05']) expect(hasLine(`NOTIZ_${NOTE_AFTER[z]}`), z).toBe(true);
  });
});
