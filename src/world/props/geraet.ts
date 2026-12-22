import * as THREE from 'three';
import { cyl, part, picture, put, rbox } from '../build/shapes';
import type { PropBuild } from './registry';

/**
 * Baukasten für Geräte, die man aus der Nähe sieht (docs/art.md, „Geräte“): lackiertes Blech mit Schrauben, schwarze Blenden,
 * Stahlringe, geriffelte Knöpfe, hinterleuchtete Skalen, Prägeband. Alles schaut nach +Z.
 */
export type P3 = [number, number, number];

export const lack = (b: PropBuild, color = 'petrol'): THREE.Material => b.m({ color, roughness: 0.7, grime: 1.2 } as never);
export const blende = (b: PropBuild): THREE.Material => b.m({ color: 'black', roughness: 0.45 } as never);
export const stahl = (b: PropBuild): THREE.Material => b.m({ color: 'clay', roughness: 0.3, metalness: 0.62, grime: 0.6 } as never);

export function ring(parent: THREE.Object3D, r: number, tube: number, mat: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, seg = r < 0.02 ? 16 : r < 0.06 ? 28 : 40): THREE.Mesh {
  return put(parent, new THREE.Mesh(new THREE.TorusGeometry(r, tube, tube < 0.004 ? 5 : 8, seg), mat), x, y, z, rx, ry);
}
export function schlauch(parent: THREE.Object3D, pts: P3[], r: number, mat: THREE.Material, seg = 28): THREE.Mesh {
  return put(parent, new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, 6), mat));
}
/** Drehkörper aus [Radius, Tiefe], Achse nach +Z. */
export function gedreht(parent: THREE.Object3D, profil: [number, number][], mat: THREE.Material, x = 0, y = 0, z = 0, seg = 28): THREE.Mesh {
  return put(parent, new THREE.Mesh(new THREE.LatheGeometry(profil.map(([r, h]) => new THREE.Vector2(r, h)), seg), mat), x, y, z, Math.PI / 2);
}
function ecke(path: THREE.Path, w: number, h: number, r: number): void {
  const a = w / 2, c = h / 2;
  path.moveTo(-a + r, -c); path.lineTo(a - r, -c); path.absarc(a - r, -c + r, r, -Math.PI / 2, 0, false);
  path.lineTo(a, c - r); path.absarc(a - r, c - r, r, 0, Math.PI / 2, false);
  path.lineTo(-a + r, c); path.absarc(-a + r, c - r, r, Math.PI / 2, Math.PI, false);
  path.lineTo(-a, -c + r); path.absarc(-a + r, -c + r, r, Math.PI, Math.PI * 1.5, false);
}
/** Form ausstanzen und mit schmaler Fase aufziehen. Rückseite bei z = 0. */
export function gestanzt(shape: THREE.Shape, tiefe: number, mat: THREE.Material, fase = 0.002, seg = 10): THREE.Mesh {
  return new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.0005, tiefe - fase), bevelEnabled: fase > 0, bevelSize: fase, bevelThickness: fase, bevelSegments: 1, curveSegments: seg }), mat);
}
export function tafel(w: number, h: number, r: number): THREE.Shape { const s = new THREE.Shape(); ecke(s, w, h, r); return s; }
/** Rahmen mit Ausschnitt `iw` mal `ih`, dessen Ecken `r` rund sind. */
export function rahmen(w: number, h: number, iw: number, ih: number, tiefe: number, mat: THREE.Material, r = 0.01, aussen = 0.004): THREE.Mesh {
  const s = tafel(w, h, aussen), loch = new THREE.Path();
  ecke(loch, iw, ih, r); s.holes.push(loch);
  return gestanzt(s, tiefe, mat, Math.min(0.002, tiefe * 0.3), Math.max(r, aussen) > 0.02 ? 6 : 3);
}
export function schrauben(b: PropBuild, parent: THREE.Object3D, w: number, h: number, z: number, r = 0.006, cx = 0, cy = 0): void {
  const m = stahl(b), dark = blende(b);
  for (const x of [-w / 2, w / 2]) for (const y of [-h / 2, h / 2]) {
    put(parent, cyl(r, r, 0.004, m, 8), cx + x, cy + y, z + 0.001, Math.PI / 2);
    put(parent, rbox(r * 1.5, r * 0.3, 0.001, dark, 0), cx + x, cy + y, z + 0.0033, 0, 0, x * 31 + y * 17);
  }
}
/** Drehknopf mit Riffelung, Kappe und Zeigerstrich (zeigt nach oben). */
export function knopf(b: PropBuild, parent: THREE.Object3D, r: number, x: number, y: number, z: number, o: { kappe?: string; dreh?: number; rippen?: number } = {}): THREE.Group {
  const g = put(parent, new THREE.Group(), x, y, z, 0, 0, o.dreh ?? 0), dark = blende(b), h = r * 0.95, n = o.rippen ?? 14;
  gedreht(g, [[r * 1.18, 0], [r * 1.18, h * 0.12], [r, h * 0.2], [r * 0.9, h * 0.92], [r * 0.82, h], [0, h]], dark, 0, 0, 0, r < 0.015 ? 12 : 20);
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; put(g, rbox(r * 0.13, r * 0.13, h * 0.7, dark, 0), Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95, h * 0.55, 0, 0, a); }
  put(g, cyl(r * 0.66, r * 0.66, 0.002, o.kappe ? lack(b, o.kappe) : stahl(b), r < 0.015 ? 12 : 20), 0, 0, h + 0.0005, Math.PI / 2);
  put(g, rbox(r * 0.12, r * 0.62, 0.002, b.m({ color: 'paper' }), 0), 0, r * 0.52, h + 0.0015);
  return g;
}
/** Fassung für ein Lämpchen. Gibt die Gruppe zurück, in die die Linse gehört. */
export function fassung(b: PropBuild, parent: THREE.Object3D, r: number, x: number, y: number, z: number): THREE.Group {
  ring(parent, r * 1.25, r * 0.3, stahl(b), x, y, z + r * 0.15, 0, 0, 14);
  put(parent, cyl(r * 1.2, r * 1.2, 0.003, blende(b), 12), x, y, z, Math.PI / 2);
  return put(parent, part('lampe'), x, y, z);
}
/** Prägeband: schmaler, leicht schiefer Kunststoffstreifen mit heller Schrift. */
export function band(b: PropBuild, parent: THREE.Object3D, text: string, w: number, x: number, y: number, z: number, bg = '#7a1f16', fg = '#f2e6cc', aspect = 8): THREE.Mesh {
  return put(parent, b.sign(text, { width: w, aspect, bg, fg }), x, y, z, 0, 0, Math.sin(x * 91 + y * 57) * 0.02);
}
/**
 * Hinterleuchtete Skala: gemaltes Bild, das von selbst schwach leuchtet, damit man es auch im Dunkeln lesen kann.
 * `hell` ist die Leuchtkraft (0 bis 1).
 */
