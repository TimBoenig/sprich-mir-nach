import { describe, it, expect, beforeEach, vi } from 'vitest';
import { keys, t, setLang, formatTime } from '../src/ui/i18n';
import { sanitize, defaultSettings, applyStreamRules } from '../src/ui/settings';
import { bucketSamples } from '../src/ui/failcard';
import { createUi } from '../src/ui/ui';

describe('i18n', () => {
  it('DE und EN haben dieselben Schlüssel', () => {
    expect(keys('de').sort()).toEqual(keys('en').sort());
  });
  it('ersetzt Variablen und fällt auf den Schlüssel zurück', () => {
    setLang('en');
    expect(t('fail.percent', { n: 94 })).toBe('Keepsake 0417: 94% complete');
    expect(t('does.not.exist')).toBe('does.not.exist');
    setLang('de');
  });
  it('formatiert Zeit', () => { expect(formatTime(754000)).toBe('12:34'); });
});

describe('Zielkasten', () => {
  const state = (o: object): Parameters<ReturnType<typeof createUi>['updateHud']>[0] => ({
    act: 3, decay: 0, tasks: [], completeness: 30, sensors: { cam: 'ok', mic: 'ok', micLevel: 0, eyesClosed: false }, ...o,
  } as never);
  it('zeigt Regel, Wozu, Zähler und den Grund für die Prozentzahl, in der Pause auch ohne Anlass', () => {
    document.body.innerHTML = '';
    const root = document.createElement('div'); document.body.append(root);
    const ui = createUi(root, { onResume() {}, onQuitToMenu() {}, controls: () => [] } as never, defaultSettings());
    const objective = { id: 1, text: 'Ziel', count: '1 von 3', why: 'Wozu', rule: { yes: 'Hilft', no: 'Kostet' }, ruleOn: true };
    ui.startHud();
    ui.updateHud(state({ objective, change: { n: -4, text: 'Gelöscht' } }));
    expect(root.querySelector('.hud .obj-text')?.textContent).toBe('Ziel (1 von 3)');
    expect(root.querySelector('.hud .obj-rule')?.textContent).toBe('HilftKostet');
    expect(root.querySelector('.hud .obj-why')).toBeNull();
    expect(root.querySelector('.change.down')?.textContent).toBe('−4%Gelöscht');
    ui.updateHud(state({ objective: { ...objective, ruleOn: false } }));
    expect(root.querySelector('.hud .obj-rule')).toBeNull();
    expect(root.querySelector('.change')).toBeNull();
    ui.showPause();
    expect(root.querySelector('.pause-side')?.textContent).toContain('WozuHilftKostet');
    expect(root.querySelector('.tag.percent')?.textContent).toMatch(/100 ?%/);
  });
  it('blendet Gelesenes aus, zeigt es in der Pause weiter und leert das Bild bei einem Schreck', () => {
    document.body.innerHTML = '';
    const root = document.createElement('div'); document.body.append(root);
    const ui = createUi(root, { onResume() {}, onQuitToMenu() {}, controls: () => [] } as never, defaultSettings());
    const on = (q: string): boolean => root.querySelector(q)!.classList.contains('on');
    const objective = { id: 1, text: 'Ziel', on: true, extras: ['why'], why: 'Wozu', rule: { yes: 'Hilft', no: 'Kostet' }, hint: 'Tipp' };
    ui.startHud();
    ui.updateHud(state({ objective, percentOn: true }));
    expect([on('.hud .tasks'), on('.hud .complete'), on('.hud .plan'), on('.hud .loud')]).toEqual([true, true, false, false]);
    expect(root.querySelector('.hud .obj')!.textContent).toBe('ZielWozu');
    ui.updateHud(state({ objective: { ...objective, on: false }, percentOn: false, hush: true }));
    expect([on('.hud .tasks'), on('.hud .complete'), root.querySelector('.ui-root')!.classList.contains('hush')]).toEqual([false, false, true]);
    ui.showPause();
    expect(root.querySelector('.pause-side')?.textContent).toContain('ZielWozuHilftKostetTipp');
    // Wer nachts zu laut ist, sieht kurz den Pegel, außer eine Mikro-Aufgabe zeigt ihn schon.
    const loud = { cam: 'ok', mic: 'ok', micLevel: 0.9, eyesClosed: false };
    ui.updateHud(state({ sensors: loud, coached: true }));
    expect(on('.hud .loud')).toBe(false);
    ui.updateHud(state({ sensors: loud }));
    expect(on('.hud .loud')).toBe(true);
  });
});

describe('settings', () => {
  it('bereinigt manipulierte Werte', () => {
    const s = sanitize({ masterVolume: 99, uiScale: -4, lang: 'xx', consent: { given: 'yes' }, streamSafe: true });
    expect(s.masterVolume).toBe(1);
    expect(s.uiScale).toBe(0.8);
    expect(s.consent.given).toBe(false);
    expect(s.reduceFlashes && s.subtitles).toBe(true);
  });
  it('Stream-Modus erzwingt Flash-Reduktion', () => {
    const s = applyStreamRules({ ...defaultSettings(), streamSafe: true });
    expect(s.reduceFlashes).toBe(true);
  });
  it('Einwilligung ist standardmäßig nicht erteilt', () => { expect(defaultSettings().consent.given).toBe(false); });
});

