/**
 * „Das Haus“: alles Unheimliche ZWISCHEN den Situationen der Story. Die Situationen selbst
 * (Augen zu, Lauschen, Blinzel-Raum …) gehören src/horror; dieses Modul hält die Spannung dazwischen.
 *
 * - Dinge verändern sich, wenn man nicht hinsieht: im Spiel weggedreht, geblinzelt oder am echten
 *   Bildschirm vorbeigesehen (Webcam).
 * - Figuren im Raum drehen den Kopf zum Spieler, aber nur solange er sie nicht im Bild hat.
 * - Zeichen: Klopfen, Schritte hinter dir, Kratzen. Wer spricht, bekommt Antwort.
 * - Erscheinungen: eine Gestalt steht am Ende des Raums und ist nach dem nächsten Blinzeln weg;
 *   die Taschenlampe fällt aus, und wenn sie wiederkommt, steht jemand im Lichtkegel.
 * - Das blasse Andenken (ab Akt 3, nach Stimmkabine 2): Es kommt näher, solange man es ansieht, und verliert den Spieler,
 *   wenn er wegsieht. Die einzige Erscheinung, die Vollständigkeit kostet.
 * - Wer im Dunkeln stehen bleibt, dem rückt die Dunkelheit näher und jemand atmet hinter ihm.
 *
 * - Figuren mit eigenem Verhalten (Nachgänger, Nachahmer, Kauernde …): wesen.ts.
 * - Besuch, der auf den Spieler antwortet (der Gast, Nachsprecher, Versammlung …): besuch.ts.
 *
 * Takt und Budget: planner.ts. Doku: docs/dread.md. Kein Text, also nichts zu übersetzen.
 */
import * as THREE from 'three';
import { defineModule, rulesFor, type GameContext } from '@core';
import type { World } from '../world/World';
import type { Door } from '../world/interact/Door';
import { SEATS } from '../world/game/names';
import { line } from '../story/lines';
import { attachCloseup } from './closeup';
import { createBesuch, type BesuchId } from './besuch';
import { createCctv } from './cctv';
import { DreadPlanner, HAUNTS, type HauntId } from './planner';
import { clearLine } from './sicht';
import { createWesen, type WesenEnv } from './wesen';

export interface WorldStage {
  world: World;
  style?: {
    fx?: { glitch(s?: number, d?: number): void; setDarkness(a: number): void };
  };
}

declare module '@core/types' {
  interface Services {
    /** Direkter Zugriff auf die Welt für Module, die Requisiten bewegen (src/dread). Stellt src/world bereit. */
    worldStage: WorldStage;
  }
}
declare module '@core/events' {
  interface GameEvents {
    /** Ein Spuk hat stattgefunden (für Entwickleranzeige, Erfolge, Statistik). */
    'dread:haunt': { id: string };
    /** Bitte so viele Sekunden nichts erscheinen lassen: Gerade verändert sich das Haus selbst (src/haus). */
    'dread:rest': { seconds: number };
  }
}

type AudioLike = {
  play(id: string, o?: { position?: THREE.Vector3; volume?: number }): unknown;
  duck?(amount: number, seconds: number): void;
  playBuffer?(b: AudioBuffer, o?: { position?: THREE.Vector3; volume?: number; effect?: string }): unknown;
  voiceBusy?(): boolean;
  shock?(kind: string, o?: { intensity?: number; gap?: number }): Promise<void>;
  surface?: string;
  engine?: { stalker: { start(o: Record<string, unknown>): void; stop(): void; active: boolean } } | null;
};
type PropApi = Record<string, ((...a: unknown[]) => unknown) | undefined>;

const ACT: Record<string, number> = { boot: 0, act1: 1, act2: 2, act3: 3, act4: 4, ending: 0 };
const TURNABLE = new Set(['stuhl', 'sessel', 'hocker', 'schuhe', 'softbox']);
const MOVABLE = new Set(['stuhl', 'hocker', 'stehlampe', 'pflanze', 'kiste']);
/** Requisiten, die der Story gehören: Sitzplätze, Spiegelraum, Morgenroths Sessel. */
const KEEP = new Set([...Object.values(SEATS).map((s) => s.prop), 'spiegel_stuhl', 'morgenroth_sessel', 'tee_stuhl_b']);
const FIGURE = 'dread_gestalt';
const PALE = 'dread_blass';
/** Figuren dieses Moduls (alle heißen `dread_…`), sie zählen nie als Figur des Raums. */
const own = (id: string): boolean => id.startsWith('dread_');
/** Blasses Andenken: ab wann ein Blick kostet, wie viel, wie schnell es kommt, wie lange man wegsehen muss. */
const PALE_RULE = { free: 0.9, perSecond: 1.5, stepEvery: 0.75, step: 0.6, reach: 1.05, reached: 7, lose: 4 };
const deg = THREE.MathUtils.radToDeg;
const clamp = THREE.MathUtils.clamp;

interface Figure { mode: 'watch' | 'behind' | 'flash' | 'doorway' | 'near'; door?: Door; age: number; seen: number; hold: number; x: number; z: number; after: boolean }

let frame: ((dt: number) => void) | null = null;
let cleanup: (() => void) | null = null;

