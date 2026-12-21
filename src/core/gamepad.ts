/**
 * Gamepad (Xbox/PlayStation/Steam Deck, "standard" mapping).
 * In play: sticks and buttons go to Input as codes 'Pad0'… In menus and overlays: the pad moves the selection and
 * sends the same key events a keyboard would (arrows, Enter, Escape), so every menu works without knowing about pads.
 */
import type { Input } from './input';

export const PAD = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, VIEW: 8, MENU: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 } as const;
const DEAD = 0.18;
const REPEAT_FIRST = 0.42;
const REPEAT_NEXT = 0.12;

/** Remove the dead zone radially and rescale, so slow movement starts at zero. */
export function deadzone(x: number, y: number, dead = DEAD): { x: number; y: number } {
  const len = Math.hypot(x, y);
  if (!(len > dead)) return { x: 0, y: 0 };
  const k = Math.min(1, (len - dead) / (1 - dead)) / len;
  return { x: x * k, y: y * k };
}

type Dir = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';

export class GamepadDriver {
  private held = new Set<number>();
  /** Buttons whose press went into the game (so their release does too). */
  private inGame = new Set<number>();
  private keyHeld = new Map<number, string>();
  private dir: Dir | null = null;
  private repeat = 0;
  private index: number | null = null;
  /** Set by the settings menu while it waits for a new button; receives the next press. */
  capture: ((code: string) => void) | null = null;
  onDisconnect: (() => void) | null = null;
  vibration = true;

  constructor(private input: Input, private getPads: () => readonly (Gamepad | null)[] = () => navigator.getGamepads?.() ?? []) {}

  get connected(): boolean { return this.current() !== null; }

  private current(): Gamepad | null {
    let pads: readonly (Gamepad | null)[];
    try { pads = this.getPads(); } catch { return null; } // blocked by a permissions policy
    if (this.index !== null) {
      const cur = pads[this.index];
      if (cur?.connected) {
        // another pad takes over when it is used
        const other = pads.find((p) => p && p.connected && p.mapping === 'standard' && p.index !== this.index && p.buttons.some((b) => b.pressed));
        if (other && !cur.buttons.some((b) => b.pressed)) { this.index = other.index; return other; }
        return cur;
      }
    }
    return pads.find((p) => p && p.connected && p.mapping === 'standard') ?? null;
  }

  /** Once per frame, before anything reads the input. menu = something clickable is open. */
  update(dt: number, menu: boolean): void {
    const pad = this.current();
    if (!pad) {
      if (this.index !== null) {
        this.index = null;
        this.releaseAll();
        if (this.input.device === 'pad') { this.input.setSticks(0, 0, 0, 0); this.onDisconnect?.(); }
      }
      return;
    }
    this.index = pad.index;
    const l = deadzone(pad.axes[0] ?? 0, pad.axes[1] ?? 0), r = deadzone(pad.axes[2] ?? 0, pad.axes[3] ?? 0);
    if (l.x || l.y || r.x || r.y || pad.buttons.some((b) => b.pressed)) this.input.setDevice('pad');

    for (let i = 0; i < Math.min(16, pad.buttons.length); i++) {
      const b = pad.buttons[i];
      const now = b.pressed || b.value > 0.5;
      if (now && !this.held.has(i)) { this.held.add(i); this.press(i, menu); }
      else if (!now && this.held.has(i)) { this.held.delete(i); this.release(i); }
    }

    if (menu) { if (this.input.device === 'pad') this.input.setSticks(0, 0, 0, 0); this.navigate(dt, l); } else {
      this.endDir();
      if (this.input.device === 'pad') this.input.setSticks(l.x, l.y, r.x, r.y);
    }
  }

