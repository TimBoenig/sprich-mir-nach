/**
 * Die sieben Stellen, an denen das Haus selbst falsch ist. Jede gibt es genau einmal, keine hält die Geschichte auf,
 * keine kostet etwas. Regeln und Ablauf: docs/haus.md. Aussehen: src/world/props/haus.ts.
 */
import * as THREE from 'three';
import type { GameContext } from '@core';
import type { World } from '../world/World';
import type { Box } from '../world/core/collision';
import type { PropDef } from '../world/core/defs';
import { GANGBOEGEN } from '../world/levels/architektur';
import { musterAufWand } from './muster';

export interface Umwelt {
  ctx: GameContext;
  world: World;
  /** Auge und Blickrichtung des Spielers, jedes Bild frisch. */
  auge: THREE.Vector3;
  blick: THREE.Vector3;
  /** Taschenlampe an? */
  lampe(): boolean;
  /** Wellung der Tapete beim jetzigen Verfall. */
  wellung(): number;
  ton(id: string, at: THREE.Vector3, laut?: number): void;
  /** Kurzer Bandriss im Bild. */
  riss(stark: number, sekunden: number): void;
  /** src/dread soll so lange nichts erscheinen lassen. */
  ruhe(sekunden: number): void;
}
export interface Stelle {
  /** false: fertig, darf weg. */
  update(dt: number): boolean;
  /** Alles zurück in den Zustand davor. Darf jederzeit kommen, auch mittendrin. */
  ende(): void;
  /** Meldungen der Story ('lights.out:all', 'situation.on:…'). */
  cue?(id: string): void;
}
export interface StellenDef { id: string; phasen: string[]; start(u: Umwelt): Stelle }

type Api = Record<string, ((...a: unknown[]) => unknown) | undefined>;
const naeher = (von: number, nach: number, schritt: number): number => (von < nach ? Math.min(nach, von + schritt) : Math.max(nach, von - schritt));
const api = (u: Umwelt, id: string): Api => (u.world.prop(id)?.api ?? {}) as unknown as Api;
const raum = (u: Umwelt, id: string) => u.world.room(id)!.def;
const nach = new THREE.Vector3();
/** Winkel zwischen Blick und Punkt, in Bogenmaß. */
const winkel = (u: Umwelt, at: THREE.Vector3): number => nach.copy(at).sub(u.auge).normalize().angleTo(u.blick);
const stellAuf = (u: Umwelt, room: string, def: PropDef): void => { u.world.removeProp(def.id!); u.world.spawnProp(room, def); };

// ---------------------------------------------------------------- 1. Licht unter der Tür

function lichtUnterDerTuer(u: Umwelt): Stelle {
  const id = 'haus_lichtspalt', tuer = u.world.door('tuer_regie'), g = raum(u, 'sonnengang'), z = -2.6, at = new THREE.Vector3(g.x, 0.1, z);
  let licht = 1, da = 1, versatz = 0, gesehen = 0, geht = -1, steht = false, geruettelt = false;
  return {
    update(dt) {
      if (!tuer) return false;
      if (!steht) {
        // Die Tür muss zu sein. Hat der Spieler sie offen gelassen, fällt sie zu, solange er nicht im Gang ist.
        if (tuer.isOpen) { if (u.world.currentRoom !== 'sonnengang') tuer.close(); return true; }
        stellAuf(u, 'sonnengang', { id, type: 'lichtspalt', x: 0, z: z - g.z, rot: 90, params: { w: tuer.place.width - 0.04 } });
        steht = true;
      }
      if (tuer.isOpen) return false;
      const hier = u.world.currentRoom === 'sonnengang', d = Math.hypot(u.auge.x - at.x, u.auge.z - at.z);
      if (hier && geht < 0) {
        u.ruhe(6);
        if (winkel(u, at) < 0.75) gesehen += dt;
        // Wer dahinter steht, dreht sich mit
        versatz = naeher(versatz, THREE.MathUtils.clamp(-(u.auge.z - z) * 0.12, -0.16, 0.16), dt * 0.05);
        if ((gesehen > 0.5 && d < 1.25) || gesehen > 3.4) geht = 0;
      }
      if (geht >= 0) {
        geht += dt;
        da = naeher(da, 0, dt * 2.4);
        versatz += dt * 0.25;
        if (geht > 0.75 && licht === 1) { licht = 0; u.ton('switch', at, 0.8); }
        if (geht > 2.1 && !geruettelt) { geruettelt = true; if (hier) tuer.rattle(0.3); return false; }
      }
      api(u, id).setze?.(licht, versatz, da);
      return true;
    },
    ende() { u.world.removeProp(id); },
  };
}

