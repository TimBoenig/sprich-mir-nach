import * as THREE from 'three';
import type { GameContext } from '@core/context';
import type { GameEvents } from '@core/events';
import type { World } from '../World';
import type { ConnectionDef, PropDef, RoomDef, Side } from '../core/defs';
import { speakable } from '../../audio/speech';
import type { PropInstance } from '../props/registry';

/**
 * Macht sichtbar und hörbar, wer spricht.
 * - Jeder Raum hat einen Lautsprecher. Fehlt im Level einer, hängt diese Datei zur Laufzeit einen
 *   an eine freie Wand (nicht über Türen). Das Level selbst bleibt unverändert.
 * - Bei jeder Story-Zeile ('story:line') leuchtet die Quelle: Juna aus dem nächsten Lautsprecher,
 *   Durchsagen, der Nachhall und der Moderator im Sendesaal aus allen Lautsprechern des Raums, das Radio aus dem Radio,
 *   Dr. Morgenroth aus seinem Sessel oder vom Band, das Andenken aus der Figur selbst.
 * - Einzelne Zeilen haben einen festen Ort (FROM): Anrufer kommen aus dem Hörer, Masken von ihrer Wand.
 * - 'voice:source' sagt Ton und Untertiteln, wo die Quelle ist und in welcher Richtung vom Spieler.
 * Die falsche Juna sieht genau aus wie Juna (Story-Regel): gleiche Quelle, gleiche Farbe.
 */

type Kind = GameEvents['voice:source']['kind'];
type Dir = GameEvents['voice:source']['dir'];

const SOUND_TYPES = new Set(['lautsprecher', 'radio']);

/** Farbe des Leuchtrings je Sprecher. Rot (coral) gehört allein der AUFNAHME-Lampe. */
const COLOR: Record<string, string> = {
  JUNA: 'sun', FALSCHE_JUNA: 'sun', HAUS: 'cream', NACHHALL: 'sky', ANDENKEN: 'paper',
  DU_CLIP: 'mint', MORGENROTH: 'orange', RADIO: 'sun', FILM: 'orange', VORGAENGER: 'mint',
};
/** Bei diesen Sprechern sprechen alle Lautsprecher im Raum zugleich. */
const ALL = new Set(['HAUS', 'NACHHALL']);
const FIGURES: Record<string, string[]> = {
  ANDENKEN: ['andenken', 'andenken_tuer', 'bett_0417', 'strom_andenken', 'platz_du', 'kopie_studio', 'inv_antwort', 'ende_glas', 'ende_ich'],
  VORGAENGER: ['margit_tuer'],
};
/**
 * Zeilen mit festem Ort, unabhängig vom Sprecher. Ein Sprecher reicht nicht: Dieselbe Stimme (etwa RADIO oder VORGAENGER)
 * spielt im Skript auch Anrufer, Masken und Leute vor der Tür. `prop: null` heißt: draußen, aus keinem Gerät.
 */
export const FROM: { line: RegExp; prop: string | null; kind: Kind }[] = [
  { line: /^A1_STI_29$/, prop: 'gast_winkt', kind: 'figure' },
  { line: /^A2_TEL_(08|09|10)$/, prop: 'empfang_telefon', kind: 'phone' },
  { line: /^A3_ANR_(T\d|H\d.|08)$/, prop: 'empfang_telefon', kind: 'phone' },
  { line: /^A3_HEI_(01|C\d.?)$/, prop: 'tee_telefon', kind: 'phone' },
  { line: /^A3_MAS_M1$/, prop: 'maske_0388', kind: 'figure' },
  { line: /^A3_MAS_M2$/, prop: 'maske_0402', kind: 'figure' },
  { line: /^A3_MAS_M3$/, prop: 'maske_0411', kind: 'figure' },
  { line: /^A3_MAS_(M4|05)$/, prop: 'maske_0415', kind: 'figure' },
  { line: /^A3_MAS_M5$/, prop: 'maske_0416', kind: 'figure' },
  { line: /^A3_TV_1[01]$/, prop: 'warte_fernseher', kind: 'radio' },
  { line: /^A4_HAL_0[27]$/, prop: 'hall_anlage', kind: 'tape' },
  { line: /^EA_(08|10|11)$/, prop: null, kind: 'none' },
];
/** Wer zu einer Zeile die Lippen bewegt, obwohl man sie von anderswo hört: Margit hinter der Scheibe, ihr Flüstern kommt aus dem Kopfhörer. Der Mann im Gang antwortet mit der Aufnahme des Spielers. */
const LIPPEN: Record<string, string> = { A1_STI_V1: 'scheibe_margit', A1_STI_29: 'gast_winkt' };
const fixedSource = (line: string): (typeof FROM)[number] | undefined => FROM.find((f) => f.line.test(line));

