/**
 * Gemalte Filme fürs Finale, statt Video Bild für Bild auf eine Leinwand gezeichnet, weil der Spieler selbst darin vorkommt:
 * „Die Wand“ (erst das eigene Band, dann alle 417 Monitore) und das kurze Nachspiel nach dem Abspann.
 * Die Bilder des Spielers kommen aus dem Arbeitsspeicher und bleiben dort. Zeitpunkte sind auf die Musik komponiert
 * (film_wand, film_wand_still, film_nachspiel in tools/sound/musik.py).
 */
export type EndingKey = 'a' | 'b' | 'c' | 'd';
export interface WallScene {
  ending: EndingKey;
  /** Kein Schrecken am Schluss: Ende C, oder Ende A mit der Einladung in der Tasche. */
  soft: boolean;
  percent: number;
  /** Bilder des Spielers mit Beschriftung, in zeitlicher Folge. Leer ohne Kamera. */
  shots: readonly { canvas: HTMLCanvasElement; label: string }[];
  noPicture: string;
}

export const COLS = 28, ROWS = 15;
/** Der eigene Monitor und rechts daneben der nächste Gast. */
export const OWN = 7 * COLS + 13, NEXT = OWN + 1;
/** Zwei Plätze sind noch nicht vergeben, zusammen mit 0418 bleiben 417 Monitore. */
const EMPTY = new Set([NEXT, 14 * COLS + 2, 14 * COLS + 25]);
/** Zeitpunkte in Sekunden. */
export const CUT = { on: 1, tape: 1.4, back: 9.5, turn: 19.5, next: 24.6, black: 26 } as const;

const W = 1280, H = 544, CELL = 1.25;
const FACES = 32, FACE_COLS = 8;
const clamp = (v: number): number => Math.min(1, Math.max(0, v));
const smooth = (v: number): number => { const x = clamp(v); return x * x * (3 - 2 * x); };
/** Feste Zufallszahl 0..1 je Platz. */
const dice = (i: number, salt: number): number => { const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453; return x - Math.floor(x); };

const place = (i: number): { x: number; y: number } => ({ x: ((i % COLS) + 0.5) * CELL, y: Math.floor(i / COLS) + 0.5 });
const HOME = place(OWN);
const FAR = Math.hypot(COLS * CELL * 0.5, ROWS * 0.5);
/** Abstand zum eigenen Monitor, 0..1. */
const away = (i: number): number => { const p = place(i); return clamp(Math.hypot(p.x - HOME.x, p.y - HOME.y) / FAR); };

/** Am Schluss rückt die Kamera noch einmal an den eigenen Monitor: 0 = ganze Wand, 1 = nah. */
export function push(t: number, ending: EndingKey): number {
  if (ending === 'a') return smooth((t - 22) / 3);
  if (ending === 'b') return clamp((t - 23) / 3) ** 2;
  return 0;
}
/** Sichtbare Höhe der Wand in Monitoren. */
export function viewHeight(t: number, ending: EndingKey): number {
  const back = smooth((t - CUT.back) / (CUT.turn - CUT.back));
  let h = 0.66 * Math.pow(15.8 / 0.66, back);
  if (ending === 'd') h *= Math.pow(3.4, smooth((t - CUT.turn) / 7));
  return h * Math.pow(0.17, push(t, ending));
}

