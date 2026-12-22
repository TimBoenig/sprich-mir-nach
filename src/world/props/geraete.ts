import * as THREE from 'three';
import { bake, ball, capsule, cyl, disc, part, put, rbox } from '../build/shapes';
import { registerProp, type PropBuild } from './registry';
import { rod } from './rooms2';
import { openScreenView } from './screenView';
import { talkIndicator } from './talk';
import { band, blende, fassung, gedreht, gestanzt, knopf, lack, maleZeiger, rahmen, ring, rundeSkala, schlauch, schrauben, skala, spule, stahl, tafel, type P3 } from './geraet';
import { tr } from '../../i18n/lang';

/** Die Geräte des Studios, eine Familie mit dem Stimmregler (stimmregler.ts). Bausteine in geraet.ts. */

const deg = THREE.MathUtils.degToRad;

function useEvent(b: PropBuild, kind: string, prompt: string | null): void {
  if (!prompt) return;
  let text: string | null = prompt;
  b.interact({ id: b.id, kind, object: b.group, enabled: true, prompt: () => text, use: () => {} });
  b.api('setPrompt', ((t: string | null) => { text = t; }) as never);
}

registerProp('tonband', (b) => {
  // Tonbandmaschine auf Unterschrank. Spulen drehen sich mit api.run(true), die Zeiger schlagen dabei aus.
  const h = b.p('h', 0.8), wood = b.m('wood'), dark = blende(b), steel = stahl(b), face = lack(b), paper = b.m({ color: 'paper' });
  put(b.group, rbox(0.7, h - 0.07, 0.5, wood, 0.02), 0, h / 2 + 0.035, 0); put(b.group, rbox(0.62, 0.07, 0.42, dark, 0), 0, 0.035, 0);
  put(b.group, rbox(0.58, h - 0.26, 0.012, wood, 0), 0, h / 2 - 0.01, 0.252); put(b.group, rbox(0.14, 0.014, 0.018, steel, 0), 0, h - 0.17, 0.264);
  const deck = put(b.group, new THREE.Group(), 0, h + 0.2, -0.05, deg(-58));
  put(deck, rbox(0.66, 0.54, 0.12, wood, 0.012), 0, 0, -0.004); put(deck, rbox(0.62, 0.5, 0.014, face, 0), 0, 0, 0.06);
  schrauben(b, deck, 0.59, 0.47, 0.067);
  const reels = [-1, 1].map((s) => {
    ring(deck, 0.05, 0.004, steel, s * 0.155, 0.095, 0.068);
    const g = put(deck, part('spule'), s * 0.155, 0.095, 0.072); spule(b, g, 0.135, s < 0 ? 0.85 : 0.35); bake(g); return g;
  });
  // Bandweg: von Spule zu Spule um Rollen, zwischen ihnen der Kopfträger unter seiner Haube
  const Z = 0.079, brown = b.m({ color: 'brown', roughness: 0.35, grime: 0.3 } as never);
  for (const s of [-1, 1]) { gedreht(deck, [[0.016, 0], [0.016, 0.004], [0.011, 0.006], [0.011, 0.018], [0.016, 0.02], [0.016, 0.024], [0, 0.026]], steel, s * 0.2, -0.075, 0.067, 20); put(deck, cyl(0.007, 0.007, 0.028, steel, 12), s * 0.115, -0.085, 0.08, Math.PI / 2); }
  const strip = (x0: number, y0: number, x1: number, y1: number): void => { put(deck, rbox(Math.hypot(x1 - x0, y1 - y0), 0.0015, 0.008, brown, 0), (x0 + x1) / 2, (y0 + y1) / 2, Z, 0, 0, Math.atan2(y1 - y0, x1 - x0)); };
  strip(-0.275, 0.06, -0.21, -0.075); strip(-0.2, -0.086, 0.2, -0.086); strip(0.232, 0.05, 0.211, -0.075);
  put(deck, gestanzt(tafel(0.16, 0.052, 0.012), 0.03, dark, 0.004), 0, -0.07, 0.067); put(deck, rbox(0.12, 0.004, 0.002, steel, 0), 0, -0.056, 0.098); band(b, deck, 'MORGENROT', 0.09, 0, -0.074, 0.0985, '#1a1614', '#d9c89a', 6);
  put(deck, cyl(0.014, 0.014, 0.024, dark, 18), 0.085, -0.105, 0.079, Math.PI / 2);
  // Untere Leiste: Zeiger, Zählwerk, Tasten
  put(deck, rbox(0.6, 0.096, 0.004, dark, 0), 0, -0.19, 0.067);
  const needles = [-0.255, -0.165].map((x) => {
    put(deck, skala(0.076, 0.056, (g, w, hh) => maleZeiger(g, w, hh, 'VU'), 0.5, 128), x, -0.19, 0.0705); put(deck, rahmen(0.084, 0.064, 0.074, 0.054, 0.006, steel, 0.003), x, -0.19, 0.069);
    const n = put(deck, part('zeiger'), x, -0.214, 0.073); put(n, rbox(0.0016, 0.04, 0.001, dark, 0), 0, 0.02, 0); return n;
  });
  put(deck, b.sign('0417', { width: 0.056, aspect: 2.6, bg: '#0e0c0b', fg: '#e8dcc0' }), -0.076, -0.176, 0.071); put(deck, rahmen(0.064, 0.03, 0.054, 0.02, 0.005, steel, 0.002), -0.076, -0.176, 0.069);
  for (let i = 0; i < 5; i++) {
    const x = -0.012 + i * 0.058;
    put(deck, rbox(0.048, 0.044, 0.02, i === 4 ? b.m({ color: 'coral', roughness: 0.6 } as never) : paper, 0), x, -0.188, 0.076, deg(-6)); put(deck, rbox(0.05, 0.003, 0.002, steel, 0), x, -0.158, 0.071);
  }
  const lampMat = { off: b.m({ color: 'ink' }), on: b.glow('coral') };
  const lamp = put(fassung(b, deck, 0.008, 0.277, -0.176, 0.07), ball(0.008, lampMat.off, 10));
  let speed = 0, target = b.p('running', false) ? 1 : 0;
  b.onUpdate((dt, t) => {
    speed += (target - speed) * Math.min(1, dt * 3);
    needles.forEach((n, i) => { n.rotation.z = deg(48) - deg(70) * Math.min(1, Math.abs(speed)) * (0.55 + 0.25 * Math.sin(t * (7 + i) + i) + 0.2 * Math.sin(t * 17.3 + i * 2)); });
    if (Math.abs(speed) < 0.001) return;
    reels[0].rotation.z -= dt * 2.3 * speed; reels[1].rotation.z -= dt * 3.2 * speed;
  });
  b.api('run', ((on: boolean, factor = 1) => { target = on ? factor : 0; lamp.material = on ? lampMat.on : lampMat.off; }) as never);
  b.anchor('speaker', put(b.group, new THREE.Object3D(), 0, h + 0.2, 0.1));
  b.collide(0.7, 0.5, h + 0.45);
  useEvent(b, 'tonband', b.p('prompt', null as string | null));
});

