/**
 * Stille Verstecke (Tims Wunsch 22.12.: Easter Eggs auf der Map, „welche aber nicht so auffällig sind“).
 *
 * Regel: kein Knopf, kein Untertitel, kein Zähler, kein Ziel, keine Kollision. Wer nichts merkt, verpasst nichts.
 * Gefunden wird nur durch Hinsehen, Stehenbleiben oder Lampe aus. Doku und Lösungen: docs/eggs.md.
 */
import * as THREE from 'three';
import type { GameContext } from '@core';
import type { PropDef } from '../world/core/defs';
import type { World } from '../world/World';
import { et, type EggKey } from './lines';
import { HOPSE, HOPSE_SIZE, STERNE } from './secretProps';

export interface SecretSpot { id: string; type: string; room: string; x: number; z: number; y?: number; rot?: number; /** ab diesem Akt */ from: number; text?: EggKey; params?: Record<string, unknown> }

export const SECRET_SPOTS: SecretSpot[] = [
  { id: 'egg_hopse', type: 'egg_hopse', room: 'vorplatz', x: 5.0, z: 2.75, from: 1 },
  { id: 'egg_mausetuer', type: 'egg_mausetuer', room: 'empfang', x: 6.25, z: 0.03, from: 1 },
  { id: 'egg_messlatte', type: 'egg_messlatte', room: 'teekueche', x: 0.02, z: 0.95, rot: 90, from: 1 },
  { id: 'egg_tapetenauge', type: 'egg_tapetenauge', room: 'sonnengang', x: 2.996, z: 3.7, y: 1.45, rot: -90, from: 2 },
  { id: 'egg_sterne', type: 'egg_sterne', room: 'schlafsaal', x: 4.95, z: 8.35, y: 2.885, rot: 90, from: 3 },
  { id: 'egg_schrift_hof', type: 'egg_leuchtschrift', room: 'hoftreppe', x: 9.25, z: 2.185, y: 1.5, rot: 180, from: 3, text: 'secret.glow.court' },
  { id: 'egg_schrift_treppe', type: 'egg_leuchtschrift', room: 'treppenhaus', x: 0.015, z: 0.85, y: 1.5, rot: 90, from: 3, text: 'secret.glow.stairs' },
  { id: 'egg_ritz', type: 'egg_ritz', room: 'archiv', x: 0.5, z: 0.015, y: 0.52, from: 4 },
];

/** Der Kleine: elf Zentimeter, in jedem dieser Räume genau einmal. Reihenfolge = Spielweg. */
export const SMALL_SPOTS: { id: string; room: string; x: number; z: number; y: number; rot: number; from: number }[] = [
  { id: 'egg_kleiner_1', room: 'hinterhaus', x: 9.62, z: 0.3, y: 0.4, rot: -60, from: 2 }, // auf der Kiste am Ende
  { id: 'egg_kleiner_2', room: 'teekueche', x: 3.7, z: 0.2, y: 1.188, rot: 15, from: 2 }, // auf dem Schrank
  { id: 'egg_kleiner_3', room: 'schneideraum', x: 2.4, z: 5.17, y: 1.888, rot: 170, from: 3 }, // oben auf dem Bandregal, an der Kante
  { id: 'egg_kleiner_4', room: 'sendesaal', x: 1.3, z: 2.2, y: 1.372, rot: 90, from: 3 }, // auf dem Flügel (Bühne liegt 0,30 m höher)
  { id: 'egg_kleiner_5', room: 'heizungskeller', x: 0.4, z: 3.5, y: 0.74, rot: 80, from: 3 }, // auf dem Tisch, neben dem Band
  { id: 'egg_kleiner_6', room: 'schlafsaal', x: 0.2, z: 7.5, y: 0.58, rot: 90, from: 3 }, // auf dem Nachttisch
  { id: 'egg_kleiner_7', room: 'archiv', x: 13.3, z: 6.6, y: 0.401, rot: -90, from: 4 }, // auf der Kiste
];
/** Wer mindestens so viele gesehen hat, findet ihn zuletzt in Junas Zimmer. Nicht mehr allein. */
export const SMALL_HOME = { id: 'egg_kleiner_daheim', room: 'junas_zimmer', x: 4.08, z: 0.36, y: 0.6, rot: 0, need: 4 };

