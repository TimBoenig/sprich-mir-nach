import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GamepadDriver } from '../src/core/gamepad';
import { Input } from '../src/core/input';
import { InteractionSystem } from '../src/core/interaction';
import { PlayerController } from '../src/core/player';
import { DEFAULT_SETTINGS, type Settings } from '../src/core/types';
import { setLang } from '../src/ui/i18n';
import { defaultSettings, sanitize } from '../src/ui/settings';
import { createUi } from '../src/ui/ui';

const press = (code: string, on = true): void => { window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code })); };

describe('Einmal drücken statt halten', () => {
  let input: Input;
  beforeEach(() => { input = new Input(); input.attach(window); });
  afterEach(() => input.dispose());

  it('Ducken bleibt an, bis man noch einmal drückt', () => {
    input.setToggles(false, true);
    press('ControlLeft'); press('ControlLeft', false);
    expect(input.isDown('crouch')).toBe(true);
    press('ControlLeft'); press('ControlLeft', false);
    expect(input.isDown('crouch')).toBe(false);
  });
  it('Rennen endet, wenn man stehen bleibt', () => {
    input.setToggles(true, false);
    press('KeyW'); press('ShiftLeft'); press('ShiftLeft', false);
    expect(input.isDown('run')).toBe(true);
    press('KeyW', false);
    expect(input.isDown('run')).toBe(false);
  });
  it('ohne die Einstellung muss man halten', () => {
    press('ControlLeft'); expect(input.isDown('crouch')).toBe(true);
    press('ControlLeft', false); expect(input.isDown('crouch')).toBe(false);
  });
});

describe('Gamepad-Einstellungen', () => {
  const sticks = (set: (d: GamepadDriver) => void): { move: number; look: number } => {
    const input = new Input(); input.attach(window);
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0, touched: false }));
    const pad = { index: 0, connected: true, mapping: 'standard', axes: [0, -0.3, 0, 0], buttons } as unknown as Gamepad & { axes: number[] };
    const driver = new GamepadDriver(input, () => [pad]);
    set(driver);
    buttons[0]!.pressed = true; driver.update(1 / 60, false); buttons[0]!.pressed = false; driver.update(1 / 60, false);
    const out = { move: Math.abs(input.padMove.y), look: Math.abs(input.padLook.y) };
    input.dispose();
    return out;
  };
  it('tote Zone schluckt kleine Ausschläge', () => {
    expect(sticks(() => { /* Standard */ }).move).toBeGreaterThan(0);
    expect(sticks((d) => { d.dead = 0.35; }).move).toBe(0);
  });
  it('vertauschte Sticks', () => {
    const s = sticks((d) => { d.swapSticks = true; });
    expect(s.move).toBe(0);
    expect(s.look).toBeGreaterThan(0);
  });
});

describe('Laufgefühl', () => {
  const walk = (seconds: number, fps: number, over: Partial<Settings> = {}): { p: PlayerController; high: number; low: number } => {
    const p = new PlayerController(new THREE.PerspectiveCamera());
    const input = { isDown: (a: string) => a === 'forward', wasPressed: () => false, enabled: true, locked: true, mouseDX: 0, mouseDY: 0, padMove: { x: 0, y: 0 }, padLook: { x: 0, y: 0 }, consumeMouse: () => ({ x: 0, y: 0 }) };
    let high = -9, low = 9;
    for (let i = 0; i < seconds * fps; i++) {
      p.update(1 / fps, input as never, { ...DEFAULT_SETTINGS, ...over }, [], undefined as never);
      if (i > fps) { high = Math.max(high, p.camera.position.y); low = Math.min(low, p.camera.position.y); }
    }
    return { p, high, low };
  };
  it('kommt bei jeder Bildrate gleich weit und macht gleich viele Schritte', () => {
    const runs = [30, 60, 144].map((fps) => walk(6, fps).p);
    for (const p of runs) {
      expect(Math.abs(p.position.z - runs[1]!.position.z)).toBeLessThan(0.15);
      expect(Math.abs(p.steps - runs[1]!.steps)).toBeLessThanOrEqual(1);
    }
    expect(runs[1]!.steps).toBeGreaterThan(7);
  });
  it('ohne Kamerabewegung bleibt der Blick ruhig, die Schritte zählen weiter', () => {
    const on = walk(4, 60), off = walk(4, 60, { cameraMotion: 0 });
    expect(on.high - on.low).toBeGreaterThan(0.02);
    expect(off.high - off.low).toBeLessThan(0.001);
    expect(off.p.steps).toBe(on.p.steps);
  });
});