  private press(i: number, menu: boolean): void {
    if (this.capture) { const fn = this.capture; this.capture = null; fn(`Pad${i}`); return; }
    if (!menu) {
      this.inGame.add(i);
      this.input.padDown(`Pad${i}`);
      // the folder listens to its key, not to the frame loop
      const key = this.input.getBinding('folder').includes(`Pad${i}`) ? this.input.primary('folder', 'keyboard') : undefined;
      if (key) { this.key('keydown', key); this.key('keyup', key); }
      return;
    }
    const scr = document.querySelector<HTMLElement>('[data-crash]') ?? document.querySelector<HTMLElement>('.screen.on');
    if (i === PAD.A) {
      const el = document.activeElement as HTMLElement | null;
      if (scr && el && scr.contains(el) && el.matches('button, input[type=checkbox]')) { el.click(); return; }
      this.hold(i, 'Enter');
    } else if (i === PAD.B) {
      const back = scr?.querySelector<HTMLElement>('[data-back]');
      if (back) back.click(); else this.hold(i, 'Escape');
    } else if (i === PAD.MENU) this.hold(i, 'Escape');
    else if (i === PAD.LB || i === PAD.RB) {
      const tabs = [...(scr?.querySelectorAll<HTMLElement>('.tab') ?? [])];
      const at = tabs.findIndex((t) => t.classList.contains('cur'));
      if (at >= 0) tabs[(at + (i === PAD.RB ? 1 : -1) + tabs.length) % tabs.length].click();
    } else if (i === PAD.X) this.hold(i, 'Digit1'); // Telespiel: choose the control (1–3)
    else if (i === PAD.Y) this.hold(i, 'Digit2');
    else if (i === PAD.RT) this.hold(i, 'Digit3');
  }

  private release(i: number): void {
    if (this.inGame.delete(i)) this.input.padUp(`Pad${i}`);
    const k = this.keyHeld.get(i);
    if (k) { this.keyHeld.delete(i); this.key('keyup', k); }
  }
  private hold(i: number, code: string): void { this.keyHeld.set(i, code); this.key('keydown', code); }
  private releaseAll(): void { for (const i of [...this.held]) this.release(i); this.held.clear(); this.endDir(); }

  private key(type: 'keydown' | 'keyup', code: string): void {
    const target = document.activeElement ?? document.body;
    target.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true }));
  }

  /** D-pad or left stick: move the selection, change sliders and lists; holding repeats. */
  private navigate(dt: number, l: { x: number; y: number }): void {
    const d: Dir | null = this.held.has(PAD.UP) ? 'ArrowUp' : this.held.has(PAD.DOWN) ? 'ArrowDown' : this.held.has(PAD.LEFT) ? 'ArrowLeft' : this.held.has(PAD.RIGHT) ? 'ArrowRight'
      : Math.hypot(l.x, l.y) < 0.4 ? null : Math.abs(l.x) > Math.abs(l.y) ? (l.x > 0 ? 'ArrowRight' : 'ArrowLeft') : l.y > 0 ? 'ArrowDown' : 'ArrowUp';
    if (d !== this.dir) {
      this.endDir();
      if (d) { this.dir = d; this.repeat = REPEAT_FIRST; this.step(d); }
    } else if (d && (this.repeat -= dt) <= 0) { this.repeat = REPEAT_NEXT; this.step(d); }
  }
  private step(d: Dir): void {
    const el = document.activeElement;
    const by = d === 'ArrowRight' ? 1 : d === 'ArrowLeft' ? -1 : 0;
    if (by && el instanceof HTMLInputElement && el.type === 'range') {
      if (by > 0) el.stepUp(); else el.stepDown();
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    if (by && el instanceof HTMLSelectElement && el.options.length) {
      el.selectedIndex = (el.selectedIndex + by + el.options.length) % el.options.length;
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }
    this.key('keydown', d);
  }
  private endDir(): void { if (this.dir) { this.key('keyup', this.dir); this.dir = null; } }

  /** Short rumble, 0..1. */
  rumble(strength: number, ms: number): void {
    if (!this.vibration || this.input.device !== 'pad') return;
    const s = Math.min(1, Math.max(0, strength));
    void this.current()?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: s, weakMagnitude: s * 0.6 }).catch(() => {});
  }
}
