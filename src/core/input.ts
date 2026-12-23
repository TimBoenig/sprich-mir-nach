/**
 * Keyboard/mouse/gamepad input using physical key codes (KeyboardEvent.code), so WASD works on QWERTZ too.
 * Gamepad buttons are fed in by GamepadDriver (gamepad.ts) as codes 'Pad0'…'Pad15' (standard mapping).
 * Actions are rebindable by the player (settings.keyBindings / padBindings); modules can add actions:
 * ctx.input.bind('flashlight', ['KeyF']).
 */
export type ActionName =
  | 'forward' | 'back' | 'left' | 'right' | 'run' | 'crouch' | 'interact' | 'pause' | 'flashlight' | 'hint' | 'folder' | 'drop' | 'photo'
  | (string & {});

/** First keyboard code = the one shown and rebound; the others stay as alternatives as long as nothing else claims them. */
export const DEFAULT_BINDINGS: Record<string, string[]> = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  run: ['ShiftLeft', 'ShiftRight', 'Pad10'],
  crouch: ['ControlLeft', 'Pad1'],
  interact: ['KeyE', 'Mouse0', 'Pad0', 'Pad7'],
  pause: ['KeyP', 'Escape', 'Pad9'],
  flashlight: ['KeyF', 'Pad3'],
  hint: ['KeyQ', 'Tab', 'Pad12'],
  folder: ['KeyM', 'Pad2'],
  drop: ['KeyQ', 'Pad13'],
  photo: ['KeyR', 'Pad6'],
  // Tastatur: fest (Enter, R, F1), am Gamepad belegbar
  skip: ['Enter', 'Pad15'],
  replay: ['Pad14'],
  help: ['F1', 'Pad8'],
};

/** What the settings menu offers, in this order. */
export const REBINDABLE: ActionName[] = ['forward', 'back', 'left', 'right', 'run', 'crouch', 'interact', 'flashlight', 'hint', 'folder', 'drop', 'photo', 'pause'];
/** On a gamepad the left stick walks; only these actions have buttons. */
export const PAD_REBINDABLE: ActionName[] = ['run', 'crouch', 'interact', 'flashlight', 'hint', 'folder', 'drop', 'photo', 'skip', 'replay', 'help', 'pause'];
/** Actions that share a key by default on purpose. */
const MAY_SHARE = [['hint', 'drop']];
const mayShare = (a: string, b: string): boolean => MAY_SHARE.some((p) => p.includes(a) && p.includes(b));

export type InputDevice = 'keyboard' | 'pad';
export type BindingMap = Record<string, string>;
export const isPadCode = (c: string): boolean => c.startsWith('Pad');

/** Defaults plus the player's choices. A chosen key replaces the default one and is taken away from every other action. */
export function buildBindings(keys: BindingMap = {}, pads: BindingMap = {}): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const claimed = new Map<string, string[]>();
  for (const map of [keys, pads]) for (const [a, c] of Object.entries(map)) if (DEFAULT_BINDINGS[a] && typeof c === 'string') claimed.set(c, [...(claimed.get(c) ?? []), a]);
  for (const [action, defs] of Object.entries(DEFAULT_BINDINGS)) {
    const free = (c: string): boolean => (claimed.get(c) ?? []).every((o) => o === action || mayShare(o, action));
    const part = (list: string[], chosen?: string): string[] =>
      (typeof chosen === 'string' ? [chosen, ...list.slice(1).filter((c) => c !== chosen && free(c))] : list.filter(free));
    out[action] = [...part(defs.filter((c) => !isPadCode(c)), keys[action]), ...part(defs.filter(isPadCode), pads[action])];
  }
  if (!out.pause.includes('Escape')) out.pause.push('Escape'); // the way out must never get lost
  return out;
}

/** Assign `code` to `action`. If another action holds it, that one gets this action's old key (swap). */
export function rebind(map: BindingMap, action: ActionName, code: string, pad = false): BindingMap {
  const now = pad ? buildBindings({}, map) : buildBindings(map, {});
  const primary = (a: string): string | undefined => now[a]?.find((c) => isPadCode(c) === pad);
  const next = { ...map, [action]: code };
  const old = primary(action);
  for (const other of pad ? PAD_REBINDABLE : REBINDABLE) {
    if (other !== action && !mayShare(other, action) && primary(other) === code && old) next[other] = old;
  }
  return next;
}