export type Shown = 'off' | 'face' | 'own' | 'light' | 'snow';
/** Was ein Monitor zur Zeit t zeigt; `age` = Sekunden seit dem letzten Wechsel. */
export function shown(i: number, t: number, s: Pick<WallScene, 'ending' | 'soft'>): { what: Shown; age: number } {
  if (t >= CUT.black && !s.soft) return { what: 'off', age: t - CUT.black };
  if (i === NEXT && s.ending === 'a' && !s.soft && t >= CUT.next) return { what: 'snow', age: t - CUT.next };
  if (EMPTY.has(i)) return { what: 'off', age: t };
  const d = away(i), own = i === OWN;
  const on = own ? CUT.on : CUT.back + 0.6 + d * 7 + dice(i, 1) * 1.2;
  if (t < on) return { what: 'off', age: 9 };
  const turn = (from: number, span: number): number => from + (span * (s.ending === 'a' ? 1 - d : d)) + dice(i, 2) * 0.5;
  if (s.ending === 'a') {
    const off = own ? (s.soft ? 25.4 : 99) : turn(CUT.turn, 4.3);
    if (t >= off) return { what: 'off', age: t - off };
  }
  if (s.ending === 'b' && !own && t >= turn(CUT.turn, 3)) return { what: 'own', age: t - turn(CUT.turn, 3) };
  if (s.ending === 'c' && t >= turn(CUT.turn, 4)) return { what: 'light', age: t - turn(CUT.turn, 4) };
  return { what: own ? 'own' : 'face', age: t - on };
}

const make = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')!];
};
/** Dasselbe Bild in drei Größen, sonst flimmert es verkleinert. */
type Sizes = readonly HTMLCanvasElement[];
const sizes = (src: HTMLCanvasElement): Sizes => {
  const out = [src];
  for (let i = 0; i < 2; i++) {
    const from = out[i]!;
    const [c, g] = make(Math.ceil(from.width / 3), Math.ceil(from.height / 3));
    g.imageSmoothingQuality = 'high';
    g.drawImage(from, 0, 0, c.width, c.height);
    out.push(c);
  }
  return out;
};
const pick = (s: Sizes, px: number): HTMLCanvasElement => (px > s[1]!.width ? s[0]! : px > s[2]!.width ? s[1]! : s[2]!);

/** Bildfläche im Gehäuse, in Anteilen einer Zelle. */
const SCREEN = { x: 0.1, y: 0.07, w: 0.8, h: 0.75 };

