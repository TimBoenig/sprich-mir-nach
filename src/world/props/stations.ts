import * as THREE from 'three';
import { bake, ball, cyl, disc, label, part, put, rbox, torus } from '../build/shapes';
import { istGruen } from '../build/gruen';
import { bildFlaeche } from '../build/bilder';
import type { CarryItem } from '../interact/types';
import { DialStation, HoldStation, SeatStation, SequenceStation, SlotStation, SwitchStation } from '../stations/kinds';
import { band, blende, fassung, knopf, lack, rahmen, schrauben, skala, stahl } from './geraet';
import { registerProp, type PropBuild } from './registry';
import { leaf } from './furniture';
import { baueDrehsessel } from './schirmspiegel';
import { buildCamera } from './studio';
import { buildMic, MIC_LAMP } from './tontechnik';
import { tr } from '../../i18n/lang';

/** Aufgaben-Stationen und tragbare Gegenstände. */

const deg = THREE.MathUtils.degToRad;

/** Kleine Statuslampe: gelb = bereit, rot = läuft (Aufnahme), grün = erledigt, dunkel = aus. */
function statusLamp(b: PropBuild, parent: THREE.Object3D, x: number, y: number, z: number, r = 0.035): (status: string) => void {
  const holder = put(parent, part('lampe'), x, y, z);
  const mk = (c: string) => b.glow(c);
  const mats: Record<string, THREE.Material> = { idle: mk('sun'), active: mk('coral'), done: mk('mint'), off: b.m({ color: 'ink' }) };
  const bulb = put(holder, ball(r, mats.idle, 10));
  return (status) => { bulb.material = mats[status] ?? mats.idle; };
}

