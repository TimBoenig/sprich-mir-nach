import { beforeEach, describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/events';
import { SaveManager } from '../src/core/save';
import { DEFAULT_SETTINGS, type UiApi } from '../src/core/types';
import { Input } from '../src/core/input';
import uiModule from '../src/ui';

beforeEach(() => { document.body.innerHTML = '<div id="ui-root"></div>'; localStorage.clear(); });
const play = (s: SaveManager, act: 'act1' | 'act2' | 'act3', pct: number) => { s.data.act = act; s.data.flags.completeness = pct; s.checkpoint(`${act}.start`); };

describe('Spielstände', () => {
  it('alter Spielstand ist Kassette 1', () => {
    localStorage.setItem('horrorgame.save.v1', JSON.stringify({ version: 1, act: 'act2', checkpoint: 'act2.start', flags: { completeness: 40 } }));
    const s = new SaveManager(new EventBus());
    expect(s.load()).toBe(true);
    expect(s.slots().map((x) => x.used)).toEqual([true, false, false]);
    expect(s.slots()[0].completeness).toBe(40);
  });
  it('Slots sind getrennt und der gewählte bleibt nach einem Neustart', () => {
    const s = new SaveManager(new EventBus());
    play(s, 'act2', 30);
    s.selectSlot(3); s.reset(); play(s, 'act1', 5);
    const again = new SaveManager(new EventBus()); again.load();
    expect(again.slot).toBe(3);
    expect(again.data.act).toBe('act1');
    again.selectSlot(1);
    expect(again.data.act).toBe('act2');
    expect(again.data.flags.completeness).toBe(30);
  });
  it('neuer Slot behält die Kalibrierung, aber keinen Fortschritt', () => {
    const s = new SaveManager(new EventBus());
    s.setCalibration({ micVoiceDb: -30 }); play(s, 'act3', 60);
    s.selectSlot(2); s.reset();
    expect(s.data.calibration.micVoiceDb).toBe(-30);
    expect(s.data.flags).toEqual({});
    expect(s.slots()[0].used).toBe(true);
  });
  it('gelöschter Slot kommt durch späteres Speichern nicht zurück', () => {
    const s = new SaveManager(new EventBus());
    play(s, 'act2', 30);
    s.deleteSlot(1); s.write();
    expect(s.slots()[0].used).toBe(false);
  });
  it('kaputter Slot gilt als leer', () => {
    localStorage.setItem('horrorgame.save.v1.slot2', '{kaputt');
    expect(new SaveManager(new EventBus()).slots()[1].used).toBe(false);
  });
});

describe('Menüs für Spielstände und Gerät', () => {
  function ctxWithUi(prep?: (s: SaveManager) => void) {
    const bus = new EventBus(), save = new SaveManager(bus), input = new Input();
    prep?.(save);
    let ui: UiApi | null = null;
    const ctx: any = {
      bus, save, input, gamepad: { capture: null, rumble() {} }, get settings() { return save.settings; },
      services: { provide: (_n: string, i: UiApi) => { ui = i; } }, director: { act: 'boot' }, time: { now: 0 },
      completeness: { value: 0, protocol: () => [], clearProtocol() {}, give() {} },
      sensors: { mode: 'live', camera: { status: 'off' }, mic: { status: 'off', level: 0 }, isLost: () => false },
    };
    save.settings = { ...DEFAULT_SETTINGS, language: 'de' };
    uiModule.init(ctx);
    return { ctx, save, ui: ui as unknown as UiApi };
  }
  const button = (label: string, scope: ParentNode = document.querySelector('.screen.on')!) => [...scope.querySelectorAll('button')].find((b) => b.textContent === label)!;

  it('Neues Spiel überschreibt nichts: leere Kassette wählen', async () => {
    const { ui, save } = ctxWithUi((s) => play(s, 'act2', 30));
    const p = ui.openMenu('title', { hasSave: true });
    button('Aufnahmetag beginnen').click();
    const slots = document.querySelectorAll('.screen.on .slot');
    expect(slots).toHaveLength(3);
    expect(slots[0].textContent).toContain('AKT 2 · 30 %');
    button('Hier beginnen', slots[1]).click();
    document.querySelector<HTMLButtonElement>('.screen.on [data-first]')!.click(); // Schwierigkeit: Normal
    expect(await p).toBe('new');
    expect(save.slot).toBe(2);
    expect(save.slots()[0].used).toBe(true);
  });
  it('Überspielen und Löschen brauchen zwei Klicks', () => {
    const { ui, save } = ctxWithUi((s) => play(s, 'act2', 30));
    void ui.openMenu('title', { hasSave: true });
    button('Kassetten').click();
    button('Löschen').click();
    expect(save.slots()[0].used).toBe(true);
    button('Wirklich?').click();
    expect(save.slots()[0].used).toBe(false);
  });
  it('Taste im Menü neu belegen, ohne Kamera deren Ersatz-Taste ablehnen', () => {
    const { ui, save } = ctxWithUi();
    void ui.openMenu('settings');
    button('Steuerung').click();
    const key = () => document.querySelector<HTMLElement>('[data-keep="bind:interact:key"]')!;
    key().click();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyT' }));
    expect(save.settings.keyBindings).toEqual({ interact: 'KeyT' });
    expect(key().textContent).toBe('T');
    save.updateSettings({ useCamera: false });
    key().click();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC' }));
    expect(save.settings.keyBindings).toEqual({ interact: 'KeyT' });
    expect(document.querySelector('.toast')!.textContent).toContain('C');
  });
});