// ---------------------------------------------------------------- 2. Hinter dem Glas ist auch nur Tapete

export const GLAS: { id: string; room: string; at: Omit<PropDef, 'type'>; w: number }[] = [
  { id: 'haus_glas_s', room: 'empfang', at: { x: 4, z: 6.23, rot: 180 }, w: 8 },
  { id: 'haus_glas_w', room: 'empfang', at: { x: -0.23, z: 4.7, rot: 90 }, w: 2.2 },
  { id: 'haus_glas_o', room: 'wartezimmer', at: { x: 5.23, z: 2.85, rot: -90 }, w: 4.8 },
];
function tapeteHinterGlas(u: Umwelt): Stelle {
  const offen = new Set(GLAS), da = new Set<string>();
  const box = new THREE.Box3(), mitte = new THREE.Vector3();
  return {
    update() {
      for (const p of offen) {
        const r = raum(u, p.room);
        mitte.set(r.x + p.at.x, 1.4, r.z + p.at.z);
        box.setFromCenterAndSize(mitte, p.at.rot === 180 ? new THREE.Vector3(p.w, 2.8, 0.1) : new THREE.Vector3(0.1, 2.8, p.w));
        if (u.world.isRoomVisible(p.room) && u.world.isOnScreen(box)) continue;
        stellAuf(u, p.room, { ...p.at, id: p.id, type: 'tapetenwand', params: { w: p.w } });
        offen.delete(p); da.add(p.id);
      }
      return true;
    },
    ende() { for (const id of da) u.world.removeProp(id); },
  };
}

// ---------------------------------------------------------------- 3. Die Tapete sieht hin

const LICHTKEGEL = 0.4;
/** Muster an den Gangwänden, die frei liegen: nicht hinter Türen, Bögen, Schildern. Je Muster x, y, z (Welt) und Wandseite. */
export function freieMuster(world: World, wellung: number): { x: number; y: number; z: number; seite: 1 | -1 }[] {
  const rt = world.room('sonnengang')!, d = rt.def, boxen: THREE.Box3[] = [], out: { x: number; y: number; z: number; seite: 1 | -1 }[] = [];
  for (const p of rt.props.values()) {
    if (/^(gangschlund|leitlinien)$/.test(p.def.type) || p.id.startsWith('haus_')) continue;
    p.group.updateWorldMatrix(true, true);
    const b = new THREE.Box3().setFromObject(p.group);
    if (!b.isEmpty() && b.max.x - b.min.x < 2) boxen.push(b.expandByVector(new THREE.Vector3(0.2, 0.05, 0.1)));
  }
  for (const seite of [1, -1] as const) {
    const wand = seite > 0 ? d.x : d.x + d.w;
    for (const m of musterAufWand(wand, d.z + 6, d.z + 17, 1.05, 2.6, wellung)) {
      const lokal = m.z - d.z;
      if (GANGBOEGEN.some((b) => Math.abs(b - lokal) < 0.2)) continue;
      if (world.passages().some((p) => (p.a === 'sonnengang' || p.b === 'sonnengang') && Math.abs(p.x - wand) < 0.4 && Math.abs(p.z - m.z) < 0.75)) continue;
      const at = new THREE.Vector3(wand + seite * 0.01, m.y, m.z);
      if (boxen.some((b) => b.containsPoint(at))) continue;
      out.push({ x: at.x, y: m.y, z: m.z, seite });
    }
  }
  return out;
}

