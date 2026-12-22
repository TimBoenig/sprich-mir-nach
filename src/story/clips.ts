/**
 * Everything the game records from the player (story.md §12 "Was das Spiel von dir aufnimmt").
 * MEMORY ONLY: nothing is saved or uploaded; wiped on reload/new game.
 * Audio: NAME, S1..S7, FLUESTERN, LAUT, SUMMEN, LACHEN, SCHREI_1.., LEBWOHL, KOEDER. Images: FOTO_LAECHELN, FOTO_SCHLAF.
 * Exposed as service 'clips' so world/audio/horror can use them.
 */
import type { GameContext, SoundHandle } from '@core';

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
  play(name: string, opts?: { effect?: string; volume?: number }): SoundHandle | null;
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
      const buf = audio.get(name);
      const a = ctx.services.tryGet('audio');
      if (!buf || !a) return null;
      if (a.playBuffer) return a.playBuffer(buf, { bus: 'voice', volume: opts.volume ?? 1, effect: opts.effect });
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
    forget(name) { audio.delete(name); images.delete(name); ctx.services.tryGet('horror')?.registerClip?.(name, null); },
    wipe() { audio.clear(); images.clear(); screamCount = 0; },
  };
}
