/**
 * Gruppenbild (act3.light). Im Lichtstudio brennt nichts mehr, auch die Taschenlampe zeigt nur einen leeren Raum. Wer hier ist, sieht man
 * allein im Blitz der alten Studiokamera, und auslösen muss der Spieler selbst.
 *
 *  1. Sechs Blitze. Leerer Hocker, dann eine freundliche Gruppe, dann dieselben Leute leer und näher, dann zeigen alle auf den Hocker,
 *     dann niemand mehr. Den sechsten löst die Kamera allein aus: Da stehen sie vor der Linse.
 *  2. Das Band vom Nachmittag läuft: hinsetzen, lächeln, stillhalten. Der Verschluss bleibt lange offen.
 *     Wer wirklich stillhält, ist scharf, und die Kopie bekommt sein Gesicht. Wer den Kopf schüttelt, ist nur ein Strich.
 *  3. Der Abzug zeigt es: die ganze Gruppe, wieder freundlich, in der Mitte der Spieler, verwischt oder scharf.
 */
import * as THREE from 'three';
import type { Script } from '../script';
import { tr } from '../../i18n/lang';
import { rulesFor } from '../../core/difficulty';
import { Buehne } from './buehne';
import { schalen, schattenBleiben } from './studioblitz';
import { sfx, shock, situation, SEAT } from './util';

const RAUM = 'lichtstudio';
/** Ursprung des Raums in der Welt. */
const RX = 6, RZ = -10.6;
/** Sekunden, die der Verschluss offen bleibt, und welcher Anteil davon in Bewegung sein muss. */
export const OFFEN = 11, ANTEIL = 0.5;

/**
 * Wie verwischt jemand ist: zählt die Zeit, in der sich der Kopf wirklich hin und her bewegt.
 * Gemessen wird die Spanne der letzten `window` Sekunden, damit eine schiefe, aber ruhige Haltung als still gilt.
 */
export class Verwischt {
  private last: { t: number; v: number }[] = [];
  private t = 0;
  /** Sekunden in Bewegung. */
  moving = 0;
  constructor(private readonly amp = 0.13, private readonly window = 0.8) {}
  update(yaw: number, dt: number): boolean {
    this.t += dt;
    this.last.push({ t: this.t, v: yaw });
    while (this.last.length && this.t - this.last[0].t > this.window) this.last.shift();
    const v = this.last.map((x) => x.v), now = Math.max(...v) - Math.min(...v) >= this.amp;
    if (now) this.moving += dt;
    return now;
  }
}

type Platz = readonly [x: number, z: number, params?: Record<string, unknown>];
/** Aufstellung vor dem Hintergrund, Raumkoordinaten. Alle schauen in die Kamera im Westen. */
const GRUPPE: readonly Platz[] = [
  [6.2, 3.1, { wer: 'opa', pose: 'gerade' }], [6.15, 2.35, { wer: 'oma', pose: 'hoeflich' }], [6.15, 3.85, { wer: 'mutter', pose: 'locker' }],
  [5.75, 1.75, { wer: 'student', pose: 'locker', scale: 0.94 }], [5.75, 4.45, { wer: 'vertreter', pose: 'hoeflich', scale: 0.95 }], [5.45, 3.85, { wer: 'maedel', pose: 'gerade', scale: 0.66 }],
];
/** Dicht vor der Kamera, so nah, dass sie das Bild füllen. */
const VOR_DER_LINSE: readonly (readonly [number, number])[] = [[4.05, 3.1], [4.2, 2.45], [4.2, 3.75], [4.6, 1.95], [4.65, 4.3], [4.45, 3.45]];
const nr = (vor: string, i: number): string => `gruppe_${vor}_${i}`;