interface Active { line: string; speaker: string; text: string; seconds: number; props: PropInstance[]; at: THREE.Vector3 | null; kind: Kind; left: number; dir: Dir; tick: number;
  /** Wer dabei die Lippen bewegt. `lief`: Die Aufnahme war schon zu hören. */
  mund: PropInstance | undefined; lief: boolean;
  /** Wer im Raum bei dieser Zeile mitspielt, sprechend oder zuhörend (style/spiel.ts). */
  spieler: PropInstance[] }

export interface VoiceSources { update(dt: number): void; dispose(): void }

export function attachVoiceSources(ctx: GameContext, world: World, connections: readonly ConnectionDef[], camera: THREE.Camera): VoiceSources {
  ensureSpeakers(world, connections);

  let active: Active | null = null;
  const tmp = new THREE.Vector3();

  const soundProps = (roomId: string | null): PropInstance[] => {
    const rt = roomId ? world.rooms.get(roomId) : undefined;
    return rt ? [...rt.props.values()].filter((p) => SOUND_TYPES.has(p.def.type) && p.group.visible) : [];
  };
  const posOf = (p: PropInstance, out = new THREE.Vector3()): THREE.Vector3 => {
    const a = p.anchors.speaker;
    if (a) return a.getWorldPosition(out);
    p.group.getWorldPosition(out); out.y += 1.5; return out;
  };
  const playerPos = (): THREE.Vector3 => camera.getWorldPosition(new THREE.Vector3());
  const nearest = (list: PropInstance[]): PropInstance | null => {
    const me = playerPos();
    let best: PropInstance | null = null, bd = Infinity;
    for (const p of list) { const d = posOf(p, tmp).distanceToSquared(me); if (d < bd) { bd = d; best = p; } }
    return best;
  };
  const everySound = (): PropInstance[] => [...world.rooms.keys()].flatMap((r) => soundProps(r));

  const dirTo = (at: THREE.Vector3 | null): Dir => {
    if (!at) return null;
    const me = playerPos();
    const dx = at.x - me.x, dz = at.z - me.z;
    if (Math.hypot(dx, dz) < 1.1) return 'here';
    const f = new THREE.Vector3(); camera.getWorldDirection(f);
    const ang = Math.atan2(f.x * dz - f.z * dx, f.x * dx + f.z * dz); // >0: rechts (Blick in -z, x nach rechts)
    const deg = THREE.MathUtils.radToDeg(ang);
    if (Math.abs(deg) < 40) return 'front';
    if (Math.abs(deg) > 125) return 'behind';
    return deg > 0 ? 'right' : 'left';
  };

  const stop = (): void => {
    if (!active) return;
    for (const p of active.props) p.api.setTalking?.(false as never);
    for (const p of active.spieler) p.api.zeile?.(null as never);
    active = null;
  };

  const emit = (a: Active, update: boolean): void => {
    ctx.bus.emit('voice:source', {
      line: a.line, speaker: a.speaker, text: a.text, seconds: a.seconds,
      at: a.at ? { x: a.at.x, y: a.at.y, z: a.at.z } : null, kind: a.kind, dir: a.dir, update,
    });
  };

  const onLine = (e: { id: string; speaker: string; text: string; seconds: number }): void => {
    if (e.speaker === 'UI' || e.speaker === 'SCHILD') return;
    stop();
    const room = world.currentRoom;
    let props: PropInstance[] = [];
    let at: THREE.Vector3 | null = null;
    let kind: Kind = 'speaker';

    const figure = (FIGURES[e.speaker] ?? []).map((id) => world.prop(id)).find((p) => p && p.group.visible && p.roomId === room);
    // Kamerafahrt: Die Stimme liegt über dem Bild, sie kommt aus keinem Lautsprecher.
    const offscreen = !!ctx.services.tryGet('kino')?.playing;
    // Der Mann aus dem Film moderiert die Sendung im Saal: dort aus der Saalanlage, sonst aus dem Fernseher im Wartezimmer.
    const onStage = e.speaker === 'FILM' && e.id.startsWith('A3_SHW');
    const isBand = e.speaker === 'MORGENROTH' && e.id.startsWith('BAND');
    const chair = e.speaker === 'MORGENROTH' && !isBand ? world.prop('morgenroth_sessel') : undefined;
    const fixed = fixedSource(e.id);
    const fixedProp = fixed?.prop ? world.prop(fixed.prop) : undefined;
    if (offscreen || fixed?.prop === null) kind = 'none';
    else if (fixed && fixedProp) {
      // Auch eine Maske, die der Spieler schon in der Hand hält, spricht noch von dort.
      kind = fixed.kind; at = fixedProp.anchors.speaker ? posOf(fixedProp) : fixedProp.group.getWorldPosition(new THREE.Vector3());
      props = [fixedProp];
    } else if (figure) {
      kind = 'figure'; at = figure.group.getWorldPosition(new THREE.Vector3()); at.y += 1.55;
    } else if (chair && chair.roomId === room) {
      kind = 'figure'; at = chair.group.getWorldPosition(new THREE.Vector3()); at.y += 1.2;
    } else {
      let here = soundProps(room);
      if (e.speaker === 'RADIO') {
        const radio = world.prop('radio');
        here = radio ? [radio] : here; kind = 'radio';
      } else if (e.speaker === 'FILM' && !onStage && world.prop('warte_fernseher')) {
        here = [world.prop('warte_fernseher')!]; kind = 'radio';
      } else if (e.speaker === 'VORGAENGER') {
        // Margits Diktiergerät: das nächste im Raum
        const dev = [...(world.rooms.get(room ?? '')?.props.values() ?? [])].filter((p) => (p.def.id ?? '').startsWith('fund_m') && p.group.visible);
        if (dev.length) { here = dev; kind = 'tape'; }
      } else if (e.speaker !== 'RADIO') {
        // Lautsprecher sprechen; das Radio im Wartezimmer nur, wenn sonst keiner da ist.
        const walls = here.filter((p) => p.def.type === 'lautsprecher');
        if (walls.length) here = walls;
      }
      if (!here.length) { const n = nearest(everySound()); here = n ? [n] : []; }
      if ((ALL.has(e.speaker) || onStage) && here.length > 1) { props = here; kind = 'all'; }
      else { const n = nearest(here); props = n ? [n] : []; }
      if (isBand) kind = 'tape';
      const n = nearest(props);
      at = n ? posOf(n, new THREE.Vector3()) : null;
      if (!at) kind = 'none';
    }
    const color = COLOR[e.speaker] ?? 'sun';
    for (const p of props) p.api.setTalking?.(true as never, color as never);
    // Der Vater spricht auch zu seinem eigenen Band mit, aus dem Nachhall sprechen alle Gesichter
    const mund = !speakable(e.text) ? undefined : figure ?? world.prop(LIPPEN[e.id] ?? '') ?? (e.speaker === 'MORGENROTH' ? world.prop('morgenroth_sessel') : e.speaker === 'NACHHALL' ? [...(world.rooms.get(room ?? '')?.props.values() ?? [])].find((p) => p.def.type === 'nachhall' && p.group.visible) : undefined);
    const spieler = [...(world.rooms.get(room ?? '')?.props.values() ?? [])].filter((p) => p.api.zeile && p.group.visible);
    for (const p of spieler) p.api.zeile(e.id as never, e.text as never);
    active = { mund, spieler, lief: false, line: e.id, speaker: e.speaker, text: e.text, seconds: e.seconds, props, at, kind, left: e.seconds + 0.4, dir: dirTo(at), tick: 0 };
    emit(active, false);
  };

  /** Juna summt: Ihr Lautsprecher leuchtet mit, damit man das Summen auch sieht. Das falsche sieht genauso aus. */
  const onHum = (e: { kind: string }): void => {
    if (active) return;
    const walls = soundProps(world.currentRoom).filter((p) => p.def.type === 'lautsprecher');
    const n = nearest(walls);
    if (!n) return;
    n.api.setTalking?.(true as never, COLOR.JUNA as never);
    const seconds = e.kind === 'two' || e.kind === 'broken' ? 1.1 : 2.8;
    active = { mund: undefined, spieler: [], lief: false, line: '', speaker: 'JUNA', text: '', seconds, props: [n], at: null, kind: 'speaker', left: seconds, dir: null, tick: Infinity };
  };

  const offs = [
    ctx.bus.on('story:hum' as never, onHum as never),
    ctx.bus.on('story:line' as never, onLine as never),
    ctx.bus.on('phase:change', () => stop()),
    ctx.bus.on('player:respawn', () => stop()),
  ];

  return {
    update(dt) {
      if (!active) return;
      active.left -= dt;
      const audio = ctx.services.tryGet('audio'), spricht = !!active.line && audio?.voiceBusy?.() === true;
      if (active.mund || active.spieler.length) {
        const l = audio?.voiceLips?.();
        let u = -1, pegel = 0;
        if (l) { active.lief = true; u = l.u; pegel = l.pegel; }
        // Keine Aufnahme (Ton aus, Zeile ohne Stimme): Lippen nach der geschätzten Länge
        else if (!spricht && !active.lief && active.left > 0.4) { u = 1 - (active.left - 0.4) / Math.max(0.3, active.seconds); pegel = 0.7 + 0.3 * Math.sin(u * active.seconds * 9); }
        if (u >= 0) {
          active.mund?.api.lippen?.(active.text as never, u as never, pegel as never);
          for (const p of active.spieler) p.api.stelle?.(active.text as never, u as never, pegel as never);
        }
      }
      // Die Aufnahme darf länger dauern als geschätzt
      if (active.left <= 0 && !spricht) { stop(); return; }
      active.tick -= dt;
      if (active.tick > 0) return;
      active.tick = 0.2;
      const d = dirTo(active.at);
      if (d !== active.dir) { active.dir = d; emit(active, true); }
    },
    dispose() { stop(); for (const off of offs) off(); },
  };
}