registerProp('st_platz', (b) => {
  /**
   * Platz für eine Sensor-Aufgabe. visual: 'mikro' | 'kamera' | 'klingel' | 'marke' | 'monitor'.
   * dist: Abstand des Spielers vor dem Objekt, seated: Augenhöhe im Sitzen, lookLimit: Grad.
   */
  const visual = b.p<string>('visual', 'marke'), dist = b.p('dist', visual === 'kamera' ? 1.6 : 0.75);
  if (visual === 'stuhl' || visual === 'drehsessel') b.collide(0.3, 0.3, 0.4);
  let lookY = 1.5, lamp: (s: string) => void = () => {};
  if (visual === 'mikro') { b.anchor('focus', buildMic(b, b.group)); lookY = 1.48; lamp = statusLamp(b, b.group, 0, MIC_LAMP.y, MIC_LAMP.z, MIC_LAMP.r); b.collide(0.3, 0.3, 1.5); }
  else if (visual === 'kamera') { b.anchor('focus', buildCamera(b, b.group)); lookY = 1.36; lamp = statusLamp(b, b.group, -0.1, 1.5, 0.06, 0.025); b.collide(0.5, 0.5, 1.5); }
  else if (visual === 'klingel') {
    put(b.group, cyl(0.07, 0.08, 0.015, b.m({ color: 'ink' }), 14), 0, 0.008, 0);
    put(b.group, ball(0.065, b.m({ color: 'sun' }), 12), 0, 0.02, 0).scale.y = 0.75;
    put(b.group, cyl(0.012, 0.012, 0.03, b.m({ color: 'ink' }), 6), 0, 0.075, 0);
    lookY = 0.3;
  } else if (visual === 'stuhl') {
    // Stuhl, auf den man sich setzt (Abgleichraum). Der Spieler sitzt genau hier und schaut nach vorn.
    const col = b.m({ color: b.p('color', 'orange') });
    put(b.group, rbox(0.46, 0.06, 0.46, col, 0.025), 0, 0.46, 0);
    put(b.group, rbox(0.46, 0.45, 0.05, col, 0.025), 0, 0.8, -0.21, deg(-6));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(b.group, cyl(0.02, 0.02, 0.44, b.m('metal'), 6), sx * 0.19, 0.22, sz * 0.19);
    lookY = b.p('lookY', 1.2);
  } else if (visual === 'drehsessel') {
    baueDrehsessel(b, b.group);
    lookY = b.p('lookY', 1.2);
  } else if (visual === 'schloss') {
    // Stimmschloss an der Wand: Sprechgitter, Zeiger, Lampe. Öffnet nur auf die Stimme des Spielers (wertet der Kern aus).
    put(b.group, rbox(0.3, 0.42, 0.07, b.m('metal'), 0.02), 0, 0, 0.035);
    put(b.group, disc(0.09, b.m({ color: 'ink' }), 16), 0, 0.06, 0.072);
    for (let i = -2; i <= 2; i++) put(b.group, rbox(0.14 - Math.abs(i) * 0.025, 0.008, 0.004, b.m('metal'), 0), 0, 0.06 + i * 0.028, 0.075);
    put(b.group, b.sign(tr('Stimme'), { width: 0.2, aspect: 4 }), 0, -0.12, 0.072);
    lamp = statusLamp(b, b.group, 0, 0.17, 0.07, 0.02); lookY = 0.06;
  } else if (visual === 'monitor') {
    put(b.group, rbox(0.5, 0.4, 0.38, b.m({ color: 'cream' }), 0.045), 0, 0.2, 0);
    const scr = put(b.group, label(b.p('text', tr('BITTE LÄCHELN')), { width: 0.38, aspect: 1.3, bg: '#1b2b2a', fg: '#ffd166' }), 0, 0.21, 0.2);
    b.anchor('screen', scr);
    b.api('setText', ((t: string) => scr.userData.setText(t)) as never);
    lamp = statusLamp(b, b.group, 0.2, 0.04, 0.2, 0.015); lookY = 0.2;
  } else {
    put(b.group, cyl(0.32, 0.32, 0.008, b.m({ color: 'sun' }), 22), 0, 0.004, 0);
    for (const s of [-1, 1]) put(b.group, rbox(0.09, 0.01, 0.22, b.m({ color: 'ink' }), 0.004), s * 0.09, 0.008, 0, 0, s * deg(-8));
    lookY = b.p('lookY', 1.5);
  }
  // Standpunkt und Blickziel in Weltkoordinaten
  b.group.updateMatrixWorld(true);
  const marke = visual === 'marke' || visual === 'stuhl' || visual === 'drehsessel';
  const stand = b.group.localToWorld(new THREE.Vector3(0, 0, marke ? 0 : dist));
  const look = b.group.localToWorld(new THREE.Vector3(0, lookY, marke ? b.p('lookDist', 2) : 0.3));
  const st = new SeatStation(b.id, b.ctx, { x: stand.x, z: stand.z, eyeHeight: b.p('seated', false) ? 1.2 : undefined, lookAt: { x: look.x, y: look.y, z: look.z }, lookLimit: b.p('lookLimit', 50) }, (status) => lamp(status), b.p('prompt', tr('Platz nehmen')));
  st.allowLeave = b.p('allowLeave', true);
  b.inst.station = st;
  b.interact({ id: b.id, kind: `station:platz:${visual}`, object: b.group, enabled: true, range: marke ? 2.6 : 2.4, prompt: () => st.prompt(), use: () => st.use() });
});

