/**
 * Tonprobe: die Seite zwischen Einwilligung und Spiel. Ohne Mikrofon beginnt das Spiel nicht (Tims Vorgabe, 22.12.),
 * also erklärt sie jeden Grund, aus dem es fehlen kann, und versucht es von selbst neu, sobald sich etwas ändert.
 * Die Kamera startet hier mit, ist aber freiwillig: fehlt sie, geht es mit Tasten weiter.
 *
 * Dieselbe Seite kommt im Spiel, wenn das Mikrofon mittendrin verschwindet (`lost`).
 */
import type { GameContext } from '@core';
import type { MicFailure } from '@core/types';
import { getDesktop } from '../platform/desktop';
import { deviceCheck } from './device-check';
import { btn, el } from './dom';
import { candidates, MicFinder } from '../sensor/mic/finder';
import { t } from './i18n';

/** So lange muss die Stimme insgesamt zu hören sein. */
const HEAR_S = 0.25;
/** Kommt ein Signal an, wird aber keine Stimme erkannt, darf man nach dieser Zeit trotzdem anfangen. */
const PATIENCE_S = 8;
/** Wiederkehrende Spieler: So lange auf ein Lebenszeichen warten, bevor die Seite nachfragt. */
const QUICK_S = 2.5;
/** Leiser ist digitale Stille: Das Gerät ist stumm oder liefert nichts. */
const DEAD_DB = -95;
/** So lange hört das gewählte Mikrofon allein zu, dann hören die anderen mit: bei digitaler Stille gleich, sonst etwas später. */
const SEARCH_DEAD_S = 1.5, SEARCH_S = 4;

