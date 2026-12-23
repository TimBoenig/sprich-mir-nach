/**
 * Der Spielname als Leuchtschrift auf dem Studiodach, für den Abspann. Lauter Glühbirnen auf Blechbuchstaben,
 * jedes Wort für sich schaltbar. Keine echten Lichtquellen: Die Zahl der Lichter darf sich im Spiel nie ändern (docs/world.md).
 */
import * as THREE from 'three';

/** Vorderkante des Dachs und Mitte der Hausfront in Weltkoordinaten. */
const ROOF = { x: 6.4, y: 3.25, z: 5.3 };
const HEIGHT = 1.75;
const FRONT = 12.6;

export interface Sign {
  readonly group: THREE.Group;
  /** Helligkeit eines Worts, 0 aus bis 1 voll, darüber überstrahlt. */
  set(word: number, level: number): void;
  readonly words: number;
  dispose(): void;
}

function letter(ch: string): { tin: THREE.CanvasTexture; bulbs: THREE.CanvasTexture; aspect: number } {
  const h = 192, font = `900 ${h * 0.98}px "Arial Black", "Archivo Black", Impact, Arial, sans-serif`;
  const probe = document.createElement('canvas').getContext('2d')!;
  probe.font = font;
  const w = Math.ceil(probe.measureText(ch).width) + 24;
  const draw = (paint: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d')!;
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
    paint(g);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const base = h * 0.86;
  // Wo der Buchstabe massiv ist, sitzen Birnen im Raster.
  const mask = document.createElement('canvas');
  mask.width = w; mask.height = h;
  const m = mask.getContext('2d', { willReadFrequently: true })!;
  m.font = font; m.textAlign = 'center'; m.fillText(ch, w / 2, base);
  const px = m.getImageData(0, 0, w, h).data;
  const solid = (x: number, y: number): boolean => [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]].every(([a, b]) => (px[((Math.round(y + b) * w + Math.round(x + a)) * 4) + 3] ?? 0) > 120);
  const spots: [number, number][] = [];
  for (let y = 10; y < h - 8; y += 15) for (let x = 10 + ((w - 20) % 15) / 2; x < w - 8; x += 15) if (solid(x, y)) spots.push([x, y]);
  const tin = draw((g) => {
    g.strokeStyle = '#0c0807'; g.lineWidth = 12; g.strokeText(ch, w / 2, base);
    g.fillStyle = '#4a1812'; g.fillText(ch, w / 2, base);
    for (const [x, y] of spots) { g.fillStyle = '#1d0f0b'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.fillStyle = '#7d6a55'; g.beginPath(); g.arc(x, y, 3.4, 0, 7); g.fill(); }
  });
  const bulbs = draw((g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d2431a'; g.fillText(ch, w / 2, base);
    g.globalCompositeOperation = 'lighter';
    for (const [x, y] of spots) {
      const r = g.createRadialGradient(x, y, 0, x, y, 11);
      r.addColorStop(0, '#fff4cf'); r.addColorStop(0.35, '#ffc56a'); r.addColorStop(1, 'rgba(255,90,20,0)');
      g.fillStyle = r; g.fillRect(x - 11, y - 11, 22, 22);
    }
  });
  return { tin, bulbs, aspect: w / h };
}

function halo(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (let i = 0; i <= 10; i++) { const a = 0.6 * (0.5 + 0.5 * Math.cos((Math.PI * i) / 10)) ** 2.4; r.addColorStop(i / 10, `rgb(${Math.round(255 * a)},${Math.round(105 * a)},${Math.round(34 * a)})`); }
  g.fillStyle = '#000'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function createSign(text: string): Sign {
  const group = new THREE.Group();
  group.name = 'leuchtschrift';
  const trash: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T): T => { trash.push(x); return x; };
  const glow = keep(halo()), quad = keep(new THREE.PlaneGeometry(1, 1)), bar = keep(new THREE.BoxGeometry(1, 1, 1));
  const steel = keep(new THREE.MeshBasicMaterial({ color: 0x0b0807 }));
  const cache = new Map<string, ReturnType<typeof letter>>();
  const words = text.split(' ').map((word) => [...word].map((ch) => {
    let l = cache.get(ch);
    if (!l) { l = letter(ch); keep(l.tin); keep(l.bulbs); cache.set(ch, l); }
    return l;
  }));
  const gap = HEIGHT * 0.5;
  const raw = words.reduce((n, w) => n + w.reduce((s, l) => s + l.aspect * HEIGHT * 0.94, 0), 0) + gap * (words.length - 1);
  const k = Math.min(1, FRONT / raw), h = HEIGHT * k;
  let x = ROOF.x - (raw * k) / 2;
  const lit = words.map((w) => {
    const from = x, mats: { mat: THREE.MeshBasicMaterial; base: number }[] = [];
    for (const l of w) {
      const lw = l.aspect * h;
      const back = new THREE.Mesh(quad, keep(new THREE.MeshBasicMaterial({ map: l.tin, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, forceSinglePass: true })));
      back.scale.set(lw, h, 1); back.position.set(x + lw / 2, ROOF.y + 0.55 + h / 2, ROOF.z);
      const mat = keep(new THREE.MeshBasicMaterial({ map: l.bulbs, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
      const front = new THREE.Mesh(quad, mat);
      front.scale.copy(back.scale); front.position.copy(back.position); front.position.z += 0.02;
      group.add(back, front);
      mats.push({ mat, base: 1 });
      x += lw * 0.94;
    }
    const mid = (from + x) / 2, wide = x - from;
    // Schein um das Wort und auf dem Vordach
    const aura = keep(new THREE.MeshBasicMaterial({ map: glow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
    const a = new THREE.Mesh(quad, aura);
    a.scale.set(wide * 1.7, h * 3.4, 1); a.position.set(mid, ROOF.y + 0.55 + h / 2, ROOF.z - 0.06);
    group.add(a);
    mats.push({ mat: aura, base: 0.8 });
    x += gap * k;
    return mats;
  });
  // Gerüst: zwei Träger und Streben nach hinten
  const wide = raw * k;
  const beam = (px: number, py: number, pz: number, sx: number, sy: number, sz: number, rx = 0): void => {
    const b = new THREE.Mesh(bar, steel);
    b.position.set(px, py, pz); b.scale.set(sx, sy, sz); b.rotation.x = rx;
    group.add(b);
  };
  beam(ROOF.x, ROOF.y + 0.62, ROOF.z - 0.08, wide + 0.3, 0.07, 0.07);
  beam(ROOF.x, ROOF.y + 0.45 + h, ROOF.z - 0.08, wide + 0.3, 0.07, 0.07);
  for (let i = 0; i <= 8; i++) {
    const px = ROOF.x + (i / 8 - 0.5) * wide;
    beam(px, ROOF.y + (h + 0.5) / 2, ROOF.z - 0.1, 0.06, h + 0.6, 0.06);
    beam(px, ROOF.y + (h + 0.4) / 2, ROOF.z - 0.75, 0.05, h * 1.35, 0.05, 0.62);
  }
  const set = (word: number, level: number): void => {
    for (const m of lit[word] ?? []) { m.mat.color.setScalar(level * m.base); m.mat.visible = level > 0.004; }
  };
  words.forEach((_, i) => set(i, 0));
  return { group, set, words: words.length, dispose() { group.removeFromParent(); for (const t of trash) t.dispose(); } };
}