function tapetenaugen(u: Umwelt): Stelle {
  const id = 'haus_augen', at = new THREE.Vector3();
  let augen: { x: number; y: number; z: number; seite: 1 | -1; offen: number; dunkel: number; wartet: number; lid: number }[] = [], steht = false, zeit = 0, zu = -1;
  return {
    update(dt) {
      if (u.world.currentRoom !== 'sonnengang') return true;
      const d = raum(u, 'sonnengang');
      if (!steht) {
        steht = true;
        augen = freieMuster(u.world, u.wellung()).filter((_, i) => i % 5 !== 2).map((m) => ({ ...m, offen: 0, dunkel: 0, wartet: 0.5 + Math.random() * 3.5, lid: 2 + Math.random() * 6 }));
        stellAuf(u, 'sonnengang', { id, type: 'tapetenaugen', x: 0, z: 0, params: { plaetze: augen.map((a) => [a.x - d.x, a.y, a.z - d.z, a.seite * 90]) } });
      }
      const f = api(u, id), licht = u.lampe();
      let offen = 0;
      augen.forEach((a, i) => {
        at.set(a.x, a.y, a.z);
        const weit = at.distanceTo(u.auge), beleuchtet = (licht && winkel(u, at) < LICHTKEGEL) || weit < 0.9;
        a.dunkel = beleuchtet || weit > 9 ? 0 : a.dunkel + dt;
        if ((a.lid -= dt) < -0.16) a.lid = 2.5 + Math.random() * 7;
        const soll = zu < 0 && a.dunkel > a.wartet && a.lid > 0 ? 1 : 0;
        a.offen = naeher(a.offen, soll, dt * (soll ? 1.6 : beleuchtet ? 7 : 9));
        if (a.offen > 0.5) offen++;
        // Blick zum Spieler, in den Achsen der Wand (x läuft bei Wand West nach -Z)
        const dz = u.auge.z - a.z, dx = Math.abs(u.auge.x - a.x) + 0.4;
        f.setze?.(i, a.offen, THREE.MathUtils.clamp((-a.seite * dz) / dx, -1, 1), THREE.MathUtils.clamp((u.auge.y - a.y) / dx, -1, 1));
      });
      f.fertig?.();
      if (offen > 2) { zeit += dt; u.ruhe(4); }
      // Vor dem Schneideraum schließen sich alle auf einmal, für immer.
      if (zu < 0 && ((zeit > 3 && u.auge.z - d.z < 8.2) || zeit > 40)) { zu = 0; u.ton('breath', at.set(d.x + 1.5, 1.6, u.auge.z + 2.5), 0.7); }
      if (zu >= 0) zu += dt;
      return zu < 0.6;
    },
    ende() { u.world.removeProp(id); },
  };
}

// ---------------------------------------------------------------- 4. Ein Schatten ohne Körper