registerProp('monitor', (b) => {
  // Röhrenmonitor. anchors.screen ist die Bildfläche: api.setText für Schrift, api.setTexture z. B. für das Webcam-Bild.
  const s = b.p('size', 1), stand = b.p('stand', 0), dark = blende(b), steel = stahl(b), shell = lack(b, b.p('color', 'petrol'));
  if (stand > 0) { // Tulpenfuß
    const foot = put(b.group, new THREE.Group(), 0, 0, 0, -Math.PI / 2);
    gedreht(foot, [[0.24, 0], [0.24, 0.012], [0.2, 0.024], [0.07, 0.05], [0.032, 0.12], [0.026, stand * 0.6], [0.034, stand - 0.05], [0.12, stand - 0.012], [0.16, stand], [0, stand]], steel, 0, 0, 0, 32);
    b.collide(0.5, 0.5, stand + 0.45 * s);
  }
  const y = stand + 0.21 * s + (stand > 0 ? 0.015 : 0), g = put(b.group, new THREE.Group(), 0, y, 0); g.scale.setScalar(s);
  // Gehäuse, nach hinten schmaler, Lüftung oben und seitlich, Gummifüße
  put(g, rbox(0.52, 0.41, 0.3, shell, 0.02), 0, 0, 0.03); put(g, rbox(0.44, 0.35, 0.12, shell, 0.02), 0, 0, -0.16); put(g, rbox(0.28, 0.24, 0.12, dark, 0.02), 0, 0, -0.27);
  for (let i = 0; i < 7; i++) { put(g, rbox(0.34, 0.003, 0.009, dark, 0), 0, 0.2055, -0.07 + i * 0.024); for (const x of [-1, 1]) put(g, rbox(0.003, 0.13, 0.008, dark, 0), x * 0.2605, 0.04, -0.07 + i * 0.022); }
  for (const x of [-1, 1]) { put(g, cyl(0.018, 0.02, 0.012, dark, 12), x * 0.2, -0.206, 0.12); put(g, rbox(0.004, 0.02, 0.09, steel, 0), x * 0.262, 0.145, 0.05); }
  // Front: Blechrahmen, darin die schwarze Maske mit runden Ecken
  put(g, rahmen(0.52, 0.42, 0.43, 0.335, 0.014, shell, 0.03, 0.02), 0, 0, 0.178);
  put(g, rbox(0.44, 0.345, 0.004, dark, 0), 0, 0.012, 0.18);
  const screen = b.screen(b.p('text', ''), { width: 0.38 * s, aspect: 1.3, bg: b.p('bg', '#1b2b2a'), fg: b.p('fg', '#a8e6cf') });
  put(b.group, screen, 0, y + 0.015 * s, 0.2 * s + 0.003);
  put(g, rahmen(0.42, 0.325, 0.374, 0.286, 0.022, dark, 0.028, 0.02), 0, 0.015, 0.186);
  put(g, rahmen(0.434, 0.338, 0.42, 0.324, 0.012, steel, 0.024, 0.03), 0, 0.015, 0.183);
  // Bedienleiste
  for (let i = 0; i < 9; i++) put(g, rbox(0.004, 0.018, 0.002, dark, 0), -0.205 + i * 0.011, -0.181, 0.193);
  put(g, rbox(0.075, 0.013, 0.002, steel, 0), -0.055, -0.181, 0.193);
  for (let i = 0; i < 3; i++) knopf(b, g, 0.0095, 0.09 + i * 0.036, -0.181, 0.192, { rippen: 0, dreh: 0.9 - i * 0.8, kappe: i === 2 ? 'orange' : undefined });
  const lampe = put(fassung(b, g, 0.0045, 0.21, -0.181, 0.193), ball(0.0045, b.m({ color: 'ink' }), 8)), an = b.glow('coral'), aus = lampe.material;
  const show = (on: boolean): void => { screen.visible = on; lampe.material = on ? an : aus; };
  show(b.p('on', true));
  b.anchor('screen', screen);
  b.api('setText', ((t: string) => screen.userData.setText(t)) as never);
  b.api('setColors', ((bg: string, fg: string) => screen.userData.setColors(bg, fg)) as never);
  b.api('setOn', show as never);
  b.api('setTexture', ((tex: THREE.Texture | null) => {
    const mat = screen.material as THREE.MeshBasicMaterial;
    // Das Röhrenbild des Stils (makeScreen) liest die Textur aus seiner Uniform, nicht aus `map`
    const slot = (mat as unknown as THREE.ShaderMaterial).uniforms?.tMap as { value: THREE.Texture | null } | undefined;
    screen.userData.ownMap ??= slot ? slot.value : mat.map;
    const next: THREE.Texture | null = tex ?? screen.userData.ownMap ?? null;
    if (slot) { slot.value = next; return; }
    mat.map = next;
    mat.needsUpdate = true;
  }) as never);
  // E am Bildschirm: nah heran (screenView.ts). Hat die Story einen eigenen Prompt gesetzt, hat der Vorrang.
  let storyText: string | null | undefined = b.p('prompt', undefined as string | null | undefined);
  b.interact({
    id: b.id, kind: 'monitor', object: b.group, enabled: true,
    prompt: () => (!screen.visible ? null : storyText !== undefined ? storyText : tr('Genauer ansehen')),
    use: () => { if (storyText === undefined) openScreenView(screen); },
  });
  b.api('setPrompt', ((t: string | null) => { storyText = t; }) as never);
});

