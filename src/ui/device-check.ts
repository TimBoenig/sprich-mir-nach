/**
 * Gerätetest: sagt in ein, zwei Sätzen, was an Mikrofon oder Kamera gerade stört und was dagegen hilft, und zeigt das
 * Kamerabild samt der Frage, ob Gesicht, Blinzeln und Lächeln ankommen. Steht in der Tonprobe und in den Einstellungen.
 * Hält niemanden auf: Alles hier ist ein Rat, keine Bedingung.
 */
import type { GameContext } from '@core';
import { el } from './dom';
import { t } from './i18n';

/** Liegt die eigene Stimme weniger weit über dem Raum, ist es zu laut für Flüstern und Summen. */
const NOISY_DB = 14;
/** Leiser kommt eine normale Stimme nur an, wenn der Regler im System weit unten steht. */
const FAINT_DB = -52;
/** So viele übersteuerte Sekunden, bis der Rat erscheint. */
const CLIP_S = 0.25;
/** So lange ohne einen erkannten Lidschlag, bis nach der Brille gefragt wird. */
const NO_BLINK_S = 12;

export interface MicFacts { live: boolean; clippedFor: number; voiceDb: number | null; floorDb: number; speakers: boolean }
/** Der wichtigste Rat zum Mikrofon oder null, wenn nichts stört. */
export function micTip(m: MicFacts): 'clip' | 'noisy' | 'faint' | 'speakers' | null {
  if (!m.live) return null;
  if (m.clippedFor > CLIP_S) return 'clip';
  if (m.voiceDb !== null && m.voiceDb - m.floorDb < NOISY_DB) return 'noisy';
  if (m.voiceDb !== null && m.voiceDb < FAINT_DB) return 'faint';
  return m.speakers ? 'speakers' : null;
}

export interface CamFacts { live: boolean; stuck?: boolean; covered: boolean; face: boolean; brightness: number; size: number; unblinked?: number }
/** Was die Kamera gerade sieht. */
export function camState(c: CamFacts): 'off' | 'stuck' | 'covered' | 'dark' | 'none' | 'dim' | 'far' | 'noblink' | 'ok' {
  if (!c.live) return 'off';
  if (c.stuck) return 'stuck';
  if (c.covered) return 'covered';
  if (!c.face) return c.brightness < 0.12 ? 'dark' : 'none';
  if (c.brightness < 0.08) return 'dim';
  if (c.size > 0 && c.size < 0.1) return 'far';
  return (c.unblinked ?? 0) > NO_BLINK_S ? 'noblink' : 'ok';
}

export function deviceCheck(ctx: GameContext): { node: HTMLElement; update(dt: number): void } {
  const tip = el('p', 'hint chk-tip');
  tip.setAttribute('role', 'status');
  const video = el('video');
  video.muted = true; video.playsInline = true;
  const line = el('p', 'chk-state');
  const mark = { face: el('span', '', t('chk.face')), blink: el('span', '', t('chk.blink')), smile: el('span', '', t('chk.smile')) };
  const marks = el('p', 'chk-marks', mark.face, mark.blink, mark.smile);
  const cam = el('div', 'chk-cam', video, el('div', '', line, marks));
  const node = el('div', 'devcheck', tip, cam);
  tip.hidden = cam.hidden = true;

  let clipped = 0, blinks = -1, unblinked = 0;
  return {
    node,
    update(dt) {
      const { sensors } = ctx;
      const mic = ctx.services.tryGet('mic'), sig = mic?.signals() ?? null, an = mic?.live?.sys.analyzer;
      if (sig?.clipping) clipped += dt;
      const advice = an ? micTip({ live: sensors.mic.status === 'live', clippedFor: clipped, voiceDb: an.voiceLevel, floorDb: an.floor, speakers: an.speakers }) : null;
      tip.hidden = !advice;
      if (advice) set(tip, t(`chk.tip.${advice}`));

      const src = sensors.cameraSource, state = src?.state;
      const api = ctx.services.tryGet('camera');
      cam.hidden = !ctx.settings.useCamera || state?.status !== 'live';
      const stream = !cam.hidden && !ctx.settings.streamerMode ? (api?.getVideo()?.srcObject as MediaStream | null | undefined) ?? null : null;
      if (video.srcObject !== stream) { video.srcObject = stream; if (stream) void video.play().catch(() => {}); }
      video.hidden = !stream;
      if (cam.hidden || !state) return;
      unblinked = state.faceVisible && blinks >= 0 && state.blinkCount === blinks ? unblinked + dt : 0;
      const now = camState({ live: true, stuck: api?.signals.health === 'frozen' || api?.signals.health === 'lost', covered: state.covered, face: state.faceVisible, brightness: state.brightness, size: api?.signals.face.size ?? 0, unblinked });
      set(line, t(`chk.cam.${now}`));
      line.classList.toggle('good', now === 'ok');
      if (blinks < 0) blinks = state.blinkCount;
      // Einmal erkannt genügt, das Häkchen bleibt.
      if (state.faceVisible) mark.face.classList.add('on');
      if (state.blinkCount > blinks) mark.blink.classList.add('on');
      if (state.smiling) mark.smile.classList.add('on');
    },
  };
}

function set(n: HTMLElement, s: string): void { if (n.textContent !== s) n.textContent = s; }
