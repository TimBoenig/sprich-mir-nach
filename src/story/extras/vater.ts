/**
 * Junas Vater (act4.archive). Dr. Morgenroth sitzt seit 1987 im Archiv: Augen zu, Mund zu, Kopfhörer auf, vom eigenen Tonband eingesponnen.
 *
 *  1. Eine einzige Lampe brennt über ihm. Von hinten sieht man nur den Sessel und die Bänder, die aus ihm zur Decke wachsen.
 *  2. Kamerafahrt um den Sessel herum bis zu seinem Gesicht, dazu Juna: „Das ist mein Vater.“ Danach steht der Spieler vor ihm.
 *  3. Kopfhörer: Er tastet nach dem, was fehlt, und spricht jeden von Junas Sätzen stumm mit. Er kann sie alle auswendig.
 *  4. Juna summt, und er hört es zum ersten Mal nicht vom Band. Er fasst sich ans Ohr, wo kein Kopfhörer sitzt, streckt die Hand aus, weint, fast sagt er ein Wort.
 *     Die Lider gehen einen Spalt auf, seine Anzeige steigt über 99 %, dann presst er den Mund zu und sinkt zurück. „Es fehlt ein Blick und ein Wort“ (Diktatband 4).
 */
import * as THREE from 'three';
import type { Shot } from '../../kino';
import type { P3 } from '../../kino/path';
import type { Script } from '../script';
import { tr } from '../../i18n/lang';
import { Buehne } from './buehne';
import { drive } from './enden';
import { nahaufnahme } from './nahaufnahme';
import { T } from './text';
import { move, sfx, shock, situation } from './util';

const ER = 'morgenroth', RAUM = 'archiv', LAMPE = 1, HELL = 3, SCHEIN = 3, WERK = ['archiv_bandwerk', 'archiv_maschine'], RUHE = { lauf: 0.07, glut: 0.35 };
/** Junas Sätze von drei Bändern, dreimal derselbe Wortlaut. */
const JEDES_BAND: [band: string, id: string][] = [['0414', 'A2_BLI_05'], ['0415', 'A2_BLI_05'], ['0416', 'A2_BLI_05']];
/** Sessel in der Welt, Blickrichtung 200 Grad. Der Spieler steht nach der Fahrt vor ihm. */
const SESSEL: P3 = [-6.2, -3, -26.5], VOR = { x: -6.68, z: -27.82 }, AUGE = 1.6;
const GESICHT: P3 = [-6.27, -1.8, -26.68];

export class Vater {
  private readonly b: Buehne;
  constructor(private readonly s: Script) { this.b = new Buehne(s.ctx); }

  private ruf(fn: string, ...args: unknown[]): void { move(this.s, ER, fn, ...args); }
  /** Der ganze Raum ist seine Bandmaschine (props/bandwerk.ts): Umdrehungen je Sekunde, Helligkeit, Sekunden bis dahin. */
  private werk(lauf: number, glut: number, sek = 1.5): void { for (const id of WERK) { move(this.s, id, 'lauf', lauf, sek); move(this.s, id, 'glut', glut, sek); } }
  private anzeige(text: string): void { this.s.cue('prop.on:archiv_monitor', { on: true }); this.s.cue('prop.text:archiv_monitor', { text: `0001\n${text}` }); }
  private gesicht(): THREE.Vector3 { return new THREE.Vector3(...GESICHT); }
  /** Der Schein der Spulen auf seinem Gesicht, 0 bis 1. Bei diesem Verfall bleibt von einer Lampe kaum etwas übrig, daher der Faktor. */
  private schein(level: number, fade: number): void { this.b.lamp(RAUM, SCHEIN, level > 0, { level: (level || 0.3) * 14, fade }); }
  /** Zwischen den Augen des Spielers (0) und dem Gesicht (1). */
  private zwischen(k: number): P3 { const [x, y, z] = this.jetzt(); return [VOR.x + (x - VOR.x) * k, SESSEL[1] + AUGE + (y - SESSEL[1] - AUGE) * Math.min(1, k * 1.5), VOR.z + (z - VOR.z) * k]; }
  /** Wo sein Gesicht gerade ist: Er hebt und senkt den Kopf. */
  private jetzt(tiefer = 0): P3 { const g = this.b.gesicht(ER); return g ? [g.x, g.y - tiefer, g.z] : GESICHT; }
  private nah(m: number): boolean { const p = this.s.ctx.player.position; return Math.hypot(p.x - SESSEL[0], p.z - SESSEL[2]) < m; }

