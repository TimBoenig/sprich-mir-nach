/**
 * Filmsequenzen: spielt kurze Filme im Vollbild (Breitbild mit schwarzen Balken).
 *
 * Dienst `film`: play(id) löst auf, sobald der Film vorbei, übersprungen oder nicht abspielbar ist. Es wirft nie und
 * hält die Story nie auf. Leertaste, Enter, Klick oder A am Gamepad überspringt. Im Pausenmenü und in einem
 * verdeckten Tab hält der Film an. Untertitel und Pausenmenü liegen über dem Film, Anzeige und Wegweiser verschwinden.
 */
import { defineModule, type GameContext } from '@core';
import { codeLabel } from '@core/input';
import { tr } from '../i18n/lang';
import { FILM, filmsFor, type Film, type FilmId } from './list';
import { epilogue, wall, type Painter, type WallScene } from './wand';

export interface FilmApi {
  /** `scene` nur für gemalte Filme (wand.ts). */
  play(id: FilmId, scene?: WallScene): Promise<void>;
  /** Laufenden Film sofort beenden. */
  stop(): void;
  readonly playing: FilmId | null;
  /** Sekunde im laufenden Film, sonst 0. Was zum Bild passen muss, richtet sich danach statt nach der Spieluhr. */
  readonly clock: number;
}
declare module '@core/types' {
  interface Services { film: FilmApi }
}

/** So lange (ms) darf ein Film beim Laden hängen, bevor die Story ohne ihn weitergeht. */
const STALL = 4000;
const TICK = 100;

const CSS = `
.film { position: fixed; inset: 0; background: #000; display: flex; align-items: center; justify-content: center; overflow: hidden; opacity: 0; transition: opacity .35s linear; cursor: none; }
.film.on { opacity: 1; }
.film video, .film canvas { width: 100%; height: 100%; object-fit: contain; display: block; }
.film video.film-sound { position: absolute; width: 1px; height: 1px; opacity: 0; }
.film .film-frame { position: absolute; width: min(100vw, 235.3vh); aspect-ratio: 960 / 408; pointer-events: none; overflow: hidden;
  background: radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,.5) 100%), repeating-linear-gradient(0deg, rgba(0,0,0,.13) 0 1px, transparent 1px 3px); }
.film .film-grain { position: absolute; inset: -128px; opacity: .1; mix-blend-mode: overlay; animation: film-grain .4s steps(1) infinite; }
@keyframes film-grain { 0% { transform: translate(0,0); } 25% { transform: translate(-61px,37px); } 50% { transform: translate(43px,-89px); } 75% { transform: translate(-97px,-23px); } }
.film h1 { position: absolute; inset: 0; margin: 0; display: flex; align-items: center; justify-content: center; text-align: center; opacity: 0; color: #f3e6c4;
  font: 400 clamp(34px, 8vw, 132px)/1 'VT323', 'Courier New', ui-monospace, monospace; letter-spacing: .12em; text-shadow: 2px 0 rgba(255,60,50,.55), -2px 0 rgba(70,190,255,.45), 0 0 34px rgba(255,150,70,.35); transition: opacity .12s; }
.film h1.on { opacity: 1; }
.film .film-skip { position: absolute; right: 24px; top: 16px; color: #f3e6c4; opacity: 0; font: 20px 'VT323', 'Courier New', ui-monospace, monospace; letter-spacing: .05em; transition: opacity .6s; }
.film .film-skip.on { opacity: .55; }
body.film-on #ui-root .hud, body.film-on .crosshair, body.film-on #ui-root .ipt, body.film-on #ui-root .overlay, body.film-on .guide-mark, body.film-on .mock-keys, body.film-on .ach-toasts { visibility: hidden; }
body.film-on #ui-root .caption { bottom: 2.5%; }
`;

/** Kleines Rauschbild als Filmkorn. */
function grain(): string {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  if (!g) return '';
  const img = g.createImageData(128, 128);
  for (let i = 0; i < img.data.length; i += 4) { img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.random() * 255; img.data[i + 3] = 255; }
  g.putImageData(img, 0, 0);
  return `url(${c.toDataURL()})`;
}

const makeVideo = (id: FilmId): HTMLVideoElement => {
  const v = document.createElement('video');
  v.playsInline = true; v.preload = 'auto'; v.disablePictureInPicture = true;
  for (const [ext, type] of [['webm', 'video/webm; codecs="vp9, opus"'], ['mp4', 'video/mp4']] as const) {
    const src = document.createElement('source');
    src.src = `${import.meta.env.BASE_URL}film/${id}.${ext}`; src.type = type;
    v.append(src);
  }
  return v;
};
const drop = (v: HTMLVideoElement): void => { v.pause(); v.replaceChildren(); v.removeAttribute('src'); v.load?.(); };

let cleanup: (() => void) | null = null;

