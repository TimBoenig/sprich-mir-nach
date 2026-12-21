/** Ein Bild Eingabe. Der Spielkern kann eine eigene Quelle liefern (z. B. Gamepad, Aufzeichnung, Tests). */
export interface InputFrame {
  /** Seitwärts: -1 links, +1 rechts. */
  moveX: number;
  /** Vorwärts +1, rückwärts -1. */
  moveZ: number;
  /** Blickänderung seit dem letzten Bild in Bogenmaß. */
  lookX: number; lookY: number;
  run: boolean;
  sneak: boolean;
  usePressed: boolean;
  useHeld: boolean;
  dropPressed: boolean;
}

export interface PlayerInput {
  read(): InputFrame;
  dispose?(): void;
}

export const emptyInput = (): InputFrame => ({ moveX: 0, moveZ: 0, lookX: 0, lookY: 0, run: false, sneak: false, usePressed: false, useHeld: false, dropPressed: false });

/** Tastatur und Maus mit Mausfang. WASD/Pfeile gehen, Umschalt rennen, Strg/C schleichen, E/Linksklick benutzen, Q ablegen. */
export class KeyboardMouseInput implements PlayerInput {
  private keys = new Set<string>();
  private lookX = 0; private lookY = 0;
  private usePressed = false; private dropPressed = false; private mouseUse = false;
  sensitivity = 0.0022;
  private off: (() => void)[] = [];

  constructor(private dom: HTMLElement, private autoLock = true) {
    const on = <K extends keyof DocumentEventMap>(t: EventTarget, type: K | string, fn: (e: never) => void) => {
      t.addEventListener(type, fn as EventListener);
      this.off.push(() => t.removeEventListener(type, fn as EventListener));
    };
    on(window, 'keydown', (e: KeyboardEvent) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'KeyE') this.usePressed = true;
      if (e.code === 'KeyQ' || e.code === 'KeyG') this.dropPressed = true;
    });
    on(window, 'keyup', (e: KeyboardEvent) => this.keys.delete(e.code));
    on(window, 'blur', () => this.keys.clear());
    on(document, 'mousemove', (e: MouseEvent) => {
      if (document.pointerLockElement !== this.dom) return;
      this.lookX -= e.movementX * this.sensitivity;
      this.lookY -= e.movementY * this.sensitivity;
    });
    on(dom, 'mousedown', (e: MouseEvent) => {
      if (document.pointerLockElement !== this.dom) { if (this.autoLock) void this.dom.requestPointerLock?.(); return; }
      if (e.button === 0) { this.usePressed = true; this.mouseUse = true; }
    });
    on(window, 'mouseup', (e: MouseEvent) => { if (e.button === 0) this.mouseUse = false; });
  }

  get locked(): boolean { return document.pointerLockElement === this.dom; }

  read(): InputFrame {
    const k = (c: string) => this.keys.has(c);
    const f: InputFrame = {
      moveX: (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0),
      moveZ: (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0),
      lookX: this.lookX, lookY: this.lookY,
      run: k('ShiftLeft') || k('ShiftRight'),
      sneak: k('ControlLeft') || k('KeyC'),
      usePressed: this.usePressed,
      useHeld: k('KeyE') || this.mouseUse,
      dropPressed: this.dropPressed,
    };
    this.lookX = 0; this.lookY = 0; this.usePressed = false; this.dropPressed = false;
    return f;
  }

  dispose(): void { this.off.forEach((f) => f()); this.off = []; }
}
