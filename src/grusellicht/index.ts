/**
 * Das Licht spielt mit: Nachts im Haus gibt die Taschenlampe nach, wenn etwas geschieht, Figuren stehen im Halbschatten, und hinter
 * ihnen springt kurz eine tote Deckenlampe an. Hier wird nur gelauscht (Schrecks, Spuk, wer im Bild steht) und das Ergebnis an
 * `style.lights` gegeben. Kurven und Regeln: regie.ts, Schattierung der Figuren: world/style/figurShader.ts. Doku: docs/grusellicht.md.
 */
import * as THREE from 'three';
import { defineModule, type GameContext } from '@core';
import type { WorldStage } from '../dread';
import { clearLine } from '../dread/sicht';
import { stufe } from '../horror/bogen';
import { PHASES } from '../world/game/names';
import { lampeHinter, Lichtregie, type Lage, type Moment } from './regie';

type Stil = { setReduceFlashing?(an: boolean): void; lights?: { fackel: number; hauslicht: number; scheu: number; finster: number } };
type Lampe = { setZucken?(level: number): void };
type Ton = { play(id: string, o?: { position?: THREE.Vector3; volume?: number }): unknown };

/** Zeichen aus src/dread, bei denen die Lampe zögert. Figuren melden sich selbst, sobald man sie sieht. */
const ZEICHEN = new Set(['knock', 'far_slam', 'scratch', 'steps_behind', 'answer', 'door_ajar']);
/** So weit weg darf eine Figur stehen, damit das Licht auf sie antwortet, und so lange ist danach Ruhe. */
const WEIT = 9, PAUSE = 40;
const NACHT = PHASES.findIndex((p) => p.phase === 'act2.blind1');

let bild: ((dt: number) => void) | null = null;
let ende: (() => void) | null = null;