export type BrowserKind = 'chrome' | 'firefox' | 'safari' | 'app';
export function browserKind(ua: string, desktop = false): BrowserKind {
  if (desktop) return 'app';
  if (/firefox|fxios/i.test(ua)) return 'firefox';
  if (/safari/i.test(ua) && !/chrom(e|ium)|crios|edg|opr\//i.test(ua)) return 'safari';
  return 'chrome';
}

/** Was hilft bei diesem Grund? Eingebettet in eine fremde Seite hilft nur ein eigener Tab. */
export function helpKey(why: MicFailure, kind: BrowserKind, framed: boolean): string {
  if (why === 'denied') return framed ? 'mic.help.frame' : `mic.help.denied.${kind}`;
  return `mic.help.${why}`;
}

function inFrame(): boolean { try { return window.self !== window.top; } catch { return true; } }

export function buildMicGate(ctx: GameContext, opts: { lost: boolean; muted?: boolean }, onDone: (v: 'ok' | 'back') => void): HTMLElement {
  const { sensors } = ctx;
  const kind = browserKind(navigator.userAgent, !!getDesktop());
  const framed = inFrame();
  const quick = ctx.settings.micChecked && !opts.lost;

  const box = el('div', 'panel wide micgate');
  const status = el('p', 'mic-status');
  status.setAttribute('role', 'status');
  const help = el('p', 'hint mic-help');
  const fill = el('i');
  const meter = el('div', 'mic-meter', fill);
  const camRow = el('div', 'row mic-cam');
  const pick = el('div', 'mic-pick');
  const check = deviceCheck(ctx);
  const buttons = el('div', 'mic-buttons');
  box.append(el('h2', '', t(opts.lost ? 'mic.title.lost' : 'mic.title')), el('p', '', t(opts.muted ? 'mic.lead.muted' : opts.lost ? 'mic.lead.lost' : 'mic.lead')), status, meter, help, pick, check.node, camRow, buttons);

  let mic: 'asking' | 'live' | 'failed' = 'asking';
  let cam: 'off' | 'wait' | 'ok' | 'none' = 'off';
  let heard = 0, waited = 0, signal = false, done = false, run = 0;
  let last = performance.now();
  let shown = '';
  let finder: MicFinder | null = null;
  let searched = false, found = '';
  let mics: MediaDeviceInfo[] = [];

  const stopFinder = (): void => { finder?.stop(); finder = null; };
  const finish = (v: 'ok' | 'back'): void => {
    if (done) return;
    done = true;
    run++;
    stopFinder();
    clearInterval(timer);
    navigator.mediaDevices?.removeEventListener?.('devicechange', onDevices);
    if (permission) permission.onchange = null;
    if (v === 'ok') {
      if (cam === 'wait') sensors.dropCamera(); // „Ohne Kamera beginnen“, während sie noch lädt
      if (heard >= HEAR_S && !ctx.settings.micChecked) ctx.save.updateSettings({ micChecked: true });
    }
    onDone(v);
  };

  const startCam = async (): Promise<void> => {
    const mine = run;
    cam = 'wait';
    const ok = await sensors.startCamera();
    if (mine === run && !done) cam = ok ? 'ok' : 'none';
  };

  const start = async (): Promise<void> => {
    const mine = ++run;
    mic = 'asking'; heard = 0; waited = 0; signal = false;
    const ok = await sensors.startMic();
    if (mine !== run || done) return;
    mic = ok ? 'live' : 'failed';
    if (!ok) return;
    void drawPicker(); // Gerätenamen gibt es erst nach der Erlaubnis
    // Erst jetzt die Kamera: Zwei Anfragen zugleich verschluckt mancher Browser.
    if (opts.lost) return;
    if (ctx.settings.useCamera) { if (cam === 'off' || cam === 'none') void startCam(); } else sensors.dropCamera();
  };

  const drawPicker = async (): Promise<void> => {
    let list: MediaDeviceInfo[] = [], cams: MediaDeviceInfo[] = [];
    try {
      const all = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications');
      list = all.filter((d) => d.kind === 'audioinput'); cams = all.filter((d) => d.kind === 'videoinput');
    } catch { /* gesperrt */ }
    if (done) return;
    mics = list;
    pick.replaceChildren();
    const row = (label: string, devs: MediaDeviceInfo[], chosen: string, on: (id: string) => void): void => {
      if (devs.length < 2) return;
      const sel = el('select');
      sel.setAttribute('aria-label', label);
      const opt = (id: string, name: string): void => { const o = el('option', '', name); o.value = id; o.selected = id === chosen; sel.append(o); };
      opt('', t('set.device.default'));
      devs.forEach((d, i) => opt(d.deviceId, deviceName(d, i, label)));
      sel.addEventListener('change', () => on(sel.value));
      pick.append(el('div', 'row', el('label', '', label), sel));
    };
    row(t('set.mic'), list, ctx.settings.micId, (id) => { stopFinder(); searched = true; useMic(id); });
    if (!opts.lost && ctx.settings.useCamera) row(t('set.camera'), cams, ctx.settings.cameraId, (id) => ctx.save.updateSettings({ cameraId: id }));
  };
  // Im Stream-Modus keine Gerätenamen: darin stehen oft echte Namen.
  const deviceName = (d: MediaDeviceInfo, i: number, label: string): string => (ctx.settings.streamerMode || !d.label ? `${label} ${i + 1}` : d.label);

  const useMic = (id: string): void => { heard = 0; waited = 0; signal = false; found = ''; ctx.save.updateSettings({ micId: id }); };
  /**
   * Das gewählte Mikrofon ist still oder hört keine Stimme: allen anderen gleichzeitig zuhören und das nehmen, in das wirklich
   * gesprochen wird. Firefox fragt für jedes Gerät einzeln um Erlaubnis und Safari beendet dabei das erste, dort bleibt die Auswahl von Hand.
   */
  const listenAround = (): void => {
    if (searched || kind === 'firefox' || kind === 'safari') return;
    const others = candidates(mics, ctx.services.tryGet('mic')?.live?.runningId ?? ctx.settings.micId);
    if (!others.length) return;
    searched = true;
    finder = new MicFinder((id) => {
      finder = null;
      if (done || heard >= HEAR_S) return;
      const i = mics.findIndex((d) => d.deviceId === id);
      useMic(id);
      heard = HEAR_S; // die Stimme war ja gerade zu hören, noch einmal fragen muss niemand
      found = i < 0 ? '' : deviceName(mics[i], i, t('set.mic'));
      void drawPicker();
    });
    void finder.start(others);
  };

  // Angesteckt oder in den Einstellungen erlaubt: sofort neu versuchen, ohne Klick.
  const onDevices = (): void => { if (mic === 'failed') void start(); else if (mic === 'live') void drawPicker(); };
  navigator.mediaDevices?.addEventListener?.('devicechange', onDevices);
  let permission: PermissionStatus | null = null;
  void navigator.permissions?.query?.({ name: 'microphone' as PermissionName }).then((p) => {
    if (done) return;
    permission = p;
    p.onchange = () => { if (p.state === 'granted' && mic === 'failed') void start(); };
  }).catch(() => { /* Firefox und ältere Safari kennen die Frage nicht */ });

  const layout = (): void => {
    const why = mic === 'failed' ? sensors.micSource?.failure ?? 'error' : null;
    const heardIt = heard >= HEAR_S;
    const patient = mic === 'live' && signal && waited > PATIENCE_S;
    const state = [mic, why, heardIt, patient, cam, signal, mic === 'live' && waited > 3, ctx.settings.useCamera, !!finder, found].join();
    if (state === shown) return;
    shown = state;
    const focused = document.activeElement?.getAttribute('data-id');
    box.dataset.mic = mic;
    status.textContent = why ? t(`mic.${why}`)
      : mic === 'asking' ? t(kind === 'app' ? 'mic.asking.app' : 'mic.asking')
      : heardIt ? (found ? t('mic.found', { name: found }) : t('mic.heard')) : finder ? t(signal ? 'mic.around' : 'mic.search') : !signal && waited > 3 ? t('mic.dead') : patient ? t('mic.quiet') : t('mic.listening');
    status.classList.toggle('good', heardIt);
    status.classList.toggle('bad', !!why);
    help.textContent = why ? t(helpKey(why, kind, framed)) : '';
    help.hidden = !why;
    meter.hidden = mic !== 'live';
    camRow.hidden = opts.lost || mic !== 'live';
    camRow.replaceChildren(el('label', '', t('mic.cam')), el('span', cam === 'ok' ? 'good' : '', t(cam === 'off' ? 'mic.cam.off' : cam === 'wait' ? (sensors.cameraSource?.state.status === 'live' ? 'mic.cam.ok' : 'mic.cam.wait') : cam === 'ok' ? 'mic.cam.ok' : 'mic.cam.none')));

    const add = (id: string, label: string, cls: string, fn: () => void): HTMLButtonElement => { const b = btn(label, cls, fn); b.dataset.id = id; buttons.append(b); return b; };
    buttons.replaceChildren();
    if (mic === 'live') {
      const go = add('go', t(patient && !heardIt ? 'mic.anyway' : opts.lost ? 'mic.resume' : 'mic.start'), '', () => finish('ok'));
      go.disabled = !(heardIt || patient) || cam === 'wait';
      if ((heardIt || patient) && cam === 'wait') add('skip', t('mic.cam.skip'), 'ghost', () => finish('ok'));
      if (!opts.lost && (cam === 'off' || cam === 'none')) add('cam', t('mic.cam.on'), 'ghost', () => { ctx.save.updateSettings({ useCamera: true }); void startCam(); });
    } else if (why) {
      if (why === 'denied' && framed) add('tab', t('mic.newTab'), '', () => { window.open(location.href, '_blank', 'noopener'); });
      add('retry', t('mic.retry'), '', () => void start());
    }
    add('back', t('mic.quit'), 'ghost', () => finish('back')).dataset.back = '1';
    // Sobald der nächste Schritt möglich ist, liegt die Auswahl darauf und nicht mehr auf „Zurück“.
    const next = heardIt || patient || why ? buttons.querySelector<HTMLButtonElement>('button:not(:disabled)') : null;
    (next ?? [...buttons.querySelectorAll('button')].find((b) => b.dataset.id === focused && !b.disabled))?.focus();
  };

  const timer = setInterval(() => {
    const now = performance.now();
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    if (!box.isConnected && waited + heard > 0) { clearInterval(timer); stopFinder(); return; }
    if (mic === 'live') {
      const m = sensors.mic;
      if (m.status === 'error' || m.status === 'denied') { if (!sensors.micSource?.failure) { /* startet sich gerade selbst neu */ } else mic = 'failed'; }
      waited += dt;
      if (m.status === 'live' && m.db > DEAD_DB) signal = true;
      if (heard >= HEAR_S) stopFinder();
      else if (waited > (signal ? SEARCH_S : SEARCH_DEAD_S)) listenAround();
      // Hier hat das Spiel gerade um ein „Hallo“ gebeten, da zählt auch ein einzelnes kurzes Wort.
      const sig = ctx.services.tryGet('mic')?.signals();
      if (m.speaking || m.voiceClass === 'speech' || m.voiceClass === 'shout') heard += dt;
      else if (sig && ((sig.toneish && sig.relDb > 12) || sig.buried)) heard += dt * 1.5;
      fill.style.width = `${Math.round(Math.min(1, m.level * 1.25) * 100)}%`;
      if (quick && signal && waited < QUICK_S && cam !== 'wait') { finish('ok'); return; }
      // Mikrofon lebt, nur die Kamera lädt noch: weiter warten, ohne nach der Stimme zu fragen.
      if (quick && signal && cam === 'wait') { waited = Math.min(waited, 1); heard = Math.max(heard, HEAR_S); }
    }
    check.update(dt);
    layout();
  }, 80);

  layout();
  void start();
  return box;
}