registerProp('lautsprecher', (b) => {
  const s = b.p('size', 1), dark = blende(b), steel = stahl(b), g = put(b.group, new THREE.Group(), 0, 0.23 * s, 0); g.scale.setScalar(s);
  put(g, rbox(0.3, 0.46, 0.24, b.m('wood'), 0.02)); put(g, rbox(0.262, 0.422, 0.008, lack(b), 0), 0, 0, 0.12);
  schrauben(b, g, 0.236, 0.396, 0.124, 0.005);
  for (const [y, r] of [[-0.06, 0.092], [0.12, 0.042]]) { put(g, cyl(r * 1.12, r * 1.12, 0.006, dark, 32), 0, y, 0.125, Math.PI / 2); ring(g, r * 1.12, r * 0.07, steel, 0, y, 0.128); ring(g, r * 0.93, r * 0.09, dark, 0, y, 0.129); }
  band(b, g, 'MORGENROT', 0.09, -0.06, 0.19, 0.1245, '#1a1614', '#d9c89a', 6);
  // Membran: flacher Trichter mit Staubkappe
  const cone = (r: number, y: number): THREE.Group => { const c = put(b.group, part('membran'), 0, y * s, 0.127 * s); c.scale.setScalar(s); gedreht(c, [[r * 0.3, -0.004], [r * 0.62, 0.0], [r * 0.9, 0.005]], b.m({ color: 'brown', roughness: 1 } as never)); put(c, ball(r * 0.3, dark, 16), 0, 0, -0.002).scale.z = 0.4; bake(c); return c; };
  const woofer = cone(0.09, 0.17), tweeter = cone(0.04, 0.35);
  b.anchor('speaker', put(b.group, new THREE.Object3D(), 0, 0.23 * s, 0.14 * s));
  talkIndicator(b, { x: 0, y: 0.17 * s, z: 0.13 * s, radius: 0.105 * s, cones: [woofer, tweeter], led: [0.09 * s, 0.25 * s, 0] });
});

registerProp('vu', (b) => {
  // Zeigerinstrument. Zeigt im Spiel den echten Mikro-Pegel (das Welt-Modul füttert alle sichtbaren). api.setLevel(0..1)
  const s = b.p('size', 1), g = put(b.group, new THREE.Group()); g.scale.setScalar(s);
  put(g, rbox(0.32, 0.24, 0.05, lack(b), 0.012), 0, 0, 0.025); schrauben(b, g, 0.285, 0.205, 0.05, 0.006);
  put(g, skala(0.25, 0.15, (c, w, h) => maleZeiger(c, w, h, 'VU'), 0.5), 0, 0.022, 0.0525);
  put(g, rahmen(0.27, 0.17, 0.24, 0.14, 0.016, blende(b), 0.012, 0.012), 0, 0.022, 0.05); put(g, rahmen(0.246, 0.146, 0.238, 0.138, 0.018, stahl(b), 0.012, 0.012), 0, 0.022, 0.05);
  put(g, cyl(0.02, 0.02, 0.008, blende(b), 20), 0, -0.05, 0.058, Math.PI / 2);
  band(b, g, tr('PEGEL'), 0.1, -0.07, -0.092, 0.0508, '#1a1614', '#d9c89a', 5); knopf(b, g, 0.009, 0.1, -0.092, 0.05, { rippen: 0, dreh: 0.6 });
  const needle = put(b.group, part('zeiger'), 0, -0.055 * s, 0.06 * s);
  put(needle, rbox(0.0035 * s, 0.125 * s, 0.002, blende(b), 0), 0, 0.062 * s, 0);
  let level = 0, shown = 0;
  b.onUpdate((dt, t) => {
    shown += (level - shown) * Math.min(1, dt * 14);
    needle.rotation.z = deg(50 - 100 * Math.min(1, shown)) + Math.sin(t * 31 + b.group.position.x) * 0.012;
  });
  b.api('setLevel', ((v: number) => { level = v; }) as never);
  b.inst.anchors.needle = needle;
  b.group.userData.vu = true;
});

