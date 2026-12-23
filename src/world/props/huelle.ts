import * as THREE from 'three';
import { bake, ball, cyl, label, part, put, rbox } from '../build/shapes';
import { bildnis, landschaft } from '../build/gemalt';
import { bildFlaeche } from '../build/bilder';
import { bilderrahmen, rundrahmen, steg, type Profil } from '../build/profile';
import { schildplatte } from '../build/schild';
import { tr } from '../../i18n/lang';
import { gedreht, gestanzt, rahmen, ring, schlauch, tafel } from './geraet';
import { gerahmt, messing, schwarz } from './rahmen';
import { registerProp, wechselBild, type PropBuild } from './registry';
import { rng, rod } from './rooms2';

/**
 * Was fest an Wand und Decke sitzt: Schilder, Bilderrahmen, Schalter, Rohre, Gitter (docs/art.md, „Hülle der Räume“).
 * Türen stehen in build/tuerblatt.ts, Leisten in build/profile.ts.
 */
const PI = Math.PI, deg = THREE.MathUtils.degToRad;

// ---------------------------------------------------------------- Bilderrahmen

registerProp('bild', (b) => {
  // api.setTexture hängt ein anderes Bild in den Rahmen (null: wieder das eigene).
  b.group.userData.flach = true;
  const w = b.p('w', 0.7), h = b.p('h', 0.5), motif = b.p<string>('motif', 'sonne');
  gerahmt(b, b.group, w, h);
  put(b.group, rbox(w - 0.06, h - 0.06, 0.002, b.m({ color: 'paper' }), 0), 0, 0, 0.009);
  let nr = 0; for (const c of b.id) nr += c.charCodeAt(0);
  const paint = (vorgabe: string, ersatz: (g: CanvasRenderingContext2D, W: number, H: number) => void): void => {
    const ref = b.p('bild', vorgabe);
    wechselBild(b, put(b.group, bildFlaeche(w - 0.09, h - 0.09, ref, ersatz), 0, 0, 0.012), ref);
  };
  if (motif === 'sonne') paint('landschaft', (g, W, H) => landschaft(g, W, H, nr));
  // Porträt ohne Gesicht: am Anfang harmlos, später nicht mehr.
  else if (motif === 'portrait') paint(`gaeste_leer:${nr % 8}`, (g, W, H) => bildnis(g, 0, 0, W, H, nr, 'leer'));
  else {
    put(b.group, cyl(h * 0.18, h * 0.18, 0.004, b.m({ color: 'orange' }), 24), -w * 0.15, 0.02, 0.012, PI / 2);
    put(b.group, rbox(w * 0.3, h * 0.3, 0.004, b.m({ color: 'sun' }), 0.001), w * 0.14, -0.03, 0.013, 0, 0, deg(20));
  }
  let fremd: THREE.Mesh | null = null;
  b.api('setTexture', ((tex: THREE.Texture | null) => {
    if (fremd) { fremd.removeFromParent(); fremd.geometry.dispose(); (fremd.material as THREE.Material).dispose(); fremd = null; }
    if (!tex) return;
    fremd = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.09, h - 0.09), new THREE.MeshBasicMaterial({ map: tex }));
    fremd.userData.ownGeometry = true;
    put(b.group, fremd, 0, 0, 0.018);
  }) as never);
});

// ---------------------------------------------------------------- Schilder

registerProp('schild', (b) => {
  /**
   * Beschriftung an der Wand. params: text, w, aspect, glow,
   * art: 'emaille' (Schild des Hauses), 'spruch' (groß, im Holzrahmen), 'etikett' (klein, im Messinghalter), 'zettel' (Papier mit Reißzwecken).
   * Ohne Angabe entscheidet die Größe.
   */
  const w = b.p('w', 0.6), aspect = b.p('aspect', 4), h = w / aspect, glow = b.p('glow', false), inhalt = b.p('text', '');
  const art = b.p<string>('art', w < 0.45 ? 'etikett' : w >= 0.95 && !inhalt.includes('\n') ? 'spruch' : 'emaille');
  let text: THREE.Mesh;
  b.group.userData.flach = true;
  if (art === 'zettel' || art === 'etikett') {
    text = put(b.group, b.sign(inhalt, { width: w, aspect, art: 'papier' }), 0, 0, 0.008);
    put(b.group, rbox(w, h, 0.004, b.m({ color: 'paper', grime: 1.4 } as never), 0), 0, 0, 0.0055);
    if (art === 'etikett') rundrahmen(b.group, w - 0.008, h - 0.008, 0.004, steg(0.013, 0.012), messing(b), 0, 0, 0, 1);
    else for (const s of [-1, 1]) gedreht(b.group, [[0.009, 0], [0.008, 0.004], [0.004, 0.006], [0, 0.007]], b.m({ color: s > 0 ? 'coral' : 'sun', roughness: 0.35 } as never), s * (w / 2 - 0.022), h / 2 - 0.018, 0.008, 10);
  } else {
    const spruch = art === 'spruch';
    text = schildplatte(b.group, inhalt, w, aspect, { x: 0, y: 0, z: spruch ? 0.006 : 0.004, rahmen: messing(b), label: { glow } });
    if (spruch) {
      put(b.group, rbox(w + 0.07, h + 0.07, 0.006, schwarz(b), 0), 0, 0, 0.003);
      bilderrahmen(b.group, w + 0.026, h + 0.026, SPRUCHRAHMEN, b.m('wood'));
    }
  }
  b.anchor('text', text);
  b.api('setText', ((t: string) => text.userData.setText(t)) as never);
  b.api('setColors', ((bg: string, fg: string) => text.userData.setColors(bg, fg)) as never);
});
const SPRUCHRAHMEN: Profil = [[0, 0.004], [0, 0.014], [0.01, 0.018], [0.016, 0.03], [0.032, 0.034], [0.042, 0.026], [0.045, 0]];

