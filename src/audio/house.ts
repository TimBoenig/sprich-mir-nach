/**
 * Verbindet die Welt mit dem Klang: Raumton, Hall und Bodenbelag je Raum, Türen, Schalter, Taschenlampe,
 * Dinge in der Hand, Wände zwischen Quelle und Ohr und welche Horror-Situation gerade läuft.
 * Die Daten dazu stehen in rooms.ts.
 */
import type { GameContext } from '@core';
import type { World } from '../world/World';
import type { AudioService } from './service';
import type { Vec3 } from './synth';
import { pickSpeaker, type Speaker } from './radio';
import type { RoomSource } from './ambience';
import { DEFAULT_ROOM, DRIVING, HEAVY_DOORS, LISTENING, MIC_SENSES, PROP_SOUNDS, ROOM_SOUNDS, type Passage, occlusion, surfaceOf, thunderIn } from './rooms';

/** Mehr gleichzeitige Quellen je Raum braucht es nicht. */
const MAX_SOURCES = 3;
/** Türen, die das Spiel beim Umbau zwischen zwei Abschnitten stellt, bleiben stumm. */
const REBUILD_SECONDS = 1.2;
const EARSHOT = 16;

export function attachHouse(ctx: GameContext, svc: AudioService): { update(dt: number): void; dispose(): void } {
  const world = (): World | null => (ctx.services.tryGet('worldStage') as { world?: World } | null)?.world ?? null;
  const offs: (() => void)[] = [];
  let room: string | null = null;
  let applied = false;
  let sinceRebuild = 99;
  let poll = 0;
  let passages: Passage[] = [];
  const running = new Set<string>();
  /** Ziele, bei denen gerade das Mikro zuhört (Sprich, Flüstere, Sei still …). */
  const micGoals = new Set<number>();

  const occluded = (at: Vec3): number => {
    const w = world();
    return w ? occlusion(w.roomAt(at.x, at.z), room, passages) : 0;
  };

  const enter = (id: string): void => {
    const e = svc.engine, w = world();
    if (!e || !w) return;
    const sources: RoomSource[] = [], order = Object.keys(PROP_SOUNDS), props = [...(w.room(id)?.props.values() ?? [])];
    const at = (p: (typeof props)[number]): Vec3 => { p.group.updateWorldMatrix(true, false); const m = p.group.matrixWorld.elements; return { x: m[12], y: m[13] + 0.6, z: m[14] }; };
    const own = ROOM_SOUNDS[id]?.own, def = w.room(id)?.def;
    if (own && def) {
      const p = own.prop ? props.find((q) => q.def.type === own.prop) : undefined;
      sources.push({ ...own, own: true, at: p ? at(p) : { x: def.x + def.w / 2, y: (def.y ?? 0) + 1.8, z: def.z + def.d / 2 } });
    }
    const loud = props.filter((p) => PROP_SOUNDS[p.def.type]).sort((a, b) => order.indexOf(a.def.type) - order.indexOf(b.def.type));
    for (const p of loud) {
      const s = PROP_SOUNDS[p.def.type];
      if (sources.length >= MAX_SOURCES || sources.some((x) => x.loop === s.loop)) continue;
      // Eine stehengebliebene Uhr tickt nicht.
      if (s.needsRunning && (p.def.params as { running?: boolean } | undefined)?.running === false) continue;
      sources.push({ ...s, at: at(p) });
    }
    e.ambience.setSpace(ROOM_SOUNDS[id] ?? DEFAULT_ROOM, sources);
  };

  offs.push(ctx.bus.on('phase:change', ({ to }) => {
    sinceRebuild = 0;
    svc.listenCue = false;
    svc.engine?.music.setPhase(to);
    // Der Umbau kann Uhren anhalten oder Räume tauschen: Quellen neu aufnehmen.
    applied = false;
    running.clear();
    micGoals.clear();
    situation();
  }));

  offs.push(ctx.bus.on('world:door', ({ id, state, by, slam }) => {
    const sfx = svc.engine?.sfx;
    const c = world()?.door(id)?.center;
    if (!sfx || !c) return;
    if (by !== 'player' && sinceRebuild < REBUILD_SECONDS) return;
    const p = ctx.player.position;
    if (Math.hypot(c.x - p.x, c.z - p.z) > EARSHOT) return;
    const at = { x: c.x, y: c.y, z: c.z };
    const heavy = HEAVY_DOORS.has(id);
    switch (state) {
      case 'open': if (!sfx.recent(['door_open', 'door_creak'], 0.5)) { sfx.play('door_open', { at }); if (by !== 'player') sfx.play('door_creak', { at, delay: 0.15, gain: 0.8 }); } break;
      case 'close':
        if (sfx.recent(['door_slam', 'door_close', 'door_heavy'], 0.5)) break;
        sfx.play(slam ? 'door_slam' : heavy ? 'door_heavy' : 'door_close', { at }); break;
      // Eine verschlossene Tür meldet erst das Rütteln, dann „locked“: nur einmal klappern.
      case 'rattle': sfx.play('door_locked', { at }); break;
      case 'lock': case 'unlock': sfx.play('door_lock', { at }); break;
    }
  }));

  offs.push(ctx.bus.on('world:light', ({ room: id, on, by }) => {
    const sfx = svc.engine?.sfx;
    if (!sfx || id !== room || sinceRebuild < REBUILD_SECONDS) return;
    if (by === 'player') sfx.play('switch', { gain: 0.9 });
    else if (!sfx.recent(['power_down', 'power_up', 'flicker', 'switch'], 0.8)) sfx.play(on ? 'switch' : 'power_down', { gain: 0.6 });
  }));
  offs.push(ctx.bus.on('world:flashlight', ({ on }) => {
    if (sinceRebuild >= REBUILD_SECONDS) svc.engine?.sfx.play('torch', { gain: on ? 1 : 0.8 });
  }));
  offs.push(ctx.bus.on('world:item', ({ action }) => {
    if (sinceRebuild >= REBUILD_SECONDS) svc.engine?.sfx.play(action === 'pickup' ? 'item_pickup' : 'item_drop');
  }));

  // Stationen: Kessel, Gießkanne, Regler und Schalter klingen, solange die Hand daran ist. Körnchen statt Schleifen, dann hört es mit dem Loslassen auf.
  let grainAt = 0;
  offs.push(ctx.bus.on('world:station', ({ id, state, value, progress }) => {
    const sfx = svc.engine?.sfx;
    if (!sfx || sinceRebuild < REBUILD_SECONDS || (state !== 'change' && state !== 'progress' && state !== 'complete')) return;
    const inst = world()?.prop(id), type = inst?.def.type;
    if (!inst || inst.roomId !== room || (type !== 'st_halten' && type !== 'st_regler' && type !== 'st_schalter')) return;
    inst.group.updateWorldMatrix(true, false);
    const m = inst.group.matrixWorld.elements, at = { x: m[12], y: m[13] + 0.1, z: m[14] };
    if (type === 'st_schalter') { if (state === 'change' && (value as { by?: string } | undefined)?.by === 'player') sfx.play('switch', { at }); return; }
    const kocher = (inst.def.params as { visual?: string } | undefined)?.visual === 'kocher';
    if (state === 'complete') { sfx.play(type === 'st_regler' ? 'switch' : kocher ? 'kettle' : 'drip', { at }); return; }
    const now = sfx.now, p = progress ?? 0;
    if (type === 'st_regler') { if (state === 'change' && now - grainAt > 0.085) { grainAt = now; sfx.play('regler_raste', { at }); } }
    else if (state === 'progress' && now - grainAt > 0.34) { grainAt = now; sfx.play(kocher ? 'wasser_siedet' : 'giessen', { at, gain: kocher ? 0.25 + p * 1.1 : 0.9 }); }
  }));

  // Wetter (src/world/game/weather.ts)
  offs.push(ctx.bus.on('weather:state', ({ rain }) => svc.engine?.ambience.setRain(rain)));
  offs.push(ctx.bus.on('weather:thunder', ({ far, angle }) => {
    const e = svc.engine;
    if (!e || e.listening) return;
    const space = ROOM_SOUNDS[room ?? ''] ?? DEFAULT_ROOM, p = ctx.player.position;
    // Drinnen kommt er von draußen durch die Wand, draußen steht er über einem
    const at = space.traits.includes('draussen') ? undefined : { x: p.x + Math.cos(angle) * 5, y: p.y + 3, z: p.z + Math.sin(angle) * 5 };
    e.sfx.play(far > 0.45 ? 'thunder_far' : 'thunder_near', { at, gain: thunderIn(space, far) * (at ? 2 : 0.8) });
  }));

  /** Mehrere Situationen können gleichzeitig laufen; Hinhören geht immer vor. */
  const situation = (): void => {
    const e = svc.engine;
    if (!e) return;
    e.listening = svc.listenCue || micGoals.size > 0 || [...running].some((id) => LISTENING.has(id));
    e.music.driving = !e.listening && [...running].some((id) => DRIVING.has(id));
  };
  offs.push(ctx.bus.on('horror:event', (ev) => {
    const m = ev as { type: string; id?: string; state?: string };
    if (m.type !== 'mechanic' || !m.id) return;
    if (m.state === 'started') running.add(m.id); else running.delete(m.id);
    situation();
  }));

  offs.push(ctx.bus.on('story:goal', ({ id, clear, sense }) => {
    if (!clear && MIC_SENSES.has(sense ?? '')) micGoals.add(id);
    else if (!micGoals.delete(id)) return;
    situation();
  }));

  // Die Story greift in ein klingendes Ding ein (prop.call aus src/world/game/GameWorld.ts)
  offs.push(ctx.bus.on('story:cue', ({ id, data }) => {
    const e = svc.engine, d = data as { fn?: string; args?: unknown[] } | undefined;
    if (!e || !id.startsWith('prop.call:') || !d?.fn) return;
    // Wer den Schlafsaal weckt, hört vor allem, dass keiner mehr atmet.
    if (d.fn === 'setState' && id.endsWith('saal')) { const s = d.args?.[0]; e.ambience.setSource('src_nachtsaal', s === 'schlaf' ? 1 : 0, 1, s === 'schlaf' ? 4 : 0.25); }
    if (d.fn === 'lauf' && id.endsWith('bandwerk')) { const v = Number(d.args?.[0] ?? 1); e.ambience.setSource('src_bandwerk', 0.3 + 0.7 * Math.min(1, v), 0.35 + 0.65 * Math.min(1.4, v), Number(d.args?.[1] ?? 1.5)); }
  }));

  svc.onListenCue = situation;

  /** Alle Deckenlautsprecher des Hauses, für den Hausfunk. */
  const speakers = (w: World): Speaker[] => [...new Set(passages.flatMap((p) => [p.a, p.b]))].flatMap((id) =>
    [...(w.room(id)?.props.values() ?? [])].filter((p) => p.def.type === 'lautsprecher').map((p) => {
      p.group.updateWorldMatrix(true, false);
      const m = p.group.matrixWorld.elements;
      return { id: p.def.id ?? '', room: id, at: { x: m[12], y: m[13], z: m[14] } };
    }));
  const findSpeaker = (): Speaker | null => {
    const w = world();
    if (!w) return null;
    const next = passages.filter((p) => p.a === room || p.b === room).map((p) => (p.a === room ? p.b : p.a));
    return pickSpeaker(speakers(w), room, next, ctx.player.position);
  };

  return {
    update(dt) {
      sinceRebuild += dt;
      const e = svc.engine, w = world();
      if (!e || !w) return;
      e.occlusion ??= occluded;
      poll -= dt;
      e.radio.update(dt, {
        chance: e.music.radioChance,
        allowed: !e.listening && !e.isStill && !e.speaking && !e.covered && !e.music.driving && !e.music.safe && !(ROOM_SOUNDS[room ?? ''] ?? DEFAULT_ROOM).dead,
        here: room, find: findSpeaker,
      });
      const now = w.currentRoom;
      if (now === room && applied && poll > 0) return;
      poll = 0.4;
      passages = w.passages().map((p) => ({ a: p.a, b: p.b, open: p.open && (w.door(p.id)?.isOpen ?? true) }));
      if (now) e.ambience.setLit(w.roomLightsOn(now));
      svc.setSurface(surfaceOf(w.surfaceHere()));
      if (now && (now !== room || !applied)) { room = now; applied = true; enter(now); }
    },
    dispose() { offs.forEach((off) => off()); },
  };
}
