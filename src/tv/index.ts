/**
 * Fernsehen: legt Videos auf die Röhrenmonitore der Welt.
 *
 * Story-Signale (story:cue):
 * - `tv.play:<Requisite>` data { clip, caption?, speed? }: Sendung abspielen, Schrift als Bauchbinde
 * - `tv.stop:<Requisite>`: zurück zur Texttafel. `prop.on:<Requisite>` { on: false } beendet sie auch.
 *
 * Die Texttafel des Monitors bleibt liegen, bis das erste Bild da ist. Lädt ein Video nicht oder kann der
 * Browser es nicht zeigen, sieht man also die Tafel wie früher, und die Story läuft ungestört weiter.
 */
import * as THREE from 'three';
import { defineModule, type GameContext } from '@core';
import type {} from '../dread'; // Dienst worldStage
import { screenViewOpen } from '../world/props/screenView';
import { FILMS, INTRUDED, INTRUSIONS, LOOPS, isClip, waitingRoomClip, type ClipId } from './programme';

const W = 416, H = 320; // Bildfläche des Monitors: 1,3 zu 1
const WAITING = 'warte_fernseher';
/** So nah (m) darf man dem Fernseher nachts kommen, bevor er ausgeht. */
const OFF_DISTANCE = 1.7;

interface Show {
  prop: string; clip: ClipId; caption: string; video: HTMLVideoElement; owner: 'story' | 'house';
  canvas: HTMLCanvasElement; g: CanvasRenderingContext2D; tex: THREE.CanvasTexture; shown: boolean; frame: number; age: number;
}

let frame: ((dt: number) => void) | null = null;
let cleanup: (() => void) | null = null;