function schattenOhneKoerper(u: Umwelt): Stelle {
  const id = 'haus_schatten', h = raum(u, 'hinterhaus'), wand = h.z + h.d - 0.032, tuer = u.world.door('tuer_hinterhaus_lager'), at = new THREE.Vector3();
  let x = 0, steht = false, stark = 0, weg = 0, still = 0, tritt = 0, schaut = 0;
  const vorher = new THREE.Vector3();
  return {
    update(dt) {
      if (u.world.currentRoom !== 'hinterhaus') { if (steht) { stark = 0; return false; } return true; }
      if (!steht) {
        if (u.auge.x > 13) return false;
        steht = true;
        x = Math.max(11.45, u.auge.x + 0.7);
        stellAuf(u, 'hinterhaus', { id, type: 'wandschatten', x: x - h.x, z: wand - h.z, rot: 180 });
        vorher.copy(u.auge);
      }
      const p = u.world.prop(id);
      if (!p) return false;
      u.ruhe(5);
      const lauf = Math.hypot(u.auge.x - vorher.x, u.auge.z - vorher.z) / Math.max(dt, 1e-3);
      vorher.copy(u.auge);
      still = lauf > 0.35 ? 0 : still + dt;
      at.set(x, 1.4, wand);
      schaut = winkel(u, at) < 0.32 ? schaut + dt : 0;
      const ziel = tuer?.center.x ?? 14.2;
      // Er geht vor dem Spieler her. Bleibt der stehen, macht der Schatten noch zwei Schritte zu viel und sieht dann heraus.
      const soll = Math.max(x, u.auge.x + (still > 0.2 ? 1.75 : 1.3)), tempo = still > 0.2 ? 0.75 : 1.9, alt = x;
      const heraus = still > 1.6 && schaut > 0.9;
      if (!heraus) x = Math.min(ziel, naeher(x, soll, dt * tempo));
      // Wer ihm zu nahe kommt, treibt ihn durch die Tür
      if (Math.abs(u.auge.x - x) < 0.7) x = Math.min(ziel, x + dt * 2.2);
      weg += x - alt;
      p.group.position.x = x;
      stark = x > ziel - 0.45 ? naeher(stark, 0, dt * 2.6) : naeher(stark, 1, dt * 2);
      const geht = x - alt > 1e-4;
      api(u, id).setze?.(heraus ? 6 : geht ? Math.floor(weg / 0.2) % 6 : 0, stark);
      if (weg - tritt > 0.62) { tritt = weg; u.ton('footstep', at, 0.55); }
      if (x > ziel - 0.45 && stark <= 0) { u.ton('door_creak', tuer?.center.clone() ?? at, 0.5); return false; }
      return true;
    },
    ende() { u.world.removeProp(id); },
  };
}

// ---------------------------------------------------------------- 5. Der Empfang steht kopf

function empfangKopfueber(u: Umwelt): Stelle {
  let zurueck: (() => void)[] | null = null;
  const drehen = (): void => {
    const rt = u.world.room('empfang'), h = rt?.def.h ?? 2.8;
    if (!rt || rt.visible || zurueck) return;
    const tun: (() => void)[] = (zurueck = []);
    for (const p of rt.props.values()) {
      if (/^(flucht_|dread_)/.test(p.id)) continue;
      const o = p.group, alt = { y: o.position.y, z: o.rotation.z, s: o.scale.y }, an = p.colliders.map((c: Box) => c.enabled);
      o.position.y = h - o.position.y;
      // Balken, Teppiche und Sammlungen (Ursprung in der Raumecke) nur spiegeln, der Rest dreht sich ganz um: Schrift steht dann auf dem Kopf, nicht spiegelverkehrt
      if (/^(deckenraster|wandsonne|teppich|sammlung|strahlendecke|strahlenteppich)$/.test(p.def.type)) o.scale.y = -o.scale.y; else o.rotation.z += Math.PI;
      for (const c of p.colliders) c.enabled = false;
      tun.push(() => { o.position.y = alt.y; o.rotation.z = alt.z; o.scale.y = alt.s; p.colliders.forEach((c: Box, i) => { c.enabled = an[i]; }); });
    }
    for (const l of rt.lamps) if (l.fixture) {
      const f = l.fixture, y = f.position.y;
      f.position.y = h - y; f.scale.y = -1;
      tun.push(() => { f.position.y = y; f.scale.y = 1; });
    }
    const teil = (name: string) => rt.group.children.find((c) => c.name === name) as THREE.Mesh | undefined;
    const boden = teil('floor'), decke = teil('ceiling'), sockel = teil('wainscot');
    if (boden && decke) { const a = boden.material, b = decke.material; boden.material = b; decke.material = a; tun.push(() => { boden.material = a; decke.material = b; }); }
    if (sockel) { sockel.scale.y = -1; sockel.position.y = h; tun.push(() => { sockel.scale.y = 1; sockel.position.y = 0; }); }
  };
  const richten = (): void => { zurueck?.forEach((f) => f()); zurueck = null; u.world.player.unstick(u.world.colliders()); };
  let drin = false;
  return {
    // Bis hierher waren die Türen zu, gleich reißt die Flucht sie auf
    cue(id) { if (id === 'door.unlock:tuer_empfang' || id === 'situation.on:flucht_saal') drehen(); },
    update() {
      if (!zurueck) return !drin;
      const rt = u.world.room('empfang')!;
      if (u.world.currentRoom === 'empfang') drin = true;
      else if (drin && (!rt.visible || !u.world.isOnScreen(rt.bounds))) { richten(); return false; }
      return true;
    },
    ende() { if (zurueck) richten(); },
  };
}

