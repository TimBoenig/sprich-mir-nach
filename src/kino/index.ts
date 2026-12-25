/**
 * Kino: Kamerafahrten durch die echte Spielwelt (Einleitung, Enden). Doku: docs/kino.md.
 *
 * Dienst `kino`: play(shots, opts) spielt Einstellungen nacheinander, löst mit 'end', 'skip' oder 'stop' auf, wirft nie und
 * hält die Story nie auf. Die Zeit ist Spielzeit: Pause, Fenster im Hintergrund und Zeitlupe halten die Fahrt mit an.
 * Das Bild läuft durch die normale Nachbearbeitung, Balken, Blenden und Schrift liegen als HTML darüber, Untertitel darüber.
 */
import * as THREE from 'three';
import { defineModule, type GameContext } from '@core';
import { codeLabel } from '@core/input';
import type { CameraView } from '@core/player';
import { tr } from '../i18n/lang';
import { between, ease, locate, sway, track, type Ease, type P3, type Range } from './path';

export type { Ease, P3, Range } from './path';

export interface Fade { color?: 'black' | 'white'; seconds: number }
export interface Card {
  /** Klein über der Überschrift. */
  kicker?: string;
  title: string;
  text?: string;
  /** Sekunde in der Einstellung. Standard 0.4, bis 0.4 vor Schluss. */
  at?: number; until?: number;
  /** Standard 'corner' (unten links). 'title' ist groß in der Mitte, für Spieltitel und Schlussschrift. 'tafel' ist die Bauchbinde des Studios, wie seine Schilder im Haus. */
  place?: 'corner' | 'title' | 'tafel';
}
export interface Shot {
  seconds: number;
  /** Kameraweg in Weltkoordinaten: ein Punkt, zwei oder viele. Keine Kollision, überall erlaubt. */
  path: P3 | readonly P3[];
  /** Blickpunkt, ebenso. */
  look: P3 | readonly P3[];
  /** Senkrechtes Sichtfeld in Grad, Standard 45. */
  fov?: Range;
  /** Neigung in Grad. */
  roll?: Range;
  ease?: Ease;
  /** Handwackeln: 0 Stativ, 1 aus der Hand, 3 unruhig. */
  shake?: number;
  /** Blende am Anfang und am Ende. Ohne: harter Schnitt. */
  fadeIn?: Fade; fadeOut?: Fade;
  card?: Card;
  /** Raum, der als „hier“ gilt (Licht, Sichtbarkeit, Raumton). Standard: der Raum um die Kamera, draußen der Vorplatz. */
  room?: string;
  /** Eigene Szene statt der Spielwelt, mit eigenem Licht. */
  scene?: THREE.Scene;
  onStart?(): void;
  /** t: Sekunde in der Einstellung, u: 0 bis 1 ohne Beschleunigung. */
  onFrame?(t: number, u: number, dt: number): void;
  /** Läuft für jede Einstellung, auch beim Überspringen und wenn sie nie zu sehen war: Danach muss die Welt stimmen. */
  onEnd?(): void;
}
export interface KinoOpts {
  /** Standard true. */
  skippable?: boolean;
  /** Breitbild-Balken, Standard true. */
  bars?: boolean;
  /** Danach stehen lassen, bis release(), die nächste Folge oder der nächste Abschnitt kommt. Ohne: sofort zurück zum Spieler. */
  hold?: 'black' | 'white' | 'last';
  /** Uhr einer Musik in Sekunden. Eilt sie voraus (langsamer Rechner), springt das Bild nach. */
  follow?(): number;
}
export type KinoResult = 'end' | 'skip' | 'stop';
export interface KinoApi {
  play(shots: readonly Shot[], opts?: KinoOpts): Promise<KinoResult>;
  stop(): void;
  /** Stehengebliebenes Bild wegnehmen. */
  release(seconds?: number): void;
  readonly playing: boolean;
  /** Sekunde in der laufenden Folge, sonst 0. */
  readonly clock: number;
}
declare module '@core/types' {
  interface Services { kino: KinoApi }
}

