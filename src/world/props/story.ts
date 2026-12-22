import * as THREE from 'three';
import { ball, capsule, cyl, disc, label, part, picture, put, rbox, torus } from '../build/shapes';
import { istGruen } from '../build/gruen';
import { bildnis, kratzer } from '../build/gemalt';
import { bildFlaeche } from '../build/bilder';
import { registerProp, type PropBuild } from './registry';
import { talkIndicator } from './talk';
import { tr } from '../../i18n/lang';

/** Requisiten mit Bedeutung für die Geschichte (docs/story.md, Abschnitt 11). */

const deg = THREE.MathUtils.degToRad;

function useEvent(b: PropBuild, kind: string, prompt: string | null): void {
  if (!prompt) return;
  let text: string | null = prompt;
  b.interact({ id: b.id, kind, object: b.group, enabled: true, prompt: () => text, use: () => {} });
  b.api('setPrompt', ((t: string | null) => { text = t; }) as never);
}

registerProp('vu', (b) => {
  // Zeigerinstrument. Zeigt im Spiel den echten Mikro-Pegel (das Welt-Modul füttert alle sichtbaren). api.setLevel(0..1)
  const s = b.p('size', 1);
  put(b.group, rbox(0.3 * s, 0.2 * s, 0.05, b.m('wood'), 0.015), 0, 0, 0.025);
  put(b.group, rbox(0.25 * s, 0.14 * s, 0.01, b.m({ color: 'paper' }), 0.006), 0, 0.01 * s, 0.052);
  for (let i = 0; i < 7; i++) { const a = deg(-50 + i * (100 / 6)); put(b.group, rbox(0.006, 0.02 * s, 0.003, b.m({ color: i > 4 ? 'orange' : 'ink' }), 0), Math.sin(a) * 0.1 * s, -0.045 * s + Math.cos(a) * 0.1 * s, 0.058, 0, 0, -a); }
  const needle = put(b.group, part('zeiger'), 0, -0.045 * s, 0.06);
  put(needle, rbox(0.006, 0.1 * s, 0.003, b.m({ color: 'ink' }), 0), 0, 0.05 * s, 0);
  let level = 0, shown = 0;
  b.onUpdate((dt, t) => {
    shown += (level - shown) * Math.min(1, dt * 14);
    needle.rotation.z = deg(50 - 100 * Math.min(1, shown)) + Math.sin(t * 31 + b.group.position.x) * 0.012;
  });
  b.api('setLevel', ((v: number) => { level = v; }) as never);
  b.inst.anchors.needle = needle;
  b.group.userData.vu = true;
});

registerProp('aufnahme', (b) => {
  // AUFNAHME-Lampe. Leuchtet sie, lauscht der Nachhall in diesem Raum. api.setOn(true) schaltet Schild und rotes Licht.
  put(b.group, rbox(0.46, 0.16, 0.07, b.m('metal'), 0.02), 0, 0, 0.035);
  const holder = put(b.group, part('schrift'), 0, 0, 0.072);
  const txt = put(holder, label(tr('AUFNAHME'), { width: 0.4, aspect: 3.3, bg: '#3a2a26', fg: '#6b4a40' }));
  let on = false;
  const lamp = b.ctx.addLamp({ position: b.group.localToWorld(new THREE.Vector3(0, -0.1, 0.35)), color: 'coral', range: b.p('range', 4.5), intensity: 0.9, immune: true });
  lamp.setOn?.(false);
  b.group.userData.dispose = () => lamp.remove?.();
  const set = (v: boolean) => { on = v; txt.userData.setColors(v ? '#ff8a7a' : '#3a2a26', v ? '#fffbf2' : '#6b4a40'); lamp.setOn?.(v); };
  b.api('setOn', set as never);
  b.api('isOn', (() => on) as never);
  if (b.p('on', false)) set(true);
});