const ARROWS = ['▲', '▼', '◀', '▶'];
const PAD_NAMES = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', ...ARROWS],
  playstation: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', ...ARROWS],
  // same places, other letters: the lower button is B there
  nintendo: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', 'L3', 'R3', ...ARROWS],
};
let padNames: string[] = PAD_NAMES.xbox;
/** Button names follow the controller in use (Gamepad.id holds its name or vendor number). */
export function setPadId(id: string): void {
  padNames = /054c|playstation|dualshock|dualsense/i.test(id) ? PAD_NAMES.playstation : /057e|nintendo|joy-?con|switch/i.test(id) ? PAD_NAMES.nintendo : PAD_NAMES.xbox;
}
const KEY_LABELS: Record<string, string> = {
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ShiftLeft: 'Shift', ShiftRight: 'Shift R', ControlLeft: 'Ctrl', ControlRight: 'Ctrl R',
  AltLeft: 'Alt', AltRight: 'Alt Gr', Space: '␣', Escape: 'Esc', Comma: ',', Period: '.', Mouse0: 'LMB', Mouse1: 'MMB', Mouse2: 'RMB', Mouse3: 'M4', Mouse4: 'M5',
};
/** Printed key names of the player's own keyboard layout (KeyZ is "Y" on QWERTZ). */
let layout: { get(code: string): string | undefined } | null = null;
export async function loadKeyLayout(): Promise<void> {
  try { layout = (await (navigator as unknown as { keyboard?: { getLayoutMap(): Promise<Map<string, string>> } }).keyboard?.getLayoutMap()) ?? null; } catch { /* only Chromium knows */ }
}
export function codeLabel(code: string | undefined): string {
  if (!code) return '–';
  if (isPadCode(code)) return padNames[Number(code.slice(3))] ?? code;
  if (KEY_LABELS[code]) return KEY_LABELS[code];
  const printed = layout?.get(code);
  if (printed) return printed.toUpperCase();
  return code.replace(/^(Key|Digit)/, '');
}

export class Input {
  private down = new Set<string>();
  private pressed = new Set<string>();
  private released = new Set<string>();
  private bindings: Record<string, string[]> = structuredClone(DEFAULT_BINDINGS);
  /** Running and crouching that stay on after a click: always on a gamepad (both thumbs stay on the sticks), on keys if the player chose so. */
  private latched = new Set<string>();
  /** Actions whose key switches on and off instead of being held (settings). */
  private toggles = new Set<string>();
  mouseDX = 0;
  mouseDY = 0;
  /** Left stick (x right, y back) and right stick (x right, y down), dead zone removed, -1..1. */
  padMove = { x: 0, y: 0 };
  padLook = { x: 0, y: 0 };
  /** What the player used last. Decides which button names are shown. */
  device: InputDevice = 'keyboard';
  onDevice: ((d: InputDevice) => void) | null = null;
  /** Set by the game loop: play is running, so a gamepad may control it without a captured mouse. */
  padEngaged = false;
  private pointerLocked = false;
  /** When false (menus), game actions read as not pressed. */
  enabled = true;
  private detach: (() => void) | null = null;

  /** True while the player controls the view: mouse captured, or playing with a gamepad. */
  get locked(): boolean { return this.pointerLocked || (this.device === 'pad' && this.padEngaged); }
  set locked(v: boolean) { this.pointerLocked = v; }

  setDevice(d: InputDevice): void {
    if (d === this.device) return;
    this.device = d;
    if (d === 'keyboard') { this.latched.clear(); this.padMove.x = this.padMove.y = this.padLook.x = this.padLook.y = 0; }
    this.onDevice?.(d);
  }

