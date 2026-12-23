import { describe, it, expect, beforeEach } from 'vitest';
import { EventBus } from '../src/core/events';
import { SaveManager } from '../src/core/save';
import { DEFAULT_SETTINGS, type UiApi } from '../src/core/types';
import uiModule, { fromCore, toCore, convertReplay } from '../src/ui';
import type { RecorderSample } from '../src/core/recorder';

function fakeCtx() {
  const bus = new EventBus();
  const save = new SaveManager(bus);
  let provided: UiApi | null = null;
  const ctx: any = {
    bus, save,
    get settings() { return save.settings; },
    services: { provide: (_n: string, impl: UiApi) => { provided = impl; } },
    director: { act: 'act2' },
    time: { now: 125 },
    completeness: { value: 40, protocol: () => [], clearProtocol() {}, give() { return 1; } },
    sensors: { mode: 'live', camera: { eyesClosed: false, faceVisible: true }, mic: { level: 0.2 }, isLost: () => false },
  };
  save.settings.language = 'en';
  uiModule.init(ctx);
  return { ctx, ui: provided as unknown as UiApi, save };
}
const click = (label: string) => [...document.querySelectorAll('button')].find((b) => b.textContent === label)!.click();

beforeEach(() => { document.body.innerHTML = '<div id="ui-root"></div>'; localStorage.clear(); });

describe('Einstellungs-Abbildung', () => {
  it('Kern ↔ UI verlustfrei für gemeinsame Felder', () => {
    const c = { ...DEFAULT_SETTINGS, language: 'en' as const, streamerMode: true, useCamera: false, sensorConsent: true };
    const s = fromCore(c);
    expect(s.useCamera).toBe(false);
    expect(s.reduceFlashes && s.subtitles).toBe(true);
    const back = toCore(s);
    expect(back.language).toBe('en');
    expect(back.useCamera).toBe(false);
    expect(back.streamerMode).toBe(true);
  });
});

describe('convertReplay', () => {
  it('macht relative Zeiten und findet Ereignisse', () => {
    const mk = (t: number, ev: string[]): RecorderSample => ({ t, phase: null, eyesClosed: false, faceVisible: true, gesture: null, headRoll: 0, micLevel: 0.3, micPeak: 0.3, speaking: false, events: ev });
    const r = convertReplay([mk(10, []), mk(12, ['horror:scare']), mk(15, [])]);
    expect(r.samples[0].t).toBe(-5000);
    expect(r.samples[2].t).toBe(0);
    expect(r.samples[1].eventKey).toBe('horror:scare');
    expect(r.protocol).toHaveLength(1);
  });
});

describe('Menü-Verträge des Kerns', () => {
  it('title → new / continue', async () => {
    const { ui } = fakeCtx();
    const p = ui.openMenu('title', { hasSave: true });
    click('Continue');
    expect(await p).toBe('continue');
    const q = ui.openMenu('title', { hasSave: false });
    expect([...document.querySelectorAll('button')].some((b) => b.textContent === 'Continue')).toBe(false);
    click('Begin recording day');
    document.querySelector<HTMLButtonElement>('.screen.on [data-first]')!.click(); // Schwierigkeit: Normal
    expect(await q).toBe('new');
  });
  it('optin → live / mic / back und speichert die Einwilligung über den Kern', async () => {
    const { ui, save } = fakeCtx();
    const p = ui.openMenu('optin');
    click('Play with camera and microphone (recommended)');
    expect(await p).toBe('live');
    expect(save.settings.sensorConsent).toBe(true);
    const q = ui.openMenu('optin');
    click('Play with microphone only');
    expect(await q).toBe('mic');
    expect(save.settings.useCamera).toBe(false);
    const r = ui.openMenu('optin');
    document.querySelector<HTMLButtonElement>('.screen.on [data-back]')!.click();
    expect(await r).toBe('back');
  });
  it('pause → resume / quit', async () => {
    const { ui } = fakeCtx();
    const p = ui.openMenu('pause');
    click('Resume');
    expect(await p).toBe('resume');
    const q = ui.openMenu('pause');
    click('Back to menu');
    expect(await q).toBe('quit');
  });
  it('death → retry, mit Karte und Ursache', async () => {
    const { ui } = fakeCtx();
    const p = ui.openMenu('death', { cause: 'x', explanation: 'Du hast geschrien.', replay: [], deaths: 3 });
    expect(document.body.textContent).toContain('Du hast geschrien.');
    expect(document.querySelector('.fail.on canvas')).not.toBeNull();
    click('Try again');
    expect(await p).toBe('retry');
  });
  it('closeMenu löst offene Menüs auf', async () => {
    const { ui } = fakeCtx();
    const p = ui.openMenu('pause');
    ui.closeMenu();
    expect(await p).toBeUndefined();
    expect(ui.isMenuOpen()).toBe(false);
  });
  it('Untertitel und Hinweis erscheinen', () => {
    const { ui } = fakeCtx();
    ui.subtitle('Bitte lächeln.', { speaker: 'Juna' });
    ui.showPrompt('Tür öffnen');
    expect(document.querySelector('.caption .cap-name')?.textContent).toBe('Juna');
    expect(document.querySelector('.caption .cap-text')?.textContent).toBe('Bitte lächeln.');
    expect(document.querySelector('.caption')?.classList.contains('spk-juna')).toBe(true);
    expect(document.body.textContent).toContain('E Tür öffnen');
  });
});

describe('Story-Menüs', () => {
  const lines = ['A0_FORM_01', 'A0_FORM_02', 'A0_FORM_03', 'A0_FORM_04', 'A0_FORM_05', 'A0_FORM_06', 'A0_FORM_07', 'A0_FORM_08', 'A0_FORM_09', 'A0_FORM_10'];
  it('Formular: Unterschreiben erst nach drei Kästchen', async () => {
    const { ui } = fakeCtx();
    const p = ui.openMenu('consentForm', { lines });
    const sign = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Unterschreiben')!;
    expect(sign.disabled).toBe(true);
    const boxes = [...document.querySelectorAll<HTMLInputElement>('.form input[type=checkbox]')];
    expect(boxes).toHaveLength(3);
    boxes.forEach((b) => { b.checked = true; b.dispatchEvent(new Event('change')); });
    expect(sign.disabled).toBe(false);
    sign.click();
    expect(await p).toBe('signed');
    expect(ui.isMenuOpen()).toBe(false); // Formular muss nach der Unterschrift zu sein
  });
  it('Namenseingabe liefert Namen oder leer', async () => {
    const { ui } = fakeCtx();
    const p = ui.openMenu('nameEntry', { line: 'A1_EMP_07' });
    const inp = document.querySelector<HTMLInputElement>('input.text')!;
    inp.value = ' Mia ';
    click('Continue');
    expect(await p).toBe('Mia');
    const q = ui.openMenu('nameEntry', {});
    click('Rather not say');
    expect(await q).toBe('');
  });
  it('Abspann zeigt Zeilen, Vollständigkeit, Protokoll', async () => {
    const { ui } = fakeCtx();
    const p = ui.openMenu('credits', { ending: 'b', lines: ['ABS_01', 'ABS_02'], completeness: 100, protocol: [{ tMs: 5000, kindKey: 'give.scream', gave: 8 }] });
    expect(document.body.textContent).toContain('It leaves.');
    expect(document.body.textContent).toContain('Deine Stimme und dein Bild haben dieses Gerät nie verlassen');
    expect(document.body.textContent).toContain('+8 %');
    click('Back to title');
    expect(await p).toBe('ok');
  });
});