registerProp('portrait', (b) => {
  /**
   * Porträt der Wand „Unsere Stimmen“. params: nr (Nummer), face: 'lacht' | 'leer' | 'ohne' (kein Bild im Rahmen).
   * anchors.bild ist die Bildfläche, api.setTexture hängt z. B. das Schlafbild hinein.
   */
  const w = 0.42, h = 0.52, face = b.p<string>('face', 'lacht');
  put(b.group, rbox(w, h, 0.035, b.m('wood'), 0.012), 0, 0, 0.018);
  const pic = put(b.group, part('bild'), 0, 0.03, 0.037);
  const bgCols = ['sky', 'mint', 'lilac', 'sun'];
  const nr = b.p('nr', 1);
  put(pic, rbox(w - 0.07, h - 0.14, 0.006, b.m({ color: face === 'ohne' ? 'paper' : bgCols[nr % 4] }), 0.003));
  if (face !== 'ohne') {
    const zerkratzt = face !== 'lacht' && nr % 4 === 0;
    put(pic, bildFlaeche(w - 0.07, h - 0.14, `${face === 'lacht' || zerkratzt ? 'stimmen' : 'stimmen_leer'}:${(((nr - 408) % 9) + 9) % 9}`,
      (g, W, H) => bildnis(g, 0, 0, W, H, nr, face === 'lacht' ? 'heil' : zerkratzt ? 'zerkratzt' : 'leer'),
      { px: 288, darueber: zerkratzt ? (g, W, H) => kratzer(g, W * 0.5, H * 0.42, W * 0.2, H * 0.24) : undefined }), 0, 0, 0.0045);
  }
  const plate = put(b.group, b.sign(String(nr).padStart(4, '0'), { width: 0.2, aspect: 3.4 }), 0, -h / 2 + 0.05, 0.037);
  b.anchor('bild', pic);
  b.api('setNumber', ((t: string) => plate.userData.setText(t)) as never);
  let overlay: THREE.Mesh | null = null;
  b.api('setTexture', ((tex: THREE.Texture | null) => {
    if (overlay) { overlay.removeFromParent(); (overlay.material as THREE.Material).dispose(); overlay = null; }
    if (!tex) return;
    overlay = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.07, h - 0.14), new THREE.MeshBasicMaterial({ map: tex }));
    overlay.userData.ownGeometry = true;
    put(pic, overlay, 0, 0, 0.03);
  }) as never);
});

registerProp('aquarium', (b) => {
  // Aquarium mit einem Fisch, der nie blinzelt. anchors.fisch, api.setFishVisible
  put(b.group, rbox(0.9, 0.7, 0.42, b.m('wood'), 0.02), 0, 0.35, 0);
  put(b.group, rbox(0.86, 0.04, 0.4, b.m({ color: 'sun' }), 0.01), 0, 0.72, 0);
  put(b.group, rbox(0.8, 0.02, 0.34, b.m({ color: 'cream' }), 0.008), 0, 0.75, 0);
  for (const [x, hgt] of [[-0.28, 0.18], [-0.22, 0.26], [0.3, 0.2]] as const) put(b.group, capsule(0.018, hgt, b.m({ color: 'mint' })), x, 0.76 + hgt / 2, -0.08);
  put(b.group, ball(0.06, b.m({ color: 'lilac' }), 8), 0.18, 0.78, 0.05).scale.y = 0.6;
  const tank = put(b.group, part('glas'), 0, 1.0, 0);
  put(tank, rbox(0.84, 0.5, 0.38, b.m('glass'), 0.02));
  put(b.group, rbox(0.86, 0.04, 0.4, b.m({ color: 'sun' }), 0.01), 0, 1.27, 0);
  const fish = put(b.group, part('fisch'), 0, 1.0, 0);
  put(fish, ball(0.06, b.m({ color: 'orange' }), 10)).scale.set(1.5, 1, 0.6);
  put(fish, cyl(0.001, 0.05, 0.07, b.m({ color: 'orange' }), 4), -0.115, 0, 0, 0, 0, -Math.PI / 2).scale.z = 0.3;
  for (const s of [-1, 1]) { put(fish, ball(0.016, b.m({ color: 'paper' }), 8), 0.05, 0.012, s * 0.03); put(fish, ball(0.008, b.m({ color: 'ink' }), 6), 0.058, 0.012, s * 0.04); }
  let stare = false;
  b.onUpdate((_dt, t) => {
    if (stare) { fish.position.set(0, 1.0, 0.1); fish.rotation.y = -Math.PI / 2; return; }
    const a = t * 0.5;
    fish.position.set(Math.sin(a) * 0.28, 1.0 + Math.sin(t * 0.9) * 0.08, Math.cos(a * 2) * 0.06);
    fish.rotation.y = Math.cos(a) > 0 ? 0 : Math.PI;
  });
  // stare(true): Der Fisch bleibt stehen und sieht den Spieler an (Blinzel-Duell).
  b.api('stare', ((on: boolean) => { stare = on; }) as never);
  b.api('setFishVisible', ((on: boolean) => { fish.visible = on; }) as never);
  b.anchor('fisch', fish);
  b.collide(0.9, 0.42, 1.3);
  useEvent(b, 'aquarium', b.p('prompt', tr('Fisch ansehen')));
});