export function skala(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, hell = 0.6, px = 256): THREE.Mesh {
  const m = picture(w, h, draw, px), old = m.material as THREE.MeshStandardMaterial, map = old.map ?? null;
  if (map) { m.material = new THREE.MeshBasicMaterial({ map, color: new THREE.Color(hell, hell, hell) }); old.dispose(); }
  return m;
}
/** Dasselbe als runde Scheibe mit Radius `r`. */
export function rundeSkala(r: number, draw: (g: CanvasRenderingContext2D, w: number) => void, hell = 0.6, px = 256): THREE.Mesh {
  const m = skala(r * 2, r * 2, draw, hell, px);
  m.geometry = new THREE.CircleGeometry(r, 48); m.userData.ownGeometry = true;
  return m;
}
/** Zeigerinstrument malen: warmes Papier, Bogen, Teilstriche, roter Bereich. Drehpunkt unten in der Mitte bei `py` (Anteil der Höhe). */
export function maleZeiger(g: CanvasRenderingContext2D, w: number, h: number, titel: string, py = 1.02, rad = 0.74, von = -50, bis = 50): void {
  const warm = g.createRadialGradient(w / 2, h * 0.9, 0, w / 2, h * 0.7, w * 0.7);
  warm.addColorStop(0, '#ffd98a'); warm.addColorStop(0.55, '#eab04e'); warm.addColorStop(1, '#8a4f18');
  g.fillStyle = warm; g.fillRect(0, 0, w, h);
  const cx = w / 2, cy = h * py, r = h * rad, at = (v: number): number => ((von + (bis - von) * v - 90) * Math.PI) / 180;
  g.strokeStyle = '#2a1a10'; g.lineWidth = h * 0.014; g.beginPath(); g.arc(cx, cy, r, at(0), at(0.72)); g.stroke();
  g.strokeStyle = '#b02a18'; g.lineWidth = h * 0.05; g.beginPath(); g.arc(cx, cy, r + h * 0.018, at(0.72), at(1)); g.stroke();
  const zahlen = ['20', '10', '7', '5', '3', '1', '0', '1', '2', '3'];
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${Math.round(h * 0.085)}px Helvetica, Arial, sans-serif`;
  zahlen.forEach((z, i) => {
    const v = i / 9, a = at(v), c = Math.cos(a), s = Math.sin(a);
    g.strokeStyle = g.fillStyle = v > 0.7 ? '#b02a18' : '#2a1a10'; g.lineWidth = h * 0.014;
    g.beginPath(); g.moveTo(cx + c * r, cy + s * r); g.lineTo(cx + c * (r + h * 0.08), cy + s * (r + h * 0.08)); g.stroke();
    g.fillText(z, cx + c * (r + h * 0.15), cy + s * (r + h * 0.15));
  });
  g.fillStyle = '#2a1a10'; g.font = `700 ${Math.round(h * 0.15)}px Helvetica, Arial, sans-serif`; g.fillText(titel, cx, h * 0.62);
}

/** Tonbandspule aus Aluminium, Achse nach +Z: drei Speichen mit Fenstern, brauner Bandwickel dahinter. `voll` 0 bis 1. */
export function spule(b: PropBuild, parent: THREE.Object3D, r: number, voll: number, z = 0): void {
  const alu = b.m({ color: 'white', roughness: 0.3, metalness: 0.35, grime: 0.6 } as never), tape = b.m({ color: 'brown', roughness: 0.35, grime: 0.3 } as never), dark = blende(b);
  const s = new THREE.Shape(); s.absarc(0, 0, r, 0, Math.PI * 2, false);
  for (let i = 0; i < 3; i++) {
    const m = (i / 3) * Math.PI * 2 + Math.PI / 2, a = m - 0.78, c = m + 0.78, ri = r * 0.36, ra = r * 0.84, p = new THREE.Path();
    p.absarc(0, 0, ra, a + 0.08, c - 0.08, false); p.absarc(0, 0, ri, c - 0.16, a + 0.16, true); p.closePath(); s.holes.push(p);
  }
  put(parent, gestanzt(s, 0.0025, alu, 0.0006, 12), 0, 0, z + 0.011);
  put(parent, cyl(r, r, 0.002, alu, 36), 0, 0, z, Math.PI / 2);
  put(parent, cyl(r * (0.42 + 0.5 * voll), r * (0.42 + 0.5 * voll), 0.009, tape, 36), 0, 0, z + 0.006, Math.PI / 2);
  gedreht(parent, [[r * 0.26, 0], [r * 0.26, 0.014], [r * 0.2, 0.018], [r * 0.1, 0.018], [r * 0.08, 0.026], [0, 0.028]], dark, 0, 0, z + 0.002, 20);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + Math.PI / 6; put(parent, rbox(r * 0.05, r * 0.16, 0.004, alu, 0), Math.cos(a) * r * 0.16, Math.sin(a) * r * 0.16, z + 0.021, 0, 0, a - Math.PI / 2); }
}