export async function gruppenbild(s: Script): Promise<void> {
  const { ctx } = s, b = new Buehne(ctx);
  const alle = ['heil', 'leer'].flatMap((v) => GRUPPE.map((_, i) => nr(v, i)));
  const zeig = (vor: 'heil' | 'leer' | null): void => { for (const id of alle) { const o = s.obj(id); if (o) o.visible = vor !== null && id.startsWith(`gruppe_${vor}`); } };
  const stelle = (vor: 'heil' | 'leer', plaetze: readonly (readonly [number, number, ...unknown[]])[]): void =>
    plaetze.forEach(([x, z], i) => b.move(nr(vor, i), RX + x, RZ + z, -90));
  const text = (t: string): void => { s.cue('prop.on:studio_monitor', { on: true }); s.cue('prop.text:studio_monitor', { text: t }); };
  const hell = ctx.settings.reduceFlashes ? 0.8 : 1.6;
  /**
   * Ein Blitz: beide Lampen auf einmal, dann glimmen sie aus. Was `wer` zeigt, gibt es nur so lange.
   * Auf der Leuchtwand bleiben die Schatten stehen, auch von denen, die der Blitz nicht zeigt (`schatten`).
   */
  const blitz = async (wer: 'heil' | 'leer' | null, nachglimmen = 2.2, schatten: 'heil' | 'leer' | 'hocker' | null = wer): Promise<void> => {
    zeig(wer);
    schalen(s);
    sfx(s, 'camera_flash', 'light.camera', 1);
    for (const l of [0, 1]) b.lamp(RAUM, l, true, { level: hell, fade: ctx.settings.reduceFlashes ? 0.35 : 0 });
    await s.wait(0.45);
    const sitz = s.obj('light.stool'), p = sitz?.getWorldPosition(new THREE.Vector3());
    schattenBleiben(s, [sitz, ...(schatten === 'heil' || schatten === 'leer' ? GRUPPE.map((_, i) => s.obj(nr(schatten, i))) : [])],
      schatten === 'hocker' && p ? [{ x: p.x, z: p.z, rot: -Math.PI / 2, pose: 'sitzen' }] : []);
    for (const l of [0, 1]) b.lamp(RAUM, l, false, { fade: nachglimmen });
    await s.wait(nachglimmen);
    zeig(null);
  };
  // Die Taschenlampe geht hier nicht: ein Flackern, und sie ist wieder aus.
  let aus = 0;
  const lampeAus = ctx.bus.on('world:flashlight' as never, ((e: { on: boolean }) => { if (e.on) aus = 0.35; }) as never);
  const flackern = s.every((dt) => { if (aus > 0 && (aus -= dt) <= 0) { sfx(s, 'flicker'); s.cue('torch:off'); } });

  s.cue('prop.show:studio_puppe_hocker', { on: false });
  try {
    sfx(s, 'flicker');
    s.cue('torch:off');
    s.cue(`room.lights:${RAUM}`, { on: false });
    for (const [i, [x, z, params]] of GRUPPE.entries()) {
      b.put(nr('heil', i), RAUM, RX + x, RZ + z, -90, { ...params, zustand: 'heil' });
      b.put(nr('leer', i), RAUM, RX + x, RZ + z, -90, { ...params, pose: i % 2 ? 'schief' : 'gerade', zustand: 'leer' });
    }
    zeig(null);
    text(tr('Gruppenbild\nBild 1 von 6'));
    await situation(s, 'gruppenbild', async () => {
      await bilder(s, { b, blitz, stelle, text });
      await belichtung(s, { b, text });
    });
  } finally {
    lampeAus(); flackern();
    ctx.player.movementLocked = false;
    s.cue('player.standUp');
    for (const l of [0, 1]) b.lamp(RAUM, l, false, { level: 1 });
    b.strike();
    s.cue('door.unlock:tuer_lichtstudio');
    s.cue('torch:on');
  }
}

interface Mittel {
  b: Buehne;
  blitz(wer: 'heil' | 'leer' | null, nachglimmen?: number, schatten?: 'heil' | 'leer' | 'hocker' | null): Promise<void>;
  stelle(vor: 'heil' | 'leer', plaetze: readonly (readonly [number, number, ...unknown[]])[]): void;
  text(t: string): void;
}

