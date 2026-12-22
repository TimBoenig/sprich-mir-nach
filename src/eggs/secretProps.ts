/**
 * Requisiten der stillen Verstecke (secrets.ts). Keine davon hat einen Knopf, eine Kollision oder eine echte Lampe:
 * Sie sollen aussehen wie der übrige Kleinkram des Hauses, bis jemand genau hinsieht.
 */
import * as THREE from 'three';
import { lazyTexture } from '../world/build/lazyTexture';
import { ball, capsule, cyl, part, put, rbox } from '../world/build/shapes';
import { decal } from '../world/props/kleinkram';
import { registerProp, type PropBuild } from '../world/props/registry';
import { et } from './lines';

const HAND = '"Segoe Print", "Bradley Hand", "Gill Sans", "Trebuchet MS", sans-serif';
type Draw = (g: CanvasRenderingContext2D, W: number, H: number) => void;

/** Fläche, die im Dunkeln nachleuchtet. Beginnt unsichtbar; `level` 0 bis 1 über den Rückgabewert. */
function nachleuchten(b: PropBuild, parent: THREE.Object3D, w: number, h: number, draw: Draw, px = 512): { level(v: number): void; repaint(): void } {
  if (typeof document === 'undefined') return { level() {}, repaint() {} };
  const lazy = lazyTexture(px, Math.round((px * h) / w), draw);
  lazy.texture.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: lazy.texture, transparent: true, opacity: 0, depthWrite: false, fog: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.name = 'label';
  mesh.visible = false;
  mesh.userData.dispose = () => { lazy.texture.dispose(); mat.dispose(); mesh.geometry.dispose(); };
  parent.add(mesh);
  return { level(v) { mat.opacity = v; mesh.visible = v > 0.01; }, repaint: () => lazy.repaint() };
}

// ---------------------------------------------------------------- Hüpfkästchen

/** Kästchen in lokalen Metern (Mitte), +Z ist der Anfang. */
export const HOPSE_SIZE = 0.38;
export const HOPSE: { n: string; x: number; z: number }[] = [
  { n: '1', x: 0, z: 0.95 }, { n: '2', x: -0.19, z: 0.57 }, { n: '3', x: 0.19, z: 0.57 }, { n: '4', x: 0, z: 0.19 },
  { n: '5', x: -0.19, z: -0.19 }, { n: '6', x: 0.19, z: -0.19 }, { n: '7', x: 0, z: -0.57 }, { n: '0', x: 0, z: -0.95 },
];

