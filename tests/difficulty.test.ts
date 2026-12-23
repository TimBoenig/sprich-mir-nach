import { beforeEach, describe, expect, it } from 'vitest';
import { DIFFICULTIES, DIFFICULTY, RECOMMENDED, rulesFor } from '../src/core/difficulty';
import { Completeness } from '../src/core/completeness';
import { EventBus } from '../src/core/events';
import { Input } from '../src/core/input';
import { SaveManager } from '../src/core/save';
import { DEFAULT_SETTINGS, type Settings, type UiApi } from '../src/core/types';
import { eased, NACHGAENGER } from '../src/dread/nachgaenger';
import { OpenEyes } from '../src/horror/mechanics/openEyes';
import { tuningFor } from '../src/horror/tuning';
import { DIFFICULTY_TUNING } from '../src/sensor/camera/module';
import { backFromFull } from '../src/story/phases/endings';
import { PACE } from '../src/story/extras/flucht';
import uiModule from '../src/ui';

type D = Settings['difficulty'];
const manager = () => new SaveManager(new EventBus());
const saved = (s: SaveManager, d: D) => { s.nextDifficulty = d; s.reset(); s.data.act = 'act2'; s.checkpoint('act2.blind1'); };
beforeEach(() => { document.body.innerHTML = '<div id="ui-root"></div>'; localStorage.clear(); });

describe('Regeln je Grad', () => {
  it('Normal ist empfohlen, voreingestellt und verändert nichts', () => {
    expect(RECOMMENDED).toBe('donation');
    expect(DEFAULT_SETTINGS.difficulty).toBe(RECOMMENDED);
    const { restartCap, restartAtHalf, touches, ...factors } = DIFFICULTY.donation;
    expect(Object.values(factors).every((v) => v === 1)).toBe(true);
    expect([restartCap, restartAtHalf, touches]).toEqual([75, true, 3]);
    expect(rulesFor('quatsch' as D)).toBe(DIFFICULTY.donation);
  });
  it('Leicht < Normal < Schwer', () => {
    const [a, b, c] = DIFFICULTIES.map((d) => DIFFICULTY[d]);
    for (const k of ['gain', 'floor', 'chase'] as const) { expect(a[k]).toBeLessThan(b[k]); expect(b[k]).toBeLessThan(c[k]); }
    for (const k of ['mercy', 'hauntGap', 'touches'] as const) { expect(a[k]).toBeGreaterThan(b[k]); expect(b[k]).toBeGreaterThan(c[k]); }
  });
  it('Schwer bleibt fair: wer rennt, entkommt; Atmen zählt nie; die Kamera erkennt wie auf Normal', () => {
    const RUN = 3.4;
    expect(PACE.middle * DIFFICULTY.full.chase).toBeLessThan(RUN);
    for (const act of ['act2', 'act3', 'act4'] as const) expect(tuningFor(act, 'full').marginDb).toBeGreaterThanOrEqual(6);
    expect(DIFFICULTY_TUNING.full).toEqual(DIFFICULTY_TUNING.donation);
    expect(eased(NACHGAENGER[4], DIFFICULTY.donation)).toEqual(NACHGAENGER[4]);
    expect(eased(NACHGAENGER[4], DIFFICULTY.full).grace).toBeGreaterThan(1.5);
  });
  it('Fehler und Löschen skalieren, auch auf Schwer löscht Juna etwas', () => {
    const run = (difficulty: D) => {
      const flags = new Map<string, unknown>([['completeness', 40]]);
      const c = new Completeness({ get: (k: string, f: unknown) => flags.get(k) ?? f, set: (k: string, v: unknown) => flags.set(k, v) } as never, new EventBus(), () => ({ ...DEFAULT_SETTINGS, difficulty }), () => 0);
      const gave = c.give('give.noise', 10);
      expect(c.erase(8)).toBe(true);
      return [gave, 40 + gave - c.value];
    };
    expect(run('visit')).toEqual([5, 8]);
    expect(run('donation')).toEqual([10, 8]);
    expect(run('full')).toEqual([15, 4]);
  });
  it('Schonfrist nach der Warnung hängt am Grad', () => {
    const givesAt = (mercy: number) => { const e = new OpenEyes(mercy); for (let t = 0; t < 10; t += 0.05) if (e.update({ t, eyesClosed: false }) === 'give') return t; return Infinity; };
    expect(givesAt(DIFFICULTY.visit.mercy)).toBeGreaterThan(givesAt(1) + 1);
    expect(givesAt(DIFFICULTY.full.mercy)).toBeLessThan(givesAt(1));
  });
  it('nach 100 %: Schwer beginnt den ganzen Akt neu, die anderen die zweite Hälfte', () => {
    const flags = new Map<string, unknown>([['completeness_at_act3', 90], ['completeness_at_act3.show', 90]]);
    const back = (difficulty: D) => backFromFull({ settings: { difficulty }, flags: { has: (k: string) => flags.has(k), get: (k: string, f: unknown) => flags.get(k) ?? f } } as never, 'act3');
    expect(back('donation')).toMatchObject({ half: { phase: 'act3.show' }, value: 75 });
    expect(back('visit').value).toBe(50);
    expect(back('full')).toEqual({ half: undefined, value: 65 });
  });
});

