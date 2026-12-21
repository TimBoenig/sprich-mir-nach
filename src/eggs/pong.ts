/**
 * Telespiel im Wartezimmer: ein Tennis-Spiel wie auf den Fernsehspielen von 1977, gegen Juna.
 * Der eigene Schläger folgt der Maus, dem Kopf (Webcam) oder der Tonhöhe beim Summen (Mikro).
 * Später im Spiel heißt der Gegner 0417 und macht dir jede Bewegung nach, nur etwas später.
 *
 * PongGame ist rein (ohne DOM) und wird in tests/eggs.test.ts geprüft; runPong() zeichnet es.
 */
import { et } from './lines';

export type PongFoe = 'juna' | 'echo';
export type PongCtrl = 'mouse' | 'head' | 'voice';

export const PONG = { w: 1, h: 0.75, paddle: 0.17, px: 0.05, win: 5 } as const;

export interface PongEvents { hit?(side: 'you' | 'foe'): void; wall?(): void; point?(side: 'you' | 'foe'): void }

export class PongGame {
  ball = { x: 0.5, y: 0.375, vx: 0, vy: 0 };
  you = PONG.h / 2;
  foe = PONG.h / 2;
  score = { you: 0, foe: 0 };
  /** Ball liegt, bis serve() gerufen wird. */
  waiting = true;
  rallies = 0;
  private trail: { t: number; y: number }[] = [];
  private t = 0;
  private serveTo: 1 | -1 = -1;

  constructor(readonly foeKind: PongFoe, private rnd: () => number = Math.random, readonly events: PongEvents = {}) {}

  get over(): 'you' | 'foe' | null {
    if (this.score.you >= PONG.win) return 'you';
    if (this.score.foe >= PONG.win) return 'foe';
    return null;
  }

  serve(): void {
    if (!this.waiting || this.over) return;
    this.waiting = false;
    this.rallies = 0;
    const a = (this.rnd() - 0.5) * 0.7;
    const sp = 0.55;
    this.ball = { x: 0.5, y: PONG.h / 2, vx: Math.cos(a) * sp * this.serveTo, vy: Math.sin(a) * sp };
  }

  /** target: gewünschte Höhe des eigenen Schlägers (0 oben … PONG.h unten). */
  step(dt: number, target: number): void {
    dt = Math.min(dt, 0.05);
    this.t += dt;
    const half = PONG.paddle / 2;
    const clampY = (y: number) => Math.max(half, Math.min(PONG.h - half, y));
    // Eigener Schläger: folgt dem Ziel schnell, aber nicht sprunghaft
    this.you = clampY(this.you + (clampY(target) - this.you) * Math.min(1, dt * 14));
    this.trail.push({ t: this.t, y: this.you });
    while (this.trail.length && this.trail[0].t < this.t - 0.6) this.trail.shift();
    // Gegner
    if (this.foeKind === 'echo') {
      // macht dich nach, 0,35 s später
      const old = this.trail.find((p) => p.t >= this.t - 0.35) ?? this.trail[0];
      this.foe = clampY(old ? old.y : this.foe);
    } else {
      const aim = this.ball.vx > 0 && !this.waiting ? this.ball.y + Math.sin(this.t * 1.7) * 0.05 : PONG.h / 2;
      const max = 0.42 + Math.min(0.25, this.rallies * 0.02);
      const d = aim - this.foe;
      this.foe = clampY(this.foe + Math.sign(d) * Math.min(Math.abs(d), max * dt));
    }
    if (this.waiting) { this.ball.x = 0.5; this.ball.y = PONG.h / 2; return; }

    const b = this.ball;
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.y < 0.01) { b.y = 0.01; b.vy = Math.abs(b.vy); this.events.wall?.(); }
    if (b.y > PONG.h - 0.01) { b.y = PONG.h - 0.01; b.vy = -Math.abs(b.vy); this.events.wall?.(); }
    const bounce = (paddleY: number, dir: 1 | -1, side: 'you' | 'foe') => {
      const off = (b.y - paddleY) / half; // -1..1
      const sp = Math.min(1.25, Math.hypot(b.vx, b.vy) * 1.06);
      const ang = off * 0.95;
      b.vx = Math.cos(ang) * sp * dir; b.vy = Math.sin(ang) * sp;
      this.rallies++;
      this.events.hit?.(side);
    };
    if (b.vx < 0 && b.x <= PONG.px + 0.012 && b.x > PONG.px - 0.03 && Math.abs(b.y - this.you) <= half + 0.012) { b.x = PONG.px + 0.012; bounce(this.you, 1, 'you'); }
    if (b.vx > 0 && b.x >= 1 - PONG.px - 0.012 && b.x < 1 - PONG.px + 0.03 && Math.abs(b.y - this.foe) <= half + 0.012) { b.x = 1 - PONG.px - 0.012; bounce(this.foe, -1, 'foe'); }
    if (b.x < -0.03) this.point('foe');
    else if (b.x > 1.03) this.point('you');
  }

  private point(side: 'you' | 'foe'): void {
    this.score[side]++;
    this.waiting = true;
    this.serveTo = side === 'you' ? 1 : -1;
    this.events.point?.(side);
  }
}

