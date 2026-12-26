/**
 * Einstellungen rund ums Gerät: „Steuerung“ (Tasten, Gamepad, Maus), „Bild“ (Fenster, Auflösung, Bildrate)
 * und die Geräteauswahl unter „Kamera & Mikro“. Spricht direkt mit dem Kern; ui.ts zeigt nur die Reiter an.
 */
import { deviceCheck } from './device-check';
import { codeLabel, rebind, buildBindings, PAD_REBINDABLE, REBINDABLE, type GameContext, type Settings as CoreSettings } from '@core';
import { CAMERA_KEYS } from '@core/sensors';
import { FACE_BUTTONS } from '@core/gamepad';
import type { SettingsTab, Widgets } from './types';
import { getDesktop, WINDOW_SIZES, type DisplaySettings } from '../platform/desktop';
import { btn, el } from './dom';
import { DEFAULT_SETTINGS } from '@core';
import { percent, t } from './i18n';

/** Tasten, die das Spiel oder der Rahmen selbst braucht. */
const RESERVED = /^(Escape|F\d+|Meta.*|Enter|Insert|ContextMenu|OSLeft|OSRight)$/;

/** Ausgangswerte einiger Einstellungen. */
function pick(keys: (keyof CoreSettings)[]): Partial<CoreSettings> { return Object.fromEntries(keys.map((k) => [k, structuredClone(DEFAULT_SETTINGS[k])])); }

export function controlsTab(ctx: GameContext): SettingsTab {
  const set = (p: Partial<CoreSettings>) => ctx.save.updateSettings(p);
  let waiting: (() => void) | null = null;

  /** Wartet auf eine Taste, Maustaste oder einen Gamepad-Knopf. */
  function listen(pad: boolean, done: (code: string | null) => void): void {
    waiting?.();
    const stop = () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('mousedown', onMouse, true);
      ctx.gamepad.capture = null;
      waiting = null;
    };
    const finish = (c: string | null) => { stop(); done(c); };
    const onKey = (e: KeyboardEvent) => { e.preventDefault(); e.stopImmediatePropagation(); if (e.code === 'Escape') finish(null); else if (!pad) finish(e.code); };
    const onMouse = (e: MouseEvent) => { e.preventDefault(); e.stopImmediatePropagation(); finish(pad ? null : `Mouse${e.button}`); };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('mousedown', onMouse, true);
    // Beim Belegen einer Taste bricht ein Gamepad-Knopf ab, damit niemand festhängt.
    ctx.gamepad.capture = (c) => finish(pad ? c : null);
    waiting = () => finish(null);
  }

  return {
    id: 'controls',
    reset: () => set(pick(['keyBindings', 'padBindings', 'mouseSensitivity', 'padSensitivity', 'invertY', 'padVibration', 'padDeadzone', 'padSwapSticks', 'padAssist', 'toggleRun', 'toggleCrouch'])),
    label: () => t('set.tab.controls'),
    leave: () => waiting?.(),
    build(w: Widgets) {
      const s = ctx.settings;
      const now = buildBindings(s.keyBindings, s.padBindings);
      const msg = el('p', 'hint bindmsg', t('bind.hint'));
      const cell = (action: string, pad: boolean): HTMLElement => {
        const code = now[action].find((c) => c.startsWith('Pad') === pad);
        const b = btn(codeLabel(code), 'key', () => {
          b.textContent = t(pad ? 'bind.pressPad' : 'bind.press');
          listen(pad, (c) => {
            const keep = `bind:${action}:${pad ? 'pad' : 'key'}`;
            if (!c) { w.redraw(keep); return; }
            const sensorKey = !ctx.settings.useCamera && (pad ? FACE_BUTTONS : CAMERA_KEYS).includes(c);
            if (RESERVED.test(c) || sensorKey) {
              w.redraw(keep, t(sensorKey ? 'bind.sensorKey' : 'bind.reserved', { key: codeLabel(c) }));
              return;
            }
            set(pad ? { padBindings: rebind(ctx.settings.padBindings, action, c, true) } : { keyBindings: rebind(ctx.settings.keyBindings, action, c) });
            w.redraw(keep);
          });
        });
        b.dataset.keep = `bind:${action}:${pad ? 'pad' : 'key'}`;
        b.setAttribute('aria-label', `${t(`act.${action}`)}, ${t(pad ? 'bind.pad' : 'bind.key')}: ${b.textContent}`);
        return b;
      };
      const table = el('div', 'bindings', el('span', 'bh', ''), el('span', 'bh', t('bind.key')), el('span', 'bh', t('bind.pad')));
      for (const a of REBINDABLE) table.append(el('span', 'bl', t(`act.${a}`)), cell(a, false), PAD_REBINDABLE.includes(a) ? cell(a, true) : el('span', 'fixed', t('bind.stick')));
      // Am Gamepad belegbar, auf der Tastatur fest
      for (const a of PAD_REBINDABLE.filter((x) => !REBINDABLE.includes(x))) table.append(el('span', 'bl', t(`act.${a}`)), el('span', 'fixed', a === 'replay' ? 'R' : codeLabel(now[a][0])), cell(a, true));
      return [
        ...w.slider(t('set.mouseSens'), s.mouseSensitivity, 0.2, 3, 0.1, (v) => set({ mouseSensitivity: v }), undefined, percent),
        ...w.check(t('set.invertY'), s.invertY, (v) => set({ invertY: v })),
        ...w.check(t('set.toggleRun'), s.toggleRun, (v) => set({ toggleRun: v })),
        ...w.check(t('set.toggleCrouch'), s.toggleCrouch, (v) => set({ toggleCrouch: v }), t('set.toggle.hint')),
        el('h3', '', t('bind.pad')),
        ...w.slider(t('set.padSens'), s.padSensitivity, 0.2, 3, 0.1, (v) => set({ padSensitivity: v }), undefined, percent),
        ...w.slider(t('set.padDeadzone'), s.padDeadzone, 0.05, 0.4, 0.01, (v) => set({ padDeadzone: v }), t('set.padDeadzone.hint'), percent),
        ...w.check(t('set.padSwap'), s.padSwapSticks, (v) => set({ padSwapSticks: v })),
        ...w.check(t('set.padAssist'), s.padAssist, (v) => set({ padAssist: v }), t('set.padAssist.hint')),
        ...w.check(t('set.vibration'), s.padVibration, (v) => { set({ padVibration: v }); if (v) ctx.gamepad.rumble(0.6, 200); }),
        el('h3', '', t('bind.title')),
        msg, table,
      ];
    },
  };
}