// ---------------------------------------------------------------- Lautsprecher für Räume ohne

const OFF = 0.13;

/** Mitte und Breite jeder Öffnung eines Raums, als Punkt auf seiner Wand (Weltkoordinaten). */
function openingsOf(world: World, room: RoomDef, connections: readonly ConnectionDef[]): { x: number; z: number; half: number }[] {
  const out: { x: number; z: number; half: number }[] = [];
  for (const c of connections) {
    if (c.a !== room.id && c.b !== room.id) continue;
    const other = world.rooms.get(c.a === room.id ? c.b : c.a)?.def;
    if (!other) continue;
    const half = (c.width ?? 1.2) / 2;
    const eps = 0.35; // Wände haben Dicke: Räume liegen bis zu ~0,2 m auseinander
    const horiz = Math.abs(room.z - (other.z + other.d)) < eps ? room.z : Math.abs(room.z + room.d - other.z) < eps ? room.z + room.d : null;
    const vert = Math.abs(room.x - (other.x + other.w)) < eps ? room.x : Math.abs(room.x + room.w - other.x) < eps ? room.x + room.w : null;
    if (horiz !== null) {
      const lo = Math.max(room.x, other.x), hi = Math.min(room.x + room.w, other.x + other.w);
      out.push({ x: c.at ?? (lo + hi) / 2, z: horiz, half });
    } else if (vert !== null) {
      const lo = Math.max(room.z, other.z), hi = Math.min(room.z + room.d, other.z + other.d);
      out.push({ x: vert, z: c.at ?? (lo + hi) / 2, half });
    }
  }
  return out;
}

