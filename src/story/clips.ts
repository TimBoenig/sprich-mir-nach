/**
 * Everything the game records from the player (story.md §12 "Was das Spiel von dir aufnimmt").
 * MEMORY ONLY: nothing is saved or uploaded; wiped on reload/new game.
 * Audio: NAME, S1..S7, FLUESTERN, LAUT, SUMMEN, LACHEN, SCHREI_1.., LEBWOHL, KOEDER, ICH. Images: FOTO_LAECHELN, FOTO_SCHLAF.
 * Exposed as service 'clips' so world/audio/horror can use them.
 */
import type * as THREE from 'three';
import type { GameContext, SoundHandle } from '@core';
import { fear } from '../sensor/mic/effects';
import { fearOn } from './extras/angst';

export interface ClipStore {
  hasAudio(name: string): boolean;
  getAudio(name: string): AudioBuffer | null;
  /** Record `seconds` of the mic into `name`. Resolves false without a live mic. */
  record(name: string, seconds: number): Promise<boolean>;
  /**
   * Record into `name` until `stop()`; keeps only the part where the player spoke, so a late start
   * is never cut off. stop() resolves false without a live mic or when nothing was said.
   */
  take(name: string, maxS?: number): { stop(): Promise<boolean> };
  /**
   * Play a clip. The house secretly makes it a little more fearful each time (extras/angst.ts); `fear` (0..1) sets the
   * amount by hand and is not logged. getAudio() always returns the untouched recording.
   */
  play(name: string, opts?: { effect?: string; volume?: number; position?: THREE.Vector3; fear?: number }): SoundHandle | null;
  /** Store samples cut from other clips (extras/wort.ts). */
  put(name: string, data: Float32Array, sampleRate: number): void;
  /** Grab the current camera frame into `name` (small canvas). */
  snap(name: string): boolean;
  getImage(name: string): HTMLCanvasElement | null;
  screams(): number;
  /** Eine Aufnahme endgültig löschen (im Heizungskeller verbrannt). */
  forget(name: string): void;
  wipe(): void;
}

declare module '@core/types' {
  interface Services { clips: ClipStore }
}

export function createClipStore(ctx: GameContext): ClipStore {
  const audio = new Map<string, AudioBuffer>();
  const images = new Map<string, HTMLCanvasElement>();
  let screamCount = 0;
  /** Zuletzt gefärbte Fassung je Aufnahme: Dieselbe Stelle klingt innerhalb eines Abschnitts gleich. */
  const tinted = new Map<string, { from: AudioBuffer; amount: number; buf: AudioBuffer }>();
  const toBuffer = (data: Float32Array, sampleRate: number): AudioBuffer => {
    const b = new AudioBuffer({ length: Math.max(1, data.length), numberOfChannels: 1, sampleRate });
    b.copyToChannel(data as Float32Array<ArrayBuffer>, 0);
    return b;
  };
  const tint = (name: string, from: AudioBuffer, amount: number): AudioBuffer => {
    if (amount <= 0) return from;
    const had = tinted.get(name);
    if (had && had.from === from && had.amount === amount) return had.buf;
    const buf = toBuffer(fear(from.getChannelData(0), from.sampleRate, amount), from.sampleRate);
    tinted.set(name, { from, amount, buf });
    return buf;
  };
  return {
    hasAudio: (n) => audio.has(n),
    getAudio: (n) => audio.get(n) ?? null,
    async record(name, seconds) {
      const src = ctx.sensors.micSource;
      if (ctx.sensors.mode !== 'live' || !src?.recordClip) return false;
      try {
        const buf = await src.recordClip(seconds);
        if (!buf) return false;
        audio.set(name, buf);
        ctx.services.tryGet('horror')?.registerClip?.(name, buf);
        if (name.startsWith('SCHREI_')) screamCount = Math.max(screamCount, Number(name.slice(7)) || 0);
        return true;
      } catch (e) {
        console.warn('[clips] record failed', e);
        return false;
      }
    },
    take(name, maxS = 12) {
      const live = ctx.sensors.mode === 'live' ? ctx.services.tryGet('mic')?.live : undefined;
      if (!live?.startTake) return { stop: async () => false };
      const t = live.startTake(maxS);
      return {
        async stop() {
          try {
            const buf = await t.stop();
            if (!buf) return false;
            audio.set(name, buf);
            ctx.services.tryGet('horror')?.registerClip?.(name, buf);
            return true;
          } catch (e) { console.warn('[clips] take failed', e); return false; }
        },
      };
    },
    play(name, opts = {}) {
      const amount = opts.fear ?? fearOn(ctx, name);
      const raw = audio.get(name);
      const buf = raw ? tint(name, raw, amount) : null;
      const a = ctx.services.tryGet('audio');
      if (!buf || !a) return null;
      if (a.playBuffer) return a.playBuffer(buf, { bus: 'voice', volume: opts.volume ?? 1, effect: opts.effect, position: opts.position });
      const ac = a.context;
      if (!ac) return null;
      const s = ac.createBufferSource();
      s.buffer = buf;
      const g = ac.createGain();
      g.gain.value = (opts.volume ?? 1) * ctx.settings.masterVolume;
      s.connect(g).connect(ac.destination);
      s.start();
      let playing = true;
      s.onended = () => (playing = false);
      return { stop: () => { try { s.stop(); } catch { /* */ } }, setVolume: (v) => (g.gain.value = v), get playing() { return playing; } };
    },
    put(name, data, sampleRate) { audio.set(name, toBuffer(data, sampleRate)); },
    snap(name) {
      const v = ctx.sensors.cameraSource?.getVideo?.();
      if (!v || !v.videoWidth || ctx.settings.streamerMode) return false;
      const c = document.createElement('canvas');
      c.width = 160; c.height = 120;
      c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height);
      images.set(name, c);
      return true;
    },
    getImage: (n) => images.get(n) ?? null,
    screams: () => screamCount,
    forget(name) { audio.delete(name); tinted.delete(name); images.delete(name); ctx.services.tryGet('horror')?.registerClip?.(name, null); },
    wipe() { audio.clear(); tinted.clear(); images.clear(); screamCount = 0; },
  };
}