export function displayTab(ctx: GameContext): SettingsTab {
  const set = (p: Partial<CoreSettings>) => ctx.save.updateSettings(p);
  return {
    id: 'display',
    reset: () => set(pick(['graphics', 'renderScale', 'fpsLimit', 'brightness', 'fov'])),
    label: () => t('set.tab.display'),
    build(w: Widgets) {
      const s = ctx.settings;
      const out: Node[] = [];
      // Drei Türen im Dunkeln: Die linke soll man gerade nicht mehr sehen.
      const test = el('div', 'bright-test', el('i'), el('i'), el('i'));
      shade(test, s.brightness);
      out.push(...w.slider(t('set.brightness'), s.brightness, 0.5, 1.5, 0.05, (v) => { set({ brightness: v }); shade(test, v); }, t('set.brightness.hint'), percent), test);
      out.push(...w.slider(t('set.fov'), s.fov, 60, 100, 1, (v) => set({ fov: v }), undefined, (v) => `${Math.round(v)}°`));
      const desk = getDesktop();
      if (desk) {
        const d = desk.display.get();
        const change = (p: Partial<DisplaySettings>, keep: string) => { desk.display.set(p); w.redraw(keep); };
        out.push(w.select(t('set.window'), d.fullscreen ? 'full' : 'window', [['full', t('set.window.full')], ['window', t('set.window.window')]], (v) => change({ fullscreen: v === 'full' }, t('set.window'))));
        if (!d.fullscreen) {
          const cur = `${d.width}x${d.height}`;
          const sizes = [...new Set([...WINDOW_SIZES, cur])];
          out.push(w.select(t('set.windowSize'), cur, sizes.map((x) => [x, x.replace('x', ' × ')]), (v) => { const [width, height] = v.split('x').map(Number); change({ width, height }, t('set.windowSize')); }));
        }
        out.push(...w.check(t('set.vsync'), d.vsync, (v) => change({ vsync: v }, t('set.vsync')), d.vsync !== d.vsyncActive ? t('set.vsync.restart') : undefined));
        if (d.vsync !== d.vsyncActive) out.push(btn(t('set.restartNow'), 'ghost', () => desk.relaunch()));
      } else if (ctx.services.tryGet('browser')) {
        out.push(...w.check(t('set.window.full'), s.fullscreen, (v) => ctx.services.get('browser').set(v), t('set.window.full.hint')));
      }
      out.push(w.select(t('set.renderScale'), String(s.renderScale), [1, 0.85, 0.7, 0.5].map((v): [string, string] => [String(v), percent(v)]), (v) => set({ renderScale: Number(v) })));
      out.push(el('p', 'hint', t('set.renderScale.hint')));
      out.push(w.select(t('set.fps'), String(s.fpsLimit), [['0', t('set.fps.none')], ['30', '30'], ['60', '60'], ['120', '120'], ['144', '144']], (v) => set({ fpsLimit: Number(v) })));
      const report = reportButton(() => ctx.services.get('report').copy());
      out.push(report, el('p', 'hint', t('report.hint')));
      return out;
    },
  };
}

