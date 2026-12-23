/**
 * Gamepad (Xbox/PlayStation/Steam Deck, "standard" mapping).
 * In play: sticks and buttons go to Input as codes 'Pad0'… In menus and overlays: the pad moves the selection and
 * sends the same key events a keyboard would (arrows, Enter, Escape), so every menu works without knowing about pads.
 */
import { codeLabel, setPadId, type Input, type InputDevice } from './input';
import { MOCK_KEYS } from './sensors';

export const PAD = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, VIEW: 8, MENU: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 } as const;

/**
 * Without a camera, keys replace the face (sensors.ts). On a gamepad: RB closes the eyes (works while walking),
 * LB held is the "face grip" and gives the other buttons a second meaning. RB keeps its own, so smiling with closed eyes works.
 */
export const EYES_BUTTON = PAD.RB;
export const FACE_GRIP: Readonly<Record<number, string>> = {
  [PAD.A]: MOCK_KEYS.smile, [PAD.B]: MOCK_KEYS.blink, [PAD.X]: MOCK_KEYS.handRaise, [PAD.Y]: MOCK_KEYS.lookAway,
  [PAD.LEFT]: MOCK_KEYS.tiltLeft, [PAD.RIGHT]: MOCK_KEYS.tiltRight, [PAD.DOWN]: MOCK_KEYS.nod,
  [PAD.LT]: MOCK_KEYS.grimace1, [PAD.R3]: MOCK_KEYS.grimace2, [PAD.RT]: MOCK_KEYS.grimace3, [PAD.UP]: MOCK_KEYS.grimace4,
};
/** Reserved while there is no camera. */
export const FACE_BUTTONS: readonly string[] = [`Pad${PAD.LB}`, `Pad${EYES_BUTTON}`];
/** Name of a face key on the device in use: "N" or "LB+A". */
export function faceLabel(code: string, device: InputDevice): string {
  if (device !== 'pad') return codeLabel(code);
  if (code === MOCK_KEYS.eyesClosed) return codeLabel(`Pad${EYES_BUTTON}`);
  const i = Object.keys(FACE_GRIP).find((k) => FACE_GRIP[Number(k)] === code);
  return i === undefined ? codeLabel(code) : `${codeLabel(`Pad${PAD.LB}`)}+${codeLabel(`Pad${i}`)}`;
}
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

/** The face grip counts first, so LB and another button pressed in the same frame belong together. */
const ORDER = [PAD.LB, ...Array.from({ length: 16 }, (_, i) => i).filter((i) => i !== PAD.LB)];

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
  /** From the settings. */
  dead = DEAD;
  swapSticks = false;
  /** Set by the game: no camera, so the pad has to stand in for the face. */
  faceKeys = false;
  /** The face grip is held right now. */
  get grip(): boolean { return this.faceKeys && this.gripping; }
  private gripping = false;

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
        if (other && !cur.buttons.some((b) => b.pressed)) return other;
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
    if (this.index !== pad.index) { this.index = pad.index; setPadId(pad.id ?? ''); }
    const l = deadzone(pad.axes[0] ?? 0, pad.axes[1] ?? 0, this.dead), r = deadzone(pad.axes[2] ?? 0, pad.axes[3] ?? 0, this.dead);
    if (l.x || l.y || r.x || r.y || pad.buttons.some((b) => b.pressed)) this.input.setDevice('pad');

    for (const i of ORDER) {
      const b = pad.buttons[i];
      if (!b) continue;
      const now = b.pressed || b.value > 0.5;
      if (now && !this.held.has(i)) { this.held.add(i); this.press(i, menu); }
      else if (!now && this.held.has(i)) { this.held.delete(i); this.release(i); }
    }

    if (menu) { if (this.input.device === 'pad') this.input.setSticks(0, 0, 0, 0); this.navigate(dt, l); this.scroll(dt, r.y); } else {
      this.endDir();
      if (this.input.device === 'pad') { const [move, look] = this.swapSticks ? [r, l] : [l, r]; this.input.setSticks(move.x, move.y, look.x, look.y); }
    }
  }

  private press(i: number, menu: boolean): void {
    if (this.capture) { const fn = this.capture; this.capture = null; fn(`Pad${i}`); return; }
    if (!menu) {
      if (this.faceKeys) {
        if (i === PAD.LB) { this.gripping = true; return; }
        const face = i === EYES_BUTTON ? MOCK_KEYS.eyesClosed : this.gripping ? FACE_GRIP[i] : undefined;
        if (face) { this.hold(i, face); return; }
      }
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
    if (i === PAD.LB) this.gripping = false;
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
  /** Right stick: scroll long pages (achievements, credits, folder, settings). */
  private scroll(dt: number, y: number): void {
    if (!y) return;
    const can = (e: Element): boolean => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY);
    const scope = document.querySelector('[data-crash]') ?? document.querySelector('.screen.on') ?? document.querySelector('[data-pad-scroll]');
    if (!scope) return;
    let box: Element | null = document.activeElement;
    while (box && scope.contains(box) && !can(box)) box = box.parentElement;
    if (!box || !scope.contains(box)) box = can(scope) ? scope : [...scope.querySelectorAll('*')].find(can) ?? null;
    if (box) box.scrollTop += y * 1100 * dt;
  }
  private endDir(): void { if (this.dir) { this.key('keyup', this.dir); this.dir = null; } }

  /** Short rumble, 0..1. */
  rumble(strength: number, ms: number): void {
    if (!this.vibration || this.input.device !== 'pad') return;
    const s = Math.min(1, Math.max(0, strength));
    void this.current()?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: s, weakMagnitude: s * 0.6 }).catch(() => {});
  }
}