registerProp('st_schalter', (b) => {
  // Sicherungskasten an der Wand. params: n, initial[], target[] (ohne target: freie Schalter), labels[]
  const n = b.p('n', 4), initial = b.p<boolean[]>('initial', Array(n).fill(false)), target = b.p<boolean[] | null>('target', null);
  const w = 0.14 * n + 0.12, dark = blende(b), steel = stahl(b);
  put(b.group, rbox(w, 0.46, 0.08, lack(b), 0.014), 0, 0, 0.04); put(b.group, rbox(w + 0.03, 0.49, 0.02, dark, 0), 0, 0, 0.01);
  put(b.group, rbox(w - 0.06, 0.37, 0.004, dark, 0), 0, -0.02, 0.081); put(b.group, rahmen(w - 0.05, 0.38, w - 0.07, 0.36, 0.008, steel, 0.01, 0.014), 0, -0.02, 0.08);
  schrauben(b, b.group, w - 0.03, 0.43, 0.08, 0.007); for (const x of [-0.12, 0.12]) put(b.group, cyl(0.014, 0.014, 0.3, steel, 12), x, 0.37, 0.03);
  band(b, b.group, tr('LICHTKREISE'), 0.16, 0, 0.196, 0.0812);
  const toggles: THREE.Group[] = [], lamps: ((s: string) => void)[] = [];
  const labels = b.p<string[]>('labels', []);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.13 + i * 0.14;
    put(b.group, rahmen(0.07, 0.15, 0.05, 0.12, 0.014, steel, 0.008, 0.01), x, -0.02, 0.083);
    const t = put(b.group, part(`schalter${i}`), x, -0.02, 0.094);
    put(t, rbox(0.042, 0.1, 0.03, b.m({ color: 'coral', roughness: 0.6 } as never), -0.004), 0, 0, 0.012); for (let k = -1; k <= 1; k++) put(t, rbox(0.034, 0.004, 0.004, dark, 0), 0, 0.03 + k * 0.009, 0.028);
    bake(t);
    toggles.push(t);
    fassung(b, b.group, 0.016, x, 0.105, 0.084); lamps.push(statusLamp(b, b.group, x, 0.105, 0.086, 0.015));
    if (labels[i]) put(b.group, b.sign(labels[i], { width: 0.12, aspect: 3 }), x, -0.145, 0.0845);
  }
  const st = new SwitchStation(b.id, b.ctx, initial, target, (values, status) => {
    values.forEach((v, i) => { toggles[i].rotation.x = v ? deg(-22) : deg(22); lamps[i](status === 'off' ? 'off' : v ? 'done' : 'active'); });
  });
  b.inst.station = st;
  st.setState({ status: 'idle', values: initial });
  toggles.forEach((t, i) => b.interact({ id: `${b.id}.${i}`, kind: 'station:schalter', object: t, enabled: true, range: 1.9, prompt: () => (st.status === 'off' ? null : labels[i] ? `${labels[i]} ${st.values[i] ? 'aus' : 'an'}` : st.values[i] ? tr('Ausschalten') : tr('Einschalten')), use: () => st.flip(i, 'player') }));
});