registerProp('radio', (b) => {
  put(b.group, rbox(0.4, 0.24, 0.14, b.m('wood'), 0.03), 0, 0.12, 0);
  const grille = put(b.group, rbox(0.2, 0.16, 0.01, b.m({ color: 'cream' }), 0.005), -0.08, 0.12, 0.071);
  put(b.group, rbox(0.12, 0.05, 0.01, b.m({ color: 'sun' }), 0.005), 0.11, 0.16, 0.071);
  for (const x of [0.08, 0.14]) put(b.group, cyl(0.018, 0.018, 0.02, b.m({ color: 'ink' }), 8), x, 0.08, 0.075, Math.PI / 2);
  put(b.group, cyl(0.004, 0.004, 0.3, b.m('metal'), 4), 0.16, 0.36, -0.04, 0, 0, deg(-15));
  const sp = new THREE.Object3D(); put(b.group, sp, -0.08, 0.12, 0.08);
  b.anchor('speaker', sp);
  talkIndicator(b, { x: -0.08, y: 0.12, z: 0.072, radius: 0.085, cones: [grille], led: [0.19, 0.04, 0] });
  useEvent(b, 'radio', b.p('prompt', 'Radio'));
});

registerProp('drucker', (b) => {
  // Schilddrucker am Empfang. api.print() lässt das Namensschild herausfahren (anchors.schild).
  put(b.group, rbox(0.34, 0.16, 0.26, b.m({ color: 'cream' }), 0.03), 0, 0.08, 0);
  put(b.group, rbox(0.2, 0.012, 0.02, b.m({ color: 'ink' }), 0), 0, 0.06, 0.131);
  put(b.group, ball(0.014, b.m({ color: 'sun' }), 6), 0.12, 0.13, 0.12);
  const card = put(b.group, part('schild'), 0, 0.06, 0.06);
  put(card, rbox(0.16, 0.006, 0.11, b.m({ color: 'paper' }), 0.002));
  const txt = put(card, b.sign('0417', { width: 0.12, aspect: 2.2 }), 0, 0.004, 0.02, -Math.PI / 2);
  card.visible = false;
  let out = 0, target = 0;
  b.onUpdate((dt) => { out += (target - out) * Math.min(1, dt * 2.5); card.position.z = 0.06 + out * 0.14; card.position.x = out > 0.02 && out < 0.98 ? Math.sin(out * 80) * 0.002 : 0; });
  b.api('print', ((text = '0417') => { txt.userData.setText(text); card.visible = true; out = 0; target = 1; }) as never);
  b.api('takeCard', (() => { card.visible = false; target = 0; out = 0; }) as never);
  b.anchor('schild', card);
  useEvent(b, 'drucker', b.p('prompt', null as string | null));
});

registerProp('kalender', (b) => {
  put(b.group, rbox(0.34, 0.46, 0.015, b.m({ color: 'paper' }), 0.006), 0, 0, 0.008);
  put(b.group, rbox(0.34, 0.1, 0.018, b.m({ color: 'orange' }), 0.006), 0, 0.18, 0.009);
  const t = put(b.group, b.sign(b.p('text', tr('November\n1979')), { width: 0.3, aspect: 1.2 }), 0, -0.05, 0.017);
  b.api('setText', ((s: string) => t.userData.setText(s)) as never);
});