describe('Grad im Spielstand', () => {
  it('jede Kassette behält ihren Grad, auch nach einem Neustart', () => {
    const s = manager();
    saved(s, 'full');
    s.selectSlot(2); saved(s, 'visit');
    expect(s.slots().map((x) => x.difficulty)).toEqual(['full', 'visit', 'donation']);
    s.selectSlot(1);
    expect(s.settings.difficulty).toBe('full');
    s.selectSlot(2);
    const again = manager(); again.load();
    expect(again.settings.difficulty).toBe('visit');
  });
  it('Spielstände von früher sind Normal, egal was zuletzt eingestellt war', () => {
    localStorage.setItem(SaveManager.SETTINGS_KEY, JSON.stringify({ difficulty: 'full' }));
    localStorage.setItem(SaveManager.KEY, JSON.stringify({ version: 1, act: 'act2', checkpoint: 'act2.blind1', flags: {} }));
    const s = manager(); s.load();
    expect(s.settings.difficulty).toBe('donation');
  });
  it('Umstellen mitten im Spiel ändert auf der Platte nur den Grad', () => {
    const s = manager();
    saved(s, 'donation');
    s.data.flags.halb = true;
    s.updateSettings({ difficulty: 'visit' });
    s.selectSlot(1);
    expect(s.settings.difficulty).toBe('visit');
    expect(s.data.flags.halb).toBeUndefined();
  });
  it('wer vor dem Start umkehrt, verändert den alten Stand nicht', () => {
    const s = manager();
    saved(s, 'visit');
    s.nextDifficulty = 'full';
    const again = manager(); again.load();
    expect(again.settings.difficulty).toBe('visit');
    expect(s.settings.difficulty).toBe('visit');
  });
});

describe('Auswahl im Menü', () => {
  function open(prep?: (s: SaveManager) => void) {
    const bus = new EventBus(), save = new SaveManager(bus);
    save.settings = { ...DEFAULT_SETTINGS, language: 'de' };
    prep?.(save);
    let ui: UiApi | null = null;
    uiModule.init({
      bus, save, input: new Input(), gamepad: { capture: null, rumble() {} }, get settings() { return save.settings; },
      services: { provide: (_n: string, i: UiApi) => { ui = i; } }, director: { act: 'boot' }, time: { now: 0 },
      completeness: { value: 0, protocol: () => [], clearProtocol() {}, give() {} },
      sensors: { mode: 'live', camera: { status: 'off' }, mic: { status: 'off', level: 0 }, isLost: () => false },
    } as never);
    return { save, ui: ui as unknown as UiApi };
  }
  const button = (label: string) => [...document.querySelectorAll<HTMLButtonElement>('.screen.on button')].find((b) => b.textContent!.startsWith(label))!;

  it('Neues Spiel fragt nach dem Grad, Normal ist empfohlen und vorgewählt', async () => {
    const { ui, save } = open();
    const p = ui.openMenu('title', { hasSave: false });
    button('Aufnahmetag beginnen').click();
    expect(document.querySelectorAll('.screen.on .grade')).toHaveLength(3);
    expect(button('Normal').textContent).toContain('empfohlen');
    expect(document.activeElement).toBe(button('Normal'));
    button('Schwer').click();
    expect(await p).toBe('new');
    save.reset();
    expect(save.settings.difficulty).toBe('full');
    expect(save.data.difficulty).toBe('full');
  });
  it('auch auf einer leeren Kassette, und Zurück führt zu den Kassetten', async () => {
    const { ui, save } = open((s) => saved(s, 'visit'));
    const p = ui.openMenu('title', { hasSave: true });
    button('Aufnahmetag beginnen').click();
    expect(document.querySelector('.screen.on .slot')!.textContent).toContain('Leicht');
    button('Hier beginnen').click();
    button('Zurück').click();
    expect(document.querySelectorAll('.screen.on .slot')).toHaveLength(3);
    button('Hier beginnen').click();
    button('Normal').click();
    expect(await p).toBe('new');
    save.reset();
    expect([save.slot, save.settings.difficulty]).toEqual([2, 'donation']);
  });
  it('in den Einstellungen umstellbar', () => {
    const { ui, save } = open();
    void ui.openMenu('settings');
    const sel = document.querySelector<HTMLSelectElement>('select[aria-label="Schwierigkeit"]')!;
    expect([...sel.options].map((o) => o.textContent)).toEqual(['Leicht', 'Normal (empfohlen)', 'Schwer']);
    sel.value = 'visit'; sel.dispatchEvent(new Event('change'));
    expect(save.settings.difficulty).toBe('visit');
  });
});
