/**
 * Keyboard/mouse input using physical key codes (KeyboardEvent.code), so WASD works on QWERTZ too.
 * Actions are rebindable; modules can add actions: ctx.input.bind('flashlight', ['KeyF']).
 */
export type ActionName =
  | 'forward' | 'back' | 'left' | 'right' | 'run' | 'crouch' | 'interact' | 'pause' | 'flashlight'
  | (string & {});

export const DEFAULT_BINDINGS: Record<string, string[]> = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  run: ['ShiftLeft', 'ShiftRight'],
  crouch: ['ControlLeft'],
  interact: ['KeyE', 'Mouse0'],
  pause: ['Escape', 'KeyP'],
  flashlight: ['KeyF'],
};

export class Input {
  private down = new Set<string>();
  private pressed = new Set<string>();
  private released = new Set<string>();
  private bindings: Record<string, string[]> = structuredClone(DEFAULT_BINDINGS);
  mouseDX = 0;
  mouseDY = 0;
  /** True while the canvas has pointer lock. */
  locked = false;
  /** When false (menus), game actions read as not pressed. */
  enabled = true;
  private detach: (() => void) | null = null;

  attach(target: Window | EventTarget, canvas?: HTMLElement): void {
    const kd = (e: Event) => {
      const ke = e as KeyboardEvent;
      if (ke.repeat) return;
      if (!this.down.has(ke.code)) this.pressed.add(ke.code);
      this.down.add(ke.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(ke.code) || (ke.code.startsWith('F') && ke.code.length <= 3 && ke.code !== 'F11' && ke.code !== 'F12' && ke.code !== 'F5')) ke.preventDefault?.();
    };
    const ku = (e: Event) => {
      const ke = e as KeyboardEvent;
      this.down.delete(ke.code);
      this.released.add(ke.code);
    };
    const md = (e: Event) => {
      const me = e as MouseEvent;
      const c = `Mouse${me.button}`;
      if (!this.down.has(c)) this.pressed.add(c);
      this.down.add(c);
    };
    const mu = (e: Event) => {
      const c = `Mouse${(e as MouseEvent).button}`;
      this.down.delete(c);
      this.released.add(c);
    };
    const mm = (e: Event) => {
      if (!this.locked) return;
      const me = e as MouseEvent;
      this.mouseDX += me.movementX;
      this.mouseDY += me.movementY;
    };
    const blur = () => this.down.clear();
    const plc = () => { this.locked = typeof document !== 'undefined' && !!canvas && document.pointerLockElement === canvas; };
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

  /** Raw key state, ignores `enabled` (used by dev hotkeys and sensor mocks). */
  isKeyDown(code: string): boolean { return this.down.has(code); }
  wasKeyPressed(code: string): boolean { return this.pressed.has(code); }

  isDown(action: ActionName): boolean { return this.enabled && this.getBinding(action).some((c) => this.down.has(c)); }
  wasPressed(action: ActionName): boolean { return this.enabled && this.getBinding(action).some((c) => this.pressed.has(c)); }
  wasReleased(action: ActionName): boolean { return this.enabled && this.getBinding(action).some((c) => this.released.has(c)); }

  /** Call at end of each frame. */
  endFrame(): void {
    this.pressed.clear();
    this.released.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
  }
}