  /** Im dunklen Archiv geht eine Lampe an. */
  anfang(): void {
    this.b.lamp(RAUM, LAMPE, true, { level: HELL });
    sfx(this.s, 'switch', 'archive.chair', 1);
    this.ruf('wach', false); this.ruf('kopf', 6, 8, 5);
    this.s.cue('prop.call:archiv_band', { fn: 'run', args: [true, 0.5] });
    this.anzeige(tr('99 %'));
    this.werk(RUHE.lauf, RUHE.glut, 4);
  }

  /** Vor dem Regalgang geht seine Lampe wieder aus. */
  ende(): void {
    this.b.lamp(RAUM, LAMPE, false, { level: HELL, fade: 1.5 });
    this.werk(0.025, 0.12, 3);
    this.s.cue('prop.call:archiv_band', { fn: 'run', args: [false] });
  }

  /** Einmal um den Sessel herum. Kostet nichts, wenn man überspringt: Danach steht man in jedem Fall vor ihm. */
  async begegnung(): Promise<void> {
    const { s } = this, p = s.ctx.player;
    const vorn = (): void => {
      p.teleport(new THREE.Vector3(VOR.x, p.position.y, VOR.z), 0, 0);
      const d = this.gesicht().sub(p.eyePosition());
      p.yaw = Math.atan2(-d.x, -d.z); p.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
    };
    const shots: Shot[] = [
      {
        // Von der Decke, wo die Bänder herkommen, am Stamm hinunter auf den Sessel
        seconds: 5.5, path: [[-5.5, -0.75, -24.2], [-5.6, -1.35, -24.3]], look: [[-6.2, -0.35, -26.4], [-6.15, -1.9, -26.4]], fov: [58, 48], shake: 0.3, room: RAUM, fadeIn: { seconds: 0.5 },
        onStart: () => sfx(s, 'creak', 'archive.chair', 0.5),
      },
      {
        // Seitlich herum: erst Haar und Kopfhörer, dann das Gesicht
        seconds: 7.5, path: [[-4.9, -1.75, -25.9], [-4.95, -1.75, -26.9], [-5.6, -1.75, -27.6], [-6.45, -1.75, -27.75]], look: [[-6.2, -1.85, -26.5], GESICHT], fov: [40, 34], shake: 0.35, room: RAUM,
        onStart: () => { sfx(s, 'breath', 'archive.chair', 0.9); this.schein(0.25, 4); },
      },
      {
        // Die Hand auf der Lehne klopft drei Töne
        seconds: 3.2, path: [[-5.72, -1.86, -27.62], [-5.78, -1.92, -27.54]], look: [-6.04, -2.3, -26.94], fov: 27, shake: 0.2, room: RAUM,
        onStart: () => this.ruf('finger'),
      },
      {
        // Zurück in die Augen des Spielers
        seconds: 4, path: [[-6.42, -1.82, -27.3], [VOR.x, SESSEL[1] + AUGE, VOR.z]], look: GESICHT, fov: [30, 70], shake: 0.25, room: RAUM,
      },
    ];
    let da = false;
    const fahrt = drive(s, null, shots.map((x, i) => (i === shots.length - 1 ? { ...x, onEnd: () => { da = true; vorn(); } } : x)), { hold: null });
    // Juna spricht über dem Bild und zu Ende, auch wenn jemand überspringt
    const satz = (async () => { await s.wait(1.2); await s.say('A4_ARC_07'); })();
    await Promise.all([fahrt, satz]);
    if (!da) vorn();
    this.schein(0, 2);
  }

