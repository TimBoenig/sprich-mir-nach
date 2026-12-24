import * as THREE from 'three';
import type { GameContext } from '@core/context';
import type { SpawnPoint, WorldApi } from '@core/types';
import { createHandlampe } from './handlampe';
import { World, type MutationWhen, type PropOverride } from '../World';
import type { WorldStyle } from '../core/styleBridge';
import type { Interactable, UseContext } from '../interact/types';
import type { PropDef } from '../core/defs';
import { SPIEGEL_Z } from '../levels/abgleich';
import { studioMorgenrot } from '../levels/studioMorgenrot';
import { createSpiegelreihe } from './spiegelreihe';
import '../props';
import { setLabelMaterial } from '../build/shapes';
import { nextWaypoint } from './route';
import { DOORS, GUIDE, OBJECTS, PHASES, RECORD_LAMPS, SEATS, STORY_OWNED, ZONES, type ZoneDef } from './names';
import { surfaceColor, torchHit } from './torchHit';
import { adaptEyes, finsterAt } from './finster';
import { attachVoiceSources } from './voiceSource';
import { closeScreenView, configureScreenView } from '../props/screenView';
import { createSurroundings } from './surroundings';
import { HoldStation } from '../stations/kinds';
import { CLEAR, DAWN, QUIET, RainView, WeatherClock, weatherAt } from './weather';
import { createSetpieces } from './setpieces';
import { KOPIE_GANZ, kopieStand } from '../style/zubehoer';
import { MirrorFace } from './mirrorFace';
import { tr } from '../../i18n/lang';

/**
 * Die Welt im Spiel: hängt World (Räume, Türen, Requisiten) an Kern, Story und Horror.
 * - Dienst 'world' für den Kern (Kollision, Bodenhöhe, Startpunkte, benannte Objekte und Zonen)
 * - 'story:cue', 'story:sign', 'horror:event', 'decay:set', 'phase:change' verändern die Welt
 * - Weltereignisse gehen als 'world:<name>' auf den Bus
 * Kamera- und Mikrodaten werden nur gelesen und nie gespeichert oder verschickt.
 */

declare module '@core/events' {
  interface GameEvents {
    'world:room': { room: string; from: string | null };
    'world:door': { id: string; state: 'open' | 'close' | 'locked' | 'unlock' | 'lock' | 'rattle'; by?: string; slam?: boolean };
    'world:footstep': { surface: string; run: boolean };
    'world:trigger': { id: string; room: string; inside: boolean };
    'world:light': { room: string; on: boolean; by: string };
    'world:station': { id: string; state: string; value?: unknown; /** 0..1, nur bei state 'progress'. */ progress?: number };
    'world:item': { id: string; action: 'pickup' | 'drop' | 'place'; target?: string };
    'world:changed': { id: string };
    'world:flashlight': { on: boolean };
    /** Regen 0 bis 1, sobald er sich merklich ändert. */
    'weather:state': { rain: number };
    /** Der Donner ist jetzt zu hören. far 0 nah bis 1 fern, angle wie bei Strike. */
    'weather:thunder': { far: number; angle: number };
  }
}

type Api = Record<string, ((...a: unknown[]) => unknown) | undefined>;
export type FullStyle = WorldStyle & {
  update?(dt: number): void;
  render?(): void;
  setDecay?(v: number, o?: { instant?: boolean; speed?: number }): void;
  setRoom?(room: string | null): void;
  setReduceFlashing?(on: boolean): void;
  lights?: { weather?: { cloud: number; moon: number; flash: number; angle: number; wet: number; dip: number }; sunScale: number; fogScale: number; ambientScale?: number; finster?: number; adapted?: number; setRoomTint?(floor: string, outdoors: boolean): void; setTorchHit?(at: { x: number; y: number; z: number } | null, surface?: string): void; createFlashlight?(camera: THREE.Camera): { setOn(on: boolean): void; remove(): void; setBattery?(v: number): void } };
  fx?: {
    glitch(s?: number, d?: number): void; flash(c?: string, d?: number, s?: number): void;
    setEyelid(a: number): void; setBreath(a: number): void; setDarkness(a: number): void;
  };
};

/** Requisiten, die den Mikro-Pegel zeigen (setLevel) und mitgehen, wenn eine Stimme spricht (setTalk). */
const PEGEL_REQUISITEN = new Set(['aquarium', 'vu', 'tiefenlichter', 'morgensonne', 'strahlendecke', 'bandwerk', 'grossmaschine', 'schwellwerk', 'spieltisch', 'pfeifenwerk', 'nachtsaal', 'gangschlund', 'bandharfe']);
const rad = THREE.MathUtils.degToRad;
const deg = THREE.MathUtils.radToDeg;
const clamp = THREE.MathUtils.clamp;
/** Räume ohne Tageslicht. */
const NO_SUN = new Set(['regie', 'stimmkabine_1', 'stimmkabine_2', 'abgleich', 'abgleich_spiegel', 'hinterhaus', 'rohlingslager', 'schneideraum', 'schleuse', 'treppenhaus', 'archiv', 'junas_zimmer', 'kulisse_0417', 'sonnengang', 'lichtstudio',
  'foyer', 'geraeuschkammer', 'sendesaal', 'maske', 'kellertreppe', 'heizungskeller', 'schlafsaal', 'hoftreppe', 'dunkelkammer', 'hallraum']);

export interface GameWorld {
  world: World;
  api: WorldApi;
  /** Laufendes Wetter, für Debug und Bilder. */
  weather: WeatherClock;
  update(dt: number): void;
  dispose(): void;
}