describe('Replay-Karte', () => {
  it('bündelt Messpunkte und erhält Spitzen und Ereignisse', () => {
    const s = Array.from({ length: 100 }, (_, i) => ({ t: i * 100, micLevel: i === 50 ? 1 : 0.1, eyesClosed: false, gazeOnTarget: true, eventKey: i === 70 ? 'x' : undefined }));
    const b = bucketSamples(s, 10);
    expect(b).toHaveLength(10);
    expect(Math.max(...b.map((x) => x.micLevel))).toBe(1);
    expect(b.some((x) => x.eventKey === 'x')).toBe(true);
  });
  it('leere Eingabe ergibt leere Ausgabe', () => { expect(bucketSamples([], 5)).toEqual([]); });
});

describe('createUi', () => {
  let open: { destroy(): void } | null = null;
  beforeEach(() => { open?.destroy(); open = null; document.body.innerHTML = ''; localStorage.clear(); });
  const mk = () => {
    const log: string[] = [];
    const ui = createUi(document.body, { onStart: () => log.push('start'), onResume: () => log.push('resume'), onRestart: () => {}, onQuitToMenu: () => {}, onSettingsChange: () => {}, onConsent: (c) => log.push(`consent:${c.camera}`) });
    open = ui;
    ui.setSettings({ lang: 'de' });
    return { ui, log };
  };
  const click = (label: string) => [...document.querySelectorAll('button')].find((b) => b.textContent === label)!.click();
  it('verlangt Einwilligung vor dem ersten Start', () => {
    const { log } = mk();
    click('Aufnahmetag beginnen');
    expect(log).toEqual([]);
    expect(document.body.textContent).toContain('nichts wird hochgeladen');
    expect(document.body.textContent).toContain('bleibt mit dem Spielstand auf diesem Gerät');
    click('Mit Kamera und Mikrofon spielen (empfohlen)');
    expect(log).toEqual(['consent:true', 'start']);
  });
  it('die Kamera ist freiwillig, ohne Mikrofon gibt es keinen Knopf', () => {
    const { ui, log } = mk();
    click('Aufnahmetag beginnen');
    expect(document.body.textContent).toContain('Ohne Mikrofon beginnt dieses Spiel nicht');
    click('Nur mit Mikrofon spielen');
    expect(ui.getSettings().useCamera).toBe(false);
    expect(ui.getSettings().consent.mic).toBe(true);
    expect(log).toEqual(['consent:false', 'start']);
  });
  it('zeigt Scheitern, Ursache, Karte und gefährliche Texte nur als Text', () => {
    const { ui } = mk();
    ui.showFail({ causeKey: '<img src=x onerror=1>', protocol: [{ tMs: 1000, kindKey: '<b>x</b>', gave: 5 }], completeness: 100, act: 1, sectorKey: 'room.booth', runMs: 1000, deaths: 1, samples: [] });
    expect(document.querySelector('img')).toBeNull();
    expect(document.querySelector('.fail.on canvas')).not.toBeNull();
  });
  it('Schäden setzen Klassen, clearDamage entfernt sie', () => {
    const { ui } = mk();
    ui.startHud();
    ui.applyDamage('distort', 1);
    expect(document.querySelector('.ui-root')!.classList.contains('dmg-distort')).toBe(true);
    ui.clearDamage();
    expect(document.querySelector('.ui-root')!.classList.contains('dmg-distort')).toBe(false);
  });
  it('Störimpuls-Regler 0 unterdrückt Schäden', () => {
    const { ui } = mk();
    ui.setSettings({ dreadScale: 0 });
    ui.startHud();
    ui.applyDamage('distort', 1);
    expect(document.querySelector('.ui-root')!.classList.contains('dmg-distort')).toBe(false);
  });
  it('Esc geht in den Einstellungen eine Seite zurück, Pfeile wechseln Reiter und Spalte', () => {
    mk();
    const key = (code: string) => (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true, cancelable: true }));
    click('Einstellungen');
    key('ArrowDown');
    expect(document.querySelector('.tab.cur')?.textContent).toBe('Ton');
    key('ArrowRight');
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Gesamtlautstärke');
    key('Escape');
    expect(document.querySelector('.screen.on .logo')).not.toBeNull();
  });
  it('hält den Untertitel in der Pause an', () => {
    vi.useFakeTimers();
    try {
      const { ui } = mk();
      ui.startHud();
      const cap = document.querySelector('.caption:not(.preview)')!;
      ui.subtitle('Bitte lächeln.', { speaker: 'Juna', duration: 2 });
      vi.advanceTimersByTime(1000);
      ui.setPaused(true);
      vi.advanceTimersByTime(60000);
      expect(cap.classList.contains('on')).toBe(true);
      ui.setPaused(false);
      vi.advanceTimersByTime(3000);
      expect(cap.classList.contains('on')).toBe(false);
    } finally { vi.useRealTimers(); }
  });
  it('nennt Rolle und Quelle nur beim Sprecherwechsel', () => {
    const { ui } = mk();
    const cap = document.querySelector('.caption:not(.preview)')!;
    ui.subtitle('Eins.', { speaker: 'Juna', duration: 1 });
    expect(cap.classList.contains('again')).toBe(false);
    ui.subtitle('Zwei.', { speaker: 'Juna', duration: 1 });
    expect(cap.classList.contains('again')).toBe(true);
    ui.subtitle('Drei.', { speaker: 'Radio', duration: 1 });
    expect(cap.classList.contains('again')).toBe(false);
  });
});