  /** Was er den ganzen Tag hört. */
  async kopfhoerer(): Promise<void> {
    const { s } = this, { ctx } = s;
    if (ctx.flags.get('kopfhoerer')) return;
    await s.say('A4_KOP_01');
    await s.interact('archive.chair', T('A4_KOP_P'), { fallbackWait: 1, range: 2.6, goal: T('A4_KOP_Z1') });
    await situation(s, 'vater', async () => {
      ctx.player.movementLocked = true;
      try {
        void ctx.player.lookAt(this.gesicht(), 0.9);
        await this.abnehmen();
        ctx.services.get('audio').duck?.(0.8, 30);
        // Dreimal derselbe Satz, jedes Mal näher an dem Mund, der ihn mitspricht
        const bild = nahaufnahme(s, RAUM, this.nah(4));
        this.schein(0.35, 2);
        try {
          for (const [i, [n, id]] of JEDES_BAND.entries()) {
            const [von, bis, fov] = ([[0.12, 0.2, 46], [0.36, 0.42, 38], [0.56, 0.6, 30]] as const)[i];
            bild.zeige({ seconds: 9, path: [this.zwischen(von), this.zwischen(bis)], look: this.jetzt(0.03 + 0.02 * i), fov });
            await this.band(n, id);
          }
        } finally { bild.ende(); this.schein(0, 1.5); }
        // 0416 hat es gemerkt und nachgefragt. Er horcht auf. Zur Antwort kommt der nächste Satz vom Band.
        this.ruf('kopf', -4, -10, 9, 1.6);
        await s.say('A4_KOP_G1', { hum: false });
        await s.wait(1.2);
        this.ruf('kopf', 6, 6, 5, 1);
        await this.band('0416', 'A3_BLG_10');
        await this.band('0417', 'A3_BLG_10');
        // Das Band steht, sein Mund nicht
        this.ruf('mitsprechen', true);
        await s.wait(1.7);
        this.ruf('mitsprechen', false);
      } finally { ctx.player.movementLocked = false; this.werk(RUHE.lauf, RUHE.glut, 3); }
      await s.sayAll('A4_KOP_02', 'A4_KOP_03');
      await this.lied();
    });
    ctx.flags.set('kopfhoerer', true);
  }

  /** Seine Antwort: warum die Tür einen von beiden hinauslässt und was man für sie braucht. */
  async zettel(): Promise<void> {
    const { s } = this, mappe = s.ctx.services.tryGet('mappe');
    if (mappe?.hasFund('22')) return;
    this.ruf('zettel', true); this.ruf('hand', 'heben');
    try {
      await s.interact('archive.chair', T('ZIEL_VAT_1P'), { fallbackWait: 1, range: 2.6, goal: T('ZIEL_VAT_1') });
      this.ruf('zettel', false); this.ruf('hand', 'ruhe'); this.ruf('moment', 'gegeben');
      sfx(s, 'page_turn', 'archive.chair', 1);
      await mappe?.showDoc(T('FUND_22_T'), T('FUND_22_D'));
      s.check();
    } finally { this.ruf('zettel', false); this.ruf('hand', 'ruhe'); }
    mappe?.fund('22');
    await s.say('A4_VAT_01');
  }

  /** Zum ersten Mal seit Jahrzehnten ist es still um ihn. Seine Hand sucht. */
  private async abnehmen(): Promise<void> {
    const { s } = this;
    await s.wait(0.6);
    sfx(s, 'creak', 'archive.chair', 1);
    this.werk(0, 0.08, 1.4); // Mit dem Kopfhörer bleibt das ganze Archiv stehen
    this.ruf('kopfhoerer', false); this.ruf('kopf', -10, 12, -4, 2.2); this.ruf('hand', 'tasten');
    sfx(s, 'gasp', 'archive.chair', 0.9);
    shock(s, 'vater_hand', 0.25);
    await s.wait(3.2);
    this.ruf('hand', 'ruhe'); this.ruf('kopf', 6, 6, 5, 0.8);
    await s.wait(1);
  }