registerProp('aushang', (b) => {
  /**
   * Bedrucktes Blatt mit Bild: Zeitungsausschnitt, Akte, Kontaktbogen. params: text (erste Zeile ist die Überschrift), w, ratio (Höhe zu Breite),
   * bild (Verweis aus build/bilder.ts), bildH (Anteil der Höhe), grau (Zeitungsdruck).
   */
  const w = b.p('w', 0.4), h = w * b.p('ratio', 1.3), [kopf, ...rest] = b.p('text', '').split('\n'), bh = b.p('bildH', 0.55), grau = b.p('grau', false);
  put(b.group, rbox(w, h, 0.006, b.m({ color: 'paper' }), 0), 0, 0, 0.003);
  const satz = (g: CanvasRenderingContext2D, W: number, H: number): void => {
    g.fillStyle = grau ? '#8d8469' : '#a3946f'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#160d07'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const zeile = (t: string, y: number, size: number): void => { g.font = `700 ${size}px Georgia, serif`; g.fillText(t, W / 2, y, W * 0.9); };
    zeile(kopf, H * 0.07, H * 0.058);
    rest.forEach((t, i) => zeile(t, H * (0.17 + bh + i * 0.07), H * 0.052));
    g.fillStyle = 'rgba(42,26,16,0.5)';
    for (let y = 0.17 + bh + rest.length * 0.07; y < 0.95; y += 0.032) g.fillRect(W * 0.07, H * y, W * (0.6 + ((y * 977) % 1) * 0.26), Math.max(1, H * 0.007));
  };
  put(b.group, picture(w - 0.01, h - 0.01, satz, 512), 0, 0, 0.0075);
  const foto = b.p('bild', '');
  if (foto) put(b.group, bildFlaeche(w * 0.86, h * bh, foto, (g, W, H) => { g.fillStyle = '#6d6350'; g.fillRect(0, 0, W, H); }, { px: 512, darueber: grau ? zeitungsdruck : undefined }), 0, h * (0.5 - 0.125 - bh / 2), 0.009);
});

/** Macht aus dem Farbfoto einen Zeitungsdruck: grau und mit Punktraster. */
function zeitungsdruck(g: CanvasRenderingContext2D, W: number, H: number): void {
  g.globalCompositeOperation = 'saturation'; g.fillStyle = '#808080'; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'multiply'; g.fillStyle = '#b3a988'; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(30,22,14,0.22)';
  for (let y = 0; y < H; y += 4) for (let x = (y / 4) % 2 ? 2 : 0; x < W; x += 4) g.fillRect(x, y, 1.6, 1.6);
}

registerProp('kopfhoerer', (b) => {
  // Hängt am Haken. Als Requisite, das Aufsetzen ist Teil der Mikrofon-Station.
  put(b.group, torus(0.09, 0.012, b.m({ color: 'ink' })), 0, 0, 0.03).scale.set(1, 1, 1);
  for (const s of [-1, 1]) put(b.group, cyl(0.045, 0.045, 0.035, b.m({ color: 'sun' }), 12), s * 0.09, -0.02, 0.03, 0, 0, Math.PI / 2);
  put(b.group, cyl(0.01, 0.01, 0.06, b.m('metal'), 6), 0, 0.09, 0.03, Math.PI / 2);
});

registerProp('textpult', (b) => {
  // Notenständer mit dem Satz, der nachgesprochen wird. api.setText
  put(b.group, cyl(0.15, 0.17, 0.03, b.m('metal'), 12), 0, 0.015, 0);
  put(b.group, cyl(0.014, 0.014, 1.05, b.m('metal'), 6), 0, 0.54, 0);
  const top = put(b.group, new THREE.Group(), 0, 1.12, 0, deg(-25));
  put(top, rbox(0.46, 0.34, 0.02, b.m('wood'), 0.008));
  put(top, rbox(0.46, 0.03, 0.05, b.m('wood'), 0.008), 0, -0.16, 0.025);
  const t = put(top, b.sign(b.p('text', ''), { width: 0.4, aspect: 1.5 }), 0, 0.01, 0.012);
  b.anchor('text', t);
  b.api('setText', ((s: string) => t.userData.setText(s)) as never);
  b.collide(0.3, 0.3, 1.3);
});

registerProp('schuhe', (b) => {
  // Schuhe, paarweise, ordentlich. params: pairs, cols
  const pairs = b.p('pairs', 6), cols = b.p('cols', 6);
  const colors = ['ink', 'wood', 'cream', 'sky', 'orange', 'lilac'];
  for (let i = 0; i < pairs; i++) {
    const x = (i % cols) * 0.34, z = Math.floor(i / cols) * 0.42, m = b.m({ color: colors[(i * 5 + 2) % colors.length] }), sc = 0.8 + ((i * 7) % 5) * 0.06;
    for (const s of [-1, 1]) {
      const shoe = put(b.group, ball(0.05 * sc, m, 8), x + s * 0.07, 0.035, z); shoe.scale.set(0.9, 0.7, 2.3);
      put(b.group, ball(0.045 * sc, m, 8), x + s * 0.07, 0.06, z - 0.06 * sc);
    }
  }
});