/** Lichtwerte der drei Felder, durch dieselbe Kurve wie das Spielbild (src/world/style/post.ts). */
const PATCHES = [0.0011, 0.006, 0.03];
function shade(box: HTMLElement, brightness: number): void {
  PATCHES.forEach((lin, i) => {
    const v = Math.round(255 * lin ** (1 / (2.2 * brightness)));
    (box.children[i] as HTMLElement).style.background = `rgb(${v},${Math.round(v * 0.94)},${Math.round(v * 0.84)})`;
  });
}

/** Unter „Grusel“: was den Körper stresst, einzeln abschwächbar. */
export function comfortRows(ctx: GameContext, w: Widgets): Node[] {
  const s = ctx.settings, set = (p: Partial<CoreSettings>) => ctx.save.updateSettings(p);
  return [
    ...w.check(t('set.softShocks'), s.softShocks, (v) => set({ softShocks: v }), t('set.softShocks.hint')),
    ...w.slider(t('set.motion'), s.cameraMotion, 0, 1, 0.1, (v) => set({ cameraMotion: v }), t('set.motion.hint'), percent),
  ];
}

/** Kopiert Bildrate, Grafikkarte und Fehler als Text. Die Beschriftung sagt, ob es geklappt hat. */
export function reportButton(copy: () => Promise<boolean>, cls = 'ghost'): HTMLButtonElement {
  const b = btn(t('report.copy'), cls, () => { void copy().then((ok) => { b.textContent = t(ok ? 'report.done' : 'report.fail'); }); });
  b.dataset.keep = 'report';
  return b;
}

/** Kamera- und Mikrofon-Auswahl samt Anzeige, ob beides ankommt. */
export function deviceRows(ctx: GameContext, w: Widgets): Node[] {
  const box = el('div', 'devices');
  const status = el('p', 'hint devstate', '');
  const check = deviceCheck(ctx);
  void (async () => {
    let list: MediaDeviceInfo[] = [];
    try { list = (await navigator.mediaDevices?.enumerateDevices?.()) ?? []; } catch { /* gesperrt */ }
    const row = (kind: 'videoinput' | 'audioinput', label: string, chosen: string, on: (id: string) => void): Node => {
      const devs = list.filter((d) => d.kind === kind && d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications');
      // Im Stream-Modus keine Gerätenamen: darin stehen oft echte Namen.
      const name = (d: MediaDeviceInfo, i: number) => (ctx.settings.streamerMode || !d.label ? `${label} ${i + 1}` : d.label);
      return w.select(label, devs.some((d) => d.deviceId === chosen) ? chosen : '', [['', t('set.device.default')], ...devs.map((d, i): [string, string] => [d.deviceId, name(d, i)])], on);
    };
    box.append(
      ...(ctx.settings.useCamera ? [row('videoinput', t('set.camera'), ctx.settings.cameraId, (id) => ctx.save.updateSettings({ cameraId: id }))] : []),
      row('audioinput', t('set.mic'), ctx.settings.micId, (id) => ctx.save.updateSettings({ micId: id })),
    );
    if (!list.some((d) => d.deviceId)) box.append(el('p', 'hint', t('set.device.locked')));
    else box.append(status, check.node);
  })();
  const timer = setInterval(() => {
    if (!box.isConnected) { clearInterval(timer); return; }
    check.update(0.15);
    const cam = ctx.sensors.camera, mic = ctx.sensors.mic;
    if (cam.status === 'off' && mic.status === 'off') { status.textContent = t('set.device.later'); return; }
    const bar = Math.round(Math.min(1, mic.level) * 12);
    status.textContent = `${t('set.camera')}: ${t(!ctx.sensors.cameraLive ? 'dev.keys' : cam.status !== 'live' ? 'dev.none' : cam.faceVisible ? 'dev.face' : 'dev.noface')}   ${t('set.mic')}: ${mic.status === 'live' ? '█'.repeat(bar).padEnd(12, '·') : t('dev.none')}`;
  }, 150);
  return [box, ...voiceRow(ctx)];
}

/** Die gespeicherten Sprachaufnahmen löschen, ohne den Spielstand oder die Einwilligung anzufassen. */
function voiceRow(ctx: GameContext): Node[] {
  const clips = ctx.services.tryGet('clips');
  if (!clips) return [];
  const hint = el('p', 'hint', t('set.voice.hint'));
  let armed = false;
  const b = btn(t('set.voice.delete'), 'ghost', () => {
    if (!armed) { armed = true; b.textContent = t('set.voice.sure'); return; }
    b.disabled = true;
    void clips.wipeAll().then(() => { b.textContent = t('set.voice.delete'); hint.textContent = t('set.voice.done'); });
  });
  b.addEventListener('blur', () => { if (!b.disabled) { armed = false; b.textContent = t('set.voice.delete'); } });
  return [b, hint];
}