registerProp('st_regler', (b) => {
  // Großer Drehregler an der Wand oder am Pult. params: min, max (Zielbereich 0..1), speed
  const min = b.p('min', 0.55), max = b.p('max', 0.7);
  const dark = blende(b), arc = (v: number) => deg(135 - v * 270);
  put(b.group, rbox(0.44, 0.48, 0.05, lack(b), 0.012), 0, -0.02, 0.025); schrauben(b, b.group, 0.4, 0.44, 0.05, 0.007, 0, -0.02);
  // Hinterleuchtete Skala: Teilstriche rundum, der Zielbereich ist grün
  put(b.group, skala(0.35, 0.35, (g, w) => {
    g.fillStyle = '#eab04e'; g.fillRect(0, 0, w, w); const f = g.createRadialGradient(w / 2, w / 2, w * 0.1, w / 2, w / 2, w * 0.6); f.addColorStop(0, '#ffe2a0'); f.addColorStop(1, '#b8742a'); g.fillStyle = f; g.fillRect(0, 0, w, w);
    const at = (v: number): number => -arc(v) - Math.PI / 2; g.strokeStyle = '#3f8a5a'; g.lineWidth = w * 0.07; g.beginPath(); g.arc(w / 2, w / 2, w * 0.41, at(min), at(max)); g.stroke();
    g.fillStyle = g.strokeStyle = '#2a1a10'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${Math.round(w * 0.06)}px Helvetica, Arial, sans-serif`;
    for (let i = 0; i <= 50; i++) { const a = at(i / 50), gross = i % 5 === 0; g.lineWidth = w * (gross ? 0.011 : 0.005); g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * w * (gross ? 0.375 : 0.4), w / 2 + Math.sin(a) * w * (gross ? 0.375 : 0.4)); g.lineTo(w / 2 + Math.cos(a) * w * 0.445, w / 2 + Math.sin(a) * w * 0.445); g.stroke(); }
  }, 0.55, 320), 0, 0.02, 0.0525);
  put(b.group, rahmen(0.38, 0.38, 0.335, 0.335, 0.012, dark, 0.05, 0.03), 0, 0.02, 0.05); band(b, b.group, tr('PEGEL'), 0.13, -0.1, -0.205, 0.0508);
  const knob = put(b.group, part('knopf'), 0, 0.02, 0.055);
  knopf(b, knob, 0.088, 0, 0, 0, { kappe: 'coral', rippen: 24 }); bake(knob);
  fassung(b, b.group, 0.014, 0.16, -0.205, 0.05); const lamp = statusLamp(b, b.group, 0.16, -0.205, 0.052, 0.013);
  const st = new DialStation(b.id, b.ctx, min, max, b.p('speed', 0.35), (v, inTarget, status) => { knob.rotation.z = arc(v); lamp(status === 'done' ? 'done' : status === 'off' ? 'off' : inTarget ? 'idle' : 'active'); });
  b.inst.station = st;
  st.setValue(b.p('value', 0));
  b.interact({ id: b.id, kind: 'station:regler', object: b.group, enabled: true, range: 1.9, prompt: () => (st.usable ? `${b.p('prompt', 'Drehen')} (halten)` : null), use: () => {}, hold: (_c, dt) => st.turn(dt), release: () => st.letGo() });
});

registerProp('st_ablage', (b) => {
  // Ablage für einen Gegenstand. visual: 'untertasse' | 'fach' | 'spule'. params: accepts[], label
  const visual = b.p<string>('visual', 'untertasse');
  const anchor = part('ablage');
  if (visual === 'fach') { put(b.group, rbox(0.34, 0.03, 0.3, b.m('wood'), 0.01), 0, 0.015, 0); put(b.group, rbox(0.34, 0.12, 0.02, b.m('wood'), 0.008), 0, 0.06, -0.14); put(b.group, anchor, 0, 0.03, 0); }
  else if (visual === 'spule') { put(b.group, cyl(0.03, 0.03, 0.05, b.m('metal'), 8), 0, 0.025, 0); put(b.group, cyl(0.1, 0.1, 0.008, b.m({ color: 'ink' }), 16), 0, 0.004, 0); put(b.group, anchor, 0, 0.01, 0); }
  else { put(b.group, cyl(0.085, 0.06, 0.015, b.m({ color: 'paper' }), 16), 0, 0.008, 0); put(b.group, anchor, 0, 0.016, 0); }
  // Unsichtbare Greifhilfe, damit man die flache Ablage leicht trifft
  const grab = put(b.group, part('griff'), 0, 0.1, 0);
  const g = put(grab, rbox(0.3, 0.22, 0.3, b.m('glass'), 0)); g.visible = false; g.userData.keep = true;
  const st = new SlotStation(b.id, b.ctx, b.p<string[]>('accepts', []), anchor, b.p('label', 'abstellen'), b.p('completeOnPlace', true));
  st.takeBack = b.p('takeBack', true);
  b.inst.station = st;
  b.interact({ id: b.id, kind: 'station:ablage', object: b.group, enabled: true, prompt: (c) => st.prompt(c.held), use: (c) => st.use(c.held) });
});

registerProp('st_halten', (b) => {
  // Taste halten. visual: 'kocher' (Wasserkocher) | 'knopf' (großer Knopf) | 'topf' (Pflanze gießen). params: seconds, needs, prompt
  const visual = b.p<string>('visual', 'knopf');
  let look: (p: number, holding: boolean, status: string) => void = () => {};
  if (visual === 'kocher') {
    put(b.group, cyl(0.1, 0.11, 0.02, b.m({ color: 'ink' }), 14), 0, 0.01, 0);
    put(b.group, cyl(0.085, 0.1, 0.2, b.m({ color: 'sun' }), 14), 0, 0.12, 0);
    put(b.group, torus(0.06, 0.012, b.m({ color: 'ink' })), 0.11, 0.13, 0);
    put(b.group, cyl(0.02, 0.03, 0.06, b.m({ color: 'sun' }), 8), -0.1, 0.19, 0, 0, 0, deg(55));
    const lamp = statusLamp(b, b.group, 0, 0.03, 0.105, 0.014);
    const steam = put(b.group, part('dampf'), -0.13, 0.26, 0);
    const puffs = [0, 1, 2].map((i) => put(steam, ball(0.035 + i * 0.012, b.m({ color: 'paper' }), 7), 0, i * 0.09, 0));
    steam.visible = false;
    let t = 0;
    b.onUpdate((dt) => { if (!steam.visible) return; t += dt; puffs.forEach((p, i) => { p.position.y = ((t * 0.25 + i * 0.09) % 0.27); p.position.x = Math.sin(t * 2 + i) * 0.015; }); });
    look = (p, holding, status) => { lamp(status === 'done' ? 'done' : holding ? 'active' : 'idle'); steam.visible = status === 'done' || p > 0.6; };
  } else if (visual === 'topf') {
    put(b.group, cyl(0.2, 0.15, 0.32, b.m({ color: 'orange' }), 12), 0, 0.16, 0);
    const plant = put(b.group, part('pflanze'), 0, 0.3, 0);
    for (let st = 0; st < 4; st++) { const a = st * 1.7, r = st ? 0.09 : 0; put(plant, cyl(0.007, 0.011, 0.6, b.m('wood'), 5), Math.cos(a) * r, 0.3, Math.sin(a) * r); for (let k = 0; k < 8; k++) leaf(b, plant, st + k, 0.2, 0.09, 0.4, Math.cos(a) * r, 0.12 + k * 0.066, Math.sin(a) * r, k * 2.4 + a, k === 7 ? 1.1 : 0.45); }
    bake(plant);
    plant.scale.set(1, 0.72, 1);
    look = (p) => { plant.scale.y = 0.72 + 0.28 * p; };
    istGruen(b.group, 0.21);
    b.collide(0.42, 0.42, 1.1);
  } else {
    put(b.group, rbox(0.22, 0.22, 0.06, b.m('metal'), 0.02), 0, 0, 0.03);
    const btn = put(b.group, part('knopf'), 0, 0, 0.06);
    put(btn, cyl(0.07, 0.075, 0.05, b.m({ color: b.p('color', 'sun') }), 16), 0, 0, 0.02, Math.PI / 2);
    const lamp = statusLamp(b, b.group, 0.08, 0.08, 0.06, 0.014);
    look = (_p, holding, status) => { btn.position.z = holding ? 0.045 : 0.06; lamp(status); };
  }
  const st = new HoldStation(b.id, b.ctx, b.p('seconds', 3), b.p<string | null>('needs', null), b.p('prompt', tr('Drücken')), look);
  b.inst.station = st;
  b.interact({ id: b.id, kind: `station:halten:${visual}`, object: b.group, enabled: true, prompt: (c) => st.prompt(c.held), use: () => {}, hold: (c, dt) => st.holdFor(dt, c.held), release: () => st.letGo() });
});

registerProp('st_tasten', (b) => {
  // Reihe bunter Tasten, die in einer Reihenfolge gedrückt werden. params: n, order[]
  const n = b.p('n', 4), order = b.p<number[]>('order', [0, 1, 2, 3]);
  const cols = ['sun', 'mint', 'sky', 'lilac', 'orange', 'cream'];
  const w = n * 0.12 + 0.08;
  put(b.group, rbox(w, 0.16, 0.05, b.m('metal'), 0.02), 0, 0, 0.025);
  const btns: THREE.Group[] = [];
  for (let i = 0; i < n; i++) {
    const g = put(b.group, part(`taste${i}`), -w / 2 + 0.1 + i * 0.12, 0, 0.05);
    put(g, cyl(0.04, 0.045, 0.04, b.m({ color: cols[i % cols.length] }), 12), 0, 0, 0.02, Math.PI / 2);
    btns.push(g);
  }
  const lamp = statusLamp(b, b.group, w / 2 - 0.03, 0.06, 0.05, 0.012);
  let flash = 0;
  const st = new SequenceStation(b.id, b.ctx, order, (entered, status, wrong) => { btns.forEach((g, i) => { g.position.z = entered.includes(i) ? 0.035 : 0.05; }); lamp(wrong ? 'active' : status); if (wrong) flash = 0.5; });
  b.onUpdate((dt) => { if (flash > 0) { flash -= dt; if (flash <= 0) lamp(st.status); } });
  b.inst.station = st;
  btns.forEach((g, i) => b.interact({ id: `${b.id}.${i}`, kind: 'station:tasten', object: g, enabled: true, range: 1.9, prompt: () => (st.usable ? tr('Drücken') : null), use: () => st.press(i) }));
});

registerProp('gegenstand', (b) => {
  /** Tragbarer Gegenstand. form: 'tasse' | 'band' | 'schluessel' | 'karte' | 'giesskanne' | 'teebeutel'. params: tags[], name */
  const form = b.p<string>('form', 'tasse');
  const g = b.group;
  if (form === 'tasse') {
    put(g, cyl(0.045, 0.036, 0.085, b.m({ color: b.p('color', 'sun') }), 12), 0, 0.043, 0);
    put(g, torus(0.028, 0.008, b.m({ color: b.p('color', 'sun') })), 0.052, 0.045, 0);
    put(g, cyl(0.038, 0.038, 0.004, b.m({ color: 'wood' }), 12), 0, 0.08, 0);
  } else if (form === 'band') {
    put(g, cyl(0.09, 0.09, 0.022, b.m({ color: 'paper' }), 16), 0, 0.011, 0);
    put(g, cyl(0.065, 0.065, 0.026, b.m({ color: 'wood' }), 14), 0, 0.013, 0);
    put(g, cyl(0.02, 0.02, 0.03, b.m({ color: 'ink' }), 8), 0, 0.015, 0);
  } else if (form === 'schluessel') {
    put(g, torus(0.025, 0.007, b.m({ color: 'sun' })), 0, 0.01, 0, Math.PI / 2);
    put(g, rbox(0.012, 0.01, 0.08, b.m({ color: 'sun' }), 0.003), 0, 0.01, 0.06);
    put(g, rbox(0.03, 0.01, 0.012, b.m({ color: 'sun' }), 0.003), 0.012, 0.01, 0.09);
  } else if (form === 'giesskanne') {
    put(g, cyl(0.09, 0.1, 0.16, b.m({ color: 'sky' }), 12), 0, 0.08, 0);
    put(g, cyl(0.015, 0.02, 0.2, b.m({ color: 'sky' }), 6), 0.15, 0.12, 0, 0, 0, deg(-55));
    put(g, torus(0.06, 0.012, b.m({ color: 'sky' })), -0.1, 0.09, 0);
  } else if (form === 'teebeutel') {
    put(g, rbox(0.05, 0.012, 0.06, b.m({ color: 'cream' }), 0.004), 0, 0.006, 0);
    put(g, rbox(0.025, 0.004, 0.025, b.m({ color: 'orange' }), 0), 0.05, 0.003, 0.04);
  } else if (form === 'zeitschrift' || form === 'postkarte') {
    // Liegt flach, Bild nach oben. params: bild, titel (nur Zeitschrift)
    const heft = form === 'zeitschrift', w = heft ? 0.21 : 0.15, d = heft ? 0.28 : 0.1, titel = b.p('titel', '');
    put(g, rbox(w, heft ? 0.008 : 0.003, d, b.m({ color: 'paper' }), 0), 0, heft ? 0.004 : 0.0015, 0);
    put(g, bildFlaeche(w, d, b.p('bild', 'titel'), (c, W, H) => { c.fillStyle = '#7a2f14'; c.fillRect(0, 0, W, H); }, { px: 448, darueber: (c, W, H) => {
      if (!titel) return;
      c.fillStyle = '#f2e3bd'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${H * 0.085}px "Alfa Slab One", Georgia, serif`; c.fillText(titel, W / 2, H * 0.1, W * 0.88);
    } }), 0, heft ? 0.009 : 0.004, 0, -Math.PI / 2);
  } else {
    put(g, rbox(0.09, 0.006, 0.055, b.m({ color: b.p('color', 'paper') }), 0.002), 0, 0.003, 0);
    put(g, rbox(0.03, 0.002, 0.03, b.m({ color: 'sun' }), 0), -0.02, 0.007, 0);
  }
  const names: Record<string, string> = { tasse: tr('Tasse'), band: tr('Tonband'), schluessel: tr('Schlüssel'), karte: tr('Karte'), giesskanne: tr('Gießkanne'), teebeutel: tr('Teebeutel') };
  const item: CarryItem = { id: b.id, tags: b.p<string[]>('tags', [form]), name: b.p('name', names[form] ?? tr('Gegenstand')), object: g };
  b.inst.item = item;
  b.interact({
    id: b.id, kind: 'item', object: g, enabled: true, range: 2,
    prompt: (c) => (c.held ? null : `${item.name} nehmen`),
    use: (c) => { if (c.held) return; b.ctx.detach(b.id); b.ctx.takeItem(item); },
  });
});
