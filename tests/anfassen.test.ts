import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { Drehstuhl, Echo, Leihlicht, eigeneAufnahme, winkel } from '../src/anfassen/logik';
import { alleDinge, automat, bild, telefon, tonband, type Umwelt } from '../src/anfassen/dinge';
import { InteractionSystem } from '../src/core/interaction';
import { World } from '../src/world/World';
import '../src/world/props';
import { studioMorgenrot as L } from '../src/world/levels/studioMorgenrot';

const DT = 1 / 60;

describe('Anfassen: Rechnen', () => {
  it('ein Schubs dreht den Stuhl ein paar Mal, dann steht er', () => {
    const s = new Drehstuhl(0); s.schubs(6.2);
    let t = 0; while (!s.still && t < 20) { s.step(DT, null); t += DT; }
    expect(t).toBeLessThan(6);
    expect(s.a).toBeGreaterThan(Math.PI * 1.5);
  });
  it('nachts bleibt er genau vor dem Spieler stehen, egal woher', () => {
    for (const ziel of [-3, -1.2, 0, 0.7, 2.9]) for (const a of [0, 1, 2.5, -2]) {
      const s = new Drehstuhl(a); s.schubs(6.2);
      let t = 0; while (!s.still && t < 30) { s.step(DT, ziel); t += DT; }
      expect(t, `${a} nach ${ziel}`).toBeLessThan(14);
      expect(Math.abs(winkel(s.a, ziel))).toBeLessThan(0.02);
    }
  });
  it('geliehenes Licht brennt jedes Mal kürzer, dann klickt nur noch der Schalter', () => {
    const l = new Leihlicht(), dauer: number[] = [];
    for (let i = 0; i < 3; i++) {
      expect(l.spieler('regie', true, false)).toBe(true);
      let t = 0; while (!l.step(DT).length && t < 20) t += DT;
      dauer.push(t);
    }
    expect(dauer[0]).toBeGreaterThan(5); expect(dauer[1]).toBeLessThan(dauer[0]); expect(dauer[2]).toBeLessThan(1);
    expect(l.spieler('regie', true, false)).toBe(false);
    expect(l.spieler('maske', true, false)).toBe(true); // Jeder Raum zählt für sich.
  });
  it('was die Geschichte brennen lässt, darf der Spieler aus- und wieder anmachen', () => {
    const l = new Leihlicht();
    expect(l.spieler('abgleich', false, false)).toBe(true);
    expect(l.spieler('abgleich', true, true)).toBe(true);
    expect(l.step(60)).toEqual([]);
  });
  it('wer geliehenes Licht selbst ausmacht, bekommt es nicht für immer', () => {
    const l = new Leihlicht();
    l.spieler('regie', true, false); l.spieler('regie', false, false); l.spieler('regie', true, false);
    expect(l.step(3.1)).toEqual(['regie']);
  });
  it('ohne Strom geht kein Licht an, und die Geschichte hat Vorrang', () => {
    const l = new Leihlicht();
    expect(l.spieler('regie', true, true)).toBe(false);
    l.spieler('regie', true, false); l.geschichte('regie');
    expect(l.step(60)).toEqual([]);
    l.spieler('maske', true, false);
    expect(l.abschnitt()).toEqual(['maske']);
  });
  it('das Echo wiederholt den Takt, beim letzten Mal einmal zu viel, dann schweigt es', () => {
    const e = new Echo(2, 2);
    const spiel = (schlaege: number[], dauer = 12): number[] => {
      const aus: number[] = [], rest = [...schlaege];
      for (let t = 0; t < dauer; t += DT) { if (rest.length && t >= rest[0]) { rest.shift(); e.schlag(); } e.step(DT, () => aus.push(t)); }
      return aus;
    };
    const a = spiel([0.1, 0.4, 1.4]);
    expect(a).toHaveLength(3);
    expect(a[1] - a[0]).toBeCloseTo(0.3, 1); expect(a[2] - a[1]).toBeCloseTo(1, 1);
    expect(a[0]).toBeGreaterThan(3.3);
    expect(spiel([0.1, 0.4])).toHaveLength(3);
    expect(spiel([0.1])).toHaveLength(0);
    e.neu(); expect(spiel([0.1])).toHaveLength(1);
  });
  it('spielt nur, was es gibt, und den Namen nur mit Erlaubnis', () => {
    expect(eigeneAufnahme(() => false, 0, true)).toBeNull();
    expect(eigeneAufnahme((n) => n === 'NAME', 3, false)).toBeNull();
    expect(eigeneAufnahme((n) => n === 'NAME', 3, true)).toBe('NAME');
  });
});