describe('Benutzen verzeiht', () => {
  const setup = () => {
    const system = new InteractionSystem(), camera = new THREE.PerspectiveCamera(60, 1, 0.05, 50), scene = new THREE.Scene();
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.1), new THREE.MeshBasicMaterial());
    mesh.position.set(0, 0, -1.5); scene.add(mesh); scene.updateMatrixWorld(true);
    const used = vi.fn();
    system.add({ id: 'karte', object: mesh, prompt: 'Nehmen', onInteract: used });
    let down = false;
    const time = { now: 1 };
    const ctx = { time, settings: DEFAULT_SETTINGS, player: { view: null, aimFriction: 1 }, input: { locked: true, wasPressed: () => down }, render: { camera }, bus: { emit: () => { /* egal */ } }, services: { get: () => ({ showPrompt: () => { /* egal */ } }) } };
    const frame = (yaw: number, key: boolean, after: number): void => { time.now += after; down = key; camera.rotation.y = yaw; camera.updateMatrixWorld(true); system.update(ctx as never); };
    return { frame, used, ctx };
  };
  it('etwas zu früh gedrückt zählt, viel zu früh nicht', () => {
    const a = setup(); a.frame(1, true, 0.02); a.frame(0, false, 0.08); expect(a.used).toHaveBeenCalledTimes(1);
    const b = setup(); b.frame(1, true, 0.02); b.frame(0, false, 0.4); expect(b.used).not.toHaveBeenCalled();
  });
  it('etwas zu spät gedrückt zählt, viel zu spät nicht, und nie doppelt', () => {
    const a = setup(); a.frame(0, false, 0.02); a.frame(1, false, 0.02); a.frame(1, true, 0.06); expect(a.used).toHaveBeenCalledTimes(1);
    a.frame(0, false, 0.05); expect(a.used).toHaveBeenCalledTimes(1);
    const b = setup(); b.frame(0, false, 0.02); b.frame(1, false, 0.02); b.frame(1, true, 0.4); expect(b.used).not.toHaveBeenCalled();
  });
  it('bremst den Stick über Benutzbarem, außer die Zielhilfe ist aus', () => {
    const a = setup(); a.frame(0, false, 0.02); expect(a.ctx.player.aimFriction).toBeLessThan(1);
    const b = setup(); b.ctx.settings = { ...DEFAULT_SETTINGS, padAssist: false }; b.frame(0, false, 0.02); expect(b.ctx.player.aimFriction).toBe(1);
  });
});

describe('Pause und Einstellungen', () => {
  const build = (cb: object): { ui: ReturnType<typeof createUi>; root: HTMLElement; click: (text: string) => void } => {
    setLang('de'); document.body.innerHTML = '';
    const root = document.createElement('div'); document.body.append(root);
    const ui = createUi(root, { onResume() {}, onQuitToMenu() {}, controls: () => [], ...cb } as never, { ...defaultSettings(), lang: 'de' });
    const click = (text: string): void => [...root.querySelectorAll<HTMLButtonElement>('.screen.on button')].find((b) => b.textContent === text)!.click();
    return { ui, root, click };
  };
  it('zum letzten Speicherpunkt erst nach dem zweiten Druck', () => {
    const onPauseRestart = vi.fn();
    const { ui, click } = build({ onPauseRestart, canRestart: () => true });
    ui.showPause();
    click('Zum letzten Speicherpunkt'); expect(onPauseRestart).not.toHaveBeenCalled();
    click('Wirklich? Nochmal drücken'); expect(onPauseRestart).toHaveBeenCalledTimes(1);
  });
  it('ohne Speicherpunkt gibt es den Knopf nicht', () => {
    const { ui, root } = build({ onPauseRestart: () => { /* egal */ }, canRestart: () => false });
    ui.showPause();
    expect(root.textContent).not.toContain('Zum letzten Speicherpunkt');
  });
  it('kaputte gespeicherte Werte fallen auf den Standard zurück', () => {
    const s = sanitize({ crosshair: 'ja', plainFont: 1 } as never);
    expect([s.crosshair, s.plainFont]).toEqual([true, false]);
  });
});