// ---------------------------------------------------------------- 6. Etwas drückt gegen die Tapete

function etwasInDerWand(u: Umwelt): Stelle {
  const id = 'haus_relief', g = raum(u, 'sonnengang'), at = new THREE.Vector3(g.x, 1.6, g.z + 13);
  let steht = false, z = 0, zeit = 0, gesehen = 0, zurueck = -1, atmet = false;
  const druck = [0, 0, 0];
  u.world.changeProp('gang_vu_2', { hidden: true });
  // Gleich zu Beginn aufbauen (noch flach und unsichtbar), damit es später nicht ruckelt
  stellAuf(u, 'sonnengang', { id, type: 'wandrelief', x: 0, z: 13, rot: 90 });
  return {
    update(dt) {
      if (u.world.currentRoom !== 'sonnengang') return !steht;
      const lokal = u.auge.z - g.z, min = u.world.prop('gang_vu_2') ? 13.05 : 12.48, max = 13.2;
      if (!steht) {
        if (lokal > 15 || Math.abs(lokal - 13) > 4) return true;
        steht = true;
        z = THREE.MathUtils.clamp(lokal + (lokal < 13 ? 1.6 : -1.6), min, max); // immer vor dem Spieler, sonst läuft er daran vorbei
        at.z = g.z + z;
        u.ton('creak', at, 1);
      }
      zeit += dt; u.ruhe(6);
      at.z = g.z + z;
      const d = Math.hypot(u.auge.x - at.x, u.auge.z - at.z);
      if (winkel(u, at) < 0.5) gesehen += dt;
      if (zurueck < 0) {
        // Es folgt dem Spieler an der Wand entlang
        z = naeher(z, THREE.MathUtils.clamp(lokal, min, max), dt * 0.3);
        if (zeit > 0.7 && !atmet) { atmet = true; u.ton('breath', at, 1); }
        if ((gesehen > 1 && d < 1.0) || gesehen > 5 || zeit > 14 || lokal - z > 2.2) { zurueck = 0; u.ton('knock', at, 0.9); }
      } else zurueck += dt;
      const f = api(u, id);
      for (let i = 0; i < 3; i++) {
        const start = [0.25, 0, 0.12][i], atem = 0.9 + 0.1 * Math.sin(zeit * (i ? 2.3 : 1.7) + i);
        druck[i] = zurueck < 0 ? naeher(druck[i], zeit > start ? 1 : 0, dt * 1.9) : naeher(druck[i], 0, dt * (i ? 3 : 4.5));
        const wander = Math.sin(zeit * 0.9 + i * 2) * 0.012, k = druck[i];
        // Lokal +X läuft hier nach -Z
        f.setze?.(i, k * k * (3 - 2 * k) * atem, 13 - z + [0, -0.36, 0.36][i] + wander, [1.62, 1.42, 1.5][i] + wander * 0.6);
      }
      return zurueck < 0.8;
    },
    ende() { u.world.removeProp(id); u.world.cancelMutation('prop:gang_vu_2'); if (!u.world.prop('gang_vu_2')) u.world.resetProp('gang_vu_2'); },
  };
}

// ---------------------------------------------------------------- 7. Der Gang ist länger

/** Nur Dreiecke behalten, die nicht ganz an der Nordwand liegen: Sockel und Leisten aller Seiten sind je ein einziges Mesh. */
export function ohneNordseite(geo: THREE.BufferGeometry, z0: number): THREE.BufferAttribute | null {
  const alt = geo.index, pos = geo.attributes.position;
  if (!alt) return null;
  const neu: number[] = [], weg = (i: number): boolean => pos.getZ(i) < z0 + 0.04;
  for (let i = 0; i < alt.count; i += 3) { const a = alt.getX(i), b = alt.getX(i + 1), c = alt.getX(i + 2); if (!(weg(a) && weg(b) && weg(c))) neu.push(a, b, c); }
  geo.setIndex(neu);
  return alt;
}