export default defineModule({
  id: 'dread',
  priority: 55,
  init(ctx: GameContext) {
    const planner = new DreadPlanner();
    const player = ctx.player;
    const stage = (): WorldStage | null => ctx.services.tryGet('worldStage');
    const closeup = attachCloseup(ctx, stage);
    const cctv = createCctv(ctx, stage);
    ctx.services.provide('cctv', cctv);
    const audio = (): AudioLike | null => ctx.services.tryGet('audio') as unknown as AudioLike | null;
    const soft = (): boolean => ctx.settings.softShocks;
    const act = (): number => ACT[ctx.director.act] ?? 0;
    const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
    const pickOne = <T,>(list: T[]): T | undefined => list[Math.floor(Math.random() * list.length)];

    // ---------------------------------------------------------------- Lage
    let mechanics = 0;
    let grace = 0;
    let torchOn = false;
    let stillFor = 0;
    let awayFor = 0;
    let lastBlink = -1;
    const timers: { t: number; fn: () => void }[] = [];
    const later = (seconds: number, fn: () => void): void => { timers.push({ t: seconds, fn }); };

    const room = () => { const s = stage(); return s?.world.currentRoom ? s.world.room(s.world.currentRoom) ?? null : null; };
    const isDark = (): boolean => { const s = stage(), r = room(); return !!s && !!r && !s.world.roomLightsOn(r.id); };
    /** Im Schlafsaal brennt das Nachtlicht: Fällt nur die Taschenlampe aus, wird es dort nicht schwarz. */
    const hatNachtlicht = (): boolean => room()?.id === 'schlafsaal';
    const isSafe = (): boolean => !!room()?.def.tags?.includes('sicher');
    const isBusy = (): boolean => mechanics > 0 || grace > 0 || player.movementLocked || !!player.view || !!ctx.services.tryGet('ui')?.isMenuOpen() || sequence !== null || pale !== null || wesen.active !== null || besuch.active !== null || cctv.active;
    /** Die Webcam sieht das Gesicht, aber es schaut nicht hin. */
    const isAway = (): boolean => { const c = ctx.sensors.camera; return c.faceVisible && (c.lookingAway || c.eyesClosed); };
    const forward = (): { x: number; z: number } => ({ x: -Math.sin(player.yaw), z: -Math.cos(player.yaw) });
    const facing = (x: number, z: number): number => deg(Math.atan2(player.position.x - x, player.position.z - z));
    const dist = (x: number, z: number): number => Math.hypot(x - player.position.x, z - player.position.z);
    const vec = (x: number, z: number, y = 1.2): THREE.Vector3 => new THREE.Vector3(x, (room()?.def.y ?? 0) + y, z);
    const sound = (id: string, at?: THREE.Vector3, volume = 1): void => { audio()?.play(id, { position: at, volume }); };
    const haunted = (id: string): void => { ctx.bus.emit('dread:haunt', { id }); if (ctx.debug) console.info(`[dread] ${id}`); };

    const box = new THREE.Box3();
    const spotOnScreen = (x: number, z: number): boolean => {
      const s = stage(); if (!s) return false;
      const y = room()?.def.y ?? 0;
      box.min.set(x - 0.3, y, z - 0.3); box.max.set(x + 0.3, y + 1.9, z + 0.3);
      return s.world.isOnScreen(box);
    };
    /** Kann dort eine Figur stehen? Im Raum, nicht in Möbeln oder Wänden. */
    const spotFree = (x: number, z: number, r = room(), margin = 0.5): boolean => {
      const s = stage(); if (!s || !r) return false;
      const d = r.def;
      if (x < d.x + margin || x > d.x + d.w - margin || z < d.z + margin || z > d.z + d.d - margin) return false;
      const y = d.y ?? 0;
      for (const b of s.world.colliders()) {
        if (b.enabled === false || b.minY > y + 1.6 || b.maxY < y + 0.1) continue;
        const gap = Math.min(0.3, margin);
        if (x > b.minX - gap && x < b.maxX + gap && z > b.minZ - gap && z < b.maxZ + gap) return false;
      }
      return true;
    };
    const propsHere = (types: Set<string>) => {
      const s = stage(), r = room(); if (!s || !r) return [];
      return [...r.props.values()].filter((p) => types.has(p.def.type) && !KEEP.has(p.id) && !own(p.id) && !p.item);
    };
    const figuresHere = () => {
      const r = room(); if (!r) return [];
      return [...r.props.values()].filter((p) => p.def.type === 'rohling' && !p.id.startsWith('spiegelbild') && !own(p.id));
    };
    const doorsNear = (min: number, max: number) => {
      const s = stage(); if (!s) return [];
      return s.world.doors().filter((d) => d.enabled && d.id !== 'glastuer' && d.rooms.includes(room()?.id ?? '') && dist(d.center.x, d.center.z) >= min && dist(d.center.x, d.center.z) <= max);
    };
    const doorOnScreen = (d: { center: THREE.Vector3 }): boolean => {
      box.setFromCenterAndSize(d.center, new THREE.Vector3(1.4, 2.2, 1.4));
      return !!stage()?.world.isOnScreen(box);
    };

    /** Ist der Weg zur Tür frei? Geprüft wird bis kurz davor, das Türblatt selbst zählt nicht. */
    const lineToDoor = (d: Door): boolean => {
      const k = 1 - 0.5 / Math.max(dist(d.center.x, d.center.z), 0.6);
      return lineTo(player.position.x + (d.center.x - player.position.x) * k, player.position.z + (d.center.z - player.position.z) * k);
    };

    // ---------------------------------------------------------------- Dunkelheit (gehört diesem Modul)
    let creep = 0;
    let blackout = 0;
    /** Kurze Schwärze der Wesen: Restzeit und aktuelle Stärke. */
    let snapLeft = 0, snap = 0;
    let appliedDark = -1;
    const applyDarkness = (): void => {
      const v = Math.max(creep, blackout, snap);
      if (Math.abs(v - appliedDark) < 0.004) return;
      appliedDark = v;
      stage()?.style?.fx?.setDarkness(v);
    };

    /** Steht nichts zwischen dem Auge des Spielers und einer Figur an dieser Stelle? Kopf oder Brust frei genügt. */
    const eye = new THREE.Vector3();
    const lineTo = (x: number, z: number, y = room()?.def.y ?? 0): boolean => {
      const s = stage(); if (!s) return false;
      player.eyePosition(eye);
      const boxes = s.world.colliders();
      return clearLine(eye, { x, y: y + 1.65, z }, boxes) || clearLine(eye, { x, y: y + 1.1, z }, boxes);
    };

    // ---------------------------------------------------------------- Die Gestalt
    let figure: Figure | null = null;
    let figureBuilt = false;
    const placeFigure = (x: number, z: number, mode: Figure['mode'], hold: number, r = room()): boolean => {
      const s = stage();
      if (!s || !r || r.def.stairs) return false;
      const lx = x - r.def.x, lz = z - r.def.z, rot = facing(x, z);
      // Steht sie noch in einem anderen Raum, wird sie dort abgebaut und hier neu aufgestellt.
      const old = s.world.prop(FIGURE);
      if (figureBuilt && old && old.roomId !== r.id) { s.world.removeProp(FIGURE); figureBuilt = false; }
      if (figureBuilt && s.world.room(r.id)?.extraProps.some((p) => p.id === FIGURE)) s.world.changeProp(FIGURE, { x: lx, z: lz, rot, hidden: false }, 'now');
      else { s.world.removeProp(FIGURE); s.world.spawnProp(r.id, { id: FIGURE, type: 'rohling', x: lx, z: lz, rot, params: { solid: false, wer: 'tapetenmann' } }); figureBuilt = true; }
      const body = s.world.prop(FIGURE)?.api as unknown as PropApi | undefined;
      body?.setPose?.(null); body?.setFace?.(null);
      figure = { mode, age: 0, seen: 0, hold, x, z, after: mode === 'watch' && act() >= 3 && Math.random() < 0.4 };
      return true;
    };
    const hideFigure = (when: 'now' | 'offscreen' = 'now'): void => {
      figure = null;
      if (figureBuilt) stage()?.world.changeProp(FIGURE, { hidden: true }, when);
    };
    /** Sie ist weg: kurzer Bandriss, der Raumton sackt ab. Kein Knall, das Loch im Ton ist der Schreck. */
    const vanish = (): void => {
      const f = figure;
      hideFigure('now');
      stage()?.style?.fx?.glitch(soft() ? 0.15 : 0.35, 0.12);
      audio()?.duck?.(0.7, 1.6);
      if (!soft()) sound('glitch', undefined, 0.35);
      // Manchmal ist sie danach nicht weg, sondern hinter dir.
      if (f?.after) later(rnd(1.4, 2.2), () => { const fw = forward(); sound('breath', vec(player.position.x - fw.x * 0.5, player.position.z - fw.z * 0.5, 1.5), 1.1); });
    };
    /** Sieht der Spieler die Gestalt wirklich durch die offene Tür, oder nur die Wand davor? */
    const throughDoor = (f: Figure, d: Door): boolean => {
      if (!doorOnScreen(d) || !stage()?.world.isPropOnScreen(FIGURE)) return false;
      const p = player.position, x = d.place.axis === 'x';
      const from = x ? p.z : p.x, to = x ? f.z : f.x;
      if (Math.abs(to - from) < 0.01) return false;
      const k = (d.place.plane - from) / (to - from);
      const u = x ? p.x + (f.x - p.x) * k : p.z + (f.z - p.z) * k;
      return k > 0 && k < 1 && Math.abs(u - d.place.at) < d.place.width / 2;
    };
    /** In der Tür: einmal gesehen, zieht sie die Tür langsam zu. Wer nachsieht, findet einen leeren Raum. */
    const updateDoorway = (f: Figure, dt: number): void => {
      const d = f.door!;
      if (f.seen === 0 && !throughDoor(f, d)) {
        if (f.age > 40 || dist(d.center.x, d.center.z) < 2) { hideFigure('offscreen'); if (!doorOnScreen(d)) d.close(); }
        return;
      }
      if (f.seen === 0) { audio()?.duck?.(0.6, 3); sound('sub_boom', undefined, 0.25); }
      const before = f.seen;
      f.seen += dt;
      if (before < f.hold && f.seen >= f.hold) { d.close(); sound('door_creak', d.center.clone(), 1); }
      if (f.seen > f.hold && (!d.isOpen || f.seen > f.hold + 2.5)) hideFigure('now');
    };
    /** Vom echten Bildschirm weggesehen, und beim Zurücksehen steht sie direkt davor. */
    const updateNear = (f: Figure, dt: number): void => {
      if (isAway() && f.age < 25) return;
      if (f.seen === 0) void audio()?.shock?.('hit', { intensity: 0.85, gap: 0 });
      f.seen += dt;
      if (f.seen > f.hold) { hideFigure('now'); snapLeft = Math.max(snapLeft, 0.3); stage()?.style?.fx?.glitch(0.6, 0.18); }
    };
    const updateFigure = (dt: number): void => {
      const f = figure, s = stage();
      if (!f || !s) return;
      f.age += dt;
      const api = s.world.prop(FIGURE)?.api as unknown as PropApi | undefined;
      const fw = forward(), d = dist(f.x, f.z);
      const inView = s.world.isPropOnScreen(FIGURE) && ((f.x - player.position.x) * fw.x + (f.z - player.position.z) * fw.z) / (d || 1) > 0.8 && lineTo(f.x, f.z);
      if (!inView) api?.lookAt?.(player.position.x, player.position.z, 85);
      if (f.mode === 'flash') return; // führt die Ausfall-Sequenz
      if (f.mode === 'doorway') { updateDoorway(f, dt); return; }
      if (f.mode === 'near') { updateNear(f, dt); return; }
      if (inView) {
        if (f.seen === 0) { audio()?.duck?.(0.6, 2.5); sound('sub_boom', undefined, 0.25); }
        f.seen += dt;
        const cam = ctx.sensors.camera;
        const blinked = lastBlink !== cam.blinkCount || (cam.eyesClosed && cam.faceVisible);
        if (f.seen > f.hold || (f.seen > 0.25 && blinked) || d < (f.mode === 'behind' ? 0 : 3)) vanish();
      } else if (f.age > (f.mode === 'behind' ? 16 : 45) && !f.seen) hideFigure('offscreen');
      else if (f.seen > 0 && f.seen < f.hold) vanish(); // einmal gesehen, weggedreht: beim Zurückdrehen ist sie nicht mehr da
    };

    // ---------------------------------------------------------------- Das blasse Andenken
    let pale: { x: number; z: number; age: number; looked: number; away: number; step: number; seen: boolean } | null = null;
    const placePale = (x: number, z: number): boolean => {
      const s = stage(), r = room();
      if (!s || !r || r.def.stairs) return false;
      const at = { x: x - r.def.x, z: z - r.def.z, rot: facing(x, z) };
      if (s.world.prop(PALE)?.roomId === r.id) s.world.changeProp(PALE, { ...at, hidden: false }, 'now');
      else { s.world.removeProp(PALE); s.world.spawnProp(r.id, { id: PALE, type: 'rohling', ...at, params: { solid: false, color: 'paper' } }); }
      return true;
    };
    const hidePale = (): void => { if (!pale) return; pale = null; stage()?.world.changeProp(PALE, { hidden: true }, 'now'); };
    const paleCopy = (): boolean => {
      if (figure || pale || sequence) return false;
      const spot = findSpot(false, 4.2);
      if (!spot || !placePale(spot.x, spot.z)) return false;
      pale = { ...spot, age: 0, looked: 0, away: 0, step: 0, seen: false };
      sound('barefoot_step', vec(spot.x, spot.z, 0.1), 1);
      return true;
    };
    const updatePale = (dt: number): void => {
      const p = pale, s = stage();
      if (!p || !s) return;
      p.age += dt;
      const cam = ctx.sensors.camera, fw = forward(), d = dist(p.x, p.z);
      const inView = s.world.isPropOnScreen(PALE) && ((p.x - player.position.x) * fw.x + (p.z - player.position.z) * fw.z) / (d || 1) > 0.72 && lineTo(p.x, p.z);
      const looking = inView && !(cam.faceVisible && (cam.eyesClosed || cam.lookingAway));
      if (!looking) {
        p.away += dt;
        if (p.seen ? p.away > PALE_RULE.lose : p.age > 40) {
          if (p.seen) { audio()?.duck?.(0.4, 1.5); sound('breath', vec(p.x, p.z, 1.5), 0.7); }
          hidePale();
        }
        return;
      }
      if (!p.seen) { p.seen = true; audio()?.duck?.(0.7, 3); sound('sub_boom', undefined, 0.35); }
      p.away = 0;
      p.looked += dt;
      const free = PALE_RULE.free * (soft() ? 1.8 : 1) * rulesFor(ctx.settings.difficulty).mercy;
      if (p.looked < free) return;
      ctx.completeness.giveRate('give.looked', PALE_RULE.perSecond, dt);
      if ((p.step -= dt) > 0) return;
      p.step = PALE_RULE.stepEvery;
      const go = Math.min(PALE_RULE.step, d - PALE_RULE.reach + 0.1);
      const x = p.x + ((player.position.x - p.x) / d) * go, z = p.z + ((player.position.z - p.z) / d) * go;
      if (d <= PALE_RULE.reach + 0.05) {
        hidePale();
        ctx.services.tryGet('horror')?.scriptedShock?.('blasses_andenken', 0.95);
        ctx.completeness.give('give.reached', PALE_RULE.reached);
        planner.noteApparition();
        return;
      }
      // Möbel halten es nicht auf, es ist ja nur ein Bild von dir. Wände schon: Es bleibt immer im selben Raum.
      p.x = x; p.z = z;
      placePale(x, z);
      (s.world.prop(PALE)?.api as unknown as PropApi | undefined)?.setArms?.(clamp(80 - d * 14, 0, 70), clamp(80 - d * 14, 0, 70));
      sound('barefoot_step', vec(x, z, 0.1), 1.2);
      stage()?.style?.fx?.glitch(soft() ? 0.1 : 0.25, 0.08);
    };

    // ---------------------------------------------------------------- Kleinigkeiten
    const turnToYou = (now = false): boolean => {
      const s = stage(); if (!s) return false;
      const list = propsHere(TURNABLE).filter((p) => now === s.world.isPropOnScreen(p.id) && dist(p.group.position.x, p.group.position.z) > 1.1);
      if (!list.length) return false;
      const n = now ? 1 : Math.min(list.length, 1 + Math.floor(Math.random() * Math.min(3, act())));
      for (const p of list.sort(() => Math.random() - 0.5).slice(0, n)) {
        s.world.changeProp(p.id, { rot: facing(p.group.position.x, p.group.position.z) }, now ? 'now' : 'offscreen');
      }
      return true;
    };
    const headsFollow = (): boolean => {
      const s = stage(); if (!s) return false;
      let any = false;
      for (const p of figuresHere()) {
        if (s.world.isPropOnScreen(p.id)) continue;
        (p.api as unknown as PropApi).lookAt?.(player.position.x, player.position.z, 80);
        any = true;
      }
      return any;
    };
    const movedCloser = (now = false): boolean => {
      const s = stage(), r = room(); if (!s || !r) return false;
      const passages = s.world.passages().filter((p) => p.a === r.id || p.b === r.id);
      const list = propsHere(MOVABLE).filter((p) => now === s.world.isPropOnScreen(p.id));
      for (const p of list.sort(() => Math.random() - 0.5)) {
        const gx = p.group.position.x, gz = p.group.position.z, d = dist(gx, gz);
        if (d < 2.2 || d > 9) continue;
        const step = Math.min(rnd(0.5, 0.9), d - 1.5);
        const x = gx + ((player.position.x - gx) / d) * step, z = gz + ((player.position.z - gz) / d) * step;
        // Nicht in Durchgänge schieben und nicht in andere Möbel
        if (passages.some((q) => Math.hypot(q.x - x, q.z - z) < 1.4)) continue;
        for (const c of p.colliders) c.enabled = false;
        const free = spotFree(x, z);
        for (const c of p.colliders) c.enabled = true;
        if (!free) continue;
        s.world.changeProp(p.id, { x: x - r.def.x, z: z - r.def.z }, now ? 'now' : 'offscreen');
        return true;
      }
      return false;
    };
    const doorAjar = (): boolean => {
      const d = pickOne(doorsNear(2, 9).filter((x) => !x.locked && !x.isOpen && !doorOnScreen(x)));
      if (!d) return false;
      d.open('script', 0.28);
      return true;
    };
    const lightFlick = (): boolean => {
      const s = stage(), r = room();
      if (!s || !r || !s.world.roomLightsOn(r.id) || r.def.open || ctx.settings.reduceFlashes) return false;
      const id = r.id;
      sound('flicker', undefined, 0.5);
      const off = (t: number, len: number): void => { later(t, () => s.world.setRoomLights(id, false)); later(t + len, () => s.world.setRoomLights(id, true)); };
      off(0, 0.08); off(0.22, 0.05); if (act() >= 3) off(0.7, 0.35);
      return true;
    };

    // ---------------------------------------------------------------- Zeichen
    const knock = (count = 3): boolean => {
      const d = pickOne(doorsNear(2.5, 12).filter((x) => !x.isOpen));
      const fw = forward();
      const at = d ? d.center.clone() : vec(player.position.x - fw.x * 6, player.position.z - fw.z * 6);
      audio()?.play('knock', { position: at, volume: 1 });
      void count;
      if (d && act() >= 3 && Math.random() < 0.5) later(rnd(1.4, 2.4), () => d.rattle(0.6));
      return true;
    };
    const stepsBehind = (): boolean => {
      const st = audio()?.engine?.stalker;
      if (!st || st.active) return false;
      st.start({ distance: 8, minDistance: act() >= 4 ? 1.6 : 3, approach: 0.3 + act() * 0.05, surface: audio()?.surface ?? 'wood', breathBelow: 2.4 });
      later(rnd(14, 24), () => st.stop());
      return true;
    };
    const farSlam = (): boolean => {
      const fw = forward();
      sound('door_slam', vec(player.position.x - fw.x * 11, player.position.z - fw.z * 11), 0.8);
      later(rnd(2, 3.5), () => { const f2 = forward(); sound('creak', vec(player.position.x - f2.x * 7, player.position.z - f2.z * 7), 0.9); });
      return true;
    };
    const scratch = (): boolean => {
      // Etwas kratzt in der Wand neben dir entlang, von vorn nach hinten.
      const side = Math.random() < 0.5 ? -1 : 1;
      for (let i = 0; i < 5; i++) later(i * 0.55, () => {
        const fw = forward(), k = 2.2 - i * 1.1;
        sound('scratch', vec(player.position.x + fw.x * k - fw.z * side * 1.4, player.position.z + fw.z * k + fw.x * side * 1.4, 1.0), 0.9);
      });
      return true;
    };

    // ---------------------------------------------------------------- Erscheinungen
    /** Platz für die Gestalt suchen: weit weg, hinter dem Rücken (oder, wenn der Spieler real wegsieht, mitten im Bild). */
    const findSpot = (inView: boolean, min: number): { x: number; z: number } | null => {
      const r = room(); if (!r || r.def.stairs) return null;
      const want = Math.max(min, 11 - Number(ctx.flags.get('dread_seen', 0)) * 1.1);
      let best: { x: number; z: number } | null = null, score = 0;
      for (let x = r.def.x + 0.7; x <= r.def.x + r.def.w - 0.7; x += 0.7) for (let z = r.def.z + 0.7; z <= r.def.z + r.def.d - 0.7; z += 0.7) {
        const d = dist(x, z);
        if (d < min || d > 14 || spotOnScreen(x, z) !== inView || !spotFree(x, z) || (inView && !lineTo(x, z))) continue;
        // Jedes Mal ein Stück näher als beim letzten Mal.
        const sc = (16 - Math.abs(d - want)) * (0.85 + Math.random() * 0.3);
        if (sc > score) { score = sc; best = { x, z }; }
      }
      return best;
    };
    const watcher = (inView = false): boolean => {
      if (figure) return false;
      const spot = findSpot(inView, act() >= 3 ? 3.8 : 4.6);
      if (!spot) return false;
      ctx.flags.inc('dread_seen');
      return placeFigure(spot.x, spot.z, 'watch', soft() ? 1.6 : [0, 0, 1.2, 0.85, 0.6][act()] ?? 1);
    };

    /** Der Ausfall: Licht stottert und ist weg. Schritte kommen von vorn. Wenn es wiederkommt, steht jemand im Kegel. */
    let sequence: ((dt: number) => void) | null = null;
    const torchFail = (): boolean => {
      if (!isDark() || hatNachtlicht() || !torchOn || figure || sequence) return false;
      const a = act(), calm = ctx.settings.reduceFlashes;
      const darkFor = rnd(2.8, 4.2), near = soft() ? 4.8 : a >= 3 ? 1.9 : 4.2;
      let t = 0, shown = false, stage2 = 0;
      sound('flicker', undefined, 0.8);
      audio()?.duck?.(0.75, darkFor + 1.5);
      later(0.7, () => sound('power_down', undefined, 0.6));
      // Schritte kommen im Dunkeln näher
      [0.9, 1.7, 2.4].forEach((at, i) => later(0.7 + at * (darkFor / 3.2), () => {
        const fw = forward(), k = 6 - i * 1.6;
        sound('footstep', vec(player.position.x + fw.x * k, player.position.z + fw.z * k, 0.1), 1.2);
      }));
      if (a >= 3 && !soft()) later(0.7 + darkFor - 0.5, () => { const fw = forward(); sound('breath', vec(player.position.x + fw.x * 1.2, player.position.z + fw.z * 1.2, 1.5), 1.2); });
      sequence = (dt) => {
        t += dt;
        if (t < 0.7) blackout = calm ? t / 0.7 : (Math.floor(t / 0.07) % 3 === 0 ? 0.15 : 0.95);
        else if (t < 0.7 + darkFor) blackout = 1;
        else if (!shown) {
          shown = true;
          // Vor dem Spieler aufstellen; passt die Stelle nicht, etwas weiter weg oder gar nicht.
          const fw = forward();
          for (const k of [near, near + 1.2, near + 2.4, near - 0.7]) {
            const x = player.position.x + fw.x * k, z = player.position.z + fw.z * k;
            if (k > 1.2 && spotFree(x, z) && lineTo(x, z) && placeFigure(x, z, 'flash', 0)) {
              const api = stage()?.world.prop(FIGURE)?.api as unknown as PropApi | undefined;
              if (a >= 3 && !soft() && k < 3) { api?.setPose?.('packen'); api?.setFace?.('schrei'); }
              break;
            }
          }
          blackout = 0;
          sound('power_up', undefined, 0.6);
          if (figure && a >= 3 && !soft()) void audio()?.shock?.('hit', { intensity: 0.7 });
          else if (figure) sound('sub_boom', undefined, 0.5);
          stage2 = t;
        } else if (t < stage2 + (soft() ? 0.9 : 0.45)) blackout = 0;
        else if (t < stage2 + (soft() ? 1.05 : 0.6)) { blackout = 1; if (figure) hideFigure('now'); }
        else { blackout = 0; sequence = null; if (figure) hideFigure('now'); }
      };
      return true;
    };

    /** Türen hinter dem Rücken, hinter denen Platz für die Gestalt ist. */
    const doorwaySpots = (): { door: Door; x: number; z: number; other: NonNullable<ReturnType<typeof room>> }[] => {
      const s = stage(), r = room();
      if (!s || !r || r.def.stairs) return [];
      return doorsNear(3, 9).flatMap((d) => {
        if (d.locked || doorOnScreen(d)) return [];
        const other = s.world.room(d.rooms[0] === r.id ? d.rooms[1] : d.rooms[0]);
        if (!other || other.def.stairs || other.def.open || other.def.tags?.includes('sicher')) return [];
        const x = d.place.axis === 'x', here = x ? player.position.z : player.position.x;
        const plane = d.place.plane + (here < d.place.plane ? 1 : -1) * 1.15;
        const px = x ? d.place.at : plane, pz = x ? plane : d.place.at;
        return spotFree(px, pz, other) ? [{ door: d, x: px, z: pz, other }] : [];
      });
    };
    /** Jemand steht in der Tür, durch die du gekommen bist. */
    const doorway = (): boolean => {
      if (figure) return false;
      const spot = pickOne(doorwaySpots());
      if (!spot || !placeFigure(spot.x, spot.z, 'doorway', soft() ? 1.4 : 0.9, spot.other)) return false;
      spot.door.open('script');
      figure!.door = spot.door;
      return true;
    };

    /**
     * Der Kreis: Licht aus, nackte Schritte gehen einmal ganz um den Spieler herum. Wer still bleibt, dem passiert nichts,
     * nur die Stühle stehen danach anders. Wer einen Laut macht, bei dem bleiben sie stehen, und er bekommt Besuch.
     */
    const circle = (): boolean => {
      if (!isDark() || hatNachtlicht() || !torchOn || figure || sequence) return false;
      const start = rnd(120, 240), dir = Math.random() < 0.5 ? -1 : 1, steps = 11, every = 0.62;
      const at = (deg: number, d: number, h: number): THREE.Vector3 => {
        const a = player.yaw - THREE.MathUtils.degToRad(deg);
        return vec(player.position.x - Math.sin(a) * d, player.position.z - Math.cos(a) * d, h);
      };
      let t = 0, done = 0, caught = -1, angle = start, end = 1.4 + steps * every + 1.6;
      sound('power_down', undefined, 0.6);
      audio()?.duck?.(0.8, end);
      sequence = (dt) => {
        t += dt;
        blackout = t < 0.5 ? t / 0.5 : 1;
        const m = ctx.sensors.mic;
        if (caught < 0 && done > 1 && (m.speaking || m.screaming || ctx.services.tryGet('mic')?.signals()?.spike)) {
          caught = t; end = t + 2.6;
          // Es hat dich gehört: Stille, dann ein Atem genau dort, wo die Schritte aufgehört haben.
          later(1, () => { sound('breath', at(angle, 0.4, 1.5), 1.4); });
          later(1.9, () => { sound('whisper', at(angle, 0.3, 1.5), 1.3); });
        }
        if (caught < 0 && done < steps && t > 1.4 + done * every) {
          angle = start + dir * (360 / (steps - 1)) * done;
          sound('footstep', at(angle, 2.4 - done * 0.1, 0.1), 1.25);
          done++;
        }
        if (t < end) return;
        blackout = 0; sequence = null;
        sound('power_up', undefined, 0.5);
        if (caught < 0) { turnToYou(); turnToYou(true); return; }
        const p = at(angle, soft() ? 3 : 1.6, 0);
        if (spotFree(p.x, p.z)) placeFigure(p.x, p.z, 'behind', 0.35);
      };
      return true;
    };

    const toBuffer = (c: { data: Float32Array; sampleRate: number }): AudioBuffer => {
      const b = new AudioBuffer({ length: c.data.length, sampleRate: c.sampleRate, numberOfChannels: 1 });
      b.copyToChannel(c.data as Float32Array<ArrayBuffer>, 0);
      return b;
    };
    let repeated = -1;
    /** Etwas, das der Spieler vor einer Weile wirklich gesagt hat, kommt aus dem Nebenraum zurück (nur Arbeitsspeicher). */
    const recall = (): AudioBuffer | null => {
      const mic = ctx.services.tryGet('mic');
      if (ctx.sensors.mode !== 'live' || !mic) return null;
      for (let i = 0; i < 4; i++) {
        const c = mic.pickClip({ cls: 'speech', minS: 0.6, maxS: 4 });
        if (!c || performance.now() / 1000 - c.t < 25) continue;
        return toBuffer(c);
      }
      return null;
    };
    /** Der letzte Schnipsel, wenn er wirklich eben erst gesprochen wurde. */
    const justSaid = (): AudioBuffer | null => {
      const clips = ctx.sensors.mode === 'live' ? ctx.services.tryGet('mic')?.live.sys.recorder.clips : undefined;
      const c = clips?.reduce((a, b) => (b.id > a.id ? b : a), clips[0]);
      return c && c.id !== repeated ? (repeated = c.id, toBuffer(c)) : null;
    };
    const ownWords = (): boolean => {
      const a = audio(), b = a?.voiceBusy?.() ? null : recall();
      if (!a?.playBuffer || !b) return false;
      const d = pickOne(doorsNear(2.5, 12).filter((x) => !x.isOpen)), fw = forward();
      const pos = d ? d.center.clone() : vec(player.position.x - fw.x * 5, player.position.z - fw.z * 5, 1.5);
      a.duck?.(0.5, b.duration + 1);
      a.playBuffer(b, { position: pos, volume: 0.9, effect: 'mimic' });
      if (ctx.settings.subtitles) ctx.services.tryGet('ui')?.subtitle(line('SUB_09').text, { duration: b.duration + 0.5 });
      if (d && Math.random() < 0.5) later(b.duration + rnd(1.2, 2), () => sound('knock', pos));
      return true;
    };

    /** Atmet mit: Eine Weile lang kommt nach jedem Atemzug des Spielers einer von hinten. Der letzte kommt von allein. */
    let syncLeft = 0, syncCount = 0, wasBreath = false;
    const breathBehind = (gain: number): void => { const fw = forward(); sound('breath', vec(player.position.x - fw.x * 0.8, player.position.z - fw.z * 0.8, 1.5), gain); };
    const breathSync = (): boolean => { syncLeft = 26; syncCount = 0; wasBreath = false; return true; };
    const updateSync = (dt: number): void => {
      if (syncLeft <= 0) return;
      syncLeft -= dt;
      const breath = ctx.sensors.mic.voiceClass === 'breath';
      if (wasBreath && !breath && syncCount < 5) { syncCount++; later(0.35, () => breathBehind(0.6 + syncCount * 0.12)); }
      wasBreath = breath;
      if (syncLeft <= 0) breathBehind(1.2);
    };

    // ---------------------------------------------------------------- Figuren mit eigenem Verhalten
    const env: WesenEnv = {
      ctx, stage, act, soft, isDark, torchOn: () => torchOn, sound, later, spotOnScreen,
      duck: (amount, seconds) => audio()?.duck?.(amount, seconds),
      shock: (intensity) => { if (soft()) sound('sub_boom', undefined, 0.4); else void audio()?.shock?.('hit', { intensity, gap: 0 }); },
      dark: (seconds) => { snapLeft = Math.max(snapLeft, seconds); },
      spotFree: (x, z, id, margin) => spotFree(x, z, id ? stage()?.world.room(id) ?? null : room(), margin),
      findSpot: (min) => findSpot(false, min),
      doorways: () => doorwaySpots().map((d) => ({ door: d.door, room: d.other.id })),
    };
    const wesen = createWesen(env);
    const besuch = createBesuch({
      ...env,
      doorsAhead: () => doorsNear(2.6, 8).filter((d) => !d.locked && !d.isOpen && doorOnScreen(d) && lineToDoor(d)),
      ownVoice: (at, fresh) => {
        const a = audio(), b = fresh ? justSaid() ?? recall() : recall();
        if (!a?.playBuffer || !b) return 0;
        a.playBuffer(b, { position: at, volume: 1, effect: 'mimic' });
        if (ctx.settings.subtitles) ctx.services.tryGet('ui')?.subtitle(line('SUB_09').text, { duration: b.duration + 0.5 });
        return b.duration;
      },
    });

    const HAUNT: Record<HauntId, () => boolean> = {
      follower: () => wesen.start('follower'), peek: () => wesen.start('peek'), mimic: () => wesen.start('mimic'),
      corner: () => wesen.start('corner'), skitter: () => wesen.start('skitter'), ceiling: () => wesen.start('ceiling'),
      gast: () => besuch.start('gast'), gast_leer: () => besuch.start('gast_leer'), nachsprecher: () => besuch.start('nachsprecher'),
      versammlung: () => besuch.start('versammlung'), lockvogel: () => besuch.start('lockvogel'),
      turn_to_you: () => turnToYou(), heads_follow: headsFollow, moved_closer: () => movedCloser(), door_ajar: doorAjar, light_flick: lightFlick,
      knock: () => knock(), steps_behind: stepsBehind, far_slam: farSlam, scratch, own_words: ownWords, breath_sync: breathSync,
      watcher: () => watcher(), torch_fail: torchFail, doorway, circle, pale: paleCopy,
    };
    /** Vorab-Prüfung für den Taktgeber, ohne etwas auszulösen. */
    const wesenCan = (id: 'follower' | 'peek' | 'mimic' | 'corner' | 'skitter' | 'ceiling') => (): boolean => !figure && !sequence && wesen.can(id);
    const besuchCan = (id: BesuchId) => (): boolean => !figure && !sequence && besuch.can(id);
    const CAN: Partial<Record<HauntId, () => boolean>> = {
      follower: wesenCan('follower'), peek: wesenCan('peek'), mimic: wesenCan('mimic'), corner: wesenCan('corner'), skitter: wesenCan('skitter'), ceiling: wesenCan('ceiling'),
      gast: besuchCan('gast'), gast_leer: besuchCan('gast_leer'), nachsprecher: besuchCan('nachsprecher'), versammlung: besuchCan('versammlung'), lockvogel: besuchCan('lockvogel'),
      turn_to_you: () => propsHere(TURNABLE).length > 0,
      heads_follow: () => figuresHere().length > 0,
      moved_closer: () => propsHere(MOVABLE).length > 0,
      door_ajar: () => doorsNear(2, 9).some((d) => !d.locked && !d.isOpen),
      steps_behind: () => !!audio()?.engine && !audio()!.engine!.stalker.active,
      watcher: () => !figure && !room()?.def.stairs && (room()?.def.w ?? 0) * (room()?.def.d ?? 0) > 20,
      torch_fail: () => torchOn && !figure,
      circle: () => torchOn && !figure && !sequence,
      doorway: () => !figure && doorwaySpots().length > 0,
      own_words: () => !audio()?.voiceBusy?.() && !!recall(),
      pale: () => !!ctx.flags.get('mappe_geprueft') && !figure && !sequence && (room()?.def.w ?? 0) * (room()?.def.d ?? 0) > 20,
    };
    const fire = (id: HauntId): boolean => {
      const ok = HAUNT[id]();
      if (ok) haunted(id);
      return ok;
    };

    // ---------------------------------------------------------------- Reaktionen auf Mikro und Webcam
    const nearFace = (): boolean => {
      const fw = forward();
      for (const k of [1.15, 1.5]) {
        const x = player.position.x + fw.x * k, z = player.position.z + fw.z * k;
        if (!spotFree(x, z) || !lineTo(x, z) || !placeFigure(x, z, 'near', 0.45)) continue;
        const api = stage()?.world.prop(FIGURE)?.api as unknown as PropApi | undefined;
        api?.setPose?.('packen'); api?.setFace?.('schrei');
        return true;
      }
      return false;
    };
    /** Besonders finstere Räume (Raum-Tag `finster`): Beim ersten Betreten kommt sicher eine Erscheinung, am liebsten eine, die nur im Dunkeln geht. */
    const finster = new Set<string>();
    let finsterRoom: string | null = null, finsterIn = 0, finsterTries = 0, finsterRest = 0;
    const updateFinster = (dt: number, a: number): void => {
      const r = room();
      finsterRest -= dt;
      if (a < 2 || !r?.def.tags?.includes('finster') || finster.has(r.id)) { finsterRoom = null; return; }
      if (finsterRoom !== r.id) { finsterRoom = r.id; finsterIn = rnd(5, 9); finsterTries = 0; }
      if (!isDark() || !torchOn || planner.isQuiet || finsterRest > 0 || (finsterIn -= dt) > 0) return;
      // Was er am seltensten hatte, zuerst, bei Gleichstand das, was nur im Dunkeln geht. Sonst wäre es fast immer der Lampenausfall.
      const pool = HAUNTS.filter((h) => h.tier === 'apparition' && h.dark !== false && h.minAct <= a && (CAN[h.id]?.() ?? true))
        .map((h) => ({ id: h.id, rank: planner.timesUsed(h.id) - (h.dark ? 0.6 : 0) + Math.random() * 0.5 })).sort((x, y) => x.rank - y.rank);
      const ok = pool.find((h) => fire(h.id));
      if (ok) { planner.noteApparition(ok.id); finsterRest = 80; } // mehrere finstere Räume hintereinander: nicht in jedem sofort
      if (ok || ++finsterTries >= 6) finster.add(r.id);
      else finsterIn = 3;
    };

    let spoke = 0, silentAfter = 0, answerCd = 60;
    let awayCd = 30, stillCd = 40, breathYaw = 0;
    const reactions = (dt: number, a: number): void => {
      const mic = ctx.sensors.mic;
      answerCd -= dt; awayCd -= dt; stillCd -= dt;
      if (a < 2) return;

      // Wer spricht, bekommt Antwort: zweimal Klopfen von der nächsten Tür.
      if (mic.speaking) { spoke += dt; silentAfter = 0; }
      else if (spoke > 0) {
        silentAfter += dt;
        if (silentAfter > rnd(1.2, 1.8)) {
          if (spoke > 0.7 && answerCd <= 0 && !planner.isQuiet) {
            answerCd = rnd(90, 150);
            knock(2);
            if (a >= 3 && Math.random() < 0.4) later(1.6, () => { const fw = forward(); sound('whisper', vec(player.position.x - fw.x * 2.5, player.position.z - fw.z * 2.5, 1.4), 0.9); });
            haunted('answer');
          }
          spoke = 0;
        }
      }

      // Am echten Bildschirm vorbeigesehen oder Augen länger zu: Etwas im Bild hat sich verändert, wenn du zurückkommst.
      awayFor = isAway() ? awayFor + dt : 0;
      // Höchstens einmal je Akt, sonst traut sich niemand mehr, auf die Tastatur zu sehen.
      if (awayFor > 1.3 && a >= 3 && !soft() && !figure && !ctx.flags.get(`nah_akt${a}`) && planner.apparitionAllowed() && nearFace()) {
        ctx.flags.set(`nah_akt${a}`, true);
        awayCd = rnd(60, 90);
        planner.noteApparition(); haunted('away:face');
      }
      if (awayFor > 0.8 && awayCd <= 0) {
        awayCd = rnd(40, 70);
        if (a >= 3 && planner.apparitionAllowed() && Math.random() < 0.3 && watcher(true)) { planner.noteApparition(); haunted('away:watcher'); }
        else if (turnToYou(true) || movedCloser(true)) haunted('away:changed');
        else awayCd = 10;
      }

      // Im Dunkeln stehen geblieben: Jemand atmet hinter dir. Ab Akt 3 steht manchmal wirklich jemand da.
      if (isDark() && stillFor > 11 && stillCd <= 0 && !planner.isQuiet) {
        stillCd = rnd(110, 170);
        const fw = forward();
        sound('breath', vec(player.position.x - fw.x * 0.6, player.position.z - fw.z * 0.6, 1.5), 1);
        breathYaw = player.yaw;
        haunted('breath_behind');
        if (a >= 3 && !soft() && !figure && planner.apparitionAllowed() && Math.random() < 0.45) {
          const x = player.position.x - fw.x * 1.5, z = player.position.z - fw.z * 1.5;
          if (spotFree(x, z) && placeFigure(x, z, 'behind', 0.28)) planner.noteApparition();
        }
      }
      void breathYaw;
    };

    // ---------------------------------------------------------------- Ereignisse
    const reset = (): void => {
      timers.length = 0;
      sequence = null; blackout = 0; creep = 0; snap = snapLeft = 0; syncLeft = 0; applyDarkness();
      wesen.reset();
      besuch.stop();
      finsterRoom = null;
      hideFigure('now');
      hidePale();
      audio()?.engine?.stalker.stop();
      grace = 5;
    };
    const situationStart = (): void => { mechanics++; if (figure) hideFigure('now'); hidePale(); wesen.stop(); besuch.stop(); sequence = null; blackout = 0; syncLeft = 0; audio()?.engine?.stalker.stop(); };
    const situationEnd = (): void => { mechanics = Math.max(0, mechanics - 1); planner.noteShock(6); };
    const offs = [
      ctx.bus.on('horror:event' as never, ((e: { type: string; state?: string }) => {
        if (e.type !== 'mechanic') return;
        if (e.state === 'started') situationStart(); else situationEnd();
      }) as never),
      // Situationen anderer Abschnitte melden sich mit 'situation.on' / 'situation.off' (Absprache mit der Story).
      ctx.bus.on('story:cue', (e) => {
        const name = e.id.split(':')[0]; // die Story hängt den Namen der Szene an ('situation.on:platz')
        if (name === 'situation.on') situationStart();
        else if (name === 'situation.off') situationEnd();
      }),
      ctx.bus.on('horror:scare', () => planner.noteShock()),
      ctx.bus.on('dread:rest', ({ seconds }) => { grace = Math.max(grace, seconds); }),
      ctx.bus.on('world:flashlight' as never, ((e: { on: boolean }) => { torchOn = e.on; }) as never),
      ctx.bus.on('phase:change', () => { mechanics = 0; cctv.stop(); reset(); }),
      ctx.bus.on('player:respawn', () => { mechanics = 0; reset(); }),
      ctx.bus.on('world:room' as never, (() => {
        hidePale(); if (figure && figure.mode !== 'flash') hideFigure(figure.mode === 'doorway' ? 'offscreen' : 'now'); }) as never),
    ];
    cleanup = () => { for (const off of offs) off(); closeup.dispose(); cctv.stop(); reset(); };

    if (ctx.debug) (globalThis as Record<string, unknown>).__dread = { fire, planner, state: () => ({ can: (Object.keys(HAUNT) as HauntId[]).filter((h) => CAN[h]?.() ?? true), figure, wesen: wesen.active ?? besuch.active, where: wesen.where() ?? besuch.where(), torchOn, dark: isDark(), busy: isBusy(), safe: isSafe(), stillFor, awayFor, creep, blackout }) };

    // ---------------------------------------------------------------- Bild für Bild
    frame = (dt) => {
      if (!stage()) return;
      const a = act();
      grace = Math.max(0, grace - dt);
      for (let i = timers.length - 1; i >= 0; i--) if ((timers[i].t -= dt) <= 0) timers.splice(i, 1)[0].fn();
      stillFor = player.isMoving ? 0 : stillFor + dt;

      sequence?.(dt);
      updateFigure(dt);
      updatePale(dt);
      wesen.update(dt);
      besuch.update(dt);
      updateSync(dt);
      closeup.update(dt);
      cctv.update(dt);

      const busy = isBusy(), safe = isSafe(), dark = isDark();
      if (a >= 1 && !busy && !safe) {
        // Ab Akt 2 sehen dir alle Figuren im Raum nach, aber nur, solange du sie nicht im Bild hast.
        if (a >= 2) headsFollow();
        reactions(dt, a);
        updateFinster(dt, a);
      }
      planner.pace = rulesFor(ctx.settings.difficulty).hauntGap;
      const id = planner.update(dt, { act: a, busy, safe, dark }, (h) => CAN[h]?.() ?? true);
      if (id && !fire(id) && id === 'watcher') torchFail() && haunted('torch_fail');

      // Die Dunkelheit rückt näher, wenn man in ihr stehen bleibt, und weicht, sobald man sich bewegt.
      const want = a >= 2 && dark && !busy && !safe && stillFor > 14 ? Math.min(0.32, (stillFor - 14) * 0.018) : 0;
      // Schwärze der Wesen: sofort da, oder weich, wenn Lichtblitze abgeschaltet sind
      snapLeft = Math.max(0, snapLeft - dt);
      const rate = ctx.settings.reduceFlashes ? dt * 4 : 1;
      snap = clamp(snapLeft > 0 ? 1 : 0, snap - rate, snap + rate);
      creep += clamp(want - creep, -dt * 0.5, dt * 0.05);
      applyDarkness();
      lastBlink = ctx.sensors.camera.blinkCount;
    };
  },
  update(dt) { frame?.(dt); },
  dispose() { cleanup?.(); cleanup = null; frame = null; },
});
