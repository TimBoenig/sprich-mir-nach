/**
 * Fundstücke (Akten, Fotos, Margits Diktiergeräte) und die Notizen der Mappe.
 * Läuft neben den Abschnitten her: Je nach Abschnitt sind Fundstücke sichtbar und bedienbar. Die Abschnitte selbst
 * müssen davon nichts wissen. Notizen entstehen, sobald die Zeile gesprochen wurde, die den Sachverhalt erklärt.
 */
import type { GameContext } from '@core';
import { Script } from '../script';
import { hasLine } from '../lines';
import { createMappe, type Mappe } from './mappe';
import { phaseIndex } from './order';
import { T } from './text';

interface Clue {
  id: string;
  /** Name in der Welt (src/world/game/names.ts). */
  obj: string;
  kind: 'doc' | 'tape';
  /** Erster Abschnitt, in dem es da ist. */
  from: string;
  /** Letzter Abschnitt (einschließlich). */
  until?: string;
  /** Zeile des Bands. */
  line?: string;
  /** Junas Satz nach dem Band. */
  after?: string;
  /** Requisite, die vor `from` unsichtbar ist (liegt in einem Raum, den man schon in Akt 1 betritt). */
  hideProp?: string;
  /** Die Bedienung führt ein Abschnitt selbst (Margits erste Notiz in der Teeküche). */
  scripted?: boolean;
}

export const CLUES: Clue[] = [
  { id: '01', obj: 'fund.einladung', kind: 'doc', from: 'act1.reception' },
  { id: '02', obj: 'fund.zeitschrift', kind: 'doc', from: 'act1.waiting', until: 'act1.mirror' },
  { id: '03', obj: 'fund.foto', kind: 'doc', from: 'act1.waiting' },
  { id: '20', obj: 'fund.plan1', kind: 'doc', from: 'act1.booth' },
  { id: '05', obj: 'fund.zeitung', kind: 'doc', from: 'act2.backhouse' },
  { id: '06', obj: 'fund.hausordnung', kind: 'doc', from: 'act2.backhouse' },
  { id: '07', obj: 'fund.akte0416', kind: 'doc', from: 'act2.control', hideProp: 'fund_akte_0416' },
  { id: '13', obj: 'fund.kontaktbogen', kind: 'doc', from: 'act2.blind1', hideProp: 'fund_kontaktbogen' },
  { id: '09', obj: 'fund.schnittplan', kind: 'doc', from: 'act3.cutting' },
  { id: '10', obj: 'fund.tagebuch', kind: 'doc', from: 'act4.room' },
  // Fassung 3
  { id: '14', obj: 'foley.script', kind: 'doc', from: 'act2.foley' },
  { id: '15', obj: 'mask.book', kind: 'doc', from: 'act3.mask' },
  { id: '16', obj: 'show.program', kind: 'doc', from: 'act3.slides' },
  { id: '17', obj: 'dorm.file', kind: 'doc', from: 'act3.dorm' },
  { id: 'M1', obj: 'fund.m1', kind: 'tape', from: 'act2.blind1', hideProp: 'fund_m1', scripted: true },
  { id: 'M2', obj: 'fund.m2', kind: 'tape', line: 'M416_2', from: 'act2.phone', hideProp: 'fund_m2' },
  { id: 'M3', obj: 'fund.m3', kind: 'tape', line: 'M416_3', from: 'act2.blind1', hideProp: 'fund_m3' },
  { id: 'M4', obj: 'fund.m4', kind: 'tape', line: 'M416_4', from: 'act3.cutting' },
  { id: 'M5', obj: 'fund.m5', kind: 'tape', line: 'M416_5', from: 'act4.stairs' },
  { id: 'M6', obj: 'fund.m6', kind: 'tape', line: 'M416_6', after: 'M416_6J', from: 'act4.archive' },
];

/** Fotos auf den Fundstücken (Verweise aus world/build/bilder.ts): am Aufnahmetag, danach. */
const DOC_BILD: Record<string, [string, string?]> = {
  '01': ['haus', 'haus_2'], '02': ['titel'], '03': ['kinderfunk', 'kinderfunk_2'], '05': ['juna'], '07': ['stimmen:8'], '13': ['kontaktbogen'],
  '10': ['kinder:5'], '15': ['stimmen_leer:8'], '16': ['sonni'], '17': ['doppelt'],
};
const docBild = (id: string, nacht: boolean): string | undefined => { const b = DOC_BILD[id]; return b && (nacht ? b[1] ?? b[0] : b[0]); };