function housing(): Sizes {
  const [c, g] = make(540, 432);
  g.fillStyle = '#050403'; g.fillRect(0, 0, 540, 432);
  const body = g.createLinearGradient(0, 0, 0, 432);
  body.addColorStop(0, '#3a2f25'); body.addColorStop(0.5, '#241d17'); body.addColorStop(1, '#14100d');
  g.fillStyle = body; g.beginPath(); g.roundRect(8, 6, 524, 418, 18); g.fill();
  g.fillStyle = '#0a0908'; g.beginPath(); g.roundRect(SCREEN.x * 540 - 14, SCREEN.y * 432 - 12, SCREEN.w * 540 + 28, SCREEN.h * 432 + 24, 40); g.fill();
  g.fillStyle = '#0c0e0d'; g.beginPath(); g.roundRect(SCREEN.x * 540, SCREEN.y * 432, SCREEN.w * 540, SCREEN.h * 432, 30); g.fill();
  return sizes(c);
}
/** Glas über dem Bild: dunkle Ränder, Bildzeilen, Lichtreflex. */
function glass(): Sizes {
  const w = 432, h = 324;
  const [c, g] = make(w, h);
  g.fillStyle = 'rgba(0,0,0,.2)';
  for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1.6);
  const v = g.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.86);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.72)');
  g.fillStyle = v; g.fillRect(0, 0, w, h);
  const r = g.createLinearGradient(0, 0, w * 0.6, h);
  r.addColorStop(0, 'rgba(255,240,215,.13)'); r.addColorStop(0.35, 'rgba(255,240,215,0)');
  g.fillStyle = r; g.fillRect(0, 0, w, h);
  return sizes(c);
}
function snow(): HTMLCanvasElement {
  const [c, g] = make(144, 108);
  const img = g.createImageData(144, 108);
  for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 190; img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v * 0.95; img.data[i + 3] = 255; }
  g.putImageData(img, 0, 0);
  return c;
}
/** Umriss statt Bild, wenn es keine Kamera gab. */
function outline(text: string): HTMLCanvasElement {
  const [c, g] = make(320, 240);
  g.fillStyle = '#4b5048'; g.fillRect(0, 0, 320, 240);
  g.fillStyle = '#0d0d0c';
  g.beginPath(); g.ellipse(160, 100, 44, 58, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(160, 246, 104, 86, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#e9d9b0'; g.font = "26px 'VT323', monospace"; g.textAlign = 'center';
  g.fillText(text, 160, 214);
  return c;
}

export interface Painter { canvas: HTMLCanvasElement; draw(t: number): void }

function painter(s: WallScene, scene: (t: number, tv: (i: number, x: number, y: number, h: number, what: Shown, age: number, lean?: number, label?: string) => void, g: CanvasRenderingContext2D) => void): Painter {
  const [canvas, g] = make(W, H);
  const box = housing(), pane = glass(), noise = [snow(), snow(), snow()];
  const own = (s.shots.length ? s.shots.map((x) => x.canvas) : [outline(s.noPicture)]).map(sizes);
  const faces: Sizes[] = [];
  const atlas = new Image();
  atlas.onload = () => {
    const w = atlas.naturalWidth / FACE_COLS, h = atlas.naturalHeight / (FACES / FACE_COLS);
    for (let i = 0; i < FACES; i++) {
      const [c, f] = make(192, 144);
      // Passbild auf 4:3 beschneiden, Ränder der Nachbarn weg.
      const cw = w * 0.92, ch = cw * 0.75;
      f.drawImage(atlas, (i % FACE_COLS) * w + w * 0.04, Math.floor(i / FACE_COLS) * h + Math.max(0, (h - ch) * 0.3), cw, ch, 0, 0, 192, 144);
      faces.push(sizes(c));
    }
  };
  atlas.src = `${import.meta.env.BASE_URL}bilder/gaeste_wand.webp`;

  let now = 0;
  /** Welches eigene Bild gerade läuft: erst alle der Reihe nach, danach das letzte. */
  const ownAt = (t: number): number => Math.min(own.length - 1, Math.max(0, Math.floor(((t - CUT.tape) / (CUT.back - CUT.tape)) * own.length)));

  const tv = (i: number, cx: number, cy: number, h: number, what: Shown, age: number, lean = 0, label = ''): void => {
    const w = h * CELL, x = cx - w / 2, y = cy - h / 2;
    if (x > W || y > H || x + w < 0 || y + h < 0) return;
    g.drawImage(pick(box, w), x, y, w, h);
    const sx = x + SCREEN.x * w, sy = y + SCREEN.y * h, sw = SCREEN.w * w, sh = SCREEN.h * h;
    if (what === 'off') {
      // Nachleuchten: Das Bild fällt zu einem Strich zusammen.
      if (age < 0.3) { g.fillStyle = `rgba(255,246,225,${1 - age / 0.3})`; g.fillRect(sx + (sw * age) / 0.6, sy + sh / 2 - 1, sw * (1 - age / 0.3), Math.max(1, sh * 0.02)); }
      return;
    }
    g.save();
    if (h > 60) { g.beginPath(); g.roundRect(sx, sy, sw, sh, sw * 0.07); g.clip(); }
    const flash = noise[Math.floor(now * 24 + i) % 3]!;
    if (age < 0.12) {
      g.fillStyle = '#fff3d8'; g.fillRect(sx, sy + sh * (0.5 - age * 3), sw, Math.max(1, sh * age * 6));
    } else if (what === 'snow' || age < 0.3) g.drawImage(flash, sx, sy, sw, sh);
    else if (what === 'light') {
      const k = smooth((age - 0.3) / 1.5);
      const l = g.createLinearGradient(sx, sy, sx, sy + sh);
      l.addColorStop(0, '#ffe9b8'); l.addColorStop(1, '#f0a75a');
      g.fillStyle = l; g.globalAlpha = 0.35 + 0.65 * k; g.fillRect(sx, sy, sw, sh); g.globalAlpha = 1;
    } else {
      const pic = what === 'own' ? own[i === OWN ? ownAt(now) : own.length - 1]! : faces[Math.floor(dice(i, 3) * FACES)];
      if (pic) {
        // Leicht versetzt atmen; beim Vorbeugen kommen alle Gesichter zugleich näher.
        const z = 1.04 + 0.015 * Math.sin(now * 0.9 + dice(i, 4) * 6) + lean * (0.42 + dice(i, 7) * 0.2);
        const dw = sw * z, dh = sh * z, dx = sx - (dw - sw) / 2, dy = sy - (dh - sh) * 0.42;
        if (h <= 60 && z > 1) { // ohne Maske: Ausschnitt statt Überstand
          const src = pick(pic, dw), cw = src.width / z, chh = src.height / z;
          g.drawImage(src, (src.width - cw) / 2, (src.height - chh) * 0.42, cw, chh, sx, sy, sw, sh);
        } else g.drawImage(pick(pic, dw), dx, dy, dw, dh);
      } else g.drawImage(flash, sx, sy, sw, sh);
      // Farbstich und Helligkeit je Röhre
      const f = dice(i, 5);
      g.fillStyle = what === 'own' ? 'rgba(255,190,120,.06)' : f < 0.4 ? 'rgba(30,60,55,.34)' : f < 0.75 ? 'rgba(70,45,20,.3)' : 'rgba(10,10,20,.42)';
      g.fillRect(sx, sy, sw, sh);
      const roll = (now * (0.12 + f * 0.1) + f) % 1.4;
      g.fillStyle = 'rgba(255,245,220,.05)'; g.fillRect(sx, sy + sh * roll - sh * 0.1, sw, Math.min(sh * 0.2, Math.max(0, sh * (1.1 - roll))));
      if (dice(Math.floor(now * 12) + i, 6) > 0.985) g.drawImage(flash, sx, sy + sh * 0.6, sw, sh * 0.12);
    }
    g.drawImage(pick(pane, sw), sx, sy, sw, sh);
    g.restore();
    if (label && h > 70) {
      g.fillStyle = what === 'snow' ? '#ff6a4a' : '#e9b45e'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `${Math.round(h * 0.085)}px 'VT323', 'Courier New', monospace`;
      g.fillText(label, cx, y + h * 0.915);
    }
  };
  return {
    canvas,
    draw(t) {
      now = t;
      g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      g.imageSmoothingQuality = 'medium';
      scene(t, tv, g);
    },
  };
}

const number = (i: number): string => String(((i * 131) % 416) + 1).padStart(4, '0');

/** Das Finale: dein Band, dann die ganze Wand. */
export function wall(s: WallScene): Painter {
  let more: HTMLCanvasElement | null = null;
  return painter(s, (t, tv, g) => {
    const canvas = g.canvas;
    if (t < CUT.on || (t >= CUT.black && !s.soft)) return;
    const view = viewHeight(t, s.ending), unit = H / view;
    // Die Kamera steht erst vor dem eigenen Monitor und rückt beim Zurückfahren in die Mitte der Wand.
    const k = smooth((t - CUT.back) / (CUT.turn - CUT.back));
    const near = push(t, s.ending), aim = HOME.x + (s.ending === 'a' && !s.soft ? CELL / 2 : 0);
    const wide = { x: HOME.x + (COLS * CELL * 0.5 - HOME.x) * k, y: HOME.y - 0.055 * (1 - k) + (ROWS * 0.5 - HOME.y) * k };
    const cam = { x: wide.x + (aim - wide.x) * near, y: wide.y + (HOME.y - wide.y) * near };
    const lean = s.ending === 'b' ? smooth((t - 23.4) / 2.4) : 0;
    const counted = Math.round(s.percent * smooth((t - CUT.tape) / (CUT.back - CUT.tape - 0.6)));
    const mine = s.ending === 'b' && t > CUT.back - 1 ? 100 : counted;
    if (s.ending === 'd' && t > CUT.turn) {
      // Es sind nicht nur 417: dieselbe Wand als Bild, einmal gemalt und ringsum wiederholt.
      if (!more) {
        const u = H / ROWS;
        for (let i = 0; i < COLS * ROWS; i++) { const p = place(i); tv(i + 991, p.x * u, p.y * u, u, 'face', 5); }
        const [c, m] = make(Math.round(COLS * CELL * u), H);
        m.drawImage(canvas, 0, 0);
        more = c;
        g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      }
      const w = COLS * CELL * unit, h = ROWS * unit, x0 = W / 2 - cam.x * unit, y0 = H / 2 - cam.y * unit;
      for (const ox of [-2, -1, 0, 1, 2]) for (const oy of [-2, -1, 0, 1, 2]) if (ox || oy) g.drawImage(more, x0 + ox * w, y0 + oy * h, w, h);
    }
    for (let i = 0; i < COLS * ROWS; i++) {
      const p = place(i), st = shown(i, t, s);
      tv(i, W / 2 + (p.x - cam.x) * unit, H / 2 + (p.y - cam.y) * unit, unit, st.what, st.age, i === OWN && near === 0 ? 0 : lean,
        i === OWN ? `0417 · ${mine} %` : i === NEXT ? (st.what === 'snow' ? '0418 · 0 %' : '0418') : number(i));
    }
    // Beschriftung im Bild wie bei einer Heimkamera
    if (t > CUT.tape && t < CUT.back + 0.6 && s.shots.length) {
      const a = Math.floor(((t - CUT.tape) / (CUT.back - CUT.tape)) * s.shots.length);
      const shot = s.shots[Math.min(s.shots.length - 1, a)]!;
      g.fillStyle = '#f3e6c4'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = "28px 'VT323', 'Courier New', monospace";
      g.fillText(shot.label, W / 2 - unit * CELL * 0.35, H / 2 + unit * 0.27);
    }
    if (s.ending === 'c') {
      const glow = smooth((t - CUT.turn) / 6);
      const l = g.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, W * 0.6);
      l.addColorStop(0, `rgba(255,226,170,${0.55 * glow})`); l.addColorStop(1, `rgba(255,190,110,${0.18 * glow})`);
      g.fillStyle = l; g.fillRect(0, 0, W, H);
    }
    if (s.soft) { g.fillStyle = `rgba(0,0,0,${smooth((t - CUT.black + 0.6) / 1.4)})`; g.fillRect(0, 0, W, H); }
  });
}

/** Nach dem Abspann: ein einziger Monitor geht noch einmal an. */
export function epilogue(s: WallScene): Painter {
  return painter(s, (t, tv, g) => {
    if (t < 1.2 || t > 12.8) return;
    const h = (H / 2.6) * (1 + 0.05 * t), next = s.ending === 'a';
    const tick = s.ending === 'd' && t > 9 ? 1 : 0;
    const what: Shown = s.soft ? 'light' : next ? 'snow' : 'own';
    const label = next ? (s.soft ? '0418' : '0418 · 0 %') : s.ending === 'c' ? '0417' : `0417 · ${s.ending === 'b' ? 100 : Math.min(100, Math.round(s.percent) + tick)} %`;
    // Ende B: Das Bild kommt am Schluss ganz nah heran.
    tv(OWN, W / 2, H / 2, h, what, t - 1.2, s.ending === 'b' ? smooth((t - 7.5) / 4.5) * 1.6 : 0, label);
    const fade = s.soft ? smooth((t - 9) / 3.4) : 0;
    if (fade) { g.fillStyle = `rgba(0,0,0,${fade})`; g.fillRect(0, 0, W, H); }
  });
}