export const GANG_ZU = 7.5;
function gangOhneEnde(u: Umwelt): Stelle {
  const id = 'haus_gang', g = raum(u, 'sonnengang'), tuer = u.world.door('tuer_abgleich'), hinten = new THREE.Vector3(g.x + 1.5, 1.3, g.z - 9);
  let lang = false, dunkel = -1, lampeWar = false, fertig = false, gebaut: unknown = null;
  const alt: [THREE.BufferGeometry, THREE.BufferAttribute][] = [];
  const auf = (): void => {
    const rt = u.world.room('sonnengang');
    if (!rt || lang) return;
    lang = true; gebaut = rt.group;
    for (const c of rt.group.children) {
      if (c.name === 'wall:n') c.visible = false;
      if (c.name === 'wainscot' || c.name === 'trim' || c.name === 'messing') { const geo = (c as THREE.Mesh).geometry, index = ohneNordseite(geo, g.z); if (index) alt.push([geo, index]); }
    }
    stellAuf(u, 'sonnengang', { id, type: 'gangverlaengerung', x: 0, z: 0, params: { w: g.w, h: g.h ?? 2.8 } });
  };
  const zu = (): void => {
    if (!lang) return;
    lang = false;
    u.world.removeProp(id);
    const rt = u.world.room('sonnengang');
    if (rt && rt.group === gebaut) {
      for (const c of rt.group.children) if (c.name === 'wall:n') c.visible = true;
      for (const [geo, index] of alt) geo.setIndex(index);
    }
    alt.length = 0;
    if (tuer) tuer.object.visible = u.world.isRoomVisible('sonnengang') || u.world.isRoomVisible('abgleich');
  };
  const taschenlampe = (an: boolean): void => u.ctx.bus.emit('story:cue', { id: an ? 'torch:on' : 'torch:off' });
  return {
    cue(c) { if (c === 'lights.out:all' && !fertig) auf(); },
    update(dt) {
      if (!lang && dunkel < 0) return !fertig;
      const hier = u.world.currentRoom === 'sonnengang';
      if (lang && tuer) tuer.object.visible = false;
      if (lang && u.world.room('sonnengang')?.group !== gebaut) { zu(); fertig = true; return false; }
      if (dunkel < 0) {
        if (!hier && !u.world.isRoomVisible('sonnengang')) { zu(); fertig = true; return false; }
        if (hier && u.auge.z - g.z < GANG_ZU) {
          // Kurz finster, ein Schlag, und die Wand steht wieder da, wo sie immer war.
          dunkel = 0; lampeWar = u.lampe();
          u.ruhe(8);
          taschenlampe(false);
          u.ton('door_slam', hinten, 1);
        }
        return true;
      }
      dunkel += dt;
      if (lang && dunkel > 0.12) zu();
      if (dunkel < 0.45) return true;
      if (lampeWar) taschenlampe(true);
      u.riss(0.5, 0.25);
      u.ton('sub_boom', hinten.set(g.x + 1.5, 1.3, g.z), 0.8);
      dunkel = -1; fertig = true;
      return false;
    },
    ende() { zu(); if (dunkel >= 0 && lampeWar) taschenlampe(true); },
  };
}

export const STELLEN: readonly StellenDef[] = [
  { id: 'lichtspalt', phasen: ['act2.foley'], start: lichtUnterDerTuer },
  { id: 'glas', phasen: ['act2.darkroom', 'act2.phone'], start: tapeteHinterGlas },
  { id: 'augen', phasen: ['act3.lures'], start: tapetenaugen },
  { id: 'schatten', phasen: ['act3.slides'], start: schattenOhneKoerper },
  { id: 'kopfueber', phasen: ['act3.show', 'act3.blindwalk'], start: empfangKopfueber },
  { id: 'relief', phasen: ['act3.plan'], start: etwasInDerWand },
  { id: 'gang', phasen: ['act3.blackout'], start: gangOhneEnde },
];