function ensureSpeakers(world: World, connections: readonly ConnectionDef[]): void {
  for (const rt of world.rooms.values()) {
    const has = [...rt.props.values()].some((p) => SOUND_TYPES.has(p.def.type)) || rt.extraProps.some((p: PropDef) => SOUND_TYPES.has(p.type));
    if (has) continue;
    const id = `auto_lautsprecher_${rt.id}`;
    if (world.prop(id)) continue;
    const def = placeSpeaker(world, rt.def, connections, [...rt.props.values()]);
    if (def) world.spawnProp(rt.id, { ...def, id });
  }
}

function placeSpeaker(world: World, r: RoomDef, connections: readonly ConnectionDef[], props: PropInstance[]): PropDef | null {
  const h = r.h ?? 2.6;
  const size = h < 2.7 ? 0.55 : 0.7;
  const y = Math.max(1.6, Math.min(h, 3.4) - 0.36 * size - 0.18 - 0.23 * size);
  const holes = openingsOf(world, r, connections);
  const walls = r.walls as Partial<Record<Side, { hidden?: boolean }>> | undefined;
  const fr = [0.5, 0.25, 0.75, 0.35, 0.65, 0.15, 0.85, 0.08, 0.92];
  const sides: Side[] = ['n', 's', 'e', 'w'];
  const busy = props.map((p) => p.group.getWorldPosition(new THREE.Vector3()));
  // Zuerst gleich neben einer Tür (wie eine Sprechanlage), dann irgendwo frei an der Wand.
  const tries: { side: Side; at: number }[] = [];
  for (const o of holes) {
    const side: Side | null = Math.abs(o.z - r.z) < 0.4 ? 'n' : Math.abs(o.z - r.z - r.d) < 0.4 ? 's' : Math.abs(o.x - r.x) < 0.4 ? 'w' : Math.abs(o.x - r.x - r.w) < 0.4 ? 'e' : null;
    if (!side) continue;
    const along = side === 'n' || side === 's' ? o.x - r.x : o.z - r.z;
    tries.push({ side, at: along + o.half + 0.6 }, { side, at: along - o.half - 0.6 });
  }
  for (const side of sides) { const len = side === 'n' || side === 's' ? r.w : r.d; for (const f of fr) tries.push({ side, at: len * f }); }
  for (const { side, at } of tries) {
    if (walls?.[side]?.hidden) continue;
    const len = side === 'n' || side === 's' ? r.w : r.d;
    if (len < 1.2 || at < 0.35 || at > len - 0.35) continue;
    const local = side === 'n' ? { x: at, z: OFF, rot: 0 } : side === 's' ? { x: at, z: r.d - OFF, rot: 180 } : side === 'w' ? { x: OFF, z: at, rot: 90 } : { x: r.w - OFF, z: at, rot: -90 };
    const wx = r.x + local.x, wz = r.z + local.z;
    if (holes.some((o) => Math.hypot(o.x - wx, o.z - wz) < o.half + 0.55)) continue;
    if (busy.some((b) => Math.hypot(b.x - wx, b.z - wz) < 0.6 && b.y > (r.y ?? 0) + 1.2)) continue;
    return { type: 'lautsprecher', x: local.x, z: local.z, y, rot: local.rot, params: { size } } as PropDef;
  }
  return null;
}
