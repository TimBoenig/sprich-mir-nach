/** Gemalte Bilder: Fotos und Landschaften von 1979, zur Laufzeit gezeichnet. */

type G = CanvasRenderingContext2D;
const PI2 = Math.PI * 2;

function rng(seed: number): () => number {
  let s = (Math.abs(Math.round(seed)) * 7919 + 101) % 2147483646 + 1;
  for (let i = 0; i < 4; i++) s = (s * 16807) % 2147483647;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
const pick = <T>(r: () => number, l: readonly T[]): T => l[Math.floor(r() * l.length)];

const HAIR = ['#2b1a10', '#4a2c16', '#7a4a20', '#a8752f', '#1b1512', '#8c857a'];
const SKIN = ['#d9a883', '#e2b592', '#c98f68', '#dcae8e'];
const CLOTH = ['#a8472a', '#2f6f74', '#c9902f', '#5a4636', '#7d8a4e', '#8c5b7a'];
const BACK = ['#7f96a0', '#8f8a62', '#a07c58', '#6d8580'];

/** Mit etwas Spitzem ausgekratzt: Striche um (cx, cy), fw und fh sind die halbe Breite und Höhe des Gesichts. */
export function kratzer(g: G, cx: number, cy: number, fw: number, fh: number, r: () => number = rng(cx + cy)): void {
  for (let i = 0; i < 70; i++) { const a = (r() - 0.5) * 0.9 + (r() > 0.5 ? 0.7 : -0.7), l = fh * (0.4 + r() * 0.9), px = cx + (r() - 0.5) * fw * 1.5, py = cy + (r() - 0.5) * fh * 1.1; g.strokeStyle = r() > 0.35 ? `rgba(236,226,200,${0.5 + r() * 0.5})` : 'rgba(30,18,12,0.7)'; g.lineWidth = Math.max(0.7, fw * 0.03 * (0.4 + r())); g.beginPath(); g.moveTo(px - Math.cos(a) * l / 2, py - Math.sin(a) * l / 2); g.lineTo(px + Math.cos(a) * l / 2, py + Math.sin(a) * l / 2); g.stroke(); }
}

/**
 * Atelierfoto einer Person: weiches Licht von links, leicht vergilbt.
 * mode 'leer': das Gesicht ist glatt verwischt. 'zerkratzt': mit etwas Spitzem ausgekratzt.
 */
export function bildnis(g: G, x: number, y: number, w: number, h: number, nr: number, mode: 'heil' | 'leer' | 'zerkratzt' = 'heil', backdrop = true): void {
  const r = rng(nr), hair = pick(r, HAIR), skin = pick(r, SKIN), cloth = pick(r, CLOTH), back = pick(r, BACK), long = r() > 0.5, glasses = r() > 0.72, beard = !long && r() > 0.6, wide = 0.94 + r() * 0.14;
  g.save();
  g.translate(x, y);
  g.beginPath(); g.rect(0, 0, w, h); if (backdrop) g.clip();
  if (backdrop) {
    const b = g.createRadialGradient(w * 0.4, h * 0.35, 0, w * 0.5, h * 0.5, h * 0.9);
    b.addColorStop(0, back); b.addColorStop(1, '#2c2620');
    g.fillStyle = b; g.fillRect(0, 0, w, h);
  }
  const u = Math.min(w, h * 0.82), cx = w / 2 + (r() - 0.5) * u * 0.05, cy = h * 0.43, fw = u * 0.185 * wide, fh = u * 0.245;
  const ell = (px: number, py: number, a: number, b: number, c: string | CanvasGradient, rot = 0): void => { g.fillStyle = c; g.beginPath(); g.ellipse(px, py, a, b, rot, 0, PI2); g.fill(); };
  // Haare hinten, Schultern, Kragen, Hals
  if (long) ell(cx, cy + fh * 0.28, fw * 1.55, fh * 1.45, hair);
  const s = g.createLinearGradient(cx - u * 0.4, 0, cx + u * 0.45, 0);
  s.addColorStop(0, cloth); s.addColorStop(1, '#1d1612');
  g.fillStyle = s;
  g.beginPath(); g.moveTo(cx - u * 0.46, h * 1.02); g.bezierCurveTo(cx - u * 0.44, cy + fh * 1.75, cx - u * 0.2, cy + fh * 1.5, cx - fw * 0.5, cy + fh * 1.28); g.lineTo(cx + fw * 0.5, cy + fh * 1.28); g.bezierCurveTo(cx + u * 0.2, cy + fh * 1.5, cx + u * 0.44, cy + fh * 1.75, cx + u * 0.46, h * 1.02); g.fill();
  const neck = g.createLinearGradient(0, cy + fh * 0.7, 0, cy + fh * 1.5); neck.addColorStop(0, '#7c5239'); neck.addColorStop(1, skin);
  g.fillStyle = neck; g.beginPath(); g.moveTo(cx - fw * 0.52, cy + fh * 0.6); g.lineTo(cx + fw * 0.52, cy + fh * 0.6); g.lineTo(cx + fw * 0.6, cy + fh * 1.32); g.lineTo(cx, cy + fh * 1.72); g.lineTo(cx - fw * 0.6, cy + fh * 1.32); g.fill();
  g.fillStyle = r() > 0.5 ? '#e9dfc6' : cloth;
  for (const q of [-1, 1]) { g.beginPath(); g.moveTo(cx + q * fw * 0.5, cy + fh * 1.12); g.lineTo(cx + q * fw * 1.35, cy + fh * 1.62); g.lineTo(cx + q * fw * 0.62, cy + fh * 1.98); g.lineTo(cx + q * fw * 0.05, cy + fh * 1.6); g.fill(); }
  // Kopf mit Licht von links
  for (const q of [-1, 1]) ell(cx + q * fw * 1.0, cy + fh * 0.08, fw * 0.16, fh * 0.2, '#b47f5c');
  const f = g.createRadialGradient(cx - fw * 0.4, cy - fh * 0.25, fw * 0.1, cx, cy, fh * 1.25);
  f.addColorStop(0, '#f0cba8'); f.addColorStop(0.55, skin); f.addColorStop(1, '#6e452c');
  g.fillStyle = f; g.beginPath(); g.moveTo(cx - fw, cy - fh * 0.3); g.bezierCurveTo(cx - fw * 1.02, cy + fh * 0.5, cx - fw * 0.55, cy + fh * 0.98, cx, cy + fh); g.bezierCurveTo(cx + fw * 0.55, cy + fh * 0.98, cx + fw * 1.02, cy + fh * 0.5, cx + fw, cy - fh * 0.3); g.bezierCurveTo(cx + fw * 0.9, cy - fh * 1.15, cx - fw * 0.9, cy - fh * 1.15, cx - fw, cy - fh * 0.3); g.fill();
  if (mode === 'heil') {
    if (beard) { g.save(); g.globalAlpha = 0.85; g.fillStyle = hair; g.beginPath(); g.moveTo(cx - fw * 0.98, cy + fh * 0.05); g.bezierCurveTo(cx - fw * 0.95, cy + fh * 0.75, cx - fw * 0.5, cy + fh * 1.12, cx, cy + fh * 1.12); g.bezierCurveTo(cx + fw * 0.5, cy + fh * 1.12, cx + fw * 0.95, cy + fh * 0.75, cx + fw * 0.98, cy + fh * 0.05); g.bezierCurveTo(cx + fw * 0.6, cy + fh * 0.42, cx - fw * 0.6, cy + fh * 0.42, cx - fw * 0.98, cy + fh * 0.05); g.fill(); g.restore(); }
    for (const q of [-1, 1]) {
      const ex = cx + q * fw * 0.42, ey = cy - fh * 0.1;
      ell(ex, ey - fh * 0.02, fw * 0.27, fh * 0.13, 'rgba(90,52,32,0.35)');
      ell(ex, ey, fw * 0.18, fh * 0.062, '#efe6d8'); ell(ex, ey, fw * 0.085, fh * 0.062, '#2a1c14'); ell(ex - fw * 0.03, ey - fh * 0.02, fw * 0.025, fw * 0.025, '#fff');
      g.strokeStyle = '#3a2014'; g.lineWidth = fw * 0.05; g.beginPath(); g.ellipse(ex, ey + fh * 0.015, fw * 0.2, fh * 0.085, 0, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
      g.strokeStyle = hair; g.lineWidth = fw * 0.09; g.beginPath(); g.ellipse(ex, ey - fh * 0.08, fw * 0.27, fh * 0.12, 0, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
      ell(cx + q * fw * 0.55, cy + fh * 0.3, fw * 0.26, fh * 0.13, 'rgba(200,90,60,0.22)');
      if (glasses) { g.strokeStyle = '#2a1a10'; g.lineWidth = fw * 0.07; g.beginPath(); g.ellipse(ex, ey + fh * 0.03, fw * 0.34, fh * 0.2, 0, 0, PI2); g.stroke(); }
    }
    g.strokeStyle = 'rgba(95,52,30,0.6)'; g.lineWidth = fw * 0.06; g.beginPath(); g.moveTo(cx + fw * 0.06, cy - fh * 0.05); g.quadraticCurveTo(cx + fw * 0.2, cy + fh * 0.22, cx - fw * 0.02, cy + fh * 0.26); g.stroke();
    // Das Lächeln: etwas zu breit
    g.fillStyle = '#7a2f22'; g.beginPath(); g.moveTo(cx - fw * 0.5, cy + fh * 0.44); g.quadraticCurveTo(cx, cy + fh * 0.53, cx + fw * 0.5, cy + fh * 0.44); g.quadraticCurveTo(cx, cy + fh * 0.72, cx - fw * 0.5, cy + fh * 0.44); g.fill();
    g.fillStyle = '#f1e8d6'; g.beginPath(); g.moveTo(cx - fw * 0.42, cy + fh * 0.465); g.quadraticCurveTo(cx, cy + fh * 0.545, cx + fw * 0.42, cy + fh * 0.465); g.quadraticCurveTo(cx, cy + fh * 0.64, cx - fw * 0.42, cy + fh * 0.465); g.fill();
  } else {
    // Verwischt: nur noch Mulden, wo die Augen waren
    for (const q of [-1, 1]) { const e = g.createRadialGradient(cx + q * fw * 0.4, cy - fh * 0.08, 0, cx + q * fw * 0.4, cy - fh * 0.08, fw * 0.42); e.addColorStop(0, 'rgba(70,40,25,0.55)'); e.addColorStop(1, 'rgba(70,40,25,0)'); g.fillStyle = e; g.fillRect(cx - fw, cy - fh, fw * 2, fh * 2); }
  }
  // Haare vorn
  g.fillStyle = hair;
  g.beginPath(); g.moveTo(cx - fw * 1.12, cy + fh * (long ? 0.35 : -0.02)); g.bezierCurveTo(cx - fw * 1.4, cy - fh * 1.3, cx + fw * 1.4, cy - fh * 1.3, cx + fw * 1.12, cy + fh * (long ? 0.35 : -0.02)); g.bezierCurveTo(cx + fw * 0.98, cy - fh * 0.35, cx + fw * 0.7, cy - fh * 0.62, cx + fw * (0.1 + r() * 0.3), cy - fh * 0.62); g.bezierCurveTo(cx - fw * 0.4, cy - fh * 0.52, cx - fw * 0.92, cy - fh * 0.4, cx - fw * 1.12, cy + fh * (long ? 0.35 : -0.02)); g.fill();
  g.strokeStyle = 'rgba(255,225,180,0.14)'; g.lineWidth = Math.max(1, fw * 0.03);
  for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse(cx - fw * 0.15, cy - fh * 0.45, fw * (0.5 + i * 0.08), fh * (0.42 + i * 0.045), 0, Math.PI * 1.1, Math.PI * 1.6); g.stroke(); }
  if (mode === 'zerkratzt') kratzer(g, cx, cy, fw, fh, r);
  if (backdrop) {
    // Alter Abzug: Farben ausgeblichen, Korn, warmer Stich
    g.globalCompositeOperation = 'color'; g.fillStyle = 'rgba(150,112,72,0.5)'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 1400; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,240,210,0.09)' : 'rgba(20,10,5,0.12)'; g.fillRect(r() * w, r() * h, 1.5, 1.5); }
    g.fillStyle = 'rgba(214,160,80,0.1)'; g.fillRect(0, 0, w, h); const v = g.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, h * 0.8); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(20,10,5,0.55)'); g.fillStyle = v; g.fillRect(0, 0, w, h); }
  g.restore();
}

/** Ölbild: Sonnenaufgang über Hügeln. nr variiert Farben und Linien, `gestalt` stellt jemanden auf den Hügel. */
export function landschaft(g: G, W: number, H: number, nr: number, gestalt = false): void {
  const r = rng(nr), sky = g.createLinearGradient(0, 0, 0, H * 0.62);
  sky.addColorStop(0, pick(r, ['#5f8795', '#7e6a86', '#89997a'])); sky.addColorStop(0.65, '#e0a65c'); sky.addColorStop(1, '#f0cf8c');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  const sx = W * (0.3 + r() * 0.4), sy = H * 0.5;
  for (let i = 5; i >= 0; i--) { g.fillStyle = `rgba(250,${190 + i * 6},110,${i ? 0.1 : 0.95})`; g.beginPath(); g.arc(sx, sy, H * (0.1 + i * 0.055), 0, PI2); g.fill(); }
  const hills = ['#7f8f78', '#5f7a5c', '#4a5f3e', '#33432a'];
  hills.forEach((c, k) => { const y0 = H * (0.52 + k * 0.11), p1 = r() * 6, p2 = r() * 6; g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += W / 40) g.lineTo(x, y0 + Math.sin((x / W) * 4 + p1) * H * 0.05 + Math.sin((x / W) * 9 + p2) * H * 0.018); g.lineTo(W, H); g.fill(); });
  for (let i = 0; i < 9; i++) { const x = r() * W, y = H * (0.68 + r() * 0.2), s = H * (0.05 + r() * 0.07); g.fillStyle = '#26331f'; g.beginPath(); g.moveTo(x - s * 0.4, y); g.lineTo(x, y - s * 1.7); g.lineTo(x + s * 0.4, y); g.fill(); }
  if (gestalt) { g.fillStyle = '#120d0a'; const x = W * 0.7, y = H * 0.8; g.fillRect(x - H * 0.02, y - H * 0.2, H * 0.04, H * 0.2); g.beginPath(); g.arc(x, y - H * 0.225, H * 0.022, 0, PI2); g.fill(); }
  // Pinselstriche
  for (let i = 0; i < 500; i++) { const x = r() * W, y = r() * H, l = W * (0.01 + r() * 0.03); g.strokeStyle = `rgba(${r() > 0.5 ? '255,235,190' : '30,20,10'},${r() * 0.1})`; g.lineWidth = 1 + r() * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + (r() - 0.5) * l * 0.4); g.stroke(); }
}