/** Sieht die Kamera ungefähr auf den Punkt? Rein, Richtung ist normiert. */
export function sees(eye: THREE.Vector3Like, dir: THREE.Vector3Like, at: THREE.Vector3Like, maxDist: number, maxDeg: number): boolean {
  const x = at.x - eye.x, y = at.y - eye.y, z = at.z - eye.z, d = Math.hypot(x, y, z);
  return d <= maxDist && x * dir.x + y * dir.y + z * dir.z >= Math.cos((maxDeg * Math.PI) / 180) * d;
}

/** Hüpfkästchen: Stehen zählt, Drüberlaufen nicht. Meldet true, wenn 0, 4, 1, 7 nacheinander betreten waren. */
export class Hopse {
  private on: string | null = null;
  private t = 0;
  private done = '';
  step(dt: number, x: number, z: number): boolean {
    const r = HOPSE_SIZE / 2, f = HOPSE.find((q) => Math.abs(x - q.x) <= r && Math.abs(z - q.z) <= r)?.n ?? null;
    if (f !== this.on) { this.on = f; this.t = 0; }
    if (!f) return false;
    const before = this.t;
    this.t += dt;
    if (before >= 0.7 || this.t < 0.7) return false;
    this.done = (this.done + f).slice(-4);
    return this.done === '0417';
  }
}

export interface SecretSave { small: string[]; found: string[] }
interface Host {
  ctx: GameContext;
  stage(): World | null;
  act(): number;
  save(): SecretSave;
  sfx(id: string, at: THREE.Vector3, volume: number): void;
}