registerProp('bandschleifen', (b) => {
  // Tonbandschleifen, die wie Girlanden von der Decke hängen. params: w, d, n
  const w = b.p('w', 3), d = b.p('d', 3), n = b.p('n', 9), m = b.m({ color: 'wood' });
  let seed = 7;
  const rnd = () => { seed = (seed * 16807 + 3) % 2147483647; return (seed % 1000) / 1000; };
  for (let i = 0; i < n; i++) {
    const loop = put(b.group, torus(0.35 + rnd() * 0.3, 0.012, m), (rnd() - 0.5) * w, -0.35 - rnd() * 0.35, (rnd() - 0.5) * d, 0, rnd() * Math.PI, 0);
    loop.scale.set(1, 1.5 + rnd(), 0.3);
  }
});

registerProp('bett', (b) => {
  put(b.group, rbox(0.95, 0.28, 2.0, b.m('wood'), 0.03), 0, 0.2, 0);
  put(b.group, rbox(0.9, 0.16, 1.9, b.m({ color: 'paper' }), 0.05), 0, 0.42, 0);
  put(b.group, rbox(0.92, 0.1, 1.25, b.m({ color: b.p('color', 'lilac') }), 0.05), 0, 0.5, 0.32);
  put(b.group, rbox(0.6, 0.12, 0.36, b.m({ color: 'cream' }), 0.05), 0, 0.55, -0.72);
  put(b.group, rbox(0.95, 0.75, 0.06, b.m('wood'), 0.03), 0, 0.5, -1.0);
  b.collide(0.95, 2.05, 0.6);
});

registerProp('plattenspieler', (b) => {
  put(b.group, rbox(0.42, 0.1, 0.34, b.m('wood'), 0.02), 0, 0.05, 0);
  const plate = put(b.group, part('platte'), -0.04, 0.105, 0);
  put(plate, cyl(0.14, 0.14, 0.008, b.m({ color: 'ink' }), 20));
  put(plate, cyl(0.045, 0.045, 0.01, b.m({ color: 'orange' }), 12));
  put(plate, rbox(0.02, 0.011, 0.01, b.m({ color: 'paper' }), 0), 0.03, 0, 0);
  put(b.group, rbox(0.012, 0.012, 0.2, b.m('metal'), 0.004), 0.15, 0.13, 0.0, 0, deg(18));
  let speed = 0, target = b.p('running', false) ? 1 : 0;
  b.onUpdate((dt) => { speed += (target - speed) * Math.min(1, dt * 1.5); plate.rotation.y -= dt * 3.4 * speed; });
  b.api('run', ((on: boolean) => { target = on ? 1 : 0; }) as never);
  const sp = new THREE.Object3D(); put(b.group, sp, 0, 0.15, 0);
  b.anchor('speaker', sp);
  useEvent(b, 'plattenspieler', b.p('prompt', null as string | null));
});

registerProp('kartei', (b) => {
  // Karteikasten: api.open() zieht die Schublade heraus, anchors.karte liegt darin.
  put(b.group, rbox(0.42, 0.34, 0.5, b.m('wood'), 0.02), 0, 0.17, 0);
  const drawer = put(b.group, part('lade'), 0, 0.2, 0.02);
  put(drawer, rbox(0.36, 0.2, 0.46, b.m({ color: 'cream' }), 0.015));
  put(drawer, rbox(0.12, 0.03, 0.03, b.m({ color: 'sun' }), 0.01), 0, 0, 0.24);
  const card = put(drawer, b.sign(b.p('text', tr('Empfohlen von:\n0417')), { width: 0.26, aspect: 1.6 }), 0, 0.105, -0.02, -Math.PI / 2);
  let out = 0, target = 0;
  b.onUpdate((dt) => { out += (target - out) * Math.min(1, dt * 4); drawer.position.z = 0.02 + out * 0.3; });
  b.api('open', ((on = true) => { target = on ? 1 : 0; }) as never);
  b.api('setText', ((s: string) => card.userData.setText(s)) as never);
  b.anchor('karte', card);
  useEvent(b, 'kartei', b.p('prompt', tr('Kartei öffnen')));
});