export default defineModule({
  id: 'grusellicht',
  // Nach Welt (20), Grusel (55) und Haus (56): Was sie in diesem Bild aufgestellt haben, zählt schon.
  priority: 57,
  init(ctx: GameContext) {
    const stage = (): WorldStage | null => ctx.services.tryGet('worldStage');
    const regie = new Lichtregie();
    const lage: Lage = { aktiv: false, stufe: 'ruhe', situation: false, ruhig: false };
    const laeuft = new Set<string>();
    /** Figuren, die schon einmal ihren Moment hatten. Dieselbe Figur bekommt ihn je Abschnitt nur einmal. */
    const gesehen = new Set<string>();
    let pause = 0, suche = 0, ruhig: boolean | null = null, nacht = false;
    let lampe: { handle: Lampe; birne: THREE.Object3D | undefined; an: boolean } | null = null;
    const auge = new THREE.Vector3();

    const raum = () => { const w = stage()?.world; return w?.currentRoom ? w.room(w.currentRoom) ?? null : null; };
    const lampeLos = (): void => {
      if (!lampe) return;
      lampe.handle.setZucken?.(0);
      if (lampe.birne) lampe.birne.visible = lampe.an;
      lampe = null;
    };
    const starte = (m: Moment): boolean => { if (!regie.start(m, lage)) return false; lampeLos(); return true; };

    /** Figur im Bild, nah genug und nicht verdeckt? */
    const figurImBild = (): { id: string; x: number; z: number } | null => {
      const w = stage()?.world, r = raum();
      if (!w || !r) return null;
      ctx.player.eyePosition(auge);
      for (const p of r.props.values()) {
        if ((p.def.type !== 'rohling' && p.def.type !== 'nachhall') || gesehen.has(p.id) || p.id.startsWith('spiegel') || !p.group.visible) continue;
        const { x, z } = p.group.position, d = Math.hypot(x - auge.x, z - auge.z);
        if (d > WEIT || d < 0.5 || !w.isPropOnScreen(p.id)) continue;
        const boden = r.def.y ?? 0, boxen = w.colliders();
        if (clearLine(auge, { x, y: boden + 1.6, z }, boxen) || clearLine(auge, { x, y: boden + 1.1, z }, boxen)) return { id: p.id, x, z };
      }
      return null;
    };
    const auftritt = (f: { id: string; x: number; z: number }): void => {
      if (!starte('auftritt')) return;
      gesehen.add(f.id);
      pause = PAUSE;
      const r = raum();
      if (!r || lage.ruhig) return;
      const orte = r.def.lamps ?? [], i = lampeHinter(auge, f, orte.map((l) => ({ x: r.def.x + l.x, z: r.def.z + l.z })));
      const l = i >= 0 ? r.lamps[i] : undefined;
      if (!l) return;
      const birne = l.fixture?.getObjectByName('bulb');
      lampe = { handle: l.handle as Lampe, birne, an: birne?.visible ?? false };
      const ort = new THREE.Vector3(r.def.x + l.def.x, (r.def.y ?? 0) + (l.def.y ?? 2.6), r.def.z + l.def.z);
      (ctx.services.tryGet('audio') as unknown as Ton | null)?.play('flicker', { position: ort, volume: 0.6 });
    };

    const offs = [
      ctx.bus.on('phase:change', ({ to }) => {
        laeuft.clear(); gesehen.clear(); regie.stop(); lampeLos();
        const i = PHASES.findIndex((p) => p.phase === to);
        lage.stufe = stufe(to);
        nacht = i >= NACHT && !PHASES[i].day; // Akt 1, der falsche Morgen und die Enden behalten ihr eigenes Licht
      }),
      ctx.bus.on('player:respawn', () => { laeuft.clear(); regie.stop(); lampeLos(); }),
      ctx.bus.on('horror:event', (e) => {
        if (e.type === 'mechanic') { if (e.state === 'started') laeuft.add(e.id); else laeuft.delete(e.id); }
        else if (e.type === 'shock') starte(e.art);
      }),
      ctx.bus.on('story:cue', ({ id }) => {
        const [name, szene = ''] = id.split(':');
        if (name === 'situation.on') laeuft.add(`cue:${szene}`); else if (name === 'situation.off') laeuft.delete(`cue:${szene}`);
      }),
      ctx.bus.on('dread:haunt', ({ id }) => { if (ZEICHEN.has(id)) starte('zeichen'); }),
    ];

    bild = (dt) => {
      const stil = stage()?.style as Stil | undefined, l = stil?.lights;
      if (!l) return;
      if (ruhig !== ctx.settings.reduceFlashes) { ruhig = ctx.settings.reduceFlashes; stil!.setReduceFlashing?.(ruhig); }
      const r = raum();
      lage.aktiv = nacht && !!r && !r.def.tags?.includes('sicher');
      lage.situation = laeuft.size > 0;
      lage.finster = l.finster > 0.75;
      lage.ruhig = ctx.settings.reduceFlashes;
      pause = Math.max(0, pause - dt);
      if (lage.aktiv && !lage.situation && pause === 0 && lage.stufe !== 'ruhe' && (suche -= dt) <= 0) {
        suche = 0.12;
        const f = figurImBild();
        if (f) auftritt(f);
      }
      const licht = regie.update(dt, lage);
      l.fackel = licht.fackel; l.hauslicht = licht.haus; l.scheu = licht.scheu;
      if (lampe) {
        lampe.handle.setZucken?.(licht.zucken);
        if (lampe.birne) lampe.birne.visible = lampe.an || licht.zucken > 0;
        if (!regie.laufend) lampeLos();
      }
    };
    ende = () => { lampeLos(); for (const off of offs) off(); };
    if (ctx.debug) (globalThis as Record<string, unknown>).__licht = {
      regie, lage,
      moment: (m: Moment) => { const f = m === 'auftritt' ? (gesehen.clear(), regie.stop(), figurImBild()) : null; if (f) auftritt(f); else starte(m); },
    };
  },
  update(dt) { bild?.(dt); },
  dispose() { ende?.(); bild = ende = null; },
});