export function createSecrets(h: Host): { place(): void; update(dt: number): void; dispose(): void } {
  const { ctx } = h;
  const api = (id: string) => (h.stage()?.prop(id)?.api ?? {}) as unknown as Record<string, ((...a: unknown[]) => void) | undefined>;
  const eye = new THREE.Vector3(), dir = new THREE.Vector3(), at = new THREE.Vector3();
  const hopse = new Hopse();
  let torch = false, busy = 0;
  let room: string | null = null, look = 0, dark = 0, hold = 0, caught = 0, left = STERNE.length, blink = 0, mouse = 0, seen: string | null = null;
  const offs = [
    ctx.bus.on('world:flashlight', ({ on }) => { torch = on; }),
    // Während einer Szene bleibt alles stumm, das Mikro misst dann vielleicht
    ctx.bus.on('story:cue' as never, ((e: { id: string }) => {
      const name = e.id.split(':')[0];
      if (name === 'situation.on') busy++; else if (name === 'situation.off') busy = Math.max(0, busy - 1);
    }) as never),
    ctx.bus.on('phase:change', () => { busy = 0; }),
  ];

  const found = (id: string): void => {
    const list = h.save().found;
    if (list.includes(id)) return;
    list.push(id);
    ctx.bus.emit('egg:found', { id: `secret_${id}`, n: list.length });
  };
  const sound = (id: string, volume: number): void => { if (!busy) h.sfx(id, at.clone(), volume); };
  /** Schaut der Spieler auf diese Requisite? Setzt nebenbei `at`. */
  const on = (id: string, dist: number, deg: number): boolean => {
    const p = h.stage()?.prop(id);
    if (!p || ctx.sensors.camera.eyesClosed) return false;
    p.group.getWorldPosition(at);
    return sees(eye, dir, at, dist, deg);
  };

  const place = (): void => {
    const w = h.stage();
    if (!w) return;
    const act = h.act(), s = h.save();
    const want = (id: string, roomId: string, yes: boolean, def: () => PropDef): void => {
      if (yes && !w.prop(id)) w.spawnProp(roomId, def());
      else if (!yes && w.prop(id)) w.removeProp(id);
    };
    for (const q of SECRET_SPOTS) {
      want(q.id, q.room, act >= q.from, () => ({ id: q.id, type: q.type, x: q.x, z: q.z, y: q.y ?? 0, rot: q.rot ?? 0, params: { ...q.params, ...(q.text ? { text: et(q.text) } : {}) } }));
    }
    // Die Messlatte bekommt nachts einen neuen Strich
    const latte = w.prop('egg_messlatte');
    if (latte && !!latte.def.params?.late !== act >= 2) { const def = { ...latte.def, params: { late: act >= 2 } }; w.removeProp('egg_messlatte'); w.spawnProp('teekueche', def); }
    for (const q of SMALL_SPOTS) want(q.id, q.room, act >= q.from && !s.small.includes(q.id), () => ({ id: q.id, type: 'egg_kleiner', x: q.x, z: q.z, y: q.y, rot: q.rot }));
    const d = SMALL_HOME;
    want(d.id, d.room, act >= 4 && s.small.length >= d.need, () => ({ id: d.id, type: 'egg_kleiner', x: d.x, z: d.z, y: d.y, rot: d.rot, params: { paar: true } }));
  };

  /** Der Kleine: einmal richtig angesehen, dann weggeschaut, und er ist fort. */
  const small = (dt: number, w: World): void => {
    const q = SMALL_SPOTS.find((x) => x.room === room && w.prop(x.id));
    if (!q) { seen = null; return; }
    if (on(q.id, 4.5, 9)) { if ((look += dt) > 0.7) seen = q.id; return; }
    look = 0;
    if (seen !== q.id || on(q.id, 99, 62)) return;
    seen = null;
    w.removeProp(q.id);
    h.save().small.push(q.id);
    sound('scratch', 0.25);
    found('small');
  };

  const rooms: Record<string, (dt: number, w: World) => void> = {
    vorplatz(dt, w) {
      const p = w.prop('egg_hopse');
      if (!p || h.save().found.includes('hopse')) return;
      p.group.getWorldPosition(at);
      if (!hopse.step(dt, eye.x - at.x, eye.z - at.z)) return;
      api('egg_hopse').solve?.();
      sound('child_laugh', 0.3);
      found('hopse');
    },
    empfang(dt) {
      // Wer sich vor die kleine Tür hockt, stört: Licht aus. Etwas später nimmt dahinter jemand auf.
      const a = api('egg_mausetuer');
      const near = on('egg_mausetuer', 2.4, 9);
      mouse = near ? mouse + dt : 0;
      if (near && mouse > 1.2 && hold === 0) { hold = 1; a.setLight?.(false); sound('switch', 0.18); found('mouse'); }
      if (hold > 0 && hold < 5) { hold += dt; if (hold >= 5) a.setRecording?.(true); }
    },
    sonnengang(dt) {
      if (!on('egg_tapetenauge', 3.4, 180)) { hold = 0; if (caught < 3) api('egg_tapetenauge').setOpen?.(0); return; }
      const a = api('egg_tapetenauge');
      a.look?.((eye.z - at.z) / 1.6, (eye.y - at.y) / 1.2);
      if (sees(eye, dir, at, 3.4, 13)) {
        if (look === 0 && hold > 1.5) look = 0.001;
        if (look > 0 && (look += dt) > 0.4) { look = 0; hold = 0; caught++; found('eye'); if (caught < 3) a.setOpen?.(0); }
      } else if (!sees(eye, dir, at, 3.4, 38)) { look = 0; hold += dt; if (hold > 1) a.setOpen?.(1); }
    },
    schlafsaal(dt) {
      const a = api('egg_sterne');
      a.setGlow?.(blink > 0 ? 0 : dark);
      blink = Math.max(0, blink - dt);
      if (dark < 0.9 || !on('egg_sterne', 7, 24)) { hold = 0; return; }
      found('stars');
      hold += dt;
      if (left > 2 ? hold > 1.1 : hold > 3.5) { hold = 0; if (left > 2) a.setLeft?.(--left); else blink = 0.16; }
    },
    hoftreppe() { api('egg_schrift_hof').setGlow?.(dark); if (dark > 0.9 && on('egg_schrift_hof', 5, 14)) found('glow'); },
    treppenhaus() { api('egg_schrift_treppe').setGlow?.(dark); if (dark > 0.9 && on('egg_schrift_treppe', 5, 14)) found('glow'); },
    archiv() { if (on('egg_ritz', 1.6, 12)) found('tb'); },
    junas_zimmer() { if (on(SMALL_HOME.id, 2.5, 10)) found('home'); },
  };

  return {
    place,
    update(dt) {
      const w = h.stage(), act = h.act();
      if (!w || act < 1) return;
      const cam = ctx.render.camera;
      cam.getWorldPosition(eye); cam.getWorldDirection(dir);
      if (w.currentRoom !== room) {
        room = w.currentRoom; look = hold = blink = mouse = 0; dark = 0; seen = null;
        if (left !== STERNE.length) api('egg_sterne').setLeft?.((left = STERNE.length));
        api('egg_mausetuer').setLight?.(true); api('egg_mausetuer').setRecording?.(false);
      }
      if (!room) return;
      // Nachleuchten braucht Dunkelheit: Lampe aus, Raumlicht aus, und Augen, die sich daran gewöhnt haben
      dark = !torch && !w.roomLightsOn(room) ? Math.min(1, dark + dt / 3) : Math.max(0, dark - dt / 0.3);
      rooms[room]?.(dt, w);
      small(dt, w);
    },
    dispose() { for (const off of offs) off(); },
  };
}