registerProp('gelaender', (b) => {
  // Geländer, das einen Flur der Länge nach teilt. params: len
  const len = b.p('len', 4), m = b.m('wood');
  put(b.group, rbox(0.06, 0.05, len, m, 0.02), 0, 0.95, 0);
  const n = Math.max(2, Math.round(len / 1.1) + 1);
  for (let i = 0; i < n; i++) put(b.group, cyl(0.025, 0.025, 0.95, b.m('metal'), 6), 0, 0.475, -len / 2 + 0.05 + (i * (len - 0.1)) / (n - 1));
  put(b.group, rbox(0.03, 0.03, len, m, 0.01), 0, 0.5, 0);
  b.collide(0.08, len, 1.0);
});

registerProp('baum', (b) => {
  // Laubbaum: gegabelter Stamm, unregelmäßige Kronenballen und darüber einzelne Blattbüschel
  let seed = 5; for (const c of b.id) seed = (seed * 31 + c.charCodeAt(0)) % 2147483647;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const bark = b.m({ color: 'brown', grime: 1.6, roughness: 1 } as never), dark = b.m({ color: 'laub', pattern: 'hecke', patternScale: 0.5, grime: 1.2, roughness: 1 } as never);
  const leaves = (['laub', 'gras', 'laub'] as const).map((color, i) => b.m({ color, grime: 0.5 + i * 0.4, roughness: 0.8, doubleSided: true } as never));
  const seg = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r0: number, r1: number) => {
    const d = new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0), m = put(b.group, cyl(r1, r0, d.length() + 0.04, bark, 9), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  };
  seg(0, 0, 0, 0.03, 0.9, 0.02, 0.13, 0.095); seg(0.03, 0.9, 0.02, 0, 1.6, 0, 0.095, 0.07);
  const crown: [number, number, number, number][] = [];
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + rnd() * 0.5, r = 0.45 + rnd() * 0.25, y = 2.05 + rnd() * 0.6; seg(0, 1.35 + i * 0.05, 0, Math.cos(a) * r, y, Math.sin(a) * r, 0.045, 0.018); crown.push([Math.cos(a) * r, y + 0.1, Math.sin(a) * r, 0.42 + rnd() * 0.16]); }
  crown.push([0, 2.85, 0, 0.5]);
  // Blatt: längs geknickte Raute
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.05, 0, 0, 0, 0.022, 0.012, 0.055, 0, 0, 0, -0.022, 0.012], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0.5, 0.5, 1, 1, 0.5, 0.5, 0], 2));
  g.setIndex([0, 3, 2, 0, 2, 1]);
  g.computeVertexNormals();
  for (const [x, y, z, r] of crown) {
    const geo = new THREE.IcosahedronGeometry(r * 0.86, 2), p = geo.getAttribute('position');
    for (let i = 0; i < p.count; i++) { const k = 1 + 0.16 * Math.sin(p.getX(i) * 13 + x * 9) * Math.cos(p.getY(i) * 11 + p.getZ(i) * 9); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.86, p.getZ(i) * k); }
    geo.computeVertexNormals();
    put(b.group, new THREE.Mesh(geo, dark), x, y, z).castShadow = true;
    for (let i = 0; i < 150; i++) { const u = rnd() * 2 - 0.85, a = rnd() * Math.PI * 2, q = Math.sqrt(Math.max(0, 1 - Math.min(1, u) ** 2)); const m = put(b.group, new THREE.Mesh(g, leaves[i % 3]), x + Math.cos(a) * q * r, y + Math.min(1, u) * r * 0.86, z + Math.sin(a) * q * r, rnd() * 3, rnd() * 6, rnd() * 3); m.castShadow = true; }
  }
  istGruen(b.group, 0.15);
  b.collide(0.3, 0.3, 2.4);
});

registerProp('kulissenwand', (b) => {
  // Bemalte Stellwand mit Stützen dahinter: von vorn ein Zimmer, von hinten Sperrholz.
  const w = b.p('w', 3), h = b.p('h', 2.4);
  put(b.group, rbox(w, h, 0.04, b.m({ color: b.p('color', 'lilac'), pattern: b.p('pattern', 'dots') }), 0.01), 0, h / 2, 0.02);
  put(b.group, rbox(w, h, 0.02, b.m('wood'), 0.005), 0, h / 2, -0.012);
  for (const s of [-1, 1]) put(b.group, rbox(0.05, h * 0.9, 0.05, b.m('wood'), 0.01), s * (w / 2 - 0.3), h * 0.42, -0.35, deg(-22));
  b.collide(w, 0.1, h);
});