export default defineModule({
  id: 'tv',
  priority: 56,
  init(ctx: GameContext) {
    if (typeof document === 'undefined') return;
    const shows = new Map<string, Show>();
    const world = () => ctx.services.tryGet('worldStage')?.world ?? null;
    const call = (prop: string, fn: string, ...a: unknown[]): void => {
      (world()?.prop(prop)?.api as unknown as Record<string, ((...x: unknown[]) => void) | undefined> | undefined)?.[fn]?.(...a);
    };
    const start = (v: HTMLVideoElement): void => { void v.play()?.catch?.(() => { /* Tab im Hintergrund oder Format fehlt: Texttafel bleibt */ }); };

    const drop = (v: HTMLVideoElement): void => { v.pause(); v.replaceChildren(); v.removeAttribute('src'); v.load?.(); };
    /** Letztes Bild der vorigen Sendung: bleibt stehen, bis die nächste ihr erstes Bild hat (harter Schnitt statt Tafel). */
    const held = new Map<string, THREE.Texture>();
    const release = (prop: string): void => { held.get(prop)?.dispose(); held.delete(prop); };

    const stop = (prop: string, keepImage = false): void => {
      const s = shows.get(prop);
      if (!s) return;
      shows.delete(prop);
      if ((s.shown || held.has(prop)) && !keepImage) call(prop, 'setTexture', null);
      release(prop);
      drop(s.video);
      s.tex.dispose();
    };

    const makeVideo = (clip: ClipId): HTMLVideoElement => {
      const video = document.createElement('video');
      video.muted = true; video.playsInline = true; video.preload = 'auto'; video.loop = LOOPS.has(clip);
      for (const [ext, type] of [['webm', 'video/webm; codecs="vp9"'], ['mp4', 'video/mp4']] as const) {
        const src = document.createElement('source');
        src.src = `${import.meta.env.BASE_URL}tv/${clip}.${ext}`; src.type = type;
        video.append(src);
      }
      return video;
    };
    /** Vorgeladene Sendungen des laufenden Abschnitts, damit zwischen zwei Einstellungen nichts nachlädt. */
    const ready = new Map<ClipId, HTMLVideoElement>();
    const preload = (clips: readonly ClipId[]): void => {
      for (const [c, v] of [...ready]) if (!clips.includes(c)) { drop(v); ready.delete(c); }
      for (const c of clips) if (!ready.has(c)) ready.set(c, makeVideo(c));
    };

    const play = (prop: string, clip: ClipId, o: { caption?: string; speed?: number; owner?: Show['owner'] } = {}): void => {
      const before = shows.get(prop);
      if (before?.shown) {
        release(prop);
        held.set(prop, before.tex);
        drop(before.video);
        shows.delete(prop);
      } else if (before) { drop(before.video); before.tex.dispose(); shows.delete(prop); }
      const canvas = document.createElement('canvas');
      canvas.width = W; canvas.height = H;
      const g = canvas.getContext('2d');
      if (!g || !world()?.prop(prop)) return;
      const video = ready.get(clip) ?? makeVideo(clip);
      ready.delete(clip);
      video.defaultPlaybackRate = video.playbackRate = o.speed ?? 1;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      shows.set(prop, { prop, clip, caption: o.caption ?? '', video, owner: o.owner ?? 'story', canvas, g, tex, shown: false, frame: -1, age: 0 });
      start(video);
    };

    const draw = (s: Show): void => {
      const { g, video: v } = s;
      const k = Math.max(W / v.videoWidth, H / v.videoHeight);
      g.drawImage(v, (W - v.videoWidth * k) / 2, (H - v.videoHeight * k) / 2, v.videoWidth * k, v.videoHeight * k);
      if (s.caption) {
        // Bauchbinde wie aus dem Schriftgenerator eines Fernsehstudios
        const text = s.caption.replace(/\n/g, ' ');
        let size = 30;
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `700 ${size}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
        const width = g.measureText(text).width, max = W * 0.84;
        if (width > max) { size = Math.max(15, Math.floor((size * max) / width)); g.font = `700 ${size}px "Helvetica Neue", Helvetica, Arial, sans-serif`; }
        const y = H * 0.83;
        g.fillStyle = 'rgba(30, 18, 10, 0.72)'; g.fillRect(0, y - size, W, size * 2);
        g.fillStyle = '#e39a3b'; g.fillRect(0, y - size - 3, W, 3);
        g.fillStyle = '#f6e7c1'; g.fillText(text, W / 2, y + 1);
      }
      s.tex.needsUpdate = true;
    };

    // ---------------------------------------------------------------- Zwischen den Szenen
    let phase = '', busy = 0, visited = '', intrudeIn = 14, intruding = 0, intruded = '', intrusion = 0;
    const sfx = (id: string, prop: string, volume: number): void => {
      const p = world()?.prop(prop);
      if (!p) return;
      const position = p.group.getWorldPosition(new THREE.Vector3());
      (ctx.services.tryGet('audio') as { play(id: string, o?: object): unknown } | null | undefined)?.play(id, { position, volume });
    };
    const houseOff = (): void => {
      for (const s of [...shows.values()]) if (s.owner === 'house') { stop(s.prop); if (s.prop === WAITING) call(WAITING, 'setOn', false); }
      intruding = 0;
    };
    const onRoom = (room: string): void => {
      if (room !== 'wartezimmer') { if (shows.get(WAITING)?.owner === 'house') houseOff(); return; }
      // Einmal je Abschnitt: Der Fernseher läuft schon, wenn man hereinkommt.
      const clip = waitingRoomClip(phase);
      if (!clip || busy || visited === phase || shows.has(WAITING)) return;
      visited = phase;
      call(WAITING, 'setText', '');
      call(WAITING, 'setOn', true);
      play(WAITING, clip, { owner: 'house' });
      if (clip === 'sonni_417') sfx('static_burst', WAITING, 0.35);
    };

    const refresh = (s: Show): void => { if (s.shown && s.video.readyState >= 2 && s.video.currentTime !== s.frame) { s.frame = s.video.currentTime; draw(s); } };
    const keepDrawing = (): void => {
      if (!ctx.time.paused || !screenViewOpen()) return;
      for (const s of shows.values()) refresh(s);
      requestAnimationFrame(keepDrawing);
    };

    const off = [
      ctx.bus.on('story:cue', ({ id, data }) => {
        const at = id.indexOf(':'), name = at < 0 ? id : id.slice(0, at), prop = id.slice(at + 1);
        const d = (data ?? {}) as { clip?: string; caption?: string; speed?: number; on?: boolean };
        if (name === 'tv.play') { if (d.clip && isClip(d.clip)) play(prop, d.clip, d); }
        else if (name === 'tv.stop' || (name === 'prop.on' && d.on === false)) stop(prop);
        else if (name === 'prop.image') stop(prop, true); // die Welt hat ihr Bild schon aufgelegt
        else if (name === 'situation.on') { busy++; houseOff(); }
        else if (name === 'situation.off') busy = Math.max(0, busy - 1);
      }),
      ctx.bus.on('phase:change', (e) => { for (const p of [...shows.keys()]) { if (shows.get(p)!.owner === 'house' && p === WAITING) call(p, 'setOn', false); stop(p); } phase = e.to; busy = 0; intruding = 0; preload(FILMS[phase] ?? []); }),
      ctx.bus.on('world:room', (e) => onRoom(e.room)),
      // In der Vollbild-Ansicht (E) steht das Spiel, die Sendung läuft aber weiter.
      ctx.bus.on('game:pause', () => { if (screenViewOpen()) requestAnimationFrame(keepDrawing); else for (const s of shows.values()) s.video.pause(); }),
      ctx.bus.on('game:resume', () => { for (const s of shows.values()) if (!s.video.ended) start(s.video); }),
    ];

    frame = (dt) => {
      const w = world();
      if (!w) return;
      for (const s of [...shows.values()]) {
        s.age += dt;
        const v = s.video;
        if (v.readyState < 2 || !v.videoWidth) continue;
        if (!s.shown) { draw(s); s.frame = v.currentTime; s.shown = true; call(s.prop, 'setTexture', s.tex); release(s.prop); continue; }
        // Nur neue Bilder hochladen, und nur solange jemand im Raum ist
        if (w.prop(s.prop)?.roomId === w.currentRoom) refresh(s);
      }
      // Nachts geht der Fernseher aus, sobald man nahe genug ist, um ihn auszumachen.
      const tv = shows.get(WAITING);
      if (tv?.owner === 'house' && tv.clip === 'sonni_417' && tv.age > 1) {
        const p = w.prop(WAITING)!.group.getWorldPosition(new THREE.Vector3());
        if (Math.hypot(p.x - ctx.player.position.x, p.z - ctx.player.position.z) < OFF_DISTANCE) { houseOff(); sfx('power_down', WAITING, 0.5); }
      }
      // Bildeinbruch auf den Prozent-Monitoren
      if (intruding > 0) { if ((intruding -= dt) <= 0) stop(intruded); return; }
      const set = INTRUDED[w.currentRoom ?? ''];
      if (!set || busy || !/^act[234]\./.test(phase) || (intrudeIn -= dt) > 0) return;
      intrudeIn = 35 + Math.random() * 40;
      intruded = set[Math.floor(Math.random() * set.length)];
      if (shows.has(intruded)) return;
      intruding = 5;
      play(intruded, INTRUSIONS[intrusion++ % INTRUSIONS.length], { owner: 'house' });
      sfx('static_burst', intruded, 0.25);
    };
    if (ctx.debug) (globalThis as Record<string, unknown>).__tv = { play, stop, shows };
    cleanup = () => { off.forEach((f) => f()); preload([]); for (const p of [...shows.keys()]) stop(p); };
  },
  update(dt) { frame?.(dt); },
  dispose() { cleanup?.(); frame = null; cleanup = null; },
});
