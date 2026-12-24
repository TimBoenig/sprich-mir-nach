/**
 * Die anderen Gäste in Akt 1: fünf kleine Stellen, an denen sich gewöhnliche, freundliche Leute nicht richtig benehmen.
 * Jede kommt genau einmal, bei hellem Licht und ohne Schreckton. Wer hier steht, sieht aus wie jeder andere Gast.
 *  1. Empfang: Eine Frau lächelt beim Lächelfoto mit und hört nicht mehr auf.
 *  2. Wartezimmer: Beim Aufruf sehen alle im selben Augenblick den Spieler an. Aus dem Lautsprecher sagt seine eigene Stimme seinen Namen. Dann sehen alle wieder weg.
 *  3. Stimmkabine: Zum Flüstern im Kopfhörer steht Margit hinter der Scheibe und schüttelt den Kopf.
 *  4. Sonnengang: Der Spieler ruft „Hallo?“. Ganz hinten dreht sich ein Mann um, antwortet mit der Stimme des Spielers und winkt, viel zu lange.
 *  5. Sonnengang: Alle stehen Spalier und klatschen, bis sie es im selben Augenblick lassen.
 * Der Mann aus 4 ist der Gast, der ab Akt 2 leer wiederkommt (`gast_leer`, src/dread/besuch.ts).
 */
import * as THREE from 'three';
import type { GameContext } from '@core';
import type { World } from '../../world';
import { KLATSCH } from '../../world/style/gestaltMotion';
import type { Script } from '../script';
import { line } from '../lines';
import { Buehne } from './buehne';
import { sfx } from './util';

type Api = Record<string, ((...a: unknown[]) => unknown) | undefined>;
interface Platz { id: string; room: string; x: number; z: number; rot: number; params: Record<string, unknown> }

const LAECHLERIN: Platz = { id: 'gast_laechlerin', room: 'empfang', x: 7.35, z: 1.72, rot: -90, params: { wer: 'mutter', pose: 'hoeflich', solid: true } };
/** Rund um das Aquarium, alle mit sich beschäftigt. Auf dem Sofa sitzt, wer dort auch in Akt 2 noch sitzt. */
const WARTENDE: readonly Platz[] = [
  { id: 'gast_wartet_1', room: 'wartezimmer', x: 3.3, z: 3.73, rot: 39, params: { wie: 'warte_r_sofa', pose: 'sitzen' } },
  { id: 'gast_wartet_2', room: 'wartezimmer', x: 2.95, z: 5.4, rot: 180, params: { wer: 'oma', pose: 'sitzen' } },
  { id: 'gast_wartet_3', room: 'wartezimmer', x: 1.55, z: 0.55, rot: 180, params: { wer: 'dame', pose: 'locker' } },
  { id: 'gast_wartet_4', room: 'wartezimmer', x: 4.4, z: 2.35, rot: 90, params: { wer: 'vertreter', pose: 'locker', hat: 'becher' } },
  { id: 'gast_wartet_5', room: 'wartezimmer', x: 0.95, z: 4.65, rot: -120, params: { wer: 'student', pose: 'locker', hat: 'heft' } },
];
const MARGIT: Platz = { id: 'scheibe_margit', room: 'regie', x: 3.2, z: 0.4, rot: 190, params: { wer: 'margit', pose: 'gerade' } };
const HERR: Platz = { id: 'gast_winkt', room: 'sonnengang', x: 1.5, z: 3.6, rot: 180, params: { wer: 'herr', pose: 'gerade', solid: true } };
/** Zwischen den Türen, damit niemand im Weg steht. Lauter verschiedene Leute. */
const SPALIER: readonly Platz[] = ([
  ['oma', 0.42, 12.9], ['lehrer', 2.58, 11.9], ['sekretaerin', 0.42, 9.5], ['opa', 2.58, 8.9], ['maedel', 0.42, 8.0], ['vertreter', 2.58, 7.2], ['dame', 0.42, 4.7], ['student', 2.58, 4.2],
] as const).map(([wer, x, z], i) => ({ id: `gast_spalier_${i + 1}`, room: 'sonnengang', x, z, rot: x < 1.5 ? 90 : -90, params: { wer, pose: 'locker', solid: true } }));

const ALLE = [LAECHLERIN, ...WARTENDE, MARGIT, HERR, ...SPALIER];