function buehne(raum: string, x: number, z: number, nacht: boolean) {
  const cam = new THREE.PerspectiveCamera(), welt = new World({ scene: new THREE.Scene(), camera: cam, def: L });
  welt.teleportTo(raum, x, z, 0);
  const position = new THREE.Vector3(), mic = { speaking: false };
  let gesehen = true;
  const ton = vi.fn(), stimme = vi.fn();
  const u = { ctx: { player: { position }, sensors: { mic }, render: { camera: cam } }, welt, nacht: () => nacht, frei: () => true, ton, stimme, imBild: () => gesehen } as unknown as Umwelt;
  const zu = (id: string): void => { const g = welt.prop(id)!.group; g.updateWorldMatrix(true, false); g.getWorldPosition(position); position.z += 0.8; };
  return { welt, u, mic, ton, stimme, zu, sieh: (v: boolean) => { gesehen = v; } };
}
const lauf = (d: { update?(dt: number): void }, s: number): void => { for (let t = 0; t < s; t += DT) d.update?.(DT); };

describe('Anfassen: Dinge im Studio', () => {
  it('alle Requisiten gibt es, mit den Funktionen, die gebraucht werden', () => {
    const { welt, u } = buehne('empfang', 4, 3, false);
    for (const d of alleDinge(u)) expect(welt.prop(d.prop), d.prop).toBeTruthy();
    const braucht: Record<string, string[]> = { aquarium: ['klopfen'], foyer_automat: ['blinken', 'gib', 'liegt'], schnitt_band_b: ['run', 'setPrompt'], archiv_band: ['run', 'setPrompt'], empfang_telefon: ['layHandset'], tee_telefon: ['layHandset'], geraeusch_wind: ['run'] };
    for (const [id, fns] of Object.entries(braucht)) for (const f of fns) expect(welt.prop(id)!.api[f], `${id}.${f}`).toBeTypeOf('function');
    welt.dispose();
  });
  it('der Automat gibt erst etwas, wenn jemand spricht, und nachts die eigene Stimme', () => {
    for (const nacht of [false, true]) {
      const b = buehne('foyer', 4, 1.6, nacht), d = automat(b.u, 'foyer_automat');
      b.zu('foyer_automat');
      d.use(); lauf(d, 5); expect(d.prompt()).toBe('Knopf drücken');
      b.mic.speaking = true; lauf(d, 0.6); b.mic.speaking = false; lauf(d, 5);
      expect(d.prompt()).toBe(nacht ? 'Spule nehmen' : 'Flasche nehmen');
      expect(b.stimme).toHaveBeenCalledTimes(nacht ? 1 : 0);
      d.use(); expect(d.prompt()).toBe('Knopf drücken');
      b.welt.dispose();
    }
  });
  it('das Band läuft, spricht einmal und hält von selbst an', () => {
    const b = buehne('schneideraum', 2, 2, true), d = tonband(b.u, 'schnitt_band_b');
    d.use(); expect(d.prompt()).toBe('Band anhalten');
    lauf(d, 8); expect(d.prompt()).toBe('Band abspielen');
    expect(b.stimme).toHaveBeenCalledTimes(1);
    b.welt.dispose();
  });
  it('das Telefon tritt zurück, solange es der Geschichte gehört', () => {
    const b = buehne('empfang', 2, 3, true), d = telefon(b.u, 'empfang_telefon', ['act2.phone']);
    b.zu('empfang_telefon');
    d.abschnitt!('act2.kitchen'); expect(d.prompt()).toBe('Abheben');
    d.use(); expect(d.prompt()).toBe('Auflegen');
    d.abschnitt!('act2.phone'); expect(d.prompt()).toBeNull();
    d.abschnitt!('act2.kitchen'); (b.welt.prop('empfang_telefon')!.api.setHandset as unknown as (on: boolean) => void)(false); expect(d.prompt()).toBeNull();
    b.welt.dispose();
  });
  it('das Bild hängt nachts wieder schief, aber nur ungesehen und nur zweimal, und am falschen Morgen gerade', () => {
    const b = buehne('sonnengang', 1.5, 9, true), d = bild(b.u, 'gang_bild1', -4.5), g = b.welt.prop('gang_bild1')!.group;
    d.abschnitt!('act2.kitchen'); lauf(d, 1); expect(Math.abs(g.rotation.z)).toBeGreaterThan(0.05);
    for (let i = 0; i < 3; i++) {
      d.use(); lauf(d, 6); expect(Math.abs(g.rotation.z)).toBeLessThan(0.01);
      b.sieh(false); lauf(d, 3); b.sieh(true);
      if (i < 2) expect(Math.abs(g.rotation.z)).toBeGreaterThan(0.1); else expect(Math.abs(g.rotation.z)).toBeLessThan(0.01);
    }
    const e = bild(b.u, 'gang_bild3', 4); e.abschnitt!('act4.morning'); lauf(e, 1);
    expect(b.welt.prop('gang_bild3')!.group.rotation.z).toBe(0); expect(e.prompt()).toBeNull();
    b.welt.dispose();
  });
  it('tags fahren die Fische auseinander, nachts rührt sich keiner', () => {
    for (const nacht of [false, true]) {
      const { welt } = buehne('wartezimmer', 1, 3, nacht);
      if (nacht) welt.setRoomVariant('wartezimmer', 'nachhall', 'now');
      const p = welt.prop('aquarium')!, c = p.group.getWorldPosition(new THREE.Vector3());
      const swarm = p.group.getObjectByName('schwarm') as THREE.InstancedMesh, m = new THREE.Matrix4(), at = new THREE.Vector3();
      let zeit = 0;
      const lauf2 = (s: number): void => { for (let t = 0; t < s; t += 0.02) { zeit += 0.02; for (const f of p.updaters) f(0.02, zeit); } };
      const klopf = new THREE.Vector3(c.x + 0.45, 1.4, c.z), ort = p.group.worldToLocal(klopf.clone());
      const abstand = (): number => { let s = 0; for (let i = 0; i < swarm.count; i++) { swarm.getMatrixAt(i, m); at.setFromMatrixPosition(m); s += at.distanceTo(ort); expect(Math.hypot(at.x, at.z)).toBeLessThan(0.55); } return s / swarm.count; };
      lauf2(2); const vor = abstand();
      expect((p.api.klopfen as unknown as (v: THREE.Vector3) => boolean)(klopf)).toBe(!nacht);
      lauf2(0.5);
      if (nacht) expect(Math.abs(abstand() - vor)).toBeLessThan(0.03); else expect(abstand()).toBeGreaterThan(vor + 0.05);
      welt.dispose();
    }
  });
});

describe('Beiwerk tritt zurück', () => {
  it('am selben Ding gewinnt die Aufgabe, egal wer zuerst da war', () => {
    for (const zuerst of [true, false]) {
      const system = new InteractionSystem(), camera = new THREE.PerspectiveCamera(60, 1, 0.05, 50), scene = new THREE.Scene();
      const box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)); box.position.z = -2; scene.add(box); scene.updateMatrixWorld(true); camera.updateMatrixWorld(true);
      const ctx = { time: { now: 0 }, player: { view: null }, input: { locked: true, wasPressed: () => false }, render: { camera }, bus: { emit() {} }, services: { get: () => ({ showPrompt() {} }) } } as never;
      const extra = (): unknown => system.add({ id: 'extra', object: box, prompt: 'x', beiwerk: true, onInteract() {} });
      let an = true;
      const aufgabe = (): unknown => system.add({ id: 'aufgabe', object: box, prompt: 'y', enabled: () => an, onInteract() {} });
      if (zuerst) { extra(); aufgabe(); } else { aufgabe(); extra(); }
      system.update(ctx); expect(system.focusedId).toBe('aufgabe');
      an = false; system.update(ctx); expect(system.focusedId).toBe('extra');
    }
  });
});