/** Nach welcher gesprochenen Zeile welche Notiz in die Mappe kommt. */
export const NOTE_AFTER: Record<string, string> = {
  A1_FILM_07: 'FILM', A2_BLI_02: 'KIPP', A2_BLI_03: 'AUGEN', A2_HIN_03: 'NACHHALL', A2_HIN_07: 'ZAHL', A2_HIN_09: 'SUMMEN',
  A2_ROH_05: 'BLINZELN', A2_SON_02: 'LAMPE', A2_KAB_05: 'JUNA', A2_KAB_06: 'KABINE', A2_KUE_08: 'ROHLING', A2_ZWI_07: 'ABGLEICH',
  A3_TV_08: 'PLAN', A3_LOC_06: 'STIMME', A3_FAL_09: 'NAME', A3_BLG_09: 'BLIND', A3_STR_08: 'STROM', A3_HIN_04: 'KOPIE',
  A4_TRE_05: 'FALSCH', A4_ARC_07: 'ARCHIV', A4_JUN_03: 'SAETZE', A4_JUN_06: 'TUER',
  A2_FOL_12: 'TAUB', A2_DUN_13: 'FOTO', A3_ANR_02: 'ANRUF', A3_ANR_H1B: 'HELGA', A4_ERA_03: 'HAND', A3_MAS_06: 'MASKE', A3_SCL_13: 'DAVOR', A4_MOR_15: 'MENSCH', A4_MAR_07: 'ZURUECK',
  // Fassung 4
  A1_FUER_02: 'FUER', A3_BLK_02: 'BLASS', A4_KOP_04: 'BAND', A4_KOP_06: '0418', A4_PLA_10: 'PLATZ',
  // Fassung 5
  A3_ZIE_01: 'ZIEL', A3_PLN_05: 'VATER',
  A3_DIA_10: 'DIA', A3_PLN_02: 'VERRAT', A4_PLN_04: 'ABWEICHEN', A3_UMK_06: 'UMKEHR', A4_HAL_09: 'HALL',
};

declare module '@core/types' {
  interface Services { mappe: Mappe }
}

export function installClues(ctx: GameContext): Mappe {
  const mappe = createMappe(ctx, (id) => docBild(id, ctx.director.act !== 'act1'));
  ctx.services.provide('mappe', mappe);
  let offs: (() => void)[] = [];
  let busy = false;

  const use = async (c: Clue): Promise<void> => {
    const cur = ctx.director.current;
    if (busy || !cur) return;
    busy = true;
    const s = new Script(ctx, cur);
    try {
      const first = !mappe.hasFund(c.id);
      if (c.kind === 'doc') await mappe.showDoc(T(`FUND_${c.id}_T`), T(`FUND_${c.id}_D`), docBild(c.id, ctx.director.act !== 'act1'));
      else if (c.line) { s.cue('sfx:tape_play'); await s.say(c.line); }
      s.check();
      if (first) {
        const j = `FUND_${c.id}_${ctx.director.act === 'act1' ? 'J1' : 'J2'}`;
        if (hasLine(j)) await s.say(j);
        if (c.after) await s.say(c.after);
        mappe.fund(c.id);
      }
    } catch { /* Abschnitt verlassen */ } finally { busy = false; }
  };

  // Solange Gesicht oder Stimme gefragt sind, liegt kein Fundstück im Weg: Ein Band würde ins Mikro reden.
  let tested = false;
  ctx.bus.on('story:goal', (g) => { tested = !g.clear && !!g.sense; });
  // Am Empfang liegt eins neben dem klingelnden Telefon.
  let calls = false;
  ctx.bus.on('story:cue', ({ id }) => { if (/^situation\.(on|off):vermittlung$/.test(id)) calls = id.includes('.on:'); });
  ctx.bus.on('phase:change', () => { tested = false; calls = false; });

  const apply = (phase: string): void => {
    for (const o of offs) o();
    offs = [];
    const idx = phaseIndex(phase);
    const world = ctx.services.get('world');
    for (const c of CLUES) {
      const from = phaseIndex(c.from), until = c.until ? phaseIndex(c.until) : Infinity;
      const there = idx >= from && idx <= until;
      if (c.hideProp) ctx.bus.emit('story:cue', { id: `prop.show:${c.hideProp}`, data: { on: idx < 0 ? false : there } });
      if (!there || c.scripted || idx < 0) continue;
      const obj = world.getObject?.(c.obj);
      if (!obj) continue;
      offs.push(ctx.interaction.add({
        id: `fund:${c.id}`, range: 2.4,
        get object() { return world.getObject?.(c.obj) ?? obj; }, // Raumvarianten bauen Requisiten neu
        prompt: T(c.kind === 'doc' ? 'MAPPE_10' : 'MAPPE_11'),
        enabled: () => !busy && !tested && !calls && !ctx.player.movementLocked && !mappe.isOpen,
        onInteract: () => { void use(c); },
      }));
    }
  };

  ctx.bus.on('phase:change', ({ to }) => {
    const id = String(to ?? '');
    // Die Welt stellt ihren Zustand im selben Ereignis her; danach erst Sichtbarkeit und Bedienung setzen.
    void ctx.timers.wait(0.05).then(() => { if (ctx.director.current === id) apply(id); });
  });

  ctx.bus.on('story:line' as never, ((e: { id: string; seconds: number }) => {
    const n = NOTE_AFTER[e.id];
    // In Spielzeit: In der Pause wartet die Notiz mit, und im Hauptmenü taucht keine mehr auf.
    if (n) ctx.timers.after(Math.max(0.5, e.seconds) + 0.3, () => { mappe.note(n); });
    const band = /^BAND_(\d)$/.exec(e.id);
    if (band) ctx.timers.after(Math.max(2, e.seconds), () => { mappe.fund(`B${band[1]}`); });
  }) as never);

  return mappe;
}