// ---------------------------------------------------------------- Darstellung

export interface PongHost {
  /** Gewünschte Steuerung beim Start. */
  ctrl: PongCtrl;
  foe: PongFoe;
  /** Sensoren, jeden Frame gelesen. */
  head(): { ok: boolean; pitch: number };
  voice(): number | null;
  beep(freq: number, len: number): void;
}

/** Öffnet das Telespiel als Vollbild-Ebene. Löst mit dem Sieger auf (null = vorher aufgehört). */
export function runPong(host: PongHost): Promise<{ winner: 'you' | 'foe' | null; you: number; foe: number }> {
  return new Promise((resolve) => {
    const root = document.createElement('div');
    root.className = 'egg-tv';
    const canvas = document.createElement('canvas');
    canvas.width = 800; canvas.height = 600;
    root.appendChild(canvas);
    document.body.appendChild(root);
    const g = canvas.getContext('2d')!;
    const game = new PongGame(host.foe, Math.random, {
      hit: (s) => host.beep(s === 'you' ? 480 : 520, 0.05),
      wall: () => host.beep(240, 0.04),
      point: (s) => host.beep(s === 'you' ? 900 : 120, 0.25),
    });
    let ctrl: PongCtrl = host.ctrl;
    let mouseY = PONG.h / 2;
    let keyDir = 0;
    let neutral: number | null = null;
    let vMin = -22, vMax = -4, vLast = PONG.h / 2;
    let endAt = 0;
    let raf = 0;
    let last = performance.now();
    let msg = '';
    let msgUntil = 0;

    const target = (): number => {
      if (ctrl === 'head') {
        const h = host.head();
        if (!h.ok) return mouseY;
        if (neutral === null) neutral = h.pitch;
        // Kopf hoch = Schläger hoch. ±0,3 rad füllen das ganze Feld.
        return PONG.h / 2 - ((h.pitch - neutral) / 0.3) * (PONG.h / 2);
      }
      if (ctrl === 'voice') {
        const st = host.voice();
        if (st !== null) {
          vMin = Math.min(vMin, st); vMax = Math.max(vMax, st);
          vLast = PONG.h * (1 - (st - vMin) / Math.max(4, vMax - vMin));
        }
        return vLast;
      }
      return mouseY;
    };

    const onMove = (e: MouseEvent) => {
      if (document.pointerLockElement) mouseY += e.movementY * 0.0016;
      else { const r = canvas.getBoundingClientRect(); mouseY = ((e.clientY - r.top) / r.height) * PONG.h; }
      mouseY = Math.max(0, Math.min(PONG.h, mouseY));
    };
    const onKey = (e: KeyboardEvent) => {
      const down = e.type === 'keydown';
      if (['KeyW', 'ArrowUp'].includes(e.code)) { keyDir = down ? -1 : keyDir === -1 ? 0 : keyDir; e.preventDefault(); }
      else if (['KeyS', 'ArrowDown'].includes(e.code)) { keyDir = down ? 1 : keyDir === 1 ? 0 : keyDir; e.preventDefault(); }
      if (!down || e.repeat) return;
      if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (endAt) finish(); else game.serve(); }
      else if (e.code === 'Digit1') ctrl = 'mouse';
      else if (e.code === 'Digit2') { ctrl = 'head'; neutral = null; if (!host.head().ok) { msg = et('pong.nocam'); msgUntil = performance.now() + 3000; } }
      else if (e.code === 'Digit3') ctrl = 'voice';
      else if (e.code === 'KeyE' || e.code === 'Escape') { e.preventDefault(); finish(); }
      e.stopPropagation();
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keyup', onKey, true);

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('keyup', onKey, true);
      root.classList.add('off');
      setTimeout(() => root.remove(), 250);
      resolve({ winner: game.over, ...game.score });
    };

    const sx = (x: number) => 40 + x * 720;
    const sy = (y: number) => 60 + (y / PONG.h) * 480;
    const fg = host.foe === 'echo' ? '#ff6b5a' : '#a8e6cf';
    const draw = (now: number) => {
      g.fillStyle = '#0b1210'; g.fillRect(0, 0, 800, 600);
      g.fillStyle = fg; g.strokeStyle = fg;
      g.globalAlpha = 0.35;
      for (let y = 60; y < 540; y += 24) g.fillRect(398, y, 4, 12);
      g.globalAlpha = 1;
      g.fillRect(36, 56, 728, 4); g.fillRect(36, 540, 728, 4);
      g.font = 'bold 64px "Courier New", monospace'; g.textAlign = 'center';
      g.fillText(String(game.score.you), 300, 130); g.fillText(String(game.score.foe), 500, 130);
      g.font = 'bold 18px "Courier New", monospace';
      g.fillText(et('pong.vs', { who: et(host.foe === 'echo' ? 'pong.echo' : 'pong.juna') }), 400, 40);
      const ph = (PONG.paddle / PONG.h) * 480;
      g.fillRect(sx(PONG.px) - 8, sy(game.you) - ph / 2, 10, ph);
      g.fillRect(sx(1 - PONG.px) - 2, sy(game.foe) - ph / 2, 10, ph);
      if (!game.waiting || Math.floor(now / 400) % 2 === 0) g.fillRect(sx(game.ball.x) - 7, sy(game.ball.y) - 7, 14, 14);
      g.font = '16px "Courier New", monospace';
      const ctrlText = et(ctrl === 'head' ? 'pong.ctrl.head' : ctrl === 'voice' ? 'pong.ctrl.voice' : 'pong.ctrl.mouse');
      g.fillText(msg || ctrlText, 400, 570);
      g.fillText(et('pong.keys'), 400, 592);
      const over = game.over;
      if (over) {
        g.fillStyle = 'rgba(11,18,16,.82)'; g.fillRect(60, 240, 680, 110);
        g.fillStyle = fg; g.font = 'bold 22px "Courier New", monospace';
        const text = host.foe === 'echo' ? et('pong.echo.end') : et(over === 'you' ? 'pong.win' : 'pong.lose');
        wrap(g, text, 400, 285, 640, 28);
      } else if (game.waiting) {
        g.font = 'bold 20px "Courier New", monospace';
        g.fillText(et('pong.start'), 400, 330);
      }
    };

    const frame = (now: number) => {
      if (done) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (keyDir) { mouseY = Math.max(0, Math.min(PONG.h, mouseY + keyDir * dt * 0.9)); if (ctrl !== 'mouse') ctrl = 'mouse'; }
      if (!game.over) game.step(dt, target());
      else if (!endAt) endAt = now;
      if (msg && now > msgUntil) msg = '';
      draw(now);
      if (endAt && now - endAt > 6000) { finish(); return; }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  });
}

function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, lh: number): void {
  const words = text.split(' ');
  let line = '';
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (g.measureText(t).width > max && line) { g.fillText(line, x, y); line = w; y += lh; } else line = t;
  }
  if (line) g.fillText(line, x, y);
}