const CSS = `
.kino { position: fixed; inset: 0; pointer-events: none; overflow: hidden; cursor: none; }
.kino .bar { position: absolute; left: 0; right: 0; height: max(0px, calc((100vh - 100vw / 2.353) / 2)); background: #000; }
.kino .bar.t { top: 0; } .kino .bar.b { bottom: 0; }
.kino .fade { position: absolute; inset: 0; opacity: 0; }
.kino .card { position: absolute; left: 6vw; max-width: 80vw; text-wrap: pretty; bottom: calc(max(0px, (100vh - 100vw / 2.353) / 2) + 5vh); color: #f3e6c4; opacity: 0; transition: opacity .5s linear;
  font-family: 'VT323', 'Courier New', ui-monospace, monospace; text-shadow: 2px 0 rgba(255,60,50,.5), -2px 0 rgba(70,190,255,.4), 0 0 4px #000, 0 0 14px #000, 0 0 28px rgba(0,0,0,.8); }
.kino .card.on { opacity: 1; }
.kino .card small { display: block; font-size: clamp(16px, 1.7vw, 30px); letter-spacing: .18em; text-transform: uppercase; }
.kino .card b { display: block; font-weight: 400; font-size: clamp(28px, 4vw, 72px); line-height: 1; letter-spacing: .06em; }
.kino .card span { display: block; font-size: clamp(18px, 2vw, 36px); letter-spacing: .04em; }
.kino .card.title { max-width: none; left: 0; right: 0; bottom: 0; top: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; transition-duration: .12s; }
.kino .card.title b { font-size: clamp(34px, 8vw, 132px); letter-spacing: .12em; text-shadow: 2px 0 rgba(255,60,50,.55), -2px 0 rgba(70,190,255,.45), 0 0 34px rgba(255,150,70,.35); }
.kino .card.tafel { left: 5vw; bottom: 15vh; padding: 1.5vh 2.2vw 1.6vh 7.4vw; background: linear-gradient(#a63a24 0 33%, #c9672a 0 66%, #dfa23c 0) top / 100% 9px no-repeat, #e6d7b0; color: #33231a; text-shadow: none;
  font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; opacity: 1; clip-path: inset(0 100% 0 0); transition: clip-path .45s cubic-bezier(.3,0,.2,1); box-shadow: 0 6px 0 rgba(0,0,0,.28); }
.kino .card.tafel::before { content: ''; position: absolute; left: 1.7vw; bottom: 2.2vh; width: 4.2vw; height: 2.1vw; border-radius: 4.2vw 4.2vw 0 0;
  background: radial-gradient(circle at 50% 100%, #c9672a 0 .5vw, #e6d7b0 0 .85vw, #dfa23c 0 1.25vw, #c9672a 0 1.68vw, #a63a24 0); }
.kino .card.tafel.on { clip-path: inset(0 0 -10px 0); }
.kino .card.tafel b { font-weight: 800; font-size: clamp(24px, 2.9vw, 56px); line-height: 1.15; letter-spacing: 0; }
.kino .card.tafel span { font-weight: 600; font-size: clamp(16px, 1.55vw, 30px); letter-spacing: 0; color: #2b6468; }
.kino .skip { position: absolute; right: 24px; top: 16px; color: #f3e6c4; opacity: 0; font: 20px 'VT323', 'Courier New', ui-monospace, monospace; letter-spacing: .05em; transition: opacity .6s; }
.kino .skip.on { opacity: .55; }
`;

type Eye = { setEye?(at: { x: number; z: number } | null, room?: string): void };
const safe = (fn: (() => void) | undefined): void => { try { fn?.(); } catch (e) { console.error('[kino]', e); } };
const el = (cls: string, parent?: HTMLElement): HTMLElement => { const e = document.createElement('div'); e.className = cls; parent?.append(e); return e; };

