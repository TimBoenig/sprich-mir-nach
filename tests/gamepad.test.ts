import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FACE_GRIP, GamepadDriver, PAD, deadzone, faceLabel } from '../src/core/gamepad';
import { Input, buildBindings, codeLabel, rebind, setPadId } from '../src/core/input';
import { createUi } from '../src/ui/ui';
import { buildNameEntry, dialName } from '../src/ui/story-menus';
import { CAMERA_KEYS, MOCK_KEYS } from '../src/core/sensors';

function fakePad() {
  const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0, touched: false }));
  const pad = { index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons } as unknown as Gamepad & { axes: number[] };
  const set = (i: number, on: boolean) => { buttons[i].pressed = on; buttons[i].value = on ? 1 : 0; };
  return { pad, set };
}
let input: Input;
beforeEach(() => { document.body.innerHTML = ''; localStorage.clear(); input = new Input(); input.attach(window); });
afterEach(() => input.dispose());

describe('Tastenbelegung', () => {
  it('neue Taste ersetzt die alte, Zweitbelegung bleibt', () => {
    const b = buildBindings({ interact: 'KeyR' });
    expect(b.interact).toEqual(['KeyR', 'Mouse0', 'Pad0', 'Pad7']);
  });
  it('vergebene Taste tauscht', () => {
    const m = rebind({}, 'interact', 'KeyF');
    expect(m).toEqual({ interact: 'KeyF', flashlight: 'KeyE' });
    const b = buildBindings(m);
    expect(b.flashlight[0]).toBe('KeyE');
    expect(b.interact).not.toContain('KeyE');
  });
  it('Zweitbelegung weicht, wenn jemand sie beansprucht; Esc pausiert immer', () => {
    const b = buildBindings({ run: 'ArrowUp', pause: 'KeyO' });
    expect(b.forward).toEqual(['KeyW']);
    expect(b.pause).toEqual(['KeyO', 'Escape', 'Pad9']);
  });
  it('Gamepad und Tastatur tauschen getrennt', () => {
    const m = rebind({}, 'crouch', 'Pad0', true);
    expect(m).toEqual({ crouch: 'Pad0', interact: 'Pad1' });
    expect(buildBindings({}, m).interact).toEqual(['KeyE', 'Mouse0', 'Pad1', 'Pad7']);
  });
  it('keine zwei Aktionen teilen sich nach beliebigen Wechseln eine Haupttaste', () => {
    let m = {};
    for (const [a, c] of [['interact', 'KeyW'], ['run', 'KeyF'], ['folder', 'KeyE'], ['forward', 'KeyM'], ['pause', 'KeyQ'], ['drop', 'KeyA']]) m = rebind(m, a, c);
    const main = Object.entries(buildBindings(m)).filter(([a]) => a !== 'hint' && a !== 'drop').map(([, c]) => c[0]);
    expect(new Set(main).size).toBe(main.length);
  });
  it('kaputte gespeicherte Werte schaden nicht', () => {
    expect(buildBindings({ interact: 5 as unknown as string, gibtsnicht: 'KeyE' }).interact[0]).toBe('KeyE');
  });
  it('Beschriftung je Gerät', () => {
    expect(input.label('interact')).toBe('E');
    input.setDevice('pad');
    expect(input.label('interact')).toBe('A');
    expect(codeLabel('Pad7')).toBe('RT');
  });
});

