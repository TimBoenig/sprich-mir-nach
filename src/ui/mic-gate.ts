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
import { btn, el } from './dom';
import { t } from './i18n';

/** So lange muss die Stimme insgesamt zu hören sein. */
const HEAR_S = 0.25;
/** Kommt ein Signal an, wird aber keine Stimme erkannt, darf man nach dieser Zeit trotzdem anfangen. */
const PATIENCE_S = 8;
/** Wiederkehrende Spieler: So lange auf ein Lebenszeichen warten, bevor die Seite nachfragt. */
const QUICK_S = 2.5;
/** Leiser ist digitale Stille: Das Gerät ist stumm oder liefert nichts. */
const DEAD_DB = -95;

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

export function buildMicGate(ctx: GameContext, opts: { lost: boolean }, onDone: (v: 'ok' | 'back') => void): HTMLElement {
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
  const buttons = el('div', 'mic-buttons');
  box.append(el('h2', '', t(opts.lost ? 'mic.title.lost' : 'mic.title')), el('p', '', t(opts.lost ? 'mic.lead.lost' : 'mic.lead')), status, meter, help, pick, camRow, buttons);

  let mic: 'asking' | 'live' | 'failed' = 'asking';
  let cam: 'off' | 'wait' | 'ok' | 'none' = 'off';
  let heard = 0, waited = 0, signal = false, done = false, run = 0;
  let last = performance.now();
  let shown = '';

  const finish = (v: 'ok' | 'back'): void => {
    if (done) return;
    done = true;
    run++;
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
    let list: MediaDeviceInfo[] = [];
    try { list = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications'); } catch { /* gesperrt */ }
    if (done) return;
    pick.replaceChildren();
    if (list.length < 2) return;
    const sel = el('select');
    sel.setAttribute('aria-label', t('set.mic'));
    const opt = (id: string, name: string): void => { const o = el('option', '', name); o.value = id; o.selected = id === ctx.settings.micId; sel.append(o); };
    opt('', t('set.device.default'));
    // Im Stream-Modus keine Gerätenamen: darin stehen oft echte Namen.
    list.forEach((d, i) => opt(d.deviceId, ctx.settings.streamerMode || !d.label ? `${t('set.mic')} ${i + 1}` : d.label));
    sel.addEventListener('change', () => { heard = 0; waited = 0; signal = false; ctx.save.updateSettings({ micId: sel.value }); });
    pick.append(el('div', 'row', el('label', '', t('set.mic')), sel));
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
    const state = [mic, why, heardIt, patient, cam, signal, mic === 'live' && waited > 3, ctx.settings.useCamera].join();
    if (state === shown) return;
    shown = state;
    const focused = document.activeElement?.getAttribute('data-id');
    box.dataset.mic = mic;
    status.textContent = why ? t(`mic.${why}`)
      : mic === 'asking' ? t(kind === 'app' ? 'mic.asking.app' : 'mic.asking')
      : heardIt ? t('mic.heard') : !signal && waited > 3 ? t('mic.dead') : patient ? t('mic.quiet') : t('mic.listening');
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
    if (!box.isConnected && waited + heard > 0) { clearInterval(timer); return; }
    if (mic === 'live') {
      const m = sensors.mic;
      if (m.status === 'error' || m.status === 'denied') { if (!sensors.micSource?.failure) { /* startet sich gerade selbst neu */ } else mic = 'failed'; }
      waited += dt;
      if (m.status === 'live' && m.db > DEAD_DB) signal = true;
      if (m.speaking || m.voiceClass === 'speech' || m.voiceClass === 'shout') heard += dt;
      fill.style.width = `${Math.round(Math.min(1, m.level * 1.25) * 100)}%`;
      if (quick && signal && waited < QUICK_S && cam !== 'wait') { finish('ok'); return; }
      // Mikrofon lebt, nur die Kamera lädt noch: weiter warten, ohne nach der Stimme zu fragen.
      if (quick && signal && cam === 'wait') { waited = Math.min(waited, 1); heard = Math.max(heard, HEAR_S); }
    }
    layout();
  }, 80);

  layout();
  void start();
  return box;
}