const world = (ctx: GameContext): World | null => (ctx.services.tryGet('worldStage' as never) as { world?: World } | null)?.world ?? null;
const api = (s: Script, p: Platz): Api | undefined => {
  const prop = world(s.ctx)?.prop(p.id);
  return prop?.group.visible ? prop.api as unknown as Api : undefined;
};
/** Stellt auf, wer noch nicht dasteht. */
const stell = (s: Script, ...wer: readonly Platz[]): void => {
  for (const p of wer) if (!api(s, p)) s.cue(`actor.place:${p.id}`, { room: p.room, x: p.x, z: p.z, rot: p.rot, params: { solid: false, zustand: 'heil', ...p.params } });
};
/** Räumt ab, `leise`: erst, wenn der Spieler nicht hinsieht. */
const weg = (s: Script, wer: readonly Platz[], leise = false): void => { for (const p of wer) s.cue(`actor.hide:${p.id}`, leise ? { when: 'offscreen' } : undefined); };
const ansehen = (s: Script, p: Platz, limit: number): void => { const { x, z } = s.ctx.player.position; api(s, p)?.lookAt?.(x, z, limit); };
/** Punkt auf Kopfhöhe, für Geräusche. */
const ort = (s: Script, p: Platz, y = 1.3): THREE.Vector3 | undefined => world(s.ctx)?.prop(p.id)?.group.getWorldPosition(new THREE.Vector3()).setY(y);

/** Niemand bleibt aus einem früheren Abschnitt stehen. */
export const gaesteRaeumen = (s: Script): void => weg(s, ALLE);

// ------------------------------------------------------------------ 1. Das Lächeln
/** Morgens am Empfang: eine Frau neben der Kamera, im Wartezimmer die anderen. */
export const gaesteKommen = (s: Script): void => { stell(s, LAECHLERIN, ...WARTENDE); warten(s); };
/** Ab jetzt lächelt sie, und nur ihr Kopf geht noch mit. */
export function laechelnBleibt(s: Script): void {
  stell(s, LAECHLERIN);
  api(s, LAECHLERIN)?.setFace?.('laecheln');
  s.every(() => ansehen(s, LAECHLERIN, 88));
}

// ------------------------------------------------------------------ 2. Alle zugleich
/** Jeder sieht irgendwohin, nur nicht zum Spieler: aufs Heft, auf die Bilder, aus dem Fenster. */
const BLICK: readonly (readonly [number, number])[] = [[-8, 16], [14, 20], [10, -12], [-6, 4], [12, 14]];
const warten = (s: Script): void => WARTENDE.forEach((p, i) => { const a = api(s, p); a?.setInteresse?.(BLICK[i][0], BLICK[i][1]); a?.setFace?.(null); });
export const wartende = (s: Script): void => { stell(s, ...WARTENDE); warten(s); };

/** Während `durchsage` läuft: In der Sekunde, in der die Nummer fällt, drehen sich alle um. */
export async function alleSehenHer(s: Script, durchsage: () => Promise<void>): Promise<void> {
  const drehen = (hin: boolean): void => {
    const g = s.ctx.player.position;
    for (const p of WARTENDE) {
      const prop = world(s.ctx)?.prop(p.id);
      if (!prop) continue;
      // Wer steht, dreht den ganzen Körper mit. Wer sitzt, nur den Kopf.
      if (p.params.pose !== 'sitzen') {
        const o = prop.group.getWorldPosition(new THREE.Vector3());
        prop.group.rotation.y = hin ? Math.atan2(g.x - o.x, g.z - o.z) : THREE.MathUtils.degToRad(p.rot);
      }
      api(s, p)?.setFace?.(hin ? 'laecheln' : null);
      if (hin) ansehen(s, p, 88);
    }
    if (!hin) warten(s);
  };
  s.cue('situation.on:gaeste');
  let t = 0, her = false;
  const stop = s.every((dt) => { t += dt; if (!her && t >= NUMMER) { her = true; drehen(true); } });
  try {
    await durchsage();
    // Nach der fremden Nummer der eigene Name, mit der eigenen Stimme von vorhin: der erste Beweis, wofür das Haus sie braucht
    await s.wait(0.5);
    if (s.ctx.services.get('clips').hasAudio('NAME')) await s.clip('NAME', undefined, undefined, 'plain', s.obj('warte_lautsprecher')?.getWorldPosition(new THREE.Vector3()));
    await s.wait(0.5);
  } finally { stop(); if (her) drehen(false); s.cue('situation.off:gaeste'); }
}
/** Sekunde der Durchsage, in der „vier-eins-sieben“ beginnt. */
const NUMMER = 0.8;