/** Sechs Bilder. Jeder Blitz zeigt den Raum, wie ihn nur die Kamera sieht. */
async function bilder(s: Script, { b, blitz, stelle, text }: Mittel): Promise<void> {
  const { ctx } = s;
  const ausloesen = (n: number): Promise<boolean> => {
    text(tr('Gruppenbild\nBild {n} von 6', { n }));
    return s.interact('light.camera', tr('Auslösen'), {
      fallbackWait: 1, range: 2.4, hint: tr('Die Studiokamera steht vor dir in der Mitte des Raums. E löst den Blitz aus.'),
      goal: n === 1 ? tr('Taste dich zur Studiokamera vor und löse aus. Nur ihr Blitz macht Licht') : tr('Löse noch einmal aus (Bild {n} von 6)', { n }),
    });
  };
  const naeher = GRUPPE.map(([x, z]) => [x - 0.75, z] as const);
  // 1: ein leerer Hocker, aber auf der Leuchtwand bleibt der Schatten von jemandem, der darauf sitzt. Danach fällt die Tür zu.
  await ausloesen(1);
  await blitz(null, 2.2, 'hocker');
  s.cue('door.close:tuer_lichtstudio'); s.cue('door.lock:tuer_lichtstudio');
  // 2: Leute wie aus einem Familienalbum
  await ausloesen(2);
  await blitz('heil', 2.8);
  sfx(s, 'creak', 'light.stool', 0.7);
  // 3: dieselben Leute, dieselbe Aufstellung
  stelle('leer', naeher);
  await ausloesen(3);
  void blitz('leer');
  shock(s, 'gruppe_leer', 0.45);
  await s.wait(2.7);
  // 4: Alle zeigen auf den freien Platz
  GRUPPE.forEach(([x, z], i) => {
    const o = s.obj('light.stool')?.getWorldPosition(new THREE.Vector3());
    if (o) b.move(nr('leer', i), RX + x + (x > 6 ? 0.15 : 0.1), RZ + z, (Math.atan2(o.x - RX - x, o.z - RZ - z) * 180) / Math.PI);
    b.call(nr('leer', i), 'setArms', 0, 74);
  });
  s.cue('sfx:barefoot_circle');
  await ausloesen(4);
  await blitz('leer', 2.6);
  // 5: niemand, nur ihre Schatten. Es atmet neben dem Ohr.
  await ausloesen(5);
  await blitz(null, 1.6, 'leer');
  s.sub('SUB_08');
  s.cue('sfx:breath_headphones');
  // 6: Die Kamera löst selbst aus.
  text(tr('Gruppenbild\nBild 6 von 6'));
  for (let i = 0; i < GRUPPE.length; i++) b.call(nr('leer', i), 'setArms', 0, 0);
  stelle('leer', VOR_DER_LINSE);
  const g = s.goal(tr('Löse noch einmal aus (Bild {n} von 6)', { n: 6 }), { kind: 'do' });
  await s.wait(2);
  // Alle sehen zur Kamera, auch der Spieler
  const linse = s.obj('light.camera')?.getWorldPosition(new THREE.Vector3());
  if (linse) void ctx.player.lookAt(new THREE.Vector3(linse.x + 1, 1.5, linse.z), 0.6);
  await s.wait(0.7);
  s.clearGoal(g);
  void blitz('leer', 1.1);
  shock(s, 'gruppe_linse', 0.95);
  await s.wait(2.4);
  ctx.services.get('audio').duck?.(0.6, 3);
}