  private async band(n: string, id: string): Promise<void> {
    const { s } = this;
    sfx(s, 'tape_play', undefined, 0.7);
    await s.wait(0.5);
    this.ruf('mitsprechen', true); this.werk(0.45, 0.6, 0.7);
    try { await s.say(id, { label: T('A4_KOP_B', { n }), hum: false, extraWait: 0 }); } finally { this.ruf('mitsprechen', false); this.werk(0, 0.12, 0.35); }
    sfx(s, 'tape_stop', undefined, 0.6);
    await s.wait(0.6);
  }

  /** Das Summen ist echt, und er weiß es. */
  private async lied(): Promise<void> {
    const { s } = this, { player } = s.ctx, dabei = this.nah(4), bild = nahaufnahme(s, RAUM, dabei);
    if (dabei) { player.movementLocked = true; void player.lookAt(this.gesicht(), 1.2); }
    try {
      bild.zeige({ seconds: 10, path: [[VOR.x, SESSEL[1] + AUGE, VOR.z], [-6.42, -1.72, -27.25]], look: [GESICHT, [-6.25, -1.76, -26.65]], fov: [50, 36], ease: 'linear' });
      this.schein(0.4, 5); this.werk(-0.12, 0.75, 7); // Zum ersten Mal läuft es rückwärts
      this.ruf('kopf', -34, 14, 0, 0.75); this.ruf('traene'); this.ruf('moment', 'lauscht');
      await s.hum('full'); // erst nur das Lied, ohne Worte
      bild.zeige({ seconds: 14, path: [[-6.6, -1.62, -27.65], [-6.5, -1.7, -27.45]], look: this.jetzt(0.1), fov: [56, 46], ease: 'linear' });
      this.ruf('finger');
      await s.say('A4_KOP_04');
      // Fast. Ein Blick und ein Wort fehlen, und beides liegt ihm auf der Zunge.
      bild.zeige({ seconds: 9, path: [this.zwischen(0.42), this.zwischen(0.5)], look: this.jetzt(0.02), fov: [38, 30], ease: 'linear' });
      this.schein(0.55, 2.6);
      this.ruf('mitsprechen', true); this.ruf('moment', 'fast');
      this.werk(-1.1, 1, 2.6);
      sfx(s, 'riser', undefined, 0.35);
      for (const w of [tr('99,3 %'), tr('99,6 %'), tr('99,9 %')]) { this.anzeige(w); sfx(s, 'cam_blip', 'archiv_monitor', 1); await s.wait(0.9); }
      this.ruf('mitsprechen', false); this.ruf('moment', 'sinkt'); this.ruf('kopf', 14, 0, 4, 2.6);
      this.werk(0, 0, 0.25); this.schein(0, 0.1);
      this.b.lamp(RAUM, LAMPE, false); sfx(s, 'flicker', 'archive.chair', 0.8);
      await s.wait(0.5);
      this.b.lamp(RAUM, LAMPE, true, { level: HELL });
      this.anzeige(tr('99 %'));
      sfx(s, 'breath', 'archive.chair', 1);
      await s.wait(2.2);
      bild.ende();
      // Der Spieler setzt ihm den Kopfhörer wieder auf
      this.ruf('kopfhoerer', true); this.ruf('moment', 'aufgesetzt'); sfx(s, 'tape_play', 'archive.chair', 0.5);
      this.ruf('kopf', 6, 8, 5, 0.6); this.werk(RUHE.lauf, RUHE.glut, 4);
      await s.wait(1.2);
    } finally { this.werk(RUHE.lauf, RUHE.glut, 4); this.schein(0, 1); bild.ende(); if (dabei) player.movementLocked = false; }
  }
}