// ------------------------------------------------------------------ 3. Hinter der Scheibe
/** Die rote Lampe geht aus, das Regielicht zuckt, und Margit steht an der Scheibe, klopft und schüttelt den Kopf, solange `fluestern` läuft. Zuckt es wieder, ist sie fort, und das Band hört wieder zu. */
export async function hinterDerScheibe(s: Script, fluestern: () => Promise<void>): Promise<void> {
  const licht = (on: boolean): void => s.cue('room.lights:regie', { on }), buehne = new Buehne(s.ctx);
  // Etwas mehr Licht auf beiden Seiten der Scheibe, sonst ist ihr Gesicht im Glas nur ein Schatten. Danach die Werte aus dem Level
  const hell = (on: boolean): void => { buehne.lamp('regie', 0, true, { level: on ? 1.4 : 1 }); buehne.lamp('stimmkabine_1', 1, true, { level: on ? 1.2 : 0.32 }); };
  s.cue('situation.on:gaeste');
  try {
    licht(false); s.cue('lamp.off:booth1'); sfx(s, 'flicker', ort(s, MARGIT), 0.5);
    await s.wait(0.35);
    stell(s, MARGIT);
    licht(true); hell(true);
    sfx(s, 'knock', ort(s, MARGIT), 0.7);
    let t = 0;
    const nein = s.every((dt) => { t += dt; api(s, MARGIT)?.setHead?.(Math.sin(Math.max(0, t - 0.5) * 3.1) * 24, 4, 0); });
    try { await fluestern(); await s.wait(0.5); } finally { nein(); }
    licht(false);
    await s.wait(0.3);
  } finally { weg(s, [MARGIT]); hell(false); licht(true); s.cue('lamp.on:booth1'); s.cue('situation.off:gaeste'); }
}

// ------------------------------------------------------------------ 4. „Hallo?“
/** Jemand steht am anderen Ende vom Gang, mit dem Rücken zu uns. */
export const amAnderenEnde = (s: Script): void => { stell(s, HERR); api(s, HERR)?.setHead?.(0, 6, 0); };
/** Er hat es gehört. Erst nichts, dann dreht er sich langsam um und winkt, bis man fort ist. Wer zu ihm geht, steht allein da. */
export async function erWinkt(s: Script): Promise<void> {
  const g = world(s.ctx)?.prop(HERR.id)?.group;
  if (!g) return;
  await s.wait(1.1);
  let t = 0;
  const DREH = 1.7;
  const dreh = s.every((dt) => { t = Math.min(DREH, t + dt); g.rotation.y = Math.PI * (1 - THREE.MathUtils.smoothstep(t, 0, DREH)); });
  await s.until(() => t >= DREH);
  dreh();
  // Kein Echo: Er bewegt die Lippen dazu (voiceSource.ts, FROM)
  if (s.ctx.services.get('clips').hasAudio('LAUT')) { await s.wait(0.5); await s.clip('LAUT', line('A1_STI_29').text, 'A1_STI_29', 'plain', ort(s, HERR, 1.6)); }
  api(s, HERR)?.setFace?.('laecheln');
  api(s, HERR)?.setGeste?.('gruss', 600);
  s.ctx.flags.set('gast_gesehen', true);
  const nah = s.every(() => {
    ansehen(s, HERR, 60);
    if (g.position.distanceTo(s.ctx.player.position) > 3.2) return;
    nah();
    s.cue('room.lights:sonnengang', { on: false });
    s.ctx.timers.after(0.14, () => { weg(s, [HERR]); s.cue('room.lights:sonnengang', { on: true }); });
  });
  await s.wait(1.4);
}

// ------------------------------------------------------------------ 5. Beifall
/** Alle, die man heute gesehen hat, stehen an den Wänden. */
export const spalierStehen = (s: Script): void => { stell(s, ...SPALIER); };
/** Sie klatschen im Takt, sobald man in den Gang tritt, und hören im selben Augenblick auf, wenn man an allen vorbei ist. Der Rückgabewert beendet es. */
export function beifall(s: Script): () => void {
  const gang = world(s.ctx)?.room('sonnengang')?.def;
  if (!gang) return () => { /* keine Welt */ };
  const letzte = Math.min(...SPALIER.map((p) => p.z)) - 0.5;
  let takt: { cancel(): void } | null = null, fertig = false;
  const ende = (): void => { stop(); if (takt && !fertig) s.cue('situation.off:gaeste'); takt?.cancel(); fertig = true; };
  const stop = s.every(() => {
    const { x, z } = s.ctx.player.position, drin = x > gang.x && x < gang.x + gang.w && z > gang.z && z < gang.z + gang.d;
    if (!takt) {
      if (!drin) return;
      s.cue('situation.on:gaeste');
      for (const p of SPALIER) { api(s, p)?.setFace?.('laecheln'); api(s, p)?.setGeste?.('klatschen', 600); }
      const klatsch = (): void => { for (const p of SPALIER) sfx(s, 'clap', ort(s, p, 1.25), 0.42); };
      takt = s.ctx.timers.every(KLATSCH, klatsch, s.phaseId);
    }
    if (z - gang.z > letzte) { for (const p of SPALIER) ansehen(s, p, 80); return; }
    // Stille. Alle Hände sinken, alle sehen geradeaus an die Wand gegenüber.
    for (const p of SPALIER) { const a = api(s, p); a?.setGeste?.(''); a?.setFace?.(null); a?.setHead?.(0, 0, 0); }
    ende();
  });
  return ende;
}
/** Vor dem Spiegel: Hinter einem ist der Gang leer. */
export const spalierGeht = (s: Script): void => { weg(s, SPALIER, true); };