const KASTEN: Profil = [[0, 0.004], [0.008, 0.013], [0.021, 0.013], [0.026, 0.006], [0.026, -0.0155]];
registerProp('raumschild', (b) => {
  /**
   * Fahnenschild über einer Tür: steht quer von der Wand ab, damit man es den Gang hinunter lesen kann.
   * Beidseitig beschriftet. api.setOn(true) lässt es leuchten (Leitsystem: „Bitte eintreten“, Ziel der Geschichte).
   * params: text, w (Länge von der Wand weg), aspect
   */
  const w = b.p('w', 0.66), aspect = b.p('aspect', 3.3), h = w / aspect, text = b.p('text', ''), zm = 0.06 + w / 2;
  b.group.userData.flach = true;
  const gold = messing(b), kasten = schwarz(b), oben = h / 2 + 0.06;
  // Ausleger aus Messingrohr mit Rosette, Kugel und geschwungener Strebe
  rod(b.group, [0, oben, 0], [0, oben, w + 0.1], 0.0095, gold, 6);
  put(b.group, ball(0.017, gold, 8), 0, oben, w + 0.108);
  gedreht(b.group, [[0.036, 0], [0.036, 0.005], [0.022, 0.012], [0.013, 0.022], [0, 0.022]], gold, 0, oben, 0, 16);
  schlauch(b.group, [[0, oben + 0.1, 0.004], [0, oben + 0.085, 0.07], [0, oben + 0.03, 0.15], [0, oben + 0.004, 0.25]], 0.006, gold, 14);
  gedreht(b.group, [[0.02, 0], [0.02, 0.004], [0, 0.008]], gold, 0, oben + 0.1, 0, 12);
  for (const z of [zm - w * 0.36, zm + w * 0.36]) { rod(b.group, [0, h / 2, z], [0, oben, z], 0.004, gold, 6); ring(b.group, 0.0125, 0.0035, gold, 0, oben, z, 0, 0, 12); }
  put(b.group, rbox(0.03, h + 0.03, w + 0.03, kasten, 0), 0, 0, zm);
  const glow: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    const seite = put(b.group, new THREE.Group(), s * 0.0155, 0, zm, 0, (s * PI) / 2);
    bilderrahmen(seite, w, h, KASTEN, kasten);
    rundrahmen(seite, w - 0.012, h - 0.012, 0.01, steg(0.012, 0.008), gold, 0, 0, 0, 2);
    put(seite, b.sign(text, { width: w, aspect, art: 'emaille' }), 0, 0, 0.001);
    const holder = put(seite, part('leuchte'), 0, 0, 0.0035);
    put(holder, label('▸ ' + text, { width: w, aspect, glow: true, bg: '#b8f0cf', fg: '#143d2a', art: 'emaille' }));
    holder.visible = false;
    glow.push(holder);
  }
  let on = false;
  const lamp = b.ctx.addLamp({ position: b.group.localToWorld(new THREE.Vector3(0, -0.25, 0.05 + w / 2)), color: 'mint', range: b.p('range', 3.2), intensity: 0.8, immune: true });
  lamp.setOn?.(false);
  b.group.userData.dispose = () => lamp.remove?.();
  const set = (v: boolean) => { on = v; for (const g of glow) g.visible = v; lamp.setOn?.(v); };
  b.api('setOn', set as never);
  b.api('isOn', (() => on) as never);
});