  attach(target: Window | EventTarget, canvas?: HTMLElement): void {
    const kd = (e: Event) => {
      const ke = e as KeyboardEvent;
      if (ke.repeat) return;
      if (ke.isTrusted) this.setDevice('keyboard'); // the gamepad drives menus through synthetic key events
      if (!this.down.has(ke.code)) this.pressed.add(ke.code);
      this.down.add(ke.code);
      this.latch(ke.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(ke.code) || (ke.code.startsWith('F') && ke.code.length <= 3 && ke.code !== 'F11' && ke.code !== 'F12' && ke.code !== 'F5')) ke.preventDefault?.();
    };
    const ku = (e: Event) => {
      const ke = e as KeyboardEvent;
      this.down.delete(ke.code);
      this.released.add(ke.code);
      if (this.device === 'keyboard' && !['forward', 'back', 'left', 'right'].some((a) => this.isDown(a))) this.latched.delete('run');
    };
    const md = (e: Event) => {
      const me = e as MouseEvent;
      if (me.isTrusted) this.setDevice('keyboard');
      const c = `Mouse${me.button}`;
      if (!this.down.has(c)) this.pressed.add(c);
      this.down.add(c);
      this.latch(c);
    };
    const mu = (e: Event) => {
      const c = `Mouse${(e as MouseEvent).button}`;
      this.down.delete(c);
      this.released.add(c);
    };
    const mm = (e: Event) => {
      if (!this.pointerLocked) return;
      const me = e as MouseEvent;
      this.mouseDX += me.movementX;
      this.mouseDY += me.movementY;
    };
    const blur = () => { this.down.clear(); this.latched.clear(); };
    const plc = () => { this.pointerLocked = typeof document !== 'undefined' && !!canvas && document.pointerLockElement === canvas; };
    target.addEventListener('keydown', kd);
    target.addEventListener('keyup', ku);
    target.addEventListener('mousedown', md);
    target.addEventListener('mouseup', mu);
    target.addEventListener('mousemove', mm);
    target.addEventListener('blur', blur);
    if (typeof document !== 'undefined') document.addEventListener('pointerlockchange', plc);
    this.detach = () => {
      target.removeEventListener('keydown', kd);
      target.removeEventListener('keyup', ku);
      target.removeEventListener('mousedown', md);
      target.removeEventListener('mouseup', mu);
      target.removeEventListener('mousemove', mm);
      target.removeEventListener('blur', blur);
      if (typeof document !== 'undefined') document.removeEventListener('pointerlockchange', plc);
    };
  }

  dispose(): void { this.detach?.(); }

  bind(action: ActionName, codes: string[]): void { this.bindings[action] = codes; }
  getBinding(action: ActionName): string[] { return this.bindings[action] ?? []; }
  /** Take over the player's choices from the settings. */
  setToggles(run: boolean, crouch: boolean): void {
    this.toggles = new Set([...(run ? ['run'] : []), ...(crouch ? ['crouch'] : [])]);
    this.latched.clear();
  }
  applyBindings(keys: BindingMap, pads: BindingMap): void { Object.assign(this.bindings, buildBindings(keys, pads)); }
  /** Main key/button of an action on the given (or current) device. */
  primary(action: ActionName, device: InputDevice = this.device): string | undefined { return this.getBinding(action).find((c) => isPadCode(c) === (device === 'pad')); }
  /** Name of that key for prompts: "E", "A", "RT". */
  label(action: ActionName): string { return codeLabel(this.primary(action)); }

  /** Somebody is touching keys, mouse or gamepad in this frame. */
  get busy(): boolean {
    return this.down.size > 0 || this.pressed.size > 0 || this.mouseDX !== 0 || this.mouseDY !== 0 || Math.hypot(this.padMove.x, this.padMove.y, this.padLook.x, this.padLook.y) > 0.2;
  }

  /** Raw key state, ignores `enabled` (used by dev hotkeys and sensor mocks). */
  isKeyDown(code: string): boolean { return this.down.has(code); }
  wasKeyPressed(code: string): boolean { return this.pressed.has(code); }

  isDown(action: ActionName): boolean { return this.enabled && (this.latched.has(action) || this.getBinding(action).some((c) => this.down.has(c) && !this.latches(action, c))); }
  wasPressed(action: ActionName): boolean { return this.enabled && this.getBinding(action).some((c) => this.pressed.has(c)); }
  wasReleased(action: ActionName): boolean { return this.enabled && this.getBinding(action).some((c) => this.released.has(c)); }

  // ---- fed by GamepadDriver
  padDown(code: string): void {
    this.down.add(code);
    this.pressed.add(code);
    this.latch(code);
  }
  private latches(action: string, code: string): boolean { return LATCHING.includes(action) && (isPadCode(code) || this.toggles.has(action)); }
  private latch(code: string): void {
    if (!this.enabled) return; // films and menus: nothing may stay switched on
    for (const a of LATCHING) {
      if (!this.getBinding(a).includes(code) || !this.latches(a, code)) continue;
      const on = !this.latched.has(a);
      this.latched.clear();
      if (on) this.latched.add(a);
    }
  }
  /** End running/crouching that a click left on (the click meant something else, e.g. leaving a screen). */
  releaseLatch(): void { this.latched.clear(); }
  padUp(code: string): void { this.down.delete(code); this.released.add(code); }
  setSticks(mx: number, my: number, lx: number, ly: number): void {
    this.padMove.x = mx; this.padMove.y = my; this.padLook.x = lx; this.padLook.y = ly;
    if (Math.hypot(mx, my) < 0.3) this.latched.delete('run');
  }

  /** Call at end of each frame. */
  endFrame(): void {
    this.pressed.clear();
    this.released.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
  }
}

const LATCHING: string[] = ['run', 'crouch'];