export function createGameWorld(ctx: GameContext, style: FullStyle | undefined): GameWorld {
  const scene = ctx.render.scene, camera = ctx.render.camera;
  const core = ctx.player;
  const useCtx = (): UseContext => ({ world, held: world.held() });

  // ---------------------------------------------------------------- Spieler und Bedienung des Kerns
  const hosted = new Map<string, Interactable>();
  const offs = new Map<string, () => void>();
  let world!: World;
  const mats = style?.materials as unknown as { make?(spec: Record<string, unknown>): THREE.Material } | undefined;
  setLabelMaterial(mats?.make ? (map) => mats.make!({ color: 'paper', map, grime: 0.4 }) : null);
  const roomOf = (i: Interactable): string | null => (i.kind === 'door' ? null : world.prop(i.id.split('.')[0])?.roomId ?? null);
  world = new World({
    scene, camera, def: studioMorgenrot, style,
    player: {
      position: core.position,
      get yaw() { return core.yaw; },
      teleport(x, z, yaw) { core.teleport(new THREE.Vector3(x, world ? world.floorHeight(x, z) : 0, z), yaw); },
      setPin() { /* Sitzen führt im Spiel die Story, siehe seat() */ },
      unstick() { /* der Kern löst Überschneidungen selbst */ },
    },
    interactionHost: {
      add(i) {
        if (STORY_OWNED.has(i.id.split('.')[0]) || i.kind.startsWith('station:platz')) return;
        hosted.set(i.id, i);
        offs.get(i.id)?.();
        offs.set(i.id, ctx.interaction.add({
          id: `world:${i.id}`, object: i.object, range: i.range,
          prompt: () => i.prompt(useCtx()),
          enabled: () => {
            if (!i.enabled || seated) return false;
            const r = roomOf(i);
            return (r === null || r === world.currentRoom) && i.prompt(useCtx()) !== null;
          },
          onInteract: () => i.use(useCtx()),
        }));
      },
      remove(id) { hosted.delete(id); offs.get(id)?.(); offs.delete(id); },
    },
  });

  const propApi = (id: string): Api => (world.prop(id)?.api ?? {}) as unknown as Api;
  const call = (id: string, fn: string, ...args: unknown[]): void => { propApi(id)[fn]?.(...args); };
  const local = (roomId: string, x: number, z: number) => { const d = world.room(roomId)!.def; return { x: x - d.x, z: z - d.z, w: d.w, d: d.d }; };

  // ---------------------------------------------------------------- Zonen und feste Punkte
  const markers = new THREE.Group();
  markers.name = 'world-markers';
  scene.add(markers);
  const markerCache = new Map<string, THREE.Object3D>();
  const hiddenMat = new THREE.MeshBasicMaterial({ visible: false });
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  // Manche Zonen liegen je nach Story-Abschnitt woanders (PHASES[].zones), z. B. der Rückweg in Akt 4.
  let zoneOverride: Record<string, ZoneDef> = {};
  const zoneDef = (name: string): ZoneDef | undefined => zoneOverride[name] ?? ZONES[name];
  const placeZone = (obj: THREE.Object3D, zone: ZoneDef): boolean => {
    const d = world.room(zone.room)?.def;
    if (!d) return false;
    const [x, z, w, dd] = zone.rect ?? [0, 0, d.w, d.d];
    const h = (d.h ?? 2.8) + (d.stairs?.rise ?? 0);
    obj.scale.set(w, h, dd);
    obj.position.set(d.x + x + w / 2, (d.y ?? 0) + h / 2, d.z + z + dd / 2);
    obj.updateMatrixWorld(true);
    return true;
  };
  const marker = (name: string): THREE.Object3D | null => {
    const hit = markerCache.get(name);
    if (hit) return hit;
    let obj: THREE.Object3D | null = null;
    const zone = zoneDef(name);
    const ref = OBJECTS[name];
    if (zone) {
      obj = new THREE.Mesh(unitBox, hiddenMat);
      if (!placeZone(obj, zone)) return null;
      obj.visible = false;
    } else if (ref?.startsWith('point:')) {
      const [room, x, y, z] = ref.slice(6).split(',');
      const d = world.room(room)?.def;
      if (!d) return null;
      obj = new THREE.Object3D();
      obj.position.set(d.x + Number(x), (d.y ?? 0) + Number(y), d.z + Number(z));
    }
    if (!obj) return null;
    obj.name = name;
    markers.add(obj);
    obj.updateMatrixWorld(true);
    markerCache.set(name, obj);
    return obj;
  };

  const getObject = (name: string): THREE.Object3D | null => {
    if (name === 'booth.tape') return world.prop(world.currentRoom === 'stimmkabine_2' ? 'kabine2_band' : 'kabine1_band')?.group ?? null;
    const ref = OBJECTS[name] ?? name;
    if (ref.startsWith('prop:')) return world.prop(ref.slice(5))?.group ?? null;
    if (ref.startsWith('door:')) return world.door(ref.slice(5))?.object ?? null;
    return marker(name) ?? world.prop(name)?.group ?? world.door(name)?.object ?? null;
  };

  // ---------------------------------------------------------------- Kollision für den Kern
  const pool: THREE.Box3[] = [];
  const near: THREE.Box3[] = [];
  const getColliders = (): readonly THREE.Box3[] => {
    near.length = 0;
    if (seated || core.noclip) return near;
    const p = core.position;
    let n = 0;
    for (const b of world.colliders()) {
      if (b.enabled === false) continue;
      if (b.maxX < p.x - 3 || b.minX > p.x + 3 || b.maxZ < p.z - 3 || b.minZ > p.z + 3) continue;
      const box = pool[n] ?? (pool[n] = new THREE.Box3());
      n++;
      box.min.set(b.minX, b.minY, b.minZ);
      box.max.set(b.maxX, b.maxY, b.maxZ);
      near.push(box);
    }
    return near;
  };

  const getSpawn = (id?: string): SpawnPoint => {
    const s = (id && studioMorgenrot.spawns?.[id]) || studioMorgenrot.spawn;
    const d = world.room(s.room)!.def;
    const x = d.x + s.x, z = d.z + s.z;
    return { position: new THREE.Vector3(x, world.floorHeight(x, z), z), yaw: rad(s.yaw ?? 0) };
  };

  const waypoint = (name: string) => {
    const o = getObject(name);
    if (!o) return null;
    const target = name.startsWith('zone.') ? new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()) : o.getWorldPosition(new THREE.Vector3());
    return nextWaypoint(world, core.position, target);
  };

  const api: WorldApi = { getColliders, getFloorHeight: (x, z) => world.floorHeight(x, z), getSpawn, getObject, waypoint };

  // ---------------------------------------------------------------- Weltereignisse auf den Bus
  const offWorld = world.events.onAny((type, payload) => {
    const e = payload as unknown as Record<string, never>;
    switch (type) {
      case 'room:enter': ctx.bus.emit('world:room', { room: e.room, from: e.from }); onRoom(e.room); break;
      case 'door:open': case 'door:close': case 'door:locked': case 'door:unlock': case 'door:lock': case 'door:rattle':
        ctx.bus.emit('world:door', { id: e.door ?? e.id, state: type.slice(5) as 'open', by: e.by, slam: e.slam }); break;
      case 'trigger:enter': case 'trigger:exit': ctx.bus.emit('world:trigger', { id: e.trigger, room: e.room, inside: type === 'trigger:enter' }); break;
      case 'light:switch': ctx.bus.emit('world:light', { room: e.room, on: e.on, by: e.by }); break;
      case 'station:change': case 'station:progress': case 'station:complete': case 'station:fail':
        ctx.bus.emit('world:station', { id: e.station ?? e.id, state: type.slice(8), value: e.value, progress: e.progress }); break;
      case 'item:pickup': case 'item:drop': case 'item:place': ctx.bus.emit('world:item', { id: e.item ?? e.id, action: type.slice(5) as 'pickup', target: e.target }); break;
      case 'mutation:applied': ctx.bus.emit('world:changed', { id: e.id }); break;
    }
  });

  // Draußen: Straße, Nachbarhäuser, Bäume, Himmel (surroundings.ts). Nachts und im Morgenrot verändert sich die Umgebung.
  let night = false, dawn = false;
  const outside = createSurroundings(scene, { make: mats?.make ? (spec) => mats.make!(spec) : undefined });
  world.kulisse = outside.group;
  // Wetter: zieht mit der Geschichte auf (weather.ts)
  const weather = new WeatherClock();
  const rain = new RainView(studioMorgenrot);
  scene.add(rain.group);
  const phaseOrder = PHASES.map((p) => p.phase);
  /** Laufende Situationen, in denen das Mikro misst oder der Spieler hinhört: kein neuer Blitz, kein Donner. */
  const quiet = new Set<string>();
  let rainTold = -1, dip = 0;
  const setWeather = (phase: string, instant: boolean): void => {
    const w = weatherAt(phase, phaseOrder);
    if (!w) return;
    const late = w.phase === phase ? w.after : 0;
    if (late) weather.set(CLEAR, { instant: true });
    weather.set(w, { after: late, instant });
  };
  const updateWeather = (dt: number): void => {
    weather.soft = ctx.settings.reduceFlashes;
    const strike = weather.update(dt, quiet.size > 0, ctx.input?.enabled === false); // Einleitung und Formular zählen nicht als Trödeln
    if (strike) {
      later(strike.delay, () => { if (!quiet.size) ctx.bus.emit('weather:thunder', { far: strike.far, angle: strike.angle }); });
      if (strike.far < 0.35 && !weather.soft) dip = 0.5;
    }
    dip = Math.max(0, dip - dt);
    const { rain: r, cloud } = weather.now, angle = weather.strike?.angle ?? 0, open = outside.group.visible;
    outside.setWeather({ rain: r, cloud, wet: weather.wet, flash: weather.flash, angle, far: weather.strike?.far ?? 1 });
    const l = style?.lights?.weather;
    if (l) {
      l.cloud = cloud; l.wet = weather.wet; l.angle = angle;
      l.flash = open ? weather.flash : 0;
      l.moon = open && night ? (1 - 0.45 * cloud) * gloom : 0;
      l.dip = dip > 0 ? 0.7 * Math.abs(Math.sin(dip * 23)) : 0;
    }
    rainLight.copy(outside.light).lerp(FLASH_WHITE, Math.min(1, weather.flash * 0.8));
    rain.setQuality(ctx.render.quality);
    rain.update(dt, weather, camera, open, rainLight, torchOn ? 1 : 0);
    if (Math.abs(r - rainTold) > 0.04 || (r === 0 && rainTold > 0)) ctx.bus.emit('weather:state', { rain: (rainTold = r) });
  };
  const rainLight = new THREE.Color(), FLASH_WHITE = new THREE.Color(0.85, 0.92, 1);
  // Stille Vorfälle in Maske, Sendesaal, Geräuschkammer, Heizungskeller und Schlafsaal
  const setpieces = createSetpieces(world, camera);
  const outsideMode = (): void => outside.setMode(dawn ? 'dawn' : night ? 'night' : 'day');
  let guideRefresh: (() => void) | null = null;
  /** Grundhelligkeit aus der Story (`ambient:<0 bis 1>`), gilt bis zum nächsten Abschnitt. */
  let gloom = 1, currentRoom = '';
  const setAmbient = (): void => { if (style?.lights?.ambientScale !== undefined) style.lights.ambientScale = (NO_SUN.has(currentRoom) ? 0.5 : 1) * gloom; };
  // Dunkle Stellen (finster.ts): gleitet beim Betreten eines Raums und wenn das Licht aus- oder angeht
  let finster = 0;
  const updateFinster = (dt: number): void => {
    const l = style?.lights;
    if (l?.finster === undefined) return;
    const goal = finsterAt(world.room(currentRoom)?.def, phaseIndex, phaseOrder, night, world.roomLightsOn(currentRoom));
    finster += (goal - finster) * (1 - Math.exp(-dt * 3));
    l.finster = finster;
    l.adapted = adaptEyes(l.adapted ?? 0, torchOn, dt);
  };
  const onRoom = (room: string): void => {
    currentRoom = room;
    style?.setRoom?.(room);
    guideRefresh?.();
    outside.setVisible(!NO_SUN.has(room));
    outsideMode();
    if (!style?.lights) return;
    const d = world.room(room)?.def;
    style.lights.sunScale = NO_SUN.has(room) || night ? 0 : 1;
    setAmbient();
    style.lights.setRoomTint?.(surfaceColor(d?.floor ?? 'floor'), !!d?.open);
    style.lights.fogScale = d?.tags?.includes('nebel') ? 1.6 : d?.open ? 0.6 : 1;
  };

  // ---------------------------------------------------------------- Türen, Lampen
  const openDoors = (name: string, open = true): void => {
    for (const id of DOORS[name] ?? [name]) {
      const d = world.door(id);
      if (!d) continue;
      if (open) { d.unlock(); d.open('script'); } else d.close({ force: true });
    }
  };
  const recordLamps = (where: string, on: boolean): void => {
    const ids = RECORD_LAMPS[where] ?? (world.currentRoom ? RECORD_LAMPS.all.filter((id) => world.prop(id)?.roomId === world.currentRoom) : []);
    for (const id of ids) call(id, 'setOn', on);
  };
  const timers: { t: number; fn: () => void }[] = [];
  const later = (seconds: number, fn: () => void): void => { timers.push({ t: seconds, fn }); };

  // ---------------------------------------------------------------- Sitzen
  let seated: { name: string; prop: string; eye: number; locked: boolean; t: number; stand: number; crouch: number; yaw: number } | null = null;
  const seatPos = (propId: string): THREE.Vector3 | null => {
    const g = world.prop(propId)?.group;
    return g ? g.getWorldPosition(new THREE.Vector3()) : null;
  };
  const seat = (name: string): void => {
    const s = SEATS[name];
    const pos = s && seatPos(s.prop);
    if (!s || !pos) return;
    if (!seated) seated = { name, prop: s.prop, eye: s.eye, locked: false, t: 0, stand: core.standEye, crouch: core.crouchEye, yaw: rad(s.yaw) };
    core.teleport(new THREE.Vector3(pos.x, world.floorHeight(pos.x, pos.z), pos.z), rad(s.yaw));
    core.standEye = s.eye;
    core.crouchEye = s.eye;
    core.zoom = s.zoom ?? 1;
  };
  /** step: einen Schritt vor den Stuhl treten. false, wenn der Spieler schon woanders hingesetzt wurde (Speicherpunkt). */
  const standUp = (step = true): void => {
    if (!seated) return;
    const s = seated;
    seated = null;
    core.standEye = s.stand;
    core.zoom = 1;
    core.crouchEye = s.crouch;
    if (!step) return;
    const p = core.position;
    // Nach vorn aufstehen. Steht dort etwas (Schneidetisch), zur Seite oder nach hinten, sonst klemmt der Spieler fest.
    const r = core.radius + 0.02, y = world.floorHeight(p.x, p.z);
    const spot = (deg: number) => ({ x: p.x - Math.sin(s.yaw + rad(deg)) * 0.65, z: p.z - Math.cos(s.yaw + rad(deg)) * 0.65 });
    const free = (q: { x: number; z: number }): boolean => !world.colliders().some((b) => b.enabled !== false && b.minY < y + core.height && b.maxY > y + 0.3
      && Math.hypot(q.x - clamp(q.x, b.minX, b.maxX), q.z - clamp(q.z, b.minZ, b.maxZ)) < r);
    const { x, z } = [0, 90, -90, 180, 45, -45, 135, -135].map(spot).find(free) ?? spot(0);
    core.teleport(new THREE.Vector3(x, world.floorHeight(x, z), z), core.yaw, core.pitch);
  };

  // ---------------------------------------------------------------- Figuren (Rohlinge), die Story und Horror stellen
  const actors = new Set<string>();
  const actorRooms = new Map<string, { room: string; params: Record<string, unknown> }>();
  const actor = (id: string, room: string, x: number, z: number, rot: number, params: Record<string, unknown> = {}): void => {
    const before = actorRooms.get(id);
    if (before && before.room !== room) { params = { ...before.params, ...params }; world.removeProp(id); } // Requisiten hängen an ihrem Raum
    if (world.hasProp(id)) world.changeProp(id, { x, z, rot, hidden: false }, 'now');
    else { world.spawnProp(room, { id, type: String(params.type ?? 'rohling'), x, z, rot, params } as PropDef); actorRooms.set(id, { room, params }); }
    actors.add(id);
  };
  const hideActor = (id: string, when: MutationWhen = 'now'): void => { if (actors.has(id)) world.changeProp(id, { hidden: true }, when); };
  const facing = (fromX: number, fromZ: number, toX: number, toZ: number): number => deg(Math.atan2(toX - fromX, toZ - fromZ));
  /** Figur in einem Raum relativ zum Spieler aufstellen: dist Meter entfernt, side Grad neben der Blickrichtung (180 = hinter ihm). */
  const actorNearPlayer = (id: string, room: string, dist: number, side: number, params?: Record<string, unknown>): void => {
    const a = core.yaw + rad(side);
    const wx = core.position.x - Math.sin(a) * dist, wz = core.position.z - Math.cos(a) * dist;
    const l = local(room, wx, wz);
    const x = clamp(l.x, 0.45, l.w - 0.45), z = clamp(l.z, 0.45, l.d - 0.45);
    const pl = local(room, core.position.x, core.position.z);
    actor(id, room, x, z, facing(x, z, pl.x, pl.z), params);
  };

  // Rohlingslager: Die Rohlinge rücken auf den Spieler zu (Fortschritt 0 bis 1 kommt vom Horror-Thread).
  const blankHome = new Map<string, { x: number; z: number; rot: number }>();
  const blankIds = (): string[] => {
    const rt = world.room('rohlingslager');
    return rt ? [...rt.props.keys()].filter((id) => id.startsWith('lager_r_')) : [];
  };
  const blanks = (action: string, progress = 0): void => {
    const ids = blankIds();
    if (!blankHome.size) for (const id of ids) { const d = world.prop(id)!.def; blankHome.set(id, { x: d.x, z: d.z, rot: d.rot ?? 0 }); }
    const pl = local('rohlingslager', core.position.x, core.position.z);
    // Die Wand der Gesichter und die Schiene machen jeden Schritt mit (props/lager.ts)
    if (action === 'spawn' || action === 'step') call('lager_gesichter', 'setOut', clamp(progress, 0, 1) * 0.7);
    if (action === 'step') call('bau_lager_bahn', 'ruck', 0.05);
    if (action === 'despawn') { for (const [id, h] of blankHome) world.changeProp(id, { ...h }, 'offscreen'); return; }
    if (action === 'sleep' || action === 'wake') { for (const id of ids) call(id, 'setArms', action === 'sleep' ? 0 : 35, action === 'sleep' ? 0 : 35); return; }
    if (action === 'lunge') {
      let best: string | null = null, bd = 1e9;
      for (const id of ids) { const g = world.prop(id)!.group.position; const dd = Math.hypot(g.x - core.position.x, g.z - core.position.z); if (dd < bd) { bd = dd; best = id; } }
      if (best) { const a = core.yaw; const x = clamp(pl.x - Math.sin(a) * 0.7, 0.4, pl.w - 0.4), z = clamp(pl.z - Math.cos(a) * 0.7, 0.4, pl.d - 0.4); world.changeProp(best, { x, z, rot: facing(x, z, pl.x, pl.z) }, 'now'); call(best, 'setArms', 80, 80); }
      return;
    }
    // spawn, step, freeze: Stellung aus dem Fortschritt. Wer näher steht, kommt zuerst an.
    const p = clamp(progress, 0, 1);
    ids.forEach((id, i) => {
      const h = blankHome.get(id);
      if (!h) return;
      const dist = Math.hypot(h.x - pl.x, h.z - pl.z);
      const keep = 0.75 + (i % 5) * 0.22; // Abstand, der am Ende bleibt
      const k = dist > keep ? p * (1 - keep / dist) : 0;
      const x = clamp(h.x + (pl.x - h.x) * k, 0.4, pl.w - 0.4), z = clamp(h.z + (pl.z - h.z) * k, 0.4, pl.d - 0.4);
      world.changeProp(id, { x, z, rot: p > 0 ? facing(x, z, pl.x, pl.z) : h.rot }, 'now');
      // Unterwegs sind sie kein Hindernis, sonst mauern sie den Spieler ein. Die Berührung wertet der Horror-Thread aus.
      for (const c of world.prop(id)?.colliders ?? []) c.enabled = p === 0;
      if (p > 0) call(id, 'setArms', p * 60, p * 60);
    });
  };

  // ---------------------------------------------------------------- Spiegel
  const mirror = { on: false, delay: 0.5, tiltAlone: 0, tilting: false, buf: [] as { t: number; yaw: number; pitch: number; roll: number }[] };
  const mirrorFace = new MirrorFace(ctx); // eigenes Webcam-Gesicht auf dem Spiegelbild (src/world/game/mirrorFace.ts)
  const reihe = createSpiegelreihe(world); // die Reihe der Spiegelbilder hinter dem ersten
  /** Sekunden, seit die Reihe ausgeht. Ist die Dunkelheit vorn, geht auch der große Schirm aus, Röhre für Röhre. */
  let untergang = -1;
  const updateMirror = (dt: number): void => {
    if (untergang >= 0) { untergang += dt; call('abgleich_schirm', 'setRest', clamp(1 - (untergang - 2.4) / 1.8, 0.12, 1)); }
    reihe.update(dt, ctx.time.now);
    if (!mirror.on || !world.prop('spiegelbild')) { mirrorFace.detach(); return; }
    mirrorFace.delay = mirror.delay;
    mirrorFace.update(dt, world.prop('spiegelbild')?.anchors.face, reihe.gesichter());
    const cam = ctx.sensors.camera;
    const now = ctx.time.now;
    mirror.buf.push({ t: now, yaw: cam.head.yaw, pitch: cam.head.pitch, roll: cam.head.roll });
    while (mirror.buf.length > 2 && mirror.buf[1].t <= now - mirror.delay) mirror.buf.shift();
    const s = mirror.buf[0];
    if (mirror.tilting) mirror.tiltAlone = Math.min(1, mirror.tiltAlone + dt * 0.35);
    // Spiegelbild: Der Rohling sitzt uns gegenüber, also dreht er sich zur selben Bildschirmseite wie wir.
    const kopf = [clamp(deg(s.yaw), -60, 60), clamp(-deg(s.pitch), -35, 35), clamp(-deg(s.roll), -40, 40) + mirror.tiltAlone * 38] as const;
    call('spiegelbild', 'setHead', ...kopf); reihe.kopf(...kopf);
    // Es ist ein Spiegel: Sein Mund geht mit
    if (world.stimme > 0) call('spiegelbild', 'lippen', null, (now * 0.3) % 1, world.stimme);
  };
  // Ab 50 % trägt die Kopie auch außerhalb des Spiegels das Gesicht des Spielers (Story, Abschnitt 12)
  const kopieGesicht = new MirrorFace(ctx, mats?.make && ((map) => mats.make!({ color: 'white', map, figur: true, opacity: 0.98, grime: 0, roughness: 0.82 })));
  const updateKopie = (dt: number): void => {
    kopieStand.prozent = ctx.completeness.value;
    const id = kopieStand.prozent >= KOPIE_GANZ && !mirror.on ? ['andenken_tuer', 'andenken', 'platz_du', 'ende_glas', 'ende_ich', 'dread_kopie'].find((x) => world.prop(x)?.group.visible) : undefined;
    if (id) kopieGesicht.update(dt, world.prop(id)?.anchors.face); else kopieGesicht.detach();
  };
  const mirrorGuest = (action: string, side = 1): void => {
    if (action === 'hide') { hideActor('spiegel_gast', 'offscreen'); return; }
    // Im Spiegelraum steht jemand: erst hinten an der Wand, bei 'intrude' direkt hinter dem Spiegelbild des Spielers.
    const m = world.room('abgleich_spiegel')!.def;
    const px = clamp(core.position.x - m.x, 0.6, m.w - 0.6);
    const pz = 2 * SPIEGEL_Z - core.position.z - m.z; // Spiegelbild des Spielers in Raumkoordinaten des Spiegelraums
    if (action === 'intrude') actor('spiegel_gast', 'abgleich_spiegel', clamp(px + side * 0.5, 0.5, m.w - 0.5), clamp(pz - 0.8, 0.5, m.d - 0.6), 0, { solid: false });
    else actor('spiegel_gast', 'abgleich_spiegel', clamp(px + side * 1.5, 0.5, m.w - 0.5), 0.6, 0, { solid: false });
  };

  // ---------------------------------------------------------------- Eigenes Kamerabild auf den Monitoren (bleibt im Browser)
  const FACE_PARTS: [number, number, number, number][] = [[0.26, 0.26, 0.24, 0.18], [0.36, 0.56, 0.28, 0.2], [0.5, 0.26, 0.24, 0.18], [0.3, 0.08, 0.4, 0.2], [0.36, 0.7, 0.28, 0.2], [0, 0, 1, 1]];
  let faceFeeds: { canvas: HTMLCanvasElement; tex: THREE.CanvasTexture; crop: [number, number, number, number] }[] = [];
  let faceTimer = 0;
  const video = (): HTMLVideoElement | null => (ctx.settings.streamerMode ? null : ctx.sensors.cameraSource?.getVideo?.() ?? null);
  const drawCrop = (cv: HTMLCanvasElement, v: HTMLVideoElement, c: [number, number, number, number]): void => {
    const g = cv.getContext('2d');
    if (!g || !v.videoWidth) return;
    g.save(); g.translate(cv.width, 0); g.scale(-1, 1); // gespiegelt wie ein Spiegel
    g.drawImage(v, c[0] * v.videoWidth, c[1] * v.videoHeight, c[2] * v.videoWidth, c[3] * v.videoHeight, 0, 0, cv.width, cv.height);
    g.restore();
  };
  const startFaceMonitors = (): void => {
    for (let i = 1; i <= 6; i++) call(`schnitt_monitor_${i}`, 'setOn', true);
    if (!video() || faceFeeds.length) return;
    faceFeeds = FACE_PARTS.map((crop, i) => {
      const canvas = document.createElement('canvas');
      canvas.width = 160; canvas.height = 120;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      call(`schnitt_monitor_${i + 1}`, 'setTexture', tex);
      return { canvas, tex, crop };
    });
  };
  const stopFaceMonitors = (): void => {
    faceFeeds.forEach((f, i) => { call(`schnitt_monitor_${i + 1}`, 'setTexture', null); f.tex.dispose(); });
    faceFeeds = [];
  };
  let sleepPhoto: THREE.CanvasTexture | null = null;
  const takeSleepPhoto = (): void => {
    const v = video();
    if (!v || !v.videoWidth || sleepPhoto) return;
    const canvas = document.createElement('canvas');
    canvas.width = 168; canvas.height = 208;
    const side = Math.min(v.videoWidth, v.videoHeight * 0.8);
    drawCrop(canvas, v, [(v.videoWidth - side) / 2 / v.videoWidth, 0.05, side / v.videoWidth, (side * 1.24) / v.videoHeight]);
    sleepPhoto = new THREE.CanvasTexture(canvas);
    sleepPhoto.colorSpace = THREE.SRGBColorSpace;
  };

  // ---------------------------------------------------------------- Anzeigen
  const showCompleteness = (): void => {
    const text = `${tr('ANDENKEN 0417')}\n${Math.round(ctx.completeness.value)} %`;
    for (const id of ['hinterhaus_monitor_1', 'hinterhaus_monitor_2', 'hinterhaus_monitor_3', 'archiv_monitor']) { call(id, 'setOn', true); call(id, 'setText', text); }
    call('schleuse_monitor', 'setText', `0417\n${Math.round(ctx.completeness.value)} %`);
  };
  let monitorsOn = false;
  /** Der offene Abdruck 0417 im Lager füllt sich mit der Vollständigkeit. */
  const fillForm = (): void => { call('lager_form_0417', 'setLevel', ctx.completeness.value / 100); };

  const SIGNS: Record<string, (text: string) => void> = {
    A1_EMP_14: (t) => call('empfang_drucker', 'print', t),
    A2_BLI_07: () => { monitorsOn = true; showCompleteness(); },
    A2_REG_02: () => call('regie_band_0417', 'run', true),
    A3_SCH_03: (t) => call('schnitt_liste', 'setText', t.replace(/ · /g, '\n').replace(': ', ':\n')),
    A3_SCH_14: (t) => { for (let i = 1; i <= 6; i++) { call(`schnitt_monitor_${i}`, 'setOn', true); call(`schnitt_monitor_${i}`, 'setText', t); } },
    A4_ARC_09: (t) => { call('archiv_kartei', 'setText', t); call('archiv_kartei', 'open', true); },
    EB_04: (t) => { call('archiv_monitor', 'setOn', true); call('archiv_monitor', 'setText', t); },
    ED_06: (t) => call('archiv_zettel_frei', 'setText', t),
    EC_04: () => call('empfang_aufnahme', 'setOn', false),
  };

  // ---------------------------------------------------------------- Signale der Story
  let lastLure: string | null = null;
  /** Requisite unter ihrem Weltnamen (names.ts) oder ihrer eigenen ID. */
  const propId = (name: string): string | null => {
    const ref = OBJECTS[name] ?? name;
    const id = ref.startsWith('prop:') ? ref.slice(5) : ref;
    return world.prop(id) || world.hasProp(id) ? id : null;
  };
  const cue = (id: string, data: unknown): void => {
    const [head, arg = ''] = id.split(/:(.*)/s);
    const d = (data ?? {}) as { delay?: number; volume?: number };
    switch (head) {
      case 'door.open': if (arg.startsWith('lure.')) lastLure = arg; openDoors(arg); break;
      case 'hatch.open': openDoors(arg); break;
      case 'door.lock': for (const n of DOORS[arg] ?? [arg]) { world.door(n)?.close({ force: true }); world.door(n)?.lock(); } break;
      case 'door.unlock': for (const n of DOORS[arg] ?? [arg]) world.door(n)?.unlock(); break;
      case 'lamp.on': recordLamps(arg, true); break;
      case 'lamp.off': recordLamps(arg, false); break;
      case 'lamp.click': world.setRoomLights('sonnengang', false); later(0.18, () => world.setRoomLights('sonnengang', true)); break;
      case 'lights.out': world.setAllLights(false); recordLamps('all', false); break;
      case 'light.off': if (world.currentRoom) world.setRoomLights(world.currentRoom, false); break;
      case 'light.on': if (world.currentRoom) world.setRoomLights(world.currentRoom, true); break;
      case 'radio.on': call('radio', 'setOn', true); break;
      case 'headphones.on': world.changeProp('kabine1_kopfhoerer', { hidden: true }, 'now'); break;
      case 'headphones.off': world.changeProp('kabine1_kopfhoerer', { hidden: false }, 'now'); break;
      case 'stool.moved': {
        // Während die Augen zu sind: Der Hocker steht einen halben Meter näher an der Kamera, wir sitzen noch darauf.
        takeSleepPhoto();
        const cur = world.prop('studio_hocker')?.def;
        world.changeProp('studio_hocker', { x: (cur?.x ?? 5.75) - 0.5 }, 'now');
        if (seated?.prop === 'studio_hocker') seat('light.stool');
        break;
      }
      case 'mirror.copy':
        if (arg === 'on') { mirror.on = true; mirror.delay = d.delay ?? 0.5; mirror.tiltAlone = 0; mirror.tilting = false; }
        else if (arg === 'delay') mirror.delay = d.delay ?? 1.4;
        else if (arg === 'tiltAlone') mirror.tilting = true;
        else if (arg === 'turnRound') reihe.umdrehen();
        else if (arg === 'fadeOut') { reihe.verloeschen(); untergang = 0; }
        else if (arg === 'keepSmiling') mirrorFace.freezeSmile();
        break;
      case 'mirror.broken': mirror.on = false; world.setRoomVariant('abgleich_spiegel', arg || 'leer', 'now'); style?.fx?.glitch(0.8, 0.35); break;
      case 'monitor.completeness': monitorsOn = true; showCompleteness(); break;
      case 'monitors.face': startFaceMonitors(); break;
      case 'monitor.blankOnYourSeat': stopFaceMonitors(); for (let i = 1; i <= 6; i++) call(`schnitt_monitor_${i}`, 'setText', i === 6 ? tr('DEIN PLATZ\nIST BESETZT') : '0417'); break;
      case 'frame0417': world.changeProp('portrait_0417', { params: { nr: 417, face: 'leer' } }, 'now'); later(0.05, () => { if (sleepPhoto) call('portrait_0417', 'setTexture', sleepPhoto); }); break;
      case 'phone.ring': call('empfang_telefon', 'ring', true); break;
      case 'phone.pickup': call('empfang_telefon', 'ring', false); call('empfang_telefon', 'setHandset', false); break;
      case 'lure': {
        const lamp = ({ wrong1: 'gang_aufnahme_2', wrong2: 'gang_aufnahme_4', behind: 'gang_aufnahme_1', right: 'gang_aufnahme_3' } as Record<string, string>)[arg];
        if (lamp) { call(lamp, 'setOn', true); later(4, () => call(lamp, 'setOn', false)); }
        break;
      }
      case 'blank.behindDoor':
        if (lastLure === 'lure.door2') actor('lock_rohling_2', 'lichtstudio', 0.75, 3.1, -90, { solid: false });
        else actor('lock_rohling_1', 'rohlingslager', 0.75, 6.2, -90, { solid: false });
        break;
      case 'blank.lens': actor('schleuse_rohling', 'schleuse', 0.75, 0.75, 70, { solid: false }); break;
      case 'eye.open': eye(true); break;
      case 'eye.close': eye(false); break;
      case 'memento.appear': actor('andenken', 'treppenhaus', 1.3, 3.4, 180, { solid: false, color: 'paper' }); break;
      case 'memento.walkBackDown': world.changeProp('andenken', { x: 1.3, z: 0.7, rot: 0 }, 'offscreen'); break;
      case 'memento.standBeside': hideActor('andenken'); actor('andenken_tuer', 'empfang', 5.1, 5.2, 200, { solid: false, color: 'paper' }); break;
      case 'morgenroth.eyesOpen': call('morgenroth', 'wach', true); break;
      case 'juna.song': call('juna_plattenspieler', 'run', true); break;
      case 'fake.crash': call('juna_plattenspieler', 'run', false); world.setRoomLights('junas_zimmer', false); style?.fx?.glitch(1, 0.6); break;
      case 'dawn.outside': case 'ending.b': night = false; dawn = true; weather.set(DAWN, { instant: true, wet: 1 }); setTorch(false); if (world.currentRoom) onRoom(world.currentRoom); break;
      // Abspann in der Nacht, Ende C am hellen Tag.
      case 'night.outside': night = true; dawn = false; weather.set(CLEAR, { instant: true, wet: 1 }); setTorch(false); if (world.currentRoom) onRoom(world.currentRoom); break;
      case 'day.outside': night = dawn = false; weather.set(CLEAR, { instant: true, wet: 0 }); setTorch(false); if (world.currentRoom) onRoom(world.currentRoom); break;
      // Taxi Krüger vor dem Tor. data: { x } Stelle auf der Straße, ohne: weg
      case 'outside.taxi': outside.setTaxi((data as { x?: number } | undefined)?.x ?? null); break;
      case 'player.sitDown': seat(arg); break;
      case 'player.standUp': standUp(); break;
      // Fassung 2: allgemeine Signale, damit neue Szenen ohne weitere Welt-Änderung auskommen (docs/story-impl.md)
      case 'actor.place': {
        // Rohling aufstellen. data: { room, x, z, rot?, params? } in Raumkoordinaten oder { room, wx, wz } in Weltkoordinaten; face: zum Spieler drehen
        const a = (data ?? {}) as { room: string; x?: number; z?: number; wx?: number; wz?: number; rot?: number; face?: boolean; params?: Record<string, unknown> };
        if (!world.room(a.room)) break;
        const l = a.wx !== undefined && a.wz !== undefined ? local(a.room, a.wx, a.wz) : null;
        const lw = local(a.room, 0, 0);
        const x = clamp(l ? l.x : a.x ?? 1, 0.4, lw.w - 0.4), z = clamp(l ? l.z : a.z ?? 1, 0.4, lw.d - 0.4);
        const pl = local(a.room, core.position.x, core.position.z);
        actor(arg, a.room, x, z, a.face ? facing(x, z, pl.x, pl.z) : a.rot ?? 0, { solid: false, ...a.params });
        break;
      }
      case 'actor.hide': hideActor(arg, (data as { when?: MutationWhen } | undefined)?.when); break;
      case 'actor.arms': { const a = (data ?? {}) as { l?: number; r?: number }; call(arg, 'setArms', a.l ?? 0, a.r ?? a.l ?? 0); break; }
      case 'room.lights': world.setRoomLights(arg, (data as { on?: boolean } | undefined)?.on !== false); break;
      case 'torch': setTorch(arg !== 'off'); break;
      case 'ambient': gloom = Math.max(0, Math.min(1, Number(arg) || 0)); setAmbient(); break;
      case 'prop.show': if (propId(arg)) world.changeProp(propId(arg)!, { hidden: (data as { on?: boolean } | undefined)?.on === false }, 'now'); break;
      // Requisite führt ihre eigene Bewegung vor (Klopfen, Rütteln, Drehen)
      case 'prop.play': call(propId(arg) ?? arg, 'play'); break;
      case 'situation.on': setpieces.situation(true); break;
      case 'situation.off': setpieces.situation(false); break;
      case 'prop.on': call(propId(arg) ?? arg, 'setOn', (data as { on?: boolean } | undefined)?.on !== false); break;
      // Fassung 3: Requisite umbauen (Ort, Drehung, Parameter, verstecken) und wieder in den Ausgangszustand setzen
      case 'prop.change': if (propId(arg)) world.changeProp(propId(arg)!, (data ?? {}) as PropOverride, 'now'); break;
      case 'prop.reset': if (propId(arg)) world.resetProp(propId(arg)!); break;
      // Bewegung einer Requisite auslösen: data { fn, args }, fn = Name aus ihrer api (docs/world.md)
      case 'prop.call': { const a = (data ?? {}) as { fn?: string; args?: unknown[] }; if (a.fn) call(propId(arg) ?? arg, a.fn, ...(a.args ?? [])); if (arg === 'spiegelbild' && a.fn === 'setHead') reihe.kopf(...(a.args as [number, number, number])); break; }
      case 'prop.text': call(propId(arg) ?? arg, 'setText', String((data as { text?: string } | undefined)?.text ?? '')); break;
      case 'prop.image': {
        // Bild (z. B. das Lächelfoto) auf einen Monitor legen. data: { canvas } oder nichts zum Entfernen
        const cv = (data as { canvas?: HTMLCanvasElement } | undefined)?.canvas;
        if (cv) { const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; call(arg, 'setTexture', tex); } else call(arg, 'setTexture', null);
        break;
      }
      case 'fuses.set': {
        // Sicherungskasten im Lager stellen. data: { values: boolean[] }
        const st = (world.prop('sicherungen') as unknown as { station?: { set(v: boolean[]): void } } | undefined)?.station;
        st?.set(((data as { values?: boolean[] } | undefined)?.values ?? [true, true, true, true]).slice(0, 4));
        break;
      }
    }
  };

  const eye = (open: boolean): void => { call('gang_auge', 'setVisible', true); call('gang_auge', 'setOpen', open); };

  // ---------------------------------------------------------------- Signale der Horror-Mechaniken
  const horror = (e: { type: string } & Record<string, unknown>): void => {
    switch (e.type) {
      case 'entity': {
        const id = String(e.id), action = String(e.action), progress = Number(e.progress ?? 0);
        if (id.startsWith('blanks')) blanks(action, progress);
        else if (id === 'copy') {
          // „Sieh nicht hin“: Wer hinsieht, dem kommt die Kopie von hinten einen Schritt näher.
          if (action === 'despawn') hideActor('kopie', 'offscreen');
          else { copySteps = action === 'lunge' ? 9 : copySteps + 1; actorNearPlayer('kopie', 'sonnengang', Math.max(0.8, 6 - copySteps * 1.1), 180, { solid: false, color: 'paper' }); }
        } else if (id === 'blank_lens') { if (action === 'despawn') hideActor('schleuse_rohling', 'offscreen'); else cue('blank.lens', null); }
        break;
      }
      case 'lamp': {
        const id = String(e.id), on = !!e.on;
        if (id.startsWith('hall')) world.setRoomLights('sonnengang', on);
        else if (id === 'record') recordLamps('', on);
        else if (world.room(id)) world.setRoomLights(id, on);
        break;
      }
      case 'door': openDoors(String(e.id), !!e.open); break;
      case 'eye_sign': eye(!!e.open); break;
      case 'mirror': mirrorGuest(String(e.action), Number(e.side ?? 1) || 1); break;
      case 'eyelid': style?.fx?.setEyelid(Number(e.amount)); break;
      case 'breath': style?.fx?.setBreath(Number(e.amount)); break;
      case 'glitch': style?.fx?.glitch(Number(e.strength), Number(e.duration)); break;
      case 'flash': style?.fx?.flash(e.color === 'ink' ? 'ink' : e.color === 'paper' ? 'paper' : 'coral', Number(e.duration)); break;
      case 'decay': style?.setDecay?.(Number(e.target), { instant: !!e.instant }); break;
      case 'meter': if (e.id === 'noise') noise = e.visible ? Number(e.value) : -1; break;
    }
  };
  let copySteps = 0;
  let noise = -1;

  // ---------------------------------------------------------------- Zustand je Story-Abschnitt
  const initial = world.getState();
  let phaseIndex = -1;
  const applyPhase = (id: string): void => {
    gloom = 1; setAmbient();
    const idx = PHASES.findIndex((p) => p.phase === id);
    if (idx < 0) return; // Enden und Unbekanntes: Welt bleibt, wie sie ist
    let from = phaseIndex + 1;
    if (idx <= phaseIndex) {
      // Zurück (neues Spiel, Speicherpunkt): Welt auf Anfang und alles bis hierher neu anwenden
      // setState stellt auch den Spieler an den Weltanfang (Vorplatz). Er steht aber schon am Speicherpunkt.
      const at = core.position.clone(), yaw = core.yaw, pitch = core.pitch;
      world.setState(initial);
      core.teleport(at, yaw, pitch);
      for (const a of actors) hideActor(a);
      for (const [bid, h] of blankHome) world.changeProp(bid, { ...h }, 'now');
      stopFaceMonitors();
      mirror.on = false; monitorsOn = false; copySteps = 0; reihe.zuruecksetzen(); untergang = -1; call('abgleich_schirm', 'setRest', 1);
      recordLamps('all', false);
      from = 0;
    }
    for (let i = from; i <= idx; i++) {
      const s = PHASES[i];
      for (const [room, v] of Object.entries(s.variants ?? {})) world.setRoomVariant(room, v, i === idx ? 'unseen' : 'now');
      for (const [c, on] of Object.entries(s.connections ?? {})) world.setConnectionEnabled(c, on, i === idx ? 'unseen' : 'now');
      for (const r of s.lightsOff ?? []) { if (r === '*') world.setAllLights(false); else world.setRoomLights(r, false); }
      for (const r of s.lightsOn ?? []) { if (r === '*') world.setAllLights(true); else world.setRoomLights(r, true); }
      for (const d of s.lock ?? []) { world.door(d)?.close({ force: true }); world.door(d)?.lock(); }
      for (const d of s.unlock ?? []) world.door(d)?.unlock();
      for (const d of s.open ?? []) world.door(d)?.open('script');
      if (s.reihe) { reihe.zuruecksetzen(); reihe.umdrehen(true); untergang = -1; call('abgleich_schirm', 'setRest', 1); }
      if (s.monitors) { monitorsOn = true; showCompleteness(); }
    }
    phaseIndex = idx;
    zoneOverride = {};
    for (let i = 0; i <= idx; i++) Object.assign(zoneOverride, PHASES[i].zones ?? {});
    for (const [name, obj] of markerCache) { const z = zoneDef(name); if (z) placeZone(obj, z); }
    const wasNight = night;
    night = idx >= PHASES.findIndex((p) => p.phase === 'act2.blind1') && !PHASES[idx].day;
    dawn = false;
    setWeather(id, night !== wasNight || from === 0);
    fillForm();
    if (night !== wasNight) setTorch(night); // wenn das Hauslicht ausgeht, ist das Taschenlicht an
    if (world.currentRoom) onRoom(world.currentRoom);
    else guideRefresh?.();
    standUp();
  };

  // ---------------------------------------------------------------- Leitsystem: Fahnenschild am Zielraum leuchtet
  let guideLit: string[] = [];
  const setGuide = (room: string | null): void => {
    for (const id of guideLit) call(id, 'setOn', false);
    guideLit = [];
    if (!room || room === world.currentRoom) return;
    for (const g of GUIDE[room] ?? []) {
      const door = g.door ? world.door(g.door) : null;
      if (g.door && (!door || door.locked)) continue;
      call(g.sign, 'setOn', true);
      guideLit.push(g.sign);
    }
  };
  let goalRoom: string | null = null;
  let goalId: unknown = null;
  const onGoal = (e: { id?: unknown; kind?: string; target?: string; hiddenWay?: boolean; clear?: boolean }): void => {
    if (e.clear) { if (e.id === goalId) { goalRoom = null; setGuide(null); } return; }
    goalId = e.id;
    goalRoom = null;
    if (e.target && !e.hiddenWay && (e.kind === undefined || e.kind === 'go' || e.kind === 'use')) {
      const ref = OBJECTS[e.target] ?? e.target;
      goalRoom = zoneDef(e.target)?.room
        ?? (ref.startsWith('prop:') ? world.prop(ref.slice(5))?.roomId : ref.startsWith('point:') ? ref.slice(6).split(',')[0] : world.prop(ref)?.roomId) ?? null;
    }
    setGuide(goalRoom);
  };
  guideRefresh = () => setGuide(goalRoom);

  // ---------------------------------------------------------------- Taschenlampe (Taste F)
  if (!camera.parent) scene.add(camera);
  let ownTorch: THREE.SpotLight | null = null;
  const torch = style?.lights?.createFlashlight?.(camera) ?? (() => {
    // Ersatz ohne Stil
    const l = ownTorch = new THREE.SpotLight(0xfff1d6, 0, 14, rad(26), 0.45, 1.4);
    l.position.set(0.22, -0.18, 0.1);
    l.target.position.set(0, -0.05, -4);
    camera.add(l, l.target);
    return { setOn(on: boolean) { l.intensity = on ? 9 : 0; }, remove() { camera.remove(l, l.target); } };
  })();
  let torchOn = false;
  /** Ab Akt 2 geht die Lampe überall, wo das Hauslicht aus ist, auch wenn gerade Tag ist (der falsche Morgen reißt). */
  const afterDark = (): boolean => phaseIndex >= phaseOrder.indexOf('act2.blind1') && !world.roomLightsOn(currentRoom);
  torch.setOn(false);
  const handlampe = createHandlampe(camera, (torch as { light?: THREE.SpotLight }).light?.target ?? null);
  const imSucher = (): boolean => !!document.getElementById('photo-finder')?.classList.contains('on');
  const setTorch = (on: boolean): void => { if (on === torchOn) return; torchOn = on; torch.setOn(on); ctx.bus.emit('world:flashlight', { on }); };

  // E am Bildschirm: Kamera fährt gerade davor (screenView.ts). Beginnt eine Situation, geht es zurück in den Raum.
  configureScreenView({ player: core, input: ctx.input });

  // ---------------------------------------------------------------- Bus
  const offBus = [
    ctx.bus.on('story:cue' as never, ((e: { id: string; data?: unknown }) => { if (e.id.startsWith('situation.on')) closeScreenView(); cue(e.id, e.data); }) as never),
    ctx.bus.on('story:sign' as never, ((e: { id: string; text: string }) => SIGNS[e.id]?.(e.text)) as never),
    ctx.bus.on('horror:event' as never, ((e: { type: string }) => horror(e)) as never),
    ctx.bus.on('horror:event' as never, ((e: { type: string; id?: string; state?: string }) => {
      if (e.type !== 'mechanic' || !e.id || !QUIET.has(e.id)) return;
      if (e.state === 'started') quiet.add(e.id); else quiet.delete(e.id);
    }) as never),
    ctx.bus.on('phase:change' as never, (() => quiet.clear()) as never),
    ctx.bus.on('decay:set', (e) => style?.setDecay?.(e.value, { instant: !!e.instant })),
    ctx.bus.on('phase:change', (e) => { closeScreenView(true); applyPhase(e.to); }),
    ctx.bus.on('story:goal', (e) => onGoal(e)),
    ctx.bus.on('completeness:change', () => { if (monitorsOn) showCompleteness(); fillForm(); }),
    ctx.bus.on('player:respawn', () => { closeScreenView(true); standUp(false); }),
    ctx.bus.on('interact:use', (e) => {
      const name = e.id.slice(e.id.indexOf(':') + 1);
      if (e.id.startsWith('world:')) return;
      if (SEATS[name]) seat(name);
      else if (name === 'reception.badge') call('empfang_drucker', 'takeCard');
      else if (name === 'kitchen.cup') world.changeProp('tee_tasse', { hidden: true }, 'now');
      else if (name === 'juna.record') call('juna_plattenspieler', 'run', true);
      else if (name === 'archive.card') call('archiv_kartei', 'open', true);
      else if (name === 'reception.phone') cue('phone.pickup', null);
    }),
  ];
  onRoom(studioMorgenrot.spawn.room);
  // Wer spricht: leuchtende Lautsprecher und Richtung für Ton und Untertitel (voiceSource.ts)
  const voices = attachVoiceSources(ctx, world, studioMorgenrot.connections, camera);

  // ---------------------------------------------------------------- Bild für Bild
  let holding: Interactable | null = null, ring: number | null = null;
  let vuTimer = 0, torchTimer = 0;
  const update = (dt: number): void => {
    voices.update(dt);
    for (let i = timers.length - 1; i >= 0; i--) if ((timers[i].t -= dt) <= 0) { const t = timers.splice(i, 1)[0]; t.fn(); }

    world.setEyesClosed(ctx.sensors.camera.eyesClosed && ctx.sensors.camera.faceVisible);
    // Nur die Lautstärke, damit Figuren hinhören und Münder mitgehen können
    { const m = ctx.sensors.mic; world.stimme = m.speaking || m.screaming ? clamp((m.level - 0.22) * 2.4, 0.15, 1) : 0; }
    world.update(dt);
    setpieces.update(dt, (style as { decay?: number } | undefined)?.decay ?? 0, ctx.sensors.camera.eyesClosed && ctx.sensors.camera.faceVisible);
    updateWeather(dt);
    updateFinster(dt);
    outside.update(dt, (style as { decay?: number } | undefined)?.decay ?? 0, camera, ctx.sensors.camera.eyesClosed && ctx.sensors.camera.faceVisible);

    // Gedrückt halten (Wasserkocher, Gießen)
    const f = ctx.interaction.focusedId;
    const target = f?.startsWith('world:') && ctx.input.isDown('interact') ? hosted.get(f.slice(6)) ?? null : null;
    if (holding && holding !== target) { holding.release?.(useCtx()); holding = null; }
    if (target?.hold) { holding = target; target.hold(useCtx(), dt); }
    { // Der Ring zeigt, wie lange noch. Ein Regler hat kein Ende, dort bleibt er weg.
      const st = holding ? world.prop(holding.id.split('.')[0])?.station : undefined;
      const p = st instanceof HoldStation && st.usable ? st.elapsed / st.seconds : null;
      if (p !== null || ring !== null) ctx.services.tryGet('ui')?.holdRing?.(p);
      ring = p;
    }

    // Sitzen endet, wenn die Story die Bewegung wieder freigibt
    if (seated) {
      seated.t += dt;
      if (core.movementLocked) seated.locked = true;
      else if (seated.locked || seated.t > 2.5) standUp();
    }

    // Taschenlampe nur im Horror-Modus (ab Akt 2, Hauslicht aus). Im fröhlichen Anfang bleibt sie aus.
    if (ctx.input.wasPressed('flashlight')) { if (torchOn) setTorch(false); else if (night || afterDark()) setTorch(true); }
    if (world.held() && ctx.input.wasPressed('drop')) world.dropItem();
    handlampe.update(dt, torchOn, !!core.view || !!world.held() || (torchOn && imSucher()));

    updateMirror(dt);

    updateKopie(dt);

    // Wohin die Taschenlampe trifft: Von dort kommt ihr Streulicht (lights.ts)
    if (torchOn && style?.lights?.setTorchHit && (torchTimer -= dt) <= 0) {
      torchTimer = 0.06;
      const e = camera.matrixWorld.elements, rt = world.currentRoom ? world.room(world.currentRoom) : null;
      const hit = torchHit({ x: e[12], y: e[13], z: e[14] }, { x: -e[8], y: -e[9], z: -e[10] }, world.colliders(), rt?.def);
      style.lights.setTorchHit(hit, hit?.surface);
    }

    // Pegelanzeigen: zeigen, wie laut der Spieler gerade ist (oder den Lärmwert der Horror-Mechanik)
    vuTimer -= dt;
    if (vuTimer <= 0) {
      vuTimer = 0.05;
      const level = noise >= 0 ? noise : Math.max(ctx.sensors.mic.level, ctx.sensors.mic.peak * 0.8);
      const rt = world.currentRoom ? world.room(world.currentRoom) : null;
      if (rt) {
        let redet = false; // spricht gerade jemand aus einem Lautsprecher im Raum?
        for (const p of rt.props.values()) if ((p.api as unknown as Api).isTalking?.()) redet = true;
        for (const p of rt.props.values()) if (p.def.type === 'leuchtkreide') (p.api as unknown as Api).setTorch?.(torchOn);
        for (const p of rt.props.values()) if (PEGEL_REQUISITEN.has(p.def.type)) { const a = p.api as unknown as Api; a.setLevel?.(level); a.setTalk?.(redet); }
      }
    }

    if (faceFeeds.length) {
      faceTimer -= dt;
      const v = video();
      if (faceTimer <= 0 && v && world.currentRoom === 'schneideraum') {
        faceTimer = 0.1;
        for (const fd of faceFeeds) { drawCrop(fd.canvas, v, fd.crop); fd.tex.needsUpdate = true; }
      }
    }
  };

  const dispose = (): void => {
    voices.dispose();
    offWorld();
    for (const off of offBus) off();
    for (const off of offs.values()) off();
    stopFaceMonitors();
    sleepPhoto?.dispose();
    torch.remove();
    handlampe.dispose();
    void ownTorch;
    closeScreenView(true);
    scene.remove(markers);
    outside.dispose();
    rain.dispose();
    setLabelMaterial(null);
    hiddenMat.dispose();
    world.dispose();
  };

  return { world, api, weather, update, dispose };
}