/** Der Verschluss bleibt offen. Das Band sagt stillhalten, der Spieler soll genau das nicht tun. */
async function belichtung(s: Script, { b, text }: Pick<Mittel, 'b' | 'text'>): Promise<void> {
  const { ctx } = s, { sensors, player } = ctx;
  // Alle sitzen für das Bild, einer fehlt
  b.lamp(RAUM, 1, true, { level: 0.35, fade: 1.5 });
  sfx(s, 'tape_play', 'studio_band_1', 0.9);
  text(tr('Es fehlt noch einer.'));
  const vomBand = { label: tr('Band vom Nachmittag'), hum: false as const };
  const satz = s.say('A1_LIC_02', vomBand);
  satz.catch(() => { /* Abschnitt verlassen */ });
  await s.interact('light.stool', tr('Hinsetzen'), { near: SEAT, fallbackWait: 0.5, goal: tr('Setz dich auf den Hocker, damit der Film voll wird') });
  s.cue('player.sitDown:light.stool');
  player.movementLocked = true;
  s.brief('exposure');
  await satz;
  // Zeit, die Regel zu lesen
  await s.wait(3.5);
  text(tr('Verschluss offen'));
  sfx(s, 'switch', 'light.camera', 1);
  const spur = new Verwischt(), brauche = OFFEN * ANTEIL * Math.min(1, 1 / rulesFor(ctx.settings.difficulty).mercy);
  let maus = 0, letzte = player.yaw;
  const messen = s.every((dt) => {
    const cam = sensors.camera;
    // Ohne Kamera schüttelt man den Kopf mit der Maus oder der Taste
    maus = player.yaw - letzte;
    if (Math.abs(maus) > 3) letzte = player.yaw; // Sprung beim Hinsetzen
    if (sensors.cameraLive ? cam.faceVisible : true) spur.update(sensors.cameraLive ? cam.head.yaw : cam.head.yaw + maus, dt);
    ctx.bus.emit('coach:progress', { value: Math.min(1, spur.moving / brauche) });
  });
  const ruf = (async () => { await s.say('A1_LIC_03', vomBand); await s.clip('NAME'); })();
  ruf.catch(() => { /* Abschnitt verlassen */ });
  try {
    const live = sensors.cameraLive;
    await s.task(live ? tr('Schüttle den Kopf, bis das Band „Danke“ sagt') : tr('Schüttle den Kopf: Sieh dich schnell hin und her um, bis das Band „Danke“ sagt'), () => s.wait(OFFEN), {
      kind: 'do', sense: live ? 'head' : undefined, rule: 'exposure', hint: live ? tr('Ein klares Nein mit deinem echten Kopf, immer weiter hin und her.') : undefined,
    });
  } finally { messen(); ctx.bus.emit('coach:progress', { value: null }); }
  await ruf;
  const strich = spur.moving >= brauche;
  sfx(s, 'switch', 'light.camera', 1);
  await s.say('A1_LIC_04', vomBand);
  sfx(s, 'tape_stop', 'studio_band_1', 0.8);
  await abzug(s, b, strich);
  ctx.flags.set('gruppenbild', strich ? 'strich' : 'scharf');
  if (strich) {
    ctx.completeness.erase(4);
    await s.say('A3_ENT_07');
    ctx.bus.emit('story:achievement', { id: 'ERF_11' });
  } else {
    ctx.completeness.give('give.looked', 5);
    await s.wait(2.5);
  }
}

/** Das Bild kommt aus der Kamera: die Gruppe, wie sie um den Spieler herum stand. */
/** Auf dem Papier sind sie alle wieder freundlich. */
async function abzug(s: Script, b: Buehne, strich: boolean): Promise<void> {
  const { ctx } = s, foto = ctx.services.tryGet('photo'), hocker = s.obj('light.stool')?.getWorldPosition(new THREE.Vector3());
  if (!foto?.group || !hocker) { await s.wait(1); return; }
  b.lamp(RAUM, 1, false, { fade: 0.4 });
  await s.wait(0.5);
  const eye = new THREE.Vector3(RX + 2.85, 1.5, hocker.z), kamera = s.obj('light.camera');
  if (kamera) kamera.visible = false; // sie steht sich sonst selbst im Bild
  sfx(s, 'camera_flash', 'light.camera', 1);
  foto.group({
    eye, yaw: -Math.PI / 2, pitch: -0.05,
    objects: GRUPPE.flatMap((_, i) => s.obj(nr('heil', i)) ?? []),
    figures: [{ x: hocker.x, z: hocker.z, rot: -Math.PI / 2, pose: 'sitzen', params: { color: 'paper' } }],
    smear: strich ? { at: new THREE.Vector3(hocker.x, 1.28, hocker.z), size: 0.42 } : undefined,
    caption: strich ? tr('0417 fehlt. Nur ein Strich.') : tr('0417. Gut getroffen.'),
  });
  if (kamera) kamera.visible = true;
  schalen(s);
  schattenBleiben(s, [s.obj('light.stool'), ...GRUPPE.map((_, i) => s.obj(nr('heil', i)))], strich ? [] : [{ x: hocker.x, z: hocker.z, rot: -Math.PI / 2, pose: 'sitzen' }]);
  sfx(s, 'printer', 'light.camera', 0.5);
  if (!strich) shock(s, 'gruppe_scharf', 0.5);
  await s.wait(3.2);
}