registerProp('notausgang', (b) => {
  // Grüner Leuchtkasten, bleibt auch im Dunkeln an. Das Licht dazu steht als Lampe im Raum.
  const blech = b.m({ color: 'cream', roughness: 0.5, grime: 1.6 } as never);
  put(b.group, rbox(0.52, 0.225, 0.07, blech, -0.012), 0, 0, 0.035);
  put(b.group, rahmen(0.5, 0.205, 0.452, 0.157, 0.012, schwarz(b), 0.012, 0.016), 0, 0, 0.07);
  for (const s of [-1, 1]) put(b.group, cyl(0.007, 0.007, 0.004, messing(b), 8), s * 0.238, 0, 0.083, PI / 2);
  for (let i = 0; i < 5; i++) put(b.group, rbox(0.05, 0.004, 0.071, schwarz(b), 0), -0.14 + i * 0.07, 0.112, 0.035);
  const h = put(b.group, part('schild'), 0, 0, 0.074);
  put(h, label(b.p('text', tr('AUSGANG')), { width: 0.46, aspect: 2.8, glow: true, bg: '#0d4a2c', fg: '#a8f5c4', art: 'emaille' }));
});

// ---------------------------------------------------------------- Schalter

registerProp('lichtschalter', (b) => {
  /**
   * Wippschalter aus Bakelit, darunter eine Steckdose. params: room (welches Licht), dose (Steckdose),
   * leitung (Länge eines Rohrs nach oben: Aufputz in Räumen aus Mauerwerk und Beton)
   */
  const s = put(b.group, part('schalter')); b.group.userData.flach = s.userData.flach = true;
  const creme = b.m({ color: 'cream', roughness: 0.35, grime: 1.3 } as never), rohr = b.p('leitung', 0), dunkel = schwarz(b);
  const auf = rohr > 0 ? 0.03 : 0;
  if (rohr > 0) {
    // Aufputzdose aus Guss, Rohr mit Schellen bis unter die Decke
    put(s, rbox(0.1, 0.1, 0.034, dunkel, -0.01), 0, 0, 0.016);
    const eisen = b.m({ color: 'clay', roughness: 0.5, metalness: 0.4, grime: 1.8 } as never);
    rod(b.group, [0, 0.04, 0.014], [0, rohr, 0.014], 0.0105, eisen, 8);
    gedreht(b.group, [[0.017, 0], [0.017, 0.02], [0.011, 0.024]], dunkel, 0, 0.05, 0.014, 10).rotation.x = 0;
    for (let y = 0.25; y < rohr - 0.05; y += 0.55) { put(b.group, rbox(0.05, 0.016, 0.004, eisen, 0), 0, y, 0.002); put(b.group, cyl(0.0135, 0.0135, 0.016, eisen, 8), 0, y, 0.014); }
  }
  put(s, gestanzt(tafel(0.086, 0.086, 0.014), 0.009, creme, 0.003, 4), 0, 0, auf);
  put(s, rahmen(0.062, 0.07, 0.048, 0.056, 0.004, creme, 0.004, 0.008), 0, 0, auf + 0.009);
  put(s, rbox(0.047, 0.055, 0.002, dunkel, 0), 0, 0, auf + 0.0095);
  const wippe = put(s, part('wippe'), 0, 0, auf + 0.011);
  put(wippe, rbox(0.043, 0.051, 0.009, creme, -0.002)); put(wippe, rbox(0.016, 0.0025, 0.001, b.m({ color: 'coral' }), 0), 0, 0.016, 0.005);
  wippe.userData.flach = true; bake(wippe); bake(s);
  if (b.p('dose', rohr === 0)) {
    // Schutzkontaktdose über der Fußleiste, senkrecht unter dem Schalter
    const d = put(b.group, new THREE.Group(), 0, 0.3 - (b.inst.def.y ?? 1.25), 0);
    put(d, gestanzt(tafel(0.082, 0.082, 0.012), 0.008, creme, 0.003, 3));
    gedreht(d, [[0.03, 0.008], [0.03, 0.011], [0.0235, 0.011], [0.0205, 0.002], [0, 0.002]], creme, 0, 0, 0, 18);
    for (const x of [-0.0095, 0.0095]) put(d, cyl(0.0032, 0.0032, 0.002, dunkel, 8), x, 0, 0.0025, PI / 2);
    for (const y of [-0.0195, 0.0195]) put(d, rbox(0.006, 0.003, 0.006, messing(b), 0), 0, y, 0.006);
  }
  const room = b.p('room', b.roomId);
  const show = () => { wippe.rotation.x = b.ctx.roomLightsOn(room) ? deg(-10) : deg(10); };
  show();
  b.onUpdate(show);
  b.interact({ id: b.id, kind: 'lichtschalter', object: s, enabled: true, range: 1.8, prompt: () => (b.ctx.roomLightsOn(room) ? tr('Licht aus') : tr('Licht an')), use: () => b.ctx.setRoomLights(room, !b.ctx.roomLightsOn(room), 'player') });
});