describe('Gamepad im Spiel', () => {
  it('Totzone ist rund und beginnt bei null', () => {
    expect(deadzone(0.1, 0.1)).toEqual({ x: 0, y: 0 });
    expect(deadzone(1, 0).x).toBeCloseTo(1);
    expect(deadzone(0.19, 0).x).toBeLessThan(0.02);
  });
  it('Stick und Knöpfe steuern, Blick ist auch ohne gefangene Maus frei', () => {
    const { pad, set } = fakePad();
    const d = new GamepadDriver(input, () => [pad]);
    (pad.axes as number[])[1] = -1;
    set(PAD.A, true);
    input.padEngaged = true;
    d.update(0.016, false);
    expect(input.device).toBe('pad');
    expect(input.locked).toBe(true);
    expect(input.padMove.y).toBeCloseTo(-1);
    expect(input.wasPressed('interact')).toBe(true);
    input.endFrame();
    d.update(0.016, false);
    expect(input.wasPressed('interact')).toBe(false);
    expect(input.isDown('interact')).toBe(true);
    set(PAD.A, false);
    d.update(0.016, false);
    expect(input.isDown('interact')).toBe(false);
  });
  it('Rennen rastet ein und endet, wenn der Stick losgelassen wird', () => {
    const { pad, set } = fakePad();
    const d = new GamepadDriver(input, () => [pad]);
    (pad.axes as number[])[1] = -1;
    set(PAD.L3, true); d.update(0.016, false);
    set(PAD.L3, false); d.update(0.016, false);
    expect(input.isDown('run')).toBe(true);
    (pad.axes as number[])[1] = 0; d.update(0.016, false);
    expect(input.isDown('run')).toBe(false);
  });
  it('Abziehen löst alles und meldet sich', () => {
    const { pad, set } = fakePad();
    let pads: (Gamepad | null)[] = [pad];
    const d = new GamepadDriver(input, () => pads);
    const gone = vi.fn(); d.onDisconnect = gone;
    set(PAD.A, true); d.update(0.016, false);
    pads = [null]; d.update(0.016, false);
    expect(gone).toHaveBeenCalledOnce();
    expect(input.isDown('interact')).toBe(false);
  });
});

describe('Gamepad im Menü', () => {
  const setup = () => {
    const { pad, set } = fakePad();
    const log: string[] = [];
    const ui = createUi(document.body, { skipConsentGate: true, onStart: () => log.push('start'), onResume() {}, onRestart() {}, onQuitToMenu() {}, onSettingsChange: (s) => log.push(`vol:${s.masterVolume}`), onConsent() {} });
    ui.setSettings({ lang: 'de', masterVolume: 0.5 }); ui.showMainMenu(); log.length = 0;
    const d = new GamepadDriver(input, () => [pad]);
    const tap = (i: number) => { set(i, true); d.update(0.016, true); set(i, false); d.update(0.016, true); input.endFrame(); };
    return { ui, log, tap, d, set };
  };
  const active = () => document.activeElement?.textContent;
  it('A startet das Spiel, ohne dass der Druck im Spiel ankommt', () => {
    const { log, tap } = setup();
    tap(PAD.A);
    expect(log).toEqual([]);
    expect(active()).toContain('Normal'); // empfohlener Grad ist vorgewählt
    tap(PAD.A);
    expect(log).toEqual(['start']);
    expect(input.wasPressed('interact')).toBe(false);
  });
  it('Auswahl, Reiter mit RB, Regler nach rechts, zurück mit B', () => {
    const { log, tap } = setup();
    tap(PAD.DOWN);
    expect(active()).toBe('Einstellungen');
    tap(PAD.A);
    tap(PAD.RB);
    expect(document.querySelector('.tab.cur')?.textContent).toBe('Ton');
    document.querySelector<HTMLInputElement>('.screen.on input[type=range]')!.focus();
    tap(PAD.RIGHT);
    expect(log.at(-1)).toBe('vol:0.55');
    tap(PAD.B);
    expect(document.querySelector('.screen.on h1')).not.toBeNull();
  });
  it('gehaltene Richtung wiederholt sich', () => {
    const { d, set } = setup();
    const seen: string[] = [];
    window.addEventListener('keydown', (e) => seen.push(e.code));
    set(PAD.DOWN, true);
    for (let i = 0; i < 40; i++) d.update(0.016, true);
    expect(seen.length).toBeGreaterThan(2);
    expect(seen.length).toBeLessThan(6);
  });
  it('Neubelegung fängt genau einen Knopf ab', () => {
    const { d, tap, log } = setup();
    const got: string[] = [];
    d.capture = (c) => got.push(c);
    tap(PAD.A);
    expect(got).toEqual(['Pad0']);
    expect(log).toEqual([]);
  });
});