registerProp('telefon', (b) => {
  // Wählscheibentelefon. api.ring(true) lässt es wackeln; den Klingelton macht der Ton-Thread.
  const body = put(b.group, part('body')), col = b.m({ color: b.p('color', 'orange'), roughness: 0.35, grime: 0.8 } as never), dark = blende(b), steel = stahl(b);
  // Gehäuse: Keil aus dem Seitenprofil, vorne flach, hinten hoch
  const p = new THREE.Shape(); p.moveTo(0.115, 0.008); p.lineTo(0.115, 0.03); p.quadraticCurveTo(0.112, 0.042, 0.1, 0.047); p.lineTo(-0.02, 0.094); p.quadraticCurveTo(-0.035, 0.1, -0.05, 0.1); p.lineTo(-0.085, 0.1); p.quadraticCurveTo(-0.1, 0.098, -0.103, 0.08); p.lineTo(-0.112, 0.008); p.closePath();
  const wedge = new THREE.Mesh(new THREE.ExtrudeGeometry(p, { depth: 0.2, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 6 }), col); put(body, wedge, 0.1, 0, 0, 0, -Math.PI / 2, 0);
  put(body, rbox(0.21, 0.01, 0.21, dark, 0), 0, 0.005, 0);
  // Wählscheibe auf der schrägen Front: Zahlenring, Lochscheibe, Fingeranschlag
  const dial = put(body, new THREE.Group(), 0, 0.076, 0.045, deg(-90 + 21));
  put(dial, cyl(0.062, 0.066, 0.008, dark, 36), 0, 0, 0.002, Math.PI / 2);
  put(dial, rundeSkala(0.0595, (g, w) => {
    g.fillStyle = '#1a1614'; g.fillRect(0, 0, w, w); g.fillStyle = '#f0e4c6'; g.beginPath(); g.arc(w / 2, w / 2, w * 0.49, 0, 7); g.fill();
    g.fillStyle = '#2a1a10'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${Math.round(w * 0.1)}px Helvetica, Arial, sans-serif`;
    for (let i = 0; i < 10; i++) { const a = deg(-60 - i * 30); g.fillText(String((i + 1) % 10), w / 2 + Math.cos(a) * w * 0.37, w / 2 + Math.sin(a) * w * 0.37); }
  }, 0.35, 192), 0, 0, 0.0065);
  const plate = new THREE.Shape(); plate.absarc(0, 0, 0.056, 0, Math.PI * 2, false);
  for (let i = 0; i < 10; i++) { const a = deg(60 + i * 30), h = new THREE.Path(); h.absarc(Math.cos(a) * 0.0415, Math.sin(a) * 0.0415, 0.0085, 0, Math.PI * 2, true); plate.holes.push(h); }
  put(dial, gestanzt(plate, 0.0035, steel, 0.0008, 24), 0, 0, 0.009); put(dial, cyl(0.026, 0.027, 0.004, col, 28), 0, 0, 0.0135, Math.PI / 2);
  put(dial, b.sign('0417', { width: 0.03, aspect: 2.4 }), 0, 0, 0.0162); put(dial, rbox(0.004, 0.024, 0.004, steel, 0), 0.046, -0.028, 0.015, 0, 0, deg(-58));
  // Gabel
  for (const s of [-1, 1]) { put(body, rbox(0.022, 0.026, 0.05, col, -0.005), s * 0.066, 0.112, -0.066); put(body, cyl(0.006, 0.006, 0.014, steel, 12), s * 0.042, 0.107, -0.066); }
  const hs = put(body, part('hoerer'), 0, 0.13, -0.066);
  schlauch(hs, [[-0.098, -0.002, 0], [-0.07, 0.017, 0], [-0.03, 0.026, 0], [0.03, 0.026, 0], [0.07, 0.017, 0], [0.098, -0.002, 0]], 0.0155, col);
  for (const s of [-1, 1]) {
    const cup = put(hs, new THREE.Group(), s * 0.1, -0.004, 0, Math.PI / 2, s * deg(-12), 0);
    gedreht(cup, [[0, -0.016], [0.02, -0.014], [0.03, -0.002], [0.032, 0.012], [0.029, 0.017], [0, 0.0185]], col); put(cup, cyl(0.024, 0.024, 0.002, dark, 24), 0, 0, 0.0185, Math.PI / 2);
  }
  bake(hs);
  // Wendelschnur, je nachdem, wo der Hörer liegt
  const cord = (von: P3, ueber: P3[], bis: P3): THREE.Group => {
    const g = put(body, part('schnur')), c = new THREE.CatmullRomCurve3([von, ...ueber, bis].map((q) => new THREE.Vector3(...q))), pts: P3[] = [], N = 204, turns = 34;
    for (let i = 0; i <= N; i++) { const t = i / N, q = c.getPoint(t), d = c.getTangent(t), u = new THREE.Vector3(0.1, 1, 0.2).cross(d).normalize(), v = d.clone().cross(u), a = t * turns * Math.PI * 2, r = 0.0055 * Math.min(1, t * 14, (1 - t) * 14); q.addScaledVector(u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r); pts.push([q.x, Math.max(0.003, q.y), q.z]); }
    schlauch(g, pts, 0.0019, dark, 420); return g;
  };
  const auf = cord([-0.1, 0.02, -0.07], [[-0.15, 0.012, -0.03], [-0.165, 0.01, 0.04], [-0.15, 0.03, 0.0]], [-0.118, 0.122, -0.066]), daneben = cord([-0.1, 0.02, -0.07], [[-0.14, 0.01, -0.06], [-0.18, 0.009, -0.1]], [-0.225, 0.03, -0.06]);
  daneben.visible = false;
  let ringing = false;
  b.onUpdate((_dt, t) => { body.rotation.z = ringing && t % 3 < 1.4 ? Math.sin(t * 60) * 0.035 : 0; });
  b.api('ring', ((on: boolean) => { ringing = on; }) as never);
  b.api('setHandset', ((on: boolean) => { hs.visible = auf.visible = on; daneben.visible = false; }) as never);
  // Hörer liegt neben dem Apparat (true) oder auf der Gabel (false).
  b.api('layHandset', ((on: boolean) => { hs.visible = true; auf.visible = !on; daneben.visible = on; hs.position.set(on ? -0.27 : 0, on ? 0.03 : 0.13, on ? 0.03 : -0.066); hs.rotation.set(on ? Math.PI / 2 : 0, on ? 1.1 : 0, 0); }) as never);
  b.anchor('speaker', hs);
  let text: string | null = b.p('prompt', tr('Abheben'));
  b.interact({ id: b.id, kind: 'telefon', object: b.group, enabled: true, prompt: () => text, use: () => {} });
  b.api('setPrompt', ((t: string | null) => { text = t; }) as never);
});

registerProp('drucker', (b) => {
  // Schilddrucker am Empfang. api.print() lässt das Namensschild herausfahren (anchors.schild).
  const face = lack(b), dark = blende(b), steel = stahl(b), paper = b.m({ color: 'paper' });
  const p = new THREE.Shape(); p.moveTo(0.13, 0); p.lineTo(0.13, 0.085); p.lineTo(0.06, 0.15); p.lineTo(-0.13, 0.17); p.lineTo(-0.13, 0); p.closePath();
  put(b.group, new THREE.Mesh(new THREE.ExtrudeGeometry(p, { depth: 0.32, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.006, bevelSegments: 1 }), face), 0.16, 0.01, 0, 0, -Math.PI / 2, 0);
  put(b.group, rbox(0.33, 0.012, 0.25, dark, 0), 0, 0.006, 0);
  put(b.group, rbox(0.2, 0.02, 0.012, dark, 0), 0, 0.066, 0.13); put(b.group, rahmen(0.22, 0.036, 0.19, 0.014, 0.012, dark, 0.003), 0, 0.066, 0.133); for (const x of [-1, 1]) put(b.group, rbox(0.012, 0.012, 0.05, dark, 0), x * 0.1, 0.045, 0.155);
  // Schräges Bedienfeld: Tasten, Drehrad, Lampe
  const pult = put(b.group, new THREE.Group(), 0, 0.131, 0.1, deg(-47));
  put(pult, rbox(0.29, 0.066, 0.003, dark, 0));
  for (let i = 0; i < 10; i++) put(pult, rbox(0.016, 0.018, 0.012, i === 9 ? b.m({ color: 'coral', roughness: 0.6 } as never) : paper, 0), -0.124 + (i % 5) * 0.022, 0.013 - Math.floor(i / 5) * 0.024, 0.006);
  knopf(b, pult, 0.019, 0.045, 0, 0.002, { dreh: 0.5, kappe: 'orange' }); put(fassung(b, pult, 0.007, 0.112, 0.008, 0.003), ball(0.007, b.glow('sun'), 10));
  // Oben sieht man durch den Deckel auf die beiden Farbbandspulen
  const deckel = put(b.group, new THREE.Group(), 0, 0.178, -0.035, deg(-84));
  put(deckel, rahmen(0.26, 0.14, 0.23, 0.11, 0.008, steel, 0.012), 0, 0, 0); put(deckel, rbox(0.236, 0.116, 0.002, dark, 0), 0, 0, 0.0005);
  for (const s of [-1, 1]) { put(deckel, cyl(0.042, 0.042, 0.004, b.m({ color: 'cloth', roughness: 0.9 } as never), 28), s * 0.056, 0, 0.003, Math.PI / 2); ring(deckel, 0.042, 0.0015, steel, s * 0.056, 0, 0.005); put(deckel, cyl(0.011, 0.011, 0.007, b.m({ color: 'coral' }), 6), s * 0.056, 0, 0.004, Math.PI / 2); }
  band(b, b.group, tr('NAMENSSCHILDER'), 0.12, -0.01, 0.03, 0.1345);
  const card = put(b.group, part('schild'), 0, 0.066, 0.06);
  put(card, rbox(0.16, 0.006, 0.11, paper, 0.002));
  const txt = put(card, b.sign('0417', { width: 0.12, aspect: 2.2 }), 0, 0.004, 0.02, -Math.PI / 2);
  card.visible = false;
  let out = 0, target = 0;
  b.onUpdate((dt) => { out += (target - out) * Math.min(1, dt * 2.5); card.position.z = 0.06 + out * 0.14; card.position.x = out > 0.02 && out < 0.98 ? Math.sin(out * 80) * 0.002 : 0; });
  b.api('print', ((text = '0417') => { txt.userData.setText(text); card.visible = true; out = 0; target = 1; }) as never);
  b.api('takeCard', (() => { card.visible = false; target = 0; out = 0; }) as never);
  b.anchor('schild', card);
  useEvent(b, 'drucker', b.p('prompt', null as string | null));
});

registerProp('plattenspieler', (b) => {
  const wood = b.m('wood'), face = lack(b), dark = blende(b), steel = stahl(b), up = -Math.PI / 2;
  put(b.group, rbox(0.46, 0.09, 0.36, wood, 0.012), 0, 0.055, 0); put(b.group, rbox(0.43, 0.006, 0.33, face, 0), 0, 0.102, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) put(b.group, cyl(0.02, 0.024, 0.014, dark, 14), x * 0.18, 0.007, z * 0.13);
  const top = put(b.group, new THREE.Group(), 0, 0.105, 0, up); schrauben(b, top, 0.405, 0.305, 0);
  // Teller mit Stroboskopkranz, Platte mit Rillen
  const plate = put(b.group, part('platte'), -0.055, 0.108, 0);
  put(plate, cyl(0.148, 0.15, 0.012, steel, 48)); for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; put(plate, rbox(0.004, 0.005, 0.002, dark, 0), Math.sin(a) * 0.1495, 0.001, Math.cos(a) * 0.1495, 0, a); }
  const vinyl = b.m({ color: 'black', roughness: 0.28, grime: 0.2 } as never); put(plate, cyl(0.142, 0.142, 0.004, vinyl, 48), 0, 0.009, 0);
  for (let i = 0; i < 5; i++) ring(plate, 0.058 + i * 0.019, 0.0006, dark, 0, 0.0112, 0, Math.PI / 2, 0, 48);
  put(plate, cyl(0.045, 0.045, 0.0045, b.m({ color: 'orange' }), 28), 0, 0.0095, 0); put(plate, cyl(0.003, 0.003, 0.012, steel, 8), 0, 0.016, 0);
  put(plate, b.sign(tr('MORGENLIED'), { width: 0.06, aspect: 5, bg: '#c96f2a', fg: '#2a1a10' }), 0, 0.0122, 0.022, up);
  bake(plate);
  // Tonarm: Sockel, Gegengewicht, geschwungenes Rohr, Kopf mit Nadel
  gedreht(put(b.group, new THREE.Group(), 0.155, 0.105, -0.105, up), [[0.034, 0], [0.034, 0.008], [0.022, 0.014], [0.014, 0.03], [0.014, 0.042], [0, 0.044]], steel);
  schlauch(b.group, [[0.155, 0.142, -0.105], [0.156, 0.142, -0.03], [0.148, 0.139, 0.04], [0.115, 0.133, 0.085], [0.085, 0.129, 0.095]], 0.0042, steel); put(b.group, cyl(0.017, 0.017, 0.03, dark, 20), 0.155, 0.142, -0.135, Math.PI / 2); put(b.group, rbox(0.032, 0.01, 0.018, dark, 0), 0.072, 0.128, 0.097, 0, deg(12));
  knopf(b, top, 0.016, 0.175, -0.125, 0, { kappe: 'orange', dreh: -0.5 }); put(top, rbox(0.006, 0.07, 0.002, dark, 0), 0.196, -0.045, 0.001); put(top, rbox(0.02, 0.01, 0.01, b.m({ color: 'coral', roughness: 0.6 } as never), 0), 0.196, -0.05, 0.005);
  // Aufgeklappte Haube
  const haube = put(b.group, new THREE.Group(), 0, 0.105, -0.17, deg(-14)); put(haube, rahmen(0.44, 0.3, 0.425, 0.285, 0.03, dark, 0.004), 0, 0.155, -0.015); put(haube, rbox(0.43, 0.29, 0.002, b.m({ color: 'sky', opacity: 0.16, roughness: 0.15, grime: 0 } as never), 0), 0, 0.155, -0.012);
  let speed = 0, target = b.p('running', false) ? 1 : 0;
  b.onUpdate((dt) => { speed += (target - speed) * Math.min(1, dt * 1.5); plate.rotation.y -= dt * 3.4 * speed; });
  b.api('run', ((on: boolean) => { target = on ? 1 : 0; }) as never);
  b.anchor('speaker', put(b.group, new THREE.Object3D(), 0, 0.15, 0));
  useEvent(b, 'plattenspieler', b.p('prompt', null as string | null));
});

registerProp('aufnahme', (b) => {
  // AUFNAHME-Lampe. Leuchtet sie, lauscht der Nachhall in diesem Raum. api.setOn(true) schaltet Schild und rotes Licht.
  const dark = blende(b), steel = stahl(b);
  put(b.group, rbox(0.5, 0.2, 0.06, lack(b), 0.012), 0, 0, 0.03); schrauben(b, b.group, 0.46, 0.16, 0.06, 0.007);
  put(b.group, rahmen(0.43, 0.15, 0.392, 0.114, 0.022, dark, 0.01, 0.012), 0, 0, 0.06); put(b.group, rahmen(0.444, 0.164, 0.43, 0.15, 0.012, steel, 0.012, 0.014), 0, 0, 0.06);
  put(b.group, rbox(0.52, 0.012, 0.11, dark, 0), 0, 0.106, 0.055); put(b.group, cyl(0.011, 0.011, 0.2, steel, 10), -0.17, 0.2, 0.02);
  const txt = put(put(b.group, part('schrift'), 0, 0, 0.066), b.sign(tr('AUFNAHME'), { width: 0.4, aspect: 3.3, bg: '#3a2a26', fg: '#6b4a40', glow: true }));
  let on = false;
  const lamp = b.ctx.addLamp({ position: b.group.localToWorld(new THREE.Vector3(0, -0.1, 0.35)), color: 'coral', range: b.p('range', 4.5), intensity: 0.9, immune: true });
  lamp.setOn?.(false);
  b.group.userData.dispose = () => lamp.remove?.();
  const set = (v: boolean) => { on = v; txt.userData.setColors(v ? '#ff8a7a' : '#3a2a26', v ? '#fffbf2' : '#6b4a40'); lamp.setOn?.(v); };
  b.api('setOn', set as never);
  b.api('isOn', (() => on) as never);
  if (b.p('on', false)) set(true);
});

registerProp('mischpult', (b) => {
  // Regiepult: geneigte Platte mit Kanalzügen, darüber eine Brücke mit Zeigerinstrumenten und Lämpchen
  const w = b.p('w', 1.6), wood = b.m('wood'), face = lack(b), dark = blende(b), steel = stahl(b), paper = b.m({ color: 'paper' });
  for (const s of [-1, 1]) put(b.group, rbox(0.05, 0.9, 0.78, wood, 0.01), s * (w / 2 + 0.025), 0.45, 0);
  put(b.group, rbox(w, 0.62, 0.5, wood, 0), 0, 0.36, -0.08); put(b.group, rbox(w, 0.06, 0.4, dark, 0), 0, 0.03, -0.06);
  const top = put(b.group, new THREE.Group(), 0, 0.78, 0, deg(14)), flat = put(top, new THREE.Group(), 0, 0.041, 0, -Math.PI / 2);
  put(top, rbox(w, 0.08, 0.72, dark, 0.01)); put(top, rbox(w, 0.035, 0.05, wood, 0.01), 0, 0.03, 0.36);
  const n = Math.floor((w - 0.1) / 0.088), step = (w - 0.06) / n, kappen = ['orange', 'cream', 'cream', 'petrol'], farbe = kappen.map((c) => b.m({ color: c, roughness: 0.5 } as never)), rot = b.m({ color: 'coral', roughness: 0.6 } as never);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.03 + step * (i + 0.5), master = i === n - 1;
    put(flat, rbox(step - 0.005, 0.66, 0.003, master ? lack(b, 'orange') : face, 0), x, 0, 0.001);
    // Schieber: Schlitz, Teilstriche, Kappe mit Strich
    const y = -0.27 + ((i * 37) % 13) / 100; put(flat, rbox(0.006, 0.2, 0.002, dark, 0), x, -0.2, 0.003);
    for (let k = 0; k <= 8; k++) put(flat, rbox(k % 4 ? 0.007 : 0.012, 0.0015, 0.001, paper, 0), x + 0.019, -0.29 + k * 0.0225, 0.003);
    put(flat, rbox(0.024, 0.042, 0.016, master ? rot : dark, 0), x, y, 0.013); put(flat, rbox(0.0245, 0.003, 0.0165, paper, 0), x, y, 0.0133);
    // Drei Drehknöpfe, zwei Tasten, Lämpchen
    for (let k = 0; k < 4; k++) { gedreht(flat, [[0.014, 0], [0.013, 0.004], [0.0105, 0.006], [0.0095, 0.018], [0, 0.019]], dark, x, 0.29 - k * 0.062, 0.003, 14); put(flat, cyl(0.0075, 0.0075, 0.002, farbe[k], 12), x, 0.29 - k * 0.062, 0.0225, Math.PI / 2); const a = Math.sin(i * 1.7 + k * 2.3) * 2; put(flat, rbox(0.002, 0.008, 0.001, k === 1 || k === 2 ? dark : paper, 0), x - Math.sin(a) * 0.004, 0.29 - k * 0.062 + Math.cos(a) * 0.004, 0.024, 0, 0, a); }
    for (let k = 0; k < 2; k++) put(flat, rbox(0.02, 0.012, 0.009, (i * 5 + k) % 7 === 0 ? rot : paper, 0), x + (k ? 0.013 : -0.013), 0.045, 0.006);
    put(flat, cyl(0.0035, 0.0035, 0.004, b.m({ color: i % 5 === 1 ? 'coral' : 'mint', emissive: i % 5 === 1 ? 'coral' : 'mint', emissiveIntensity: 0.8 }), 8), x, 0.015, 0.004, Math.PI / 2);
  }
  put(flat, rbox(w - 0.08, 0.018, 0.001, paper, 0), 0, -0.075, 0.0032); // Beschriftungsstreifen
  // Brücke mit VU-Metern
  const bridge = put(b.group, new THREE.Group(), 0, 1.0, -0.33, deg(-18));
  put(bridge, rbox(w, 0.26, 0.1, wood, 0.01)); put(bridge, rbox(w - 0.06, 0.2, 0.012, face, 0), 0, 0, 0.052); schrauben(b, bridge, w - 0.09, 0.17, 0.058);
  const m = Math.max(3, Math.floor(w / 0.24));
  for (let i = 0; i < m; i++) {
    const x = -w / 2 + 0.16 + i * ((w - 0.32) / (m - 1));
    put(bridge, skala(0.15, 0.1, (g, ww, hh) => maleZeiger(g, ww, hh, 'VU'), 0.62, 160), x, 0.022, 0.0605); put(bridge, rahmen(0.17, 0.12, 0.145, 0.095, 0.01, dark, 0.006, 0.008), x, 0.022, 0.058);
    const a = 0.75 - ((i * 53) % 10) / 9; put(bridge, rbox(0.002, 0.075, 0.001, dark, 0), x - Math.sin(a) * 0.0375, -0.026 + Math.cos(a) * 0.0375, 0.0625, 0, 0, a);
    const c = i === 1 ? 'coral' : 'mint'; put(fassung(b, bridge, 0.0065, x - 0.03, -0.068, 0.058), ball(0.0065, b.m({ color: c, emissive: c, emissiveIntensity: 0.8 }), 8)); knopf(b, bridge, 0.011, x + 0.03, -0.068, 0.058, { rippen: 0, dreh: i * 1.3 });
  }
  b.collide(w, 0.75, 0.95);
});

registerProp('diaprojektor', (b) => {
  /** Diaprojektor mit Rundmagazin auf einem Rolltisch. Strahlt nach +Z. params: dist, w, h, rise (Strahl). api: setOn(an), click() */
  const steel = stahl(b), body = lack(b), dark = blende(b), cream = b.m({ color: 'cream', roughness: 0.4 } as never), wood = b.m('wood');
  for (const x of [-0.22, 0.22]) for (const z of [-0.2, 0.2]) { rod(b.group, [x, 0.06, z], [x, 1.12, z], 0.013, steel); put(b.group, cyl(0.028, 0.028, 0.02, dark, 16), x, 0.028, z, 0, 0, Math.PI / 2); }
  for (const y of [0.35, 1.12]) { put(b.group, rbox(0.52, 0.025, 0.48, wood, 0), 0, y, 0); put(b.group, rbox(0.53, 0.03, 0.006, steel, 0), 0, y, 0.241); }
  // Gehäuse mit Lüftungsschlitzen, Zierleiste und Schalterfeld an der Seite
  put(b.group, rbox(0.34, 0.11, 0.38, body, 0.014), 0, 1.205, 0); put(b.group, rbox(0.35, 0.03, 0.39, dark, 0), 0, 1.148, 0); put(b.group, rbox(0.346, 0.006, 0.386, steel, 0), 0, 1.168, 0);
  for (const x of [-1, 1]) for (let i = 0; i < 9; i++) put(b.group, rbox(0.004, 0.05, 0.007, dark, 0), x * 0.171, 1.215, -0.16 + i * 0.018);
  const seite = put(b.group, new THREE.Group(), 0.17, 1.21, 0.09, 0, Math.PI / 2); put(seite, rbox(0.12, 0.07, 0.003, dark, 0), 0, 0, 0.001); knopf(b, seite, 0.018, 0.03, 0, 0.002, { kappe: 'orange' }); for (let i = 0; i < 2; i++) put(seite, rbox(0.018, 0.026, 0.01, i ? b.m({ color: 'coral', roughness: 0.6 } as never) : cream, 0), -0.045 + i * 0.024, 0, 0.006);
  // Objektiv aus Ringen
  const lens = put(b.group, new THREE.Group(), 0, 1.22, 0.18); gedreht(lens, [[0.058, 0], [0.058, 0.016], [0.046, 0.02], [0.046, 0.05], [0.05, 0.054], [0.05, 0.094], [0.045, 0.098], [0.045, 0.13], [0.036, 0.132], [0.034, 0.112]], dark); ring(lens, 0.0455, 0.003, steel, 0, 0, 0.128); for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; put(lens, rbox(0.004, 0.004, 0.036, dark, 0), Math.cos(a) * 0.0505, Math.sin(a) * 0.0505, 0.074, 0, 0, a); }
  // Rundmagazin: Dias stehen wie Zähne im Kranz
  const tray = put(b.group, part('magazin'), 0, 1.262, -0.02);
  put(tray, cyl(0.172, 0.172, 0.012, dark, 48), 0, 0.006, 0); put(tray, cyl(0.075, 0.08, 0.06, dark, 32), 0, 0.04, 0); put(tray, cyl(0.045, 0.045, 0.006, b.m({ color: 'orange' }), 28), 0, 0.072, 0); put(tray, cyl(0.014, 0.014, 0.014, steel, 16), 0, 0.078, 0); ring(tray, 0.172, 0.004, dark, 0, 0.05, 0, Math.PI / 2, 0, 48);
  for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2; if (i % 20 !== 7) put(tray, rbox(0.0035, 0.06, 0.055, i % 4 ? cream : b.m({ color: 'paper' }), 0), Math.sin(a) * 0.135, 0.043, Math.cos(a) * 0.135, 0, a); }
  bake(tray);
  // Fernbedienung am Kabel auf dem unteren Brett
  schlauch(b.group, [[0.1, 1.17, -0.2], [0.14, 1.0, -0.27], [0.16, 0.6, -0.27], [0.1, 0.4, -0.2], [0.0, 0.372, -0.08], [0.08, 0.37, 0.02]], 0.004, dark); put(b.group, rbox(0.045, 0.02, 0.09, dark, 0.004), 0.09, 0.373, 0.06, 0, 0.3); put(b.group, cyl(0.008, 0.008, 0.006, b.m({ color: 'coral' }), 12), 0.095, 0.386, 0.078);
  const glow = put(b.group, part('licht'));
  put(glow, cyl(0.034, 0.034, 0.006, b.glow('cream', 4), 24), 0, 1.22, 0.3, Math.PI / 2);
  // Strahl als vierseitige Pyramide
  const d = b.p('dist', 7.4), w = b.p('w', 4.2) / 2, h = b.p('h', 2.8) / 2, y0 = 1.22, yc = y0 + b.p('rise', 1.1), z0 = 0.33;
  const c = [[-w, yc - h, d], [w, yc - h, d], [w, yc + h, d], [-w, yc + h, d]], v: number[] = [];
  for (let i = 0; i < 4; i++) v.push(0, y0, z0, ...c[i], ...c[(i + 1) % 4]);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xffe9c0, transparent: true, opacity: 0.018, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const beam = put(glow, new THREE.Mesh(geo, beamMat)); beam.castShadow = false;
  glow.visible = b.p('on', false);
  let turn = 0;
  b.onUpdate((dt, t) => {
    const left = turn - tray.rotation.y;
    if (left > 0.001) tray.rotation.y += Math.min(left, dt * 2.6);
    beamMat.opacity = 0.017 + Math.sin(t * 31) * 0.002;
  });
  b.api('setOn', ((on: boolean) => { glow.visible = on; }) as never);
  b.api('click', (() => { turn += Math.PI / 10; }) as never);
  b.collide(0.55, 0.5, 1.4);
  b.group.userData.dispose = () => { geo.dispose(); beamMat.dispose(); };
});

registerProp('hallanlage', (b) => {
  /** Lautsprecher auf einem Schaltkasten mit Bandschleife. api: run(an) */
  const wood = b.m('wood'), dark = blende(b), steel = stahl(b), face = lack(b);
  put(b.group, rbox(0.7, 0.75, 0.5, face, 0.015), 0, 0.375, 0); schrauben(b, b.group, 0.64, 0.69, 0.25, 0.009, 0, 0.375);
  put(b.group, rbox(0.62, 0.85, 0.44, wood, 0.02), 0, 1.18, 0); put(b.group, rbox(0.56, 0.79, 0.008, dark, 0), 0, 1.18, 0.221);
  for (const [y, r] of [[1.08, 0.215], [1.46, 0.075]]) { ring(b.group, r, r * 0.06, steel, 0, y, 0.228, 0, 0, 48); ring(b.group, r * 0.87, r * 0.08, dark, 0, y, 0.228, 0, 0, 40); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; put(b.group, cyl(0.006, 0.006, 0.004, dark, 8), Math.cos(a) * r, y + Math.sin(a) * r, 0.228 + r * 0.06, Math.PI / 2); } }
  gedreht(b.group, [[0.01, 0.012], [0.03, 0.006], [0.066, 0.004]], steel, 0, 1.46, 0.224);
  const cone = put(b.group, part('membran'), 0, 1.08, 0.238), pappe = b.m({ color: 'brown', roughness: 1 } as never);
  gedreht(cone, [[0.055, -0.008], [0.12, -0.002], [0.185, 0.008]], pappe, 0, 0, 0, 36); for (const r of [0.09, 0.13, 0.16]) ring(cone, r, 0.002, dark, 0, 0, r * 0.06 - 0.004); put(cone, ball(0.057, dark, 20), 0, 0, -0.008).scale.z = 0.45; bake(cone);
  // Schaltkasten: Bandschleife hinter Stahlrahmen, Zeiger, Lampe
  put(b.group, rahmen(0.35, 0.35, 0.32, 0.32, 0.014, steel, 0.03, 0.03), -0.12, 0.49, 0.25); put(b.group, rbox(0.33, 0.33, 0.003, dark, 0), -0.12, 0.49, 0.2505);
  const reel = put(b.group, part('schleife'), -0.12, 0.49, 0.255); spule(b, reel, 0.14, 0.5); bake(reel);
  put(b.group, skala(0.15, 0.1, (g, w, h) => maleZeiger(g, w, h, 'dB'), 0.6, 160), 0.2, 0.55, 0.2525); put(b.group, rahmen(0.17, 0.12, 0.145, 0.095, 0.012, dark, 0.006, 0.008), 0.2, 0.55, 0.25);
  const n = put(b.group, part('zeiger'), 0.2, 0.5, 0.256); put(n, rbox(0.002, 0.078, 0.001, dark, 0), 0, 0.039, 0);
  for (let i = 0; i < 2; i++) knopf(b, b.group, 0.024, 0.16 + i * 0.085, 0.4, 0.25, { dreh: 0.8 - i * 1.7, kappe: i ? 'orange' : undefined });
  const lampOn = b.glow('coral', 3), lampOff = b.m({ color: 'brown' }), bulb = put(fassung(b, b.group, 0.016, 0.2, 0.67, 0.25), ball(0.015, lampOn, 12));
  put(b.group, b.sign(tr('NICHT ABSCHALTEN'), { width: 0.4, aspect: 6, bg: '#efe6cf', fg: '#7a1f16' }), 0, 0.2, 0.2515); put(b.group, rahmen(0.42, 0.085, 0.4, 0.066, 0.006, steel, 0.004), 0, 0.2, 0.25);
  let on = true;
  b.onUpdate((dt, t) => {
    const p = on ? Math.max(0, Math.sin(t * 0.9)) : 0; n.rotation.z = deg(48 - 75 * p) + Math.sin(t * 23) * 0.03 * p;
    if (!on) return; reel.rotation.z -= dt * 1.9; cone.position.z = 0.238 + p * Math.sin(t * 90) * 0.004;
  });
  b.api('run', ((v: boolean) => { on = v; bulb.material = v ? lampOn : lampOff; }) as never);
  b.collide(0.72, 0.52, 1.6);
});

registerProp('druckanzeige', (b) => {
  // Großes rundes Manometer mit Textfeld. api.setText, setLevel(0..1)
  const dark = blende(b), steel = stahl(b), g = put(b.group, new THREE.Group(), 0, 0.14, 0);
  put(g, cyl(0.29, 0.29, 0.03, lack(b), 40), 0, 0, 0.015, Math.PI / 2); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.5; put(g, cyl(0.014, 0.014, 0.014, steel, 6), Math.cos(a) * 0.268, Math.sin(a) * 0.268, 0.034, Math.PI / 2); }
  put(g, cyl(0.24, 0.24, 0.05, dark, 40), 0, 0, 0.04, Math.PI / 2); ring(g, 0.236, 0.017, b.m({ color: 'sun', roughness: 0.35, metalness: 0.6 } as never), 0, 0, 0.066, 0, 0, 48);
  const face = rundeSkala(0.222, (c, w) => {
    c.fillStyle = '#241a12'; c.fillRect(0, 0, w, w); const f = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); f.addColorStop(0, '#f7e7bd'); f.addColorStop(0.75, '#e4c888'); f.addColorStop(1, '#8f6a34'); c.fillStyle = f; c.beginPath(); c.arc(w / 2, w / 2, w * 0.499, 0, 7); c.fill();
    const at = (v: number): number => ((-210 + 240 * v) * Math.PI) / 180; c.strokeStyle = '#b02a18'; c.lineWidth = w * 0.045; c.beginPath(); c.arc(w / 2, w / 2, w * 0.4, at(0.75), at(1)); c.stroke();
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 ${Math.round(w * 0.075)}px Helvetica, Arial, sans-serif`;
    for (let i = 0; i <= 40; i++) { const a = at(i / 40), gross = i % 5 === 0, r0 = w * (gross ? 0.35 : 0.385); c.strokeStyle = c.fillStyle = '#2a1a10'; c.lineWidth = w * (gross ? 0.012 : 0.005); c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * r0, w / 2 + Math.sin(a) * r0); c.lineTo(w / 2 + Math.cos(a) * w * 0.42, w / 2 + Math.sin(a) * w * 0.42); c.stroke(); if (gross) c.fillText(String((i / 5) * 2), w / 2 + Math.cos(a) * w * 0.285, w / 2 + Math.sin(a) * w * 0.285); }
    c.font = `700 ${Math.round(w * 0.06)}px Helvetica, Arial, sans-serif`; c.fillText('bar', w / 2, w * 0.68);
  }, 0.62, 320);
  put(g, face, 0, 0, 0.0665);
  const n = put(b.group, part('zeiger'), 0, 0.14, 0.074); put(n, rbox(0.007, 0.2, 0.003, dark, 0), 0, 0.07, 0); put(n, rbox(0.018, 0.06, 0.003, dark, 0), 0, -0.045, 0); put(n, cyl(0.02, 0.02, 0.01, steel, 20), 0, 0, 0.002, Math.PI / 2);
  bake(n);
  const t = put(b.group, b.sign(b.p('text', ''), { width: 0.6, aspect: 2.8 }), 0, -0.29, 0.02); put(b.group, rahmen(0.65, 0.265, 0.59, 0.205, 0.022, lack(b), 0.006), 0, -0.29, 0.006); put(b.group, rbox(0.63, 0.245, 0.01, dark, 0), 0, -0.29, 0.006); schrauben(b, b.group, 0.622, 0.236, 0.028, 0.006, 0, -0.29);
  let level = b.p('level', 0.35), shown = level; b.onUpdate((dt, time) => { shown += (level - shown) * Math.min(1, dt * 2); n.rotation.z = deg(120 - 240 * shown) + Math.sin(time * 23) * 0.015; });
  b.api('setLevel', ((v: number) => { level = v; }) as never); b.api('setText', ((s: string) => t.userData.setText(s)) as never);
});