export default defineModule({
  id: 'film',
  priority: 57,
  init(ctx: GameContext) {
    if (typeof document === 'undefined') return;
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);
    const ready = new Map<FilmId, HTMLVideoElement>();
    let noise: string | null = null;
    let end: (() => void) | null = null;
    let playing: FilmId | null = null;
    let current: HTMLVideoElement | null = null;

    const play = (id: FilmId, scene?: WallScene): Promise<void> => new Promise((resolve) => {
      end?.();
      const film: Film = FILM[id];
      const video = ready.get(id) ?? makeVideo(id);
      ready.delete(id);
      const audio = ctx.services.tryGet('audio');
      const inputWas = ctx.input.enabled;

      const root = document.createElement('div');
      root.className = 'film';
      root.dataset.film = id;
      const frame = document.createElement('div');
      frame.className = 'film-frame';
      const dots = document.createElement('div');
      dots.className = 'film-grain';
      dots.style.backgroundImage = noise ??= grain();
      const title = document.createElement('h1');
      title.textContent = film.titleAt === undefined ? '' : tr('SPRICH MIR NACH');
      const hint = document.createElement('div');
      hint.className = 'film-skip';
      hint.textContent = ctx.input.device === 'pad' ? tr('{key}: überspringen', { key: codeLabel('Pad0') }) : tr('Leertaste: überspringen');
      frame.append(dots);
      const painted: Painter | null = film.paint && scene ? (film.paint === 'wall' ? wall : epilogue)(scene) : null;
      if (painted) { video.className = 'film-sound'; root.append(painted.canvas); }
      root.append(video, frame, title, hint);
      // Vor der Oberfläche einhängen: Untertitel und Pausenmenü liegen darüber.
      const ui = document.getElementById('ui-root');
      if (ui?.parentElement) ui.before(root); else document.body.append(root);
      document.body.classList.add('film-on');
      playing = id; current = video;

      let waited = 0, ran = 0, last = -1, padHeld = true, before = performance.now();
      const halted = (): boolean => ctx.time.paused || document.hidden;
      const start = (): void => {
        void video.play()?.catch?.((e: unknown) => {
          // Ohne vorherigen Klick erlaubt der Browser nur stumme Videos.
          if ((e as DOMException)?.name === 'NotAllowedError' && !video.muted) { video.muted = true; start(); }
        });
      };
      const finish = (): void => {
        if (end !== finish) return;
        end = null; playing = null; current = null;
        clearInterval(timer);
        window.removeEventListener('keydown', onKey, true);
        document.body.classList.remove('film-on');
        ctx.input.enabled = inputWas;
        audio?.duck?.(0, 0.1);
        video.muted = true;
        root.classList.remove('on');
        setTimeout(() => { root.remove(); drop(video); }, 400);
        resolve();
      };
      const onKey = (e: KeyboardEvent): void => {
        if (halted() || e.repeat || !['Space', 'Enter'].includes(e.code)) return;
        e.preventDefault(); e.stopPropagation();
        finish();
      };
      // Gemaltes Bild: läuft mit jedem Bildwechsel weiter und richtet sich nach der Uhr des Tons.
      let at = 0, drawn = performance.now();
      const paint = (now: number): void => {
        if (end !== finish || !painted) return;
        requestAnimationFrame(paint);
        const step = Math.max(0, now - drawn) / 1000;
        drawn = now;
        if (halted() || video.paused) return;
        at += step;
        if (Math.abs(at - video.currentTime) > 0.2) at = video.currentTime;
        painted.draw(at);
      };
      const tick = (): void => {
        const now = performance.now(), passed = now - before;
        before = now;
        if (halted()) { if (!video.paused) video.pause(); return; }
        ctx.input.enabled = false; // das Pausenmenü schaltet die Steuerung beim Schließen wieder ein
        if (video.paused && !video.ended) start();
        const { masterVolume, musicVolume } = ctx.settings;
        video.volume = Math.min(1, Math.max(0, masterVolume * musicVolume * film.volume * (film.until === undefined ? 1 : Math.min(1, Math.max(0, (film.until - video.currentTime) / 1.5)))));
        ran += passed;
        waited = video.currentTime === last ? waited + passed : 0;
        last = video.currentTime;
        title.classList.toggle('on', film.titleAt !== undefined && last >= film.titleAt && last < film.seconds - 0.5);
        hint.classList.toggle('on', ran > 1200 && ran < 5000);
        const held = ctx.input.device === 'pad' && (navigator.getGamepads?.() ?? []).some((p) => p?.buttons[0]?.pressed);
        if (video.ended || (film.until !== undefined && last >= film.until) || waited >= STALL || (held && !padHeld)) finish();
        else padHeld = held;
      };
      end = finish;
      window.addEventListener('keydown', onKey, true);
      root.addEventListener('click', () => { if (!halted() && ran > 500) finish(); });
      audio?.duck?.(0.9, film.seconds);
      const timer = setInterval(tick, TICK);
      requestAnimationFrame(() => root.classList.add('on'));
      if (painted) requestAnimationFrame(paint);
      tick();
    });

    ctx.services.provide('film', { play, stop: () => end?.(), get playing() { return playing; }, get clock() { return current?.currentTime ?? 0; } });
    const off = ctx.bus.on('phase:change', (e) => {
      const next = filmsFor(e.to);
      for (const [id, v] of [...ready]) if (!next.includes(id)) { drop(v); ready.delete(id); }
      for (const id of next) if (!ready.has(id) && playing !== id) ready.set(id, makeVideo(id));
    });
    cleanup = () => { off(); end?.(); for (const v of ready.values()) drop(v); ready.clear(); style.remove(); };
  },
  dispose() { cleanup?.(); cleanup = null; },
});