registerProp('auge', (b) => {
  // Leuchtschild mit Auge über dem Gangende. Offen heißt: Es schaut gerade hin. api.setOpen(true|false), api.setVisible.
  put(b.group, rbox(0.9, 0.5, 0.06, b.m('metal'), 0.03), 0, 0, 0.03);
  const eye = put(b.group, part('auge'), 0, 0, 0.065);
  const white = put(eye, disc(0.19, b.glow('paper', 0.9), 28));
  white.scale.set(1.9, 1, 1);
  const iris = put(eye, disc(0.115, b.m({ color: 'petrol' }), 24), 0, 0, 0.004);
  put(iris, disc(0.05, b.m({ color: 'ink' }), 16), 0, 0, 0.003);
  const lids = [1, -1].map((s) => { const l = put(eye, rbox(0.8, 0.22, 0.02, b.m('metal'), 0.01), 0, s * 0.3, 0.012); return { l, s }; });
  let open = 0, target = b.p('open', false) ? 1 : 0;
  open = target;
  const lamp = b.ctx.addLamp({ position: b.group.localToWorld(new THREE.Vector3(0, -0.2, 0.5)), color: 'coral', range: 6, intensity: 1.1, immune: true });
  lamp.setOn?.(target > 0.5);
  b.group.userData.dispose = () => lamp.remove?.();
  const show = () => { for (const { l, s } of lids) l.position.y = s * (0.1 + open * 0.2); iris.visible = open > 0.15; };
  show();
  b.onUpdate((dt, time) => {
    if (open !== target) { open += Math.sign(target - open) * Math.min(Math.abs(target - open), dt * 9); show(); }
    iris.position.x = Math.sin(time * 0.9) * 0.05 * open;
  });
  b.api('setOpen', ((v: boolean) => { target = v ? 1 : 0; lamp.setOn?.(v); }) as never);
  b.api('setVisible', ((v: boolean) => { b.group.visible = v; if (!v) lamp.setOn?.(false); }) as never);
  if (b.p('hidden', false)) b.group.visible = false;
});

registerProp('raumschild', (b) => {
  /**
   * Fahnenschild über einer Tür: steht quer von der Wand ab, damit man es den Gang hinunter lesen kann.
   * Beidseitig beschriftet. api.setOn(true) lässt es leuchten (Leitsystem: „Bitte eintreten“, Ziel der Geschichte).
   * params: text, w (Länge von der Wand weg), aspect
   */
  const w = b.p('w', 0.66), aspect = b.p('aspect', 3.3), h = w / aspect, text = b.p('text', '');
  const metal = b.m('metal');
  put(b.group, rbox(0.03, 0.03, w + 0.1, metal, 0.01), 0, h / 2 + 0.03, 0.05 + w / 2);
  put(b.group, rbox(0.05, 0.1, 0.02, metal, 0.01), 0, h / 2 + 0.01, 0.01);
  put(b.group, rbox(0.024, h + 0.03, w + 0.03, b.m('wood'), 0.006), 0, 0, 0.05 + w / 2);
  const glow: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    put(b.group, b.sign(text, { width: w, aspect }), s * 0.0135, 0, 0.05 + w / 2, 0, s * Math.PI / 2);
    const holder = put(b.group, part('leuchte'), s * 0.016, 0, 0.05 + w / 2, 0, s * Math.PI / 2);
    put(holder, label('▸ ' + text, { width: w, aspect, glow: true, bg: '#b8f0cf', fg: '#143d2a' }));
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

registerProp('dachkante', (b) => {
  // Dachkante über der Fassade, damit das Haus von draußen nicht wie eine Pappwand aussieht. params: w
  const w = b.p('w', 10);
  put(b.group, rbox(w, 0.42, 0.7, b.m({ color: 'wood', grime: 0.8 }), 0.02), 0, 0.21, 0.25);
  put(b.group, rbox(w + 0.1, 0.08, 0.8, b.m({ color: 'ink', grime: 0.6 }), 0.01), 0, 0.44, 0.3);
});