// ---------------------------------------------------------------- Rohre und Gitter

const MUTTER = new THREE.CylinderGeometry(0.0055, 0.0065, 0.012, 5, 1, true);
registerProp('rohre', (b) => {
  /** Rohrbündel an der Decke oder Wand. Läuft entlang X. params: len, n, r, color */
  const len = b.p('len', 4), n = b.p('n', 3), r = b.p('r', 0.05), rnd = rng(b.id), eisen = b.m({ color: 'clay', roughness: 0.5, metalness: 0.45, grime: 1.8 } as never), rot = b.m({ color: 'coral', roughness: 0.45, grime: 1.6 } as never);
  const cols = [b.m({ color: b.p('color', 'cream'), grime: 1.6, roughness: 0.5 } as never), b.m({ color: 'brown', grime: 1.4, roughness: 0.45 } as never), b.m({ color: 'petrol', grime: 1.4, roughness: 0.5 } as never)];
  for (let i = 0; i < n; i++) {
    const z = i * r * 3.1, y = -(i % 2) * r * 1.4, rr = r * (0.7 + rnd() * 0.6), m = cols[i % 3];
    put(b.group, cyl(rr, rr, len, m, 14), 0, y, z, 0, 0, PI / 2);
    let k = 0;
    for (let x = -len / 2 + 0.4 + rnd() * 0.5; x < len / 2 - 0.1; x += 1.3 + rnd(), k++) {
      // Flansch aus zwei Scheiben mit Muttern, dazwischen die Dichtung
      for (const s of [-1, 1]) put(b.group, cyl(rr * 1.55, rr * 1.55, 0.014, m, 16), x + s * 0.011, y, z, 0, 0, PI / 2);
      put(b.group, cyl(rr * 1.35, rr * 1.35, 0.01, schwarz(b), 12), x, y, z, 0, 0, PI / 2);
      for (let j = 0; j < 6; j++) { const a = (j / 6) * PI * 2; for (const s of [-1, 1]) put(b.group, new THREE.Mesh(MUTTER, eisen), x + s * 0.023, y + Math.cos(a) * rr * 1.3, z + Math.sin(a) * rr * 1.3, 0, 0, PI / 2); }
      // Farbring: was hier fließt, weiß keiner mehr
      if ((k + i) % 2 === 0) put(b.group, cyl(rr * 1.012, rr * 1.012, 0.07, i % 2 ? cols[0] : rot, 14), x + 0.16, y, z, 0, 0, PI / 2);
    }
    if (i === n - 1 && len > 2) {
      // Absperrhahn mit Handrad am vordersten Rohr
      const x = (rnd() - 0.5) * len * 0.5;
      put(b.group, ball(rr * 1.4, m, 12), x, y, z).scale.x = 1.3; rod(b.group, [x, y, z], [x, y, z + rr * 2.6], rr * 0.22, eisen, 6);
      ring(b.group, rr * 1.25, rr * 0.16, rot, x, y, z + rr * 2.6, 0, 0, 18); for (let j = 0; j < 3; j++) put(b.group, rbox(rr * 2.4, rr * 0.18, rr * 0.12, rot, 0), x, y, z + rr * 2.6, 0, 0, (j / 3) * PI);
    }
  }
  // Schellen: Flacheisen hinter allen Rohren, Bügel um jedes
  for (let x = -len / 2 + 0.3; x < len / 2; x += 1.6) put(b.group, rbox(0.03, r * 5, n * r * 3.1 + 0.04, eisen, 0), x, r * 0.8, ((n - 1) * r * 3.1) / 2);
});

registerProp('lueftung', (b) => {
  b.group.userData.flach = true;
  const w = b.p('w', 0.5), h = b.p('h', 0.3), blech = b.m({ color: 'cream', roughness: 0.5, grime: 1.8 } as never), n = Math.round((h - 0.08) / 0.036);
  put(b.group, rbox(w - 0.03, h - 0.03, 0.004, schwarz(b), 0), 0, 0, 0.002);
  put(b.group, rahmen(w, h, w - 0.07, h - 0.07, 0.03, blech, 0.012, 0.014));
  for (let i = 0; i < n; i++) put(b.group, rbox(w - 0.07, 0.03, 0.002, blech, 0), 0, -h / 2 + 0.05 + (i * (h - 0.1)) / (n - 1), 0.018, deg(38));
  for (const x of [-1, 1]) for (const y of [-1, 1]) put(b.group, cyl(0.007, 0.008, 0.004, messing(b), 8), x * (w / 2 - 0.018), y * (h / 2 - 0.018), 0.031, PI / 2);
});