describe('Gamepad ohne Kamera', () => {
  const setup = (faceKeys = true) => {
    const { pad, set } = fakePad();
    const d = new GamepadDriver(input, () => [pad]);
    d.faceKeys = faceKeys;
    const to = (i: number, on: boolean) => { set(i, on); d.update(0.016, false); };
    return { d, to, pad };
  };
  it('RB schließt die Augen, solange es gehalten wird', () => {
    const { to } = setup();
    to(PAD.RB, true);
    expect(input.isKeyDown(MOCK_KEYS.eyesClosed)).toBe(true);
    to(PAD.RB, false);
    expect(input.isKeyDown(MOCK_KEYS.eyesClosed)).toBe(false);
  });
  it('LB gibt jedem Knopf ein Gesicht, ohne die Spielaktion auszulösen', () => {
    const { d, to } = setup();
    to(PAD.LB, true);
    expect(d.grip).toBe(true);
    for (const [i, code] of Object.entries(FACE_GRIP)) {
      to(Number(i), true);
      expect(input.isKeyDown(code)).toBe(true);
      for (const a of ['interact', 'crouch', 'folder', 'flashlight', 'photo', 'skip']) expect(input.isDown(a)).toBe(false);
      to(Number(i), false);
      expect(input.isKeyDown(code)).toBe(false);
    }
    to(PAD.LB, false);
    to(PAD.A, true);
    expect(input.isDown('interact')).toBe(true);
  });
  it('Augen zu geht auch beim Lächeln; LB und A im selben Bild zählen zusammen', () => {
    const { pad, set } = fakePad();
    const d = new GamepadDriver(input, () => [pad]);
    d.faceKeys = true;
    set(PAD.LB, true); set(PAD.A, true); d.update(0.016, false);
    set(PAD.RB, true); d.update(0.016, false);
    expect(input.isDown('interact')).toBe(false);
    expect([MOCK_KEYS.smile, MOCK_KEYS.eyesClosed].every((k) => input.isKeyDown(k))).toBe(true);
  });
  it('jede Ersatz-Taste der Kamera liegt auch auf dem Gamepad', () => {
    const on = new Set([...Object.values(FACE_GRIP), MOCK_KEYS.eyesClosed]);
    for (const k of CAMERA_KEYS) { expect(on.has(k)).toBe(true); expect(faceLabel(k, 'pad')).toMatch(/^(RB|LB\+.+)$/); }
  });
  it('mit Kamera bleiben LB und RB frei', () => {
    const { d, to } = setup(false);
    to(PAD.LB, true); to(PAD.RB, true);
    expect(d.grip).toBe(false);
    expect(input.isKeyDown(MOCK_KEYS.eyesClosed)).toBe(false);
  });
});

describe('Gamepad: Rest', () => {
  it('Überspringen, Vorsummen und Hilfe haben Knöpfe und lassen sich tauschen', () => {
    input.setDevice('pad');
    expect(['skip', 'replay', 'help'].map((a) => input.label(a))).toEqual(['▶', '◀', 'View']);
    expect(rebind({}, 'crouch', 'Pad15', true)).toEqual({ crouch: 'Pad15', skip: 'Pad1' });
  });
  it('gesperrte Steuerung (Film) lässt kein Ducken eingerastet zurück', () => {
    input.enabled = false; input.padDown('Pad1'); input.padUp('Pad1'); input.enabled = true;
    expect(input.isDown('crouch')).toBe(false);
  });
  it('Knopfnamen folgen dem Controller', () => {
    setPadId('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)');
    expect(codeLabel('Pad0')).toBe('✕');
    setPadId('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)');
    expect(codeLabel('Pad0')).toBe('A');
  });
  it('Name am Steuerkreuz', () => {
    let n = '';
    for (const d of ['ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft']) n = dialName(n, d);
    expect(n).toBe('B');
  });
  it('Namensfeld nimmt Buchstaben vom Gamepad, A bestätigt', () => {
    const { pad, set } = fakePad();
    const d = new GamepadDriver(input, () => [pad]);
    const done = vi.fn();
    const scr = document.createElement('div'); scr.className = 'screen on';
    scr.append(buildNameEntry(undefined, done)); document.body.append(scr);
    scr.querySelector('input')!.focus();
    for (const i of [PAD.UP, PAD.RIGHT, PAD.UP, PAD.A]) { set(i, true); d.update(0.016, true); set(i, false); d.update(0.016, true); }
    expect(done).toHaveBeenCalledWith('AB');
  });
});