let cleanup: (() => void) | null = null;

export default defineModule({
  id: 'kino',
  priority: 58,
  init(ctx: GameContext) {
    if (typeof document === 'undefined') return;
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);

    const eye = (at: { x: number; z: number } | null, room?: string): void =>
      ((ctx.services.tryGet('worldStage' as never) as { world?: Eye } | null)?.world)?.setEye?.(at, room);
    let stop: ((why: KinoResult) => void) | null = null;
    let clock = 0;
    /** Bild, das nach einer Folge stehen bleibt. */
    let held: { root: HTMLElement; view: CameraView } | null = null;

    const leave = (root: HTMLElement, view: CameraView, seconds: number): void => {
      if (ctx.player.view === view) ctx.player.view = null;
      ctx.render.stage = null;
      eye(null);
      document.body.classList.remove('film-on');
      root.style.transition = `opacity ${seconds}s linear`;
      root.style.opacity = '0';
      setTimeout(() => root.remove(), seconds * 1000 + 50);
    };
    const release = (seconds = 0.4): void => { const h = held; held = null; if (h) leave(h.root, h.view, seconds); };

    const play = (shots: readonly Shot[], opts: KinoOpts = {}): Promise<KinoResult> => new Promise((resolve) => {
      stop?.('stop');
      release(0);
      let tracks: { path: ReturnType<typeof track>; look: ReturnType<typeof track> }[];
      try { tracks = shots.map((s) => ({ path: track(s.path), look: track(s.look) })); } catch (e) {
        console.error('[kino]', e);
        for (const s of shots) safe(() => s.onEnd?.());
        resolve('stop');
        return;
      }
      const lengths = shots.map((s) => s.seconds);
      const inputWas = ctx.input.enabled;

      const root = el('kino'), fade = el('fade', root);
      if (opts.bars !== false) { el('bar t', root); el('bar b', root); }
      const card = el('card', root), hint = el('skip', root);
      hint.textContent = ctx.input.device === 'pad' ? tr('{key}: überspringen', { key: codeLabel('Pad0') }) : tr('Leertaste: überspringen');
      const ui = document.getElementById('ui-root');
      if (ui?.parentElement) ui.before(root); else document.body.append(root);
      document.body.classList.add('film-on');

      let index = -1, ended = 0, padHeld = true, last = 0;
      const pos = new THREE.Vector3(), aim = new THREE.Vector3(), turn = new THREE.Quaternion(), wobble = new THREE.Euler(0, 0, 0, 'YXZ');
      const mat = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
      clock = 0;

      const endShot = (): void => { while (ended <= Math.min(index, shots.length - 1)) { const s = shots[ended++]; safe(() => s.onEnd?.()); } };
      const begin = (i: number): void => {
        endShot();
        index = i;
        const s = shots[i], c = s.card;
        card.classList.remove('on');
        card.classList.toggle('title', c?.place === 'title');
        card.classList.toggle('tafel', c?.place === 'tafel');
        card.replaceChildren();
        if (c) for (const [tag, text] of [['small', c.kicker], ['b', c.title], ['span', c.text]] as const) if (text) { const e = document.createElement(tag); e.textContent = text; card.append(e); }
        ctx.render.stage = s.scene ?? null;
        safe(() => s.onStart?.());
      };
      const shade = (s: Shot, t: number): void => {
        let k = 0, color = 'black';
        if (s.fadeIn && t < s.fadeIn.seconds) { k = 1 - t / s.fadeIn.seconds; color = s.fadeIn.color ?? 'black'; }
        const left = s.seconds - t;
        if (s.fadeOut && left < s.fadeOut.seconds) { const o = 1 - left / s.fadeOut.seconds; if (o > k) { k = o; color = s.fadeOut.color ?? 'black'; } }
        fade.style.background = color === 'white' ? '#fff' : '#000';
        fade.style.opacity = k.toFixed(3);
      };

      const finish = (why: KinoResult): void => {
        if (stop !== finish) return;
        stop = null;
        index = shots.length;
        endShot();
        window.removeEventListener('keydown', onKey, true);
        ctx.input.enabled = inputWas;
        clock = 0;
        card.classList.remove('on');
        hint.classList.remove('on');
        if (opts.hold) {
          if (opts.hold !== 'last') { fade.style.background = opts.hold === 'white' ? '#fff' : '#000'; fade.style.opacity = '1'; }
          held = { root, view };
        } else leave(root, view, 0.12);
        resolve(why);
      };
      const onKey = (e: KeyboardEvent): void => {
        if (opts.skippable === false || ctx.time.paused || e.repeat || !['Space', 'Enter'].includes(e.code)) return;
        e.preventDefault(); e.stopPropagation();
        finish('skip');
      };

      const place = (camera: THREE.PerspectiveCamera, s: Shot, i: number, t: number, cut: boolean): void => {
        const k = ease(s.ease, t / s.seconds);
        tracks[i].path(k, pos);
        tracks[i].look(k, aim);
        if (cut || !s.scene) eye(s.scene ? null : pos, s.room);
        camera.position.copy(pos);
        if (pos.distanceToSquared(aim) > 1e-8) turn.setFromRotationMatrix(mat.lookAt(pos, aim, UP));
        const w = s.shake ? sway(clock, s.shake) : { yaw: 0, pitch: 0, roll: 0 };
        wobble.set(w.pitch, w.yaw, w.roll + THREE.MathUtils.degToRad(between(s.roll ?? 0, k)));
        camera.quaternion.copy(turn).multiply(new THREE.Quaternion().setFromEuler(wobble));
        const fov = between(s.fov ?? 45, k);
        if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
      };

      const view: CameraView = {
        prompt: () => null,
        close: () => {},
        apply(camera, dt) {
          if (stop !== finish) { // stehengeblieben: letzte Einstellung weiter zeigen
            const i = shots.length - 1;
            if (i >= 0) place(camera, shots[i], i, shots[i].seconds, false);
            return;
          }
          ctx.input.enabled = false; // das Pausenmenü schaltet die Steuerung beim Schließen wieder ein
          clock += dt;
          const lead = opts.follow?.() ?? 0;
          if (lead > clock + 0.25) clock = lead;
          const at = locate(lengths, clock);
          const cut = at.index !== index;
          while (index < Math.min(at.index, shots.length - 1)) begin(index + 1);
          if (at.index >= shots.length) {
            const i = shots.length - 1;
            if (i >= 0) { place(camera, shots[i], i, shots[i].seconds, false); shade(shots[i], shots[i].seconds); }
            finish('end');
            return;
          }
          const s = shots[at.index], t = at.at;
          safe(() => s.onFrame?.(t, t / s.seconds, clock - last));
          last = clock;
          place(camera, s, at.index, t, cut);
          shade(s, t);
          const c = s.card;
          card.classList.toggle('on', !!c && t >= (c.at ?? 0.4) && t < (c.until ?? s.seconds - 0.4));
          if (opts.skippable === false) return;
          hint.classList.toggle('on', clock > 1.2 && clock < 5);
          const pressed = ctx.input.device === 'pad' && (navigator.getGamepads?.() ?? []).some((p) => p?.buttons[0]?.pressed);
          if (pressed && !padHeld) finish('skip'); else padHeld = pressed;
        },
      };
      stop = finish;
      window.addEventListener('keydown', onKey, true);
      ctx.player.view = view;
    });

    ctx.services.provide('kino', {
      play, release,
      stop: () => stop?.('stop'),
      get playing() { return stop !== null; },
      get clock() { return clock; },
    });
    const off = ctx.bus.on('phase:change', () => { stop?.('stop'); release(); });
    cleanup = () => { off(); stop?.('stop'); release(0); style.remove(); };
  },
  dispose() { cleanup?.(); cleanup = null; },
});
