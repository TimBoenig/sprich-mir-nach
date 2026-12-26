/**
 * Rollregale (Ende von act4.archive). Junas Zimmer liegt hinter fahrbaren Regalen. Zwischen ihnen ist immer nur ein Gang offen.
 *
 *  1. Das Handrad schiebt den ersten Gang auf. Darin stehen Gäste mit dem Gesicht zum Regal, wie abgelegt.
 *  2. In der Mitte des Gangs dreht jemand am Rad: Die Regale fahren zusammen, der Spieler muss rennen.
 *  3. Damit ist der zweite Gang offen, zurück nach Westen. An seinem Ende steht die Kopie am Rad und dreht. Der einzige Weg führt auf sie zu.
 *
 * Wer eingeklemmt wird, zahlt und ist sofort wieder frei. Nach dem zweiten Mal klemmt das Rad: Niemand hängt hier fest.
 * Wer in einen Gang zurückläuft, während er zufährt, steht danach womöglich auf der falschen Seite. Dann beginnt es beim ersten Gang neu,
 * und nach dem zweiten stehen beide Gänge halb offen.
 */
import * as THREE from 'three';
import { rulesFor } from '../../core/difficulty';
import { tr } from '../../i18n/lang';
import { ROLL } from '../../world/props/rollregale';
import type { Script } from '../script';
import { Buehne } from './buehne';
import { move, sfx, shock, situation } from './util';

const RAUM = 'archiv', RX = -15.8, RZ = -35.2, REGALE = 'shelves.racks';
/** Schmaler als der Spieler: hier klemmt er fest. */
export const ENG = 0.64;
/** Sekunden bis zum Festklemmen in Gang 1 und Gang 2, gemessen vom ersten Ruck. */
const FRIST = [3.7, 3.6] as const;
/** Hier (x im Raum) setzen sich die Regale in Bewegung. */
const AB = [8.9, 11.9] as const;
/** Westlich davon ist zwischen den festen Regalen offen, dort kann niemand klemmen. */
const WEST = ROLL.fest0 - 0.2;

/** Breite von Gang 1 (Süden) und Gang 2 (Norden) beim Stand p. */
export const breite = (gang: 0 | 1, p: number): number => ROLL.frei * (gang === 0 ? p : 1 - p);
/** Dauer der ganzen Fahrt, damit der Gang nach `frist` Sekunden zu eng wird. */
export const fahrzeit = (frist: number): number => frist / (1 - ENG / ROLL.frei);

/** Vor der Szene: erster Gang zu, Umweg vergittert. Gilt ab Beginn von act4.archive. */
export function regaleZu(s: Script): void { move(s, REGALE, 'roll', 0); move(s, REGALE, 'gitter', true, true); }
/** Danach: beide Gänge halb offen, Gitter oben. Der Rückweg ist frei. */
export function regaleAuf(s: Script): void { move(s, REGALE, 'roll', 0.5, 5); move(s, REGALE, 'gitter', false); }