registerProp('egg_hopse', (b) => {
  // Hüpfkästchen aus Straßenkreide, halb abgelaufen. Gelöst stehen in allen Feldern nur noch dieselben vier Ziffern.
  const w = 0.9, h = 2.4;
  const chalk = (solved: boolean): THREE.Object3D => decal(b, w, h, (g, W, H, r) => {
    const u = W / w, s = HOPSE_SIZE * u;
    g.lineCap = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
    HOPSE.forEach((f, i) => {
      const x = W / 2 + f.x * u, y = H / 2 + f.z * u, col = i % 2 ? '96,120,150' : '176,96,84';
      for (let k = 0; k < 3; k++) {
        g.strokeStyle = `rgba(${col},${0.22 + r() * 0.16})`; g.lineWidth = u * 0.012;
        g.strokeRect(x - s / 2 + (r() - 0.5) * u * 0.02, y - s / 2 + (r() - 0.5) * u * 0.02, s, s);
      }
      g.fillStyle = `rgba(${col},0.6)`; g.font = `${s * 0.6}px ${HAND}`;
      g.save(); g.translate(x, y); g.rotate((r() - 0.5) * 0.25); g.fillText(solved ? '0417'[i % 4] : f.n, 0, 0); g.restore();
    });
    // Abgelaufen: Schuhe haben Streifen herausgewischt
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(0,0,0,${0.1 + r() * 0.35})`; g.beginPath(); g.ellipse(r() * W, r() * H, u * (0.02 + r() * 0.06), u * 0.015, r() * 3, 0, 7); g.fill(); }
    g.globalCompositeOperation = 'source-over';
  }, 768);
  const g = put(b.group, part('kreide'), 0, 0.021, 0, -Math.PI / 2);
  g.add(chalk(false));
  let solved = false;
  b.api('solve', (() => { if (solved) return; solved = true; g.children[0].visible = false; g.add(chalk(true)); }) as never);
});

// ---------------------------------------------------------------- Messlatte

/** Junas Größe in Metern. Sie wächst bis 1979. Danach misst jemand weiter. */
export const MESSLATTE: [string, number][] = [
  ['66', 1.15], ['68', 1.27], ['70', 1.38], ['72', 1.5], ['75', 1.62], ['79', 1.66], ['81', 1.66], ['83', 1.66], ['86', 1.66], ['87', 1.66],
];

registerProp('egg_messlatte', (b) => {
  // Bleistiftstriche an der Wand wie in jeder Küche. Ursprung am Boden.
  const w = 0.5, y0 = 1.05, y1 = 1.85, h = y1 - y0;
  const marks = (late: boolean): THREE.Object3D => decal(b, w, h, (g, W, H, r) => {
    const u = W / w, y = (m: number): number => (y1 - m) * u;
    g.lineCap = 'round'; g.textBaseline = 'middle'; g.font = `${u * 0.03}px ${HAND}`;
    const line = (m: number, x0: number, x1: number, a: number): void => { g.strokeStyle = `rgba(52,46,44,${a})`; g.lineWidth = u * 0.0035; g.beginPath(); g.moveTo(x0 * u, y(m)); g.lineTo(x1 * u, y(m) + (r() - 0.5) * u * 0.006); g.stroke(); };
    g.fillStyle = 'rgba(52,46,44,0.75)'; g.fillText('Juna', 0.04 * u, y(1.09));
    let same = 0;
    for (const [year, m] of MESSLATTE) {
      const dead = Number(year) > 79;
      // Nach 1979 liegt Strich auf Strich, nur die Jahreszahlen rücken weiter
      line(m, 0.02, 0.11, dead ? 0.5 : 0.75);
      if (dead) same++;
      g.fillStyle = `rgba(52,46,44,${dead ? 0.6 : 0.75})`; g.fillText(`’${year}`, (0.125 + same * 0.06) * u, y(m) + (r() - 0.5) * u * 0.006);
    }
    if (late) { line(1.74, 0.02, 0.16, 0.95); g.fillStyle = 'rgba(40,30,28,0.95)'; g.fillText(et('secret.today'), 0.175 * u, y(1.74)); }
  }, 640);
  const g = put(b.group, part('striche'), 0, (y0 + y1) / 2, 0.004);
  g.add(marks(b.p('late', false)));
});

// ---------------------------------------------------------------- Mausetür

registerProp('egg_mausetuer', (b) => {
  // Eine Tür für jemanden, der elf Zentimeter groß ist. Darunter brennt Licht.
  b.group.scale.setScalar(1.35);
  const wood = b.m({ color: 'petrol' }), frame = b.m('wood'), ink = b.m({ color: 'ink' });
  put(b.group, rbox(0.07, 0.1, 0.006, frame, 0), 0, 0.05, 0.003);
  put(b.group, rbox(0.052, 0.082, 0.004, wood, 0), 0, 0.048, 0.007);
  for (const y of [0.03, 0.065]) put(b.group, rbox(0.036, 0.022, 0.002, frame, 0), 0, y, 0.0095);
  put(b.group, ball(0.0028, b.m({ color: 'sun' }), 6), 0.02, 0.047, 0.011);
  put(b.group, rbox(0.052, 0.005, 0.003, ink, 0), 0, 0.0035, 0.008);
  const an = put(b.group, part('licht'), 0, 0.0035, 0.0098);
  put(an, rbox(0.05, 0.004, 0.001, b.glow('sun', 2), 0));
  // Dieselbe Lampe wie über den großen Türen
  put(b.group, rbox(0.03, 0.01, 0.005, ink, 0), 0, 0.108, 0.003);
  const rot = put(b.group, part('aufnahme'), 0, 0.108, 0.006);
  put(rot, rbox(0.024, 0.006, 0.001, b.glow('danger', 2), 0));
  rot.visible = false;
  b.api('setLight', ((on: boolean) => { an.visible = on; }) as never);
  b.api('setRecording', ((on: boolean) => { rot.visible = on; }) as never);
});

// ---------------------------------------------------------------- Tapetenauge

registerProp('egg_tapetenauge', (b) => {
  // Ein Fehler im Tapetendruck. Lider aus Papier, dahinter etwas Feuchtes.
  const g = put(b.group, part('auge'), 0, 0, 0.003);
  const paper = b.m({ color: 'cream' }), line = b.m({ color: 'brown' });
  const white = put(g, ball(0.03, b.m({ color: 'white', roughness: 0.2 } as never), 16), 0, 0, 0.0005); white.scale.set(1.25, 0.72, 0.18);
  const iris = put(g, part('iris'), 0, 0, 0.0055);
  put(iris, cyl(0.013, 0.013, 0.001, b.m({ color: 'brown', roughness: 0.2 } as never), 16), 0, 0, 0, Math.PI / 2);
  put(iris, cyl(0.006, 0.006, 0.0014, b.m({ color: 'black', roughness: 0.1 } as never), 12), 0, 0, 0.0002, Math.PI / 2);
  // Lider: zwei Hälften, die sich über das Auge schieben
  const lids = [1, -1].map((s) => {
    const l = put(g, part('lid'), 0, 0, 0.0075);
    const m = put(l, ball(0.032, paper, 16)); m.scale.set(1.3, 0.4, 0.12); m.position.y = s * 0.012;
    put(l, rbox(0.066, 0.0022, 0.002, line, 0), 0, s * 0.0005, 0.0035);
    return l;
  });
  let goal = 0, open = 0;
  const set = (): void => {
    lids.forEach((l, k) => { l.position.y = (k ? -1 : 1) * open * 0.021; l.scale.y = 1 - open * 0.7; });
    white.visible = iris.visible = open > 0.02;
  };
  set();
  b.onUpdate((dt) => {
    if (open === goal) return;
    // Zu geht es schneller als auf
    open = goal > open ? Math.min(goal, open + dt * 1.2) : Math.max(goal, open - dt * 7);
    set();
  });
  b.api('setOpen', ((v: number) => { goal = v; }) as never);
  b.api('look', ((x: number, y: number) => { iris.position.x = THREE.MathUtils.clamp(x, -1, 1) * 0.013; iris.position.y = THREE.MathUtils.clamp(y, -1, 1) * 0.005; }) as never);
});

// ---------------------------------------------------------------- Leuchtsterne und Leuchtschrift

/** Sterne an der Decke: ein Kreis, ein Lächeln und zwei Augen. Die Augen gehen zuletzt aus, nämlich nie. */
export const STERNE: [number, number][] = [
  ...Array.from({ length: 10 }, (_, i): [number, number] => [Math.cos((i / 10) * Math.PI * 2) * 0.8, Math.sin((i / 10) * Math.PI * 2) * 0.8]),
  [-0.34, 0.28], [-0.14, 0.42], [0.1, 0.42], [0.32, 0.28], [-0.24, -0.2], [0.24, -0.2],
];

registerProp('egg_sterne', (b) => {
  const w = b.p('w', 1.5);
  const g = put(b.group, part('sterne'), 0, 0, 0, Math.PI / 2);
  let left = STERNE.length;
  const glow = nachleuchten(b, g, w, w, (c, W, H) => {
    c.clearRect(0, 0, W, H);
    STERNE.forEach(([x, y], i) => {
      if (i < STERNE.length - left) return;
      const cx = W / 2 + x * W * 0.46, cy = H / 2 + y * H * 0.46, s = W * 0.024;
      const halo = c.createRadialGradient(cx, cy, 0, cx, cy, s * 2.4); halo.addColorStop(0, 'rgba(170,230,150,0.35)'); halo.addColorStop(1, 'rgba(170,230,150,0)');
      c.fillStyle = halo; c.fillRect(cx - s * 3, cy - s * 3, s * 6, s * 6);
      c.fillStyle = '#b9e8a0'; c.beginPath();
      for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2 + i, q = k % 2 ? s * 0.45 : s; c.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); }
      c.fill();
    });
  });
  b.api('setGlow', ((v: number) => glow.level(v * 0.8)) as never);
  b.api('setLeft', ((n: number) => { if (n === left) return; left = n; glow.repaint(); }) as never);
});

registerProp('egg_leuchtschrift', (b) => {
  const w = b.p('w', 0.9), text = b.p('text', '');
  const glow = nachleuchten(b, b.group, w, w * 0.4, (c, W, H) => {
    c.clearRect(0, 0, W, H); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#b9e8a0';
    const lines = text.split('\n');
    let s = (H * 0.7) / lines.length;
    c.font = `${s}px ${HAND}`;
    const widest = Math.max(...lines.map((l) => c.measureText(l).width));
    if (widest > W * 0.9) { s *= (W * 0.9) / widest; c.font = `${s}px ${HAND}`; }
    lines.forEach((l, i) => { c.save(); c.translate(W / 2, H / 2 + (i - (lines.length - 1) / 2) * s * 1.2); c.rotate(i % 2 ? 0.02 : -0.03); c.fillText(l, 0, 0); c.restore(); });
  });
  b.api('setGlow', ((v: number) => glow.level(v * 0.6)) as never);
});

// ---------------------------------------------------------------- Der Kleine und die Ritzerei

registerProp('egg_kleiner', (b) => {
  // Ein Rohling, elf Zentimeter hoch. params.paar: zu zweit, einander zugewandt.
  const skin = b.m({ color: 'paper', grime: 0.3 }), coat = b.m({ color: 'black', roughness: 0.9 } as never);
  const one = (x: number, ry: number, s: number): void => {
    const g = put(b.group, new THREE.Group(), x, 0, 0, 0, ry); g.scale.setScalar(s);
    for (const k of [-1, 1]) { put(g, cyl(0.006, 0.005, 0.045, coat, 6), k * 0.008, 0.0225, 0); put(g, capsule(0.0045, 0.03, coat), k * 0.02, 0.062, 0, 0, 0, k * 0.12); put(g, ball(0.005, skin, 6), k * 0.023, 0.04, 0); }
    put(g, capsule(0.014, 0.024, coat), 0, 0.064, 0).scale.z = 0.7;
    put(g, ball(0.0125, skin, 10), 0, 0.1, 0).scale.y = 1.25;
  };
  if (b.p('paar', false)) { one(-0.03, 1.2, 1); one(0.03, -1.2, 0.92); } else one(0, 0, 1);
});

registerProp('egg_ritz', (b) => {
  // Mit dem Schlüssel in den Beton geritzt
  put(b.group, decal(b, 0.5, 0.16, (g, W, H, r) => {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${H * 0.52}px ${HAND}`;
    for (let i = 0; i < 4; i++) { g.strokeStyle = i ? `rgba(14,10,8,${0.75 + r() * 0.2})` : 'rgba(214,206,188,0.5)'; g.lineWidth = H * 0.04; g.strokeText(et('secret.tb'), W / 2 + (r() - 0.5) * 4, H / 2 + (r() - 0.5) * 4); }
  }), 0, 0, 0.004);
});