export async function rollregale(s: Script): Promise<void> {
  const { ctx } = s, { player } = ctx, b = new Buehne(ctx), mercy = rulesFor(ctx.settings.difficulty).mercy;
  const x = (): number => player.position.x - RX, z = (): number => player.position.z - RZ;
  const stand = (): number => Number(s.obj(REGALE)?.userData.rollP ?? 0.5);
  /** Zwischen den Regalen, im Streifen des Gangs. */
  const drin = (gang: 0 | 1): boolean => {
    if (x() < WEST || x() > ROLL.x1 + 0.12) return false;
    const w = breite(gang, stand()) + 0.35;
    return gang === 0 ? z() < ROLL.sued && z() > ROLL.sued - w : z() > ROLL.nord && z() < ROLL.nord + w;
  };
  const rolle = (p: number, sekunden: number, rad: number): void => {
    move(s, REGALE, 'roll', p, sekunden);
    move(s, 'shelves.wheel', 'drehen', rad); move(s, 'shelves.wheel2', 'drehen', -rad);
    sfx(s, 'drag', new THREE.Vector3(RX + 9.5, -1.8, RZ + 3.8), 1.4); sfx(s, 'groan', 'shelves.wheel', 0.8);
  };
  /** Wieder im Süden, vor dem ersten Gang: Von dort führt nur er hinüber. */
  const zurueck = (): boolean => z() > ROLL.sued + ROLL.festTiefe || (x() < WEST && z() > ROLL.nord + ROLL.frei + 0.2);
  const stopp = (): void => { move(s, 'shelves.wheel', 'drehen', 0); move(s, 'shelves.wheel2', 'drehen', 0); };
  let geklemmt = 0;

  /**
   * Der Gang fährt zu, bis der Spieler heraus ist. Zurück kommt, ob er am richtigen Ende herauskam.
   * Beide Gänge teilen sich den Platz: Schließt der eine, öffnet der andere.
   */
  const zufahren = async (gang: 0 | 1, wer: () => void): Promise<boolean> => {
    const zu = gang === 0 ? 0 : 1, auf = 1 - zu;
    for (let n = 0; ; n++) {
      const dauer = fahrzeit(FRIST[gang] * mercy * (1 + n * 0.4));
      rolle(zu, dauer, gang === 0 ? -0.6 : 0.6);
      s.cue('sfx:riser');
      wer();
      ctx.player.shake(0.02, dauer * 0.6);
      await s.until(() => !drin(gang) || breite(gang, stand()) <= ENG, dauer + 1);
      if (!drin(gang)) return gang === 0 ? x() > ROLL.x1 : x() < WEST;
      // Festgeklemmt
      geklemmt++;
      player.movementLocked = true;
      move(s, REGALE, 'roll', stand());
      stopp();
      shock(s, 'regal_klemmt', 0.9);
      ctx.completeness.give('give.reached', 5);
      try { await s.wait(0.9); } finally { player.movementLocked = false; }
      rolle(auf, 0.9, 1.2);
      await s.wait(1);
      stopp();
      if (geklemmt >= 2) {
        // Das Rad klemmt: Der Gang bleibt offen, bis der Spieler durch ist.
        sfx(s, 'pipe_hit', 'shelves.wheel', 1);
        await s.until(() => !drin(gang));
        rolle(zu, 2.4, 0.5);
        return gang === 0 ? x() > ROLL.x1 : x() < WEST;
      }
      await s.wait(1.2);
    }
  };

  // Mit dem Gesicht zum Regal, wie eingeräumt
  const gaeste = [[8.3, 5.36, 0], [10.4, 5.36, 0], [11.7, 5.36, 0]] as const;
  const gast = (i: number): string => `regal_gast_${i}`;
  s.brief('racks');
  await s.say('A4_REG_01');
  await situation(s, 'rollregale', async () => {
    try {
      b.put('regal_ecke', RAUM, RX + 13.45, RZ + 3.2, 90, { pose: 'haengend', zustand: 'leer' });
      // ---------------------------------------------------------------- Gang 1
      let durch = false;
      const gang1 = async (): Promise<void> => {
        await s.interact('shelves.wheel', tr('Rad drehen'), { fallbackWait: 1, range: 2.4, rule: 'racks', goal: tr('Dreh das Rad am Rollregal, dann geht ein Gang auf') });
        sfx(s, 'valve', 'shelves.wheel', 1);
        rolle(1, 2.6, 0.9);
        await s.wait(1.1);
        gaeste.forEach(([gx, gz, rot], i) => b.put(gast(i), RAUM, RX + gx, RZ + gz, rot, { pose: i === 1 ? 'schief' : 'gerade', zustand: 'leer' }));
        shock(s, 'regal_gaeste', 0.4);
        await s.wait(1.5);
        stopp();
        const g = s.goal(tr('Geh durch den offenen Gang, an ihnen vorbei'), { kind: 'go', target: 'shelves.east', rule: 'racks' });
        await s.until(() => x() > AB[0] && drin(0) || x() > ROLL.x1 + 0.3);
        s.clearGoal(g);
        const lauf = s.goal(tr('Renn! Die Regale fahren zusammen'), { kind: 'go', target: 'shelves.east', rule: 'racks', hint: tr('{taste} halten: rennen', { taste: ctx.input.label('run') }) });
        const p = player.position;
        durch = await zufahren(0, () => gaeste.forEach((_, i) => { b.call(gast(i), 'lookAt', p.x, p.z, 110); }));
        s.clearGoal(lauf);
        // Hinter dem Spieler fahren die Regale ganz zu. Wer dort noch steht, steht dort noch.
        for (const [i] of gaeste.entries()) { b.hide(gast(i)); if (i < 2) { sfx(s, 'creak', 'shelves.wheel', 1); await s.wait(0.25); } }
        await s.until(() => stand() < 0.02 || drin(0), 6);
        if (drin(0)) { durch = false; rolle(1, 1.5, 0.9); await s.wait(1.5); } // zurück hineingelaufen: wieder auf
        stopp();
        s.cue('sfx:sub_boom');
        if (!durch) await s.wait(0.6);
      };
      while (!durch) await gang1();
      // ---------------------------------------------------------------- Ecke: jemand vor der Wand mit den Bildern
      b.call('regal_ecke', 'lookAt', player.position.x, player.position.z, 100);
      sfx(s, 'breath', 'shelves.east', 1);

      // ---------------------------------------------------------------- Gang 2
      let da = false;
      while (!da) {
        if (zurueck()) durch = false;
        while (!durch) await gang1();
        const g = s.goal(tr('Der nächste Gang ist offen. Geh hindurch zu Junas Zimmer'), { kind: 'go', target: 'shelves.west', rule: 'racks' });
        await s.until(() => (x() < AB[1] && drin(1)) || x() < WEST || zurueck());
        s.clearGoal(g);
        if (zurueck()) continue;
        if (x() >= WEST) {
          const kopie = 'regal_kopie';
          b.put(kopie, RAUM, RX + 6.75, RZ + 2.25, 80, { color: 'paper', pose: 'greifen' });
          const lauf = s.goal(tr('Renn! Auf deine Kopie zu, bevor der Gang zu ist'), { kind: 'go', target: 'shelves.west', rule: 'racks', hint: tr('{taste} halten: rennen', { taste: ctx.input.label('run') }) });
          let weg = false;
          // Kurz bevor man sie erreicht, flackert die Lampe, und nur das Rad dreht sich noch
          const nah = s.every(() => {
            const p = player.position;
            if (!weg) b.call(kopie, 'lookAt', p.x, p.z, 100);
            if (weg || (x() > 8.7 && stand() < 0.8)) return;
            weg = true;
            s.cue('torch:off'); sfx(s, 'flicker'); b.hide(kopie);
            ctx.timers.after(0.35, () => s.cue('torch:on'), s.phaseId);
          });
          try { da = await zufahren(1, () => shock(s, 'regal_kopie', 0.6)); } finally { nah(); b.hide(kopie); s.clearGoal(lauf); }
          s.cue('torch:on');
          await s.until(() => stand() > 0.98, 6);
          s.cue('sfx:sub_boom');
          if (!da) { // zurückgelaufen: Der Gang geht noch einmal auf
            await s.wait(1.2);
            rolle(0, 2.6, -0.9);
            await s.wait(2.6);
            stopp();
          }
        } else da = true;
      }
      // Es dreht sich noch, niemand steht daran
      await s.wait(0.8);
      stopp();
    } finally {
      b.strike(); stopp();
      s.cue('torch:on');
    }
  });
  await s.say('A4_REG_07');
  regaleAuf(s);
  await s.reach('zone.juna', { fallbackWait: 2, goal: tr('Geh durch den Bogen in Junas Zimmer') });
}
