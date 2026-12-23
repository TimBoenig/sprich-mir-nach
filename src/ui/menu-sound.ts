/**
 * Menügeräusche: die Tasten eines Videorekorders. Eigener kleiner Tonweg, weil der Ton des Spiels in der Pause steht
 * (audio/service.ts hold). Alles ist gerechnet, keine Dateien. Vor der ersten Eingabe bleibt es still (Browser-Regel).
 */
export type MenuSound = 'move' | 'ok' | 'back' | 'change';

export function createMenuSound(volume: () => number): (kind: MenuSound) => void {
  let ctx: AudioContext | null = null;
  let noise: AudioBuffer | null = null;
  let last = -Infinity;

  function click(c: AudioContext, at: number, freq: number, q: number, len: number, gain: number, out: AudioNode): void {
    const src = c.createBufferSource(); src.buffer = noise; src.loop = true;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, at); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    src.connect(f).connect(g).connect(out);
    src.start(at, Math.random() * 0.4); src.stop(at + len);
  }
  /** Der Deckel, der mitschwingt: gibt dem Klicken Gewicht. */
  function thump(c: AudioContext, at: number, freq: number, gain: number, out: AudioNode): void {
    const o = c.createOscillator(); o.frequency.setValueAtTime(freq, at); o.frequency.exponentialRampToValueAtTime(freq * 0.55, at + 0.07);
    const g = c.createGain(); g.gain.setValueAtTime(gain, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.09);
    o.connect(g).connect(out); o.start(at); o.stop(at + 0.1);
  }

  return (kind) => {
    const vol = volume();
    if (vol <= 0.001 || typeof AudioContext === 'undefined' || navigator.userActivation?.hasBeenActive === false) return;
    const now = performance.now();
    if (kind === 'move' && now - last < 45) return; // gehaltene Taste rattert sonst
    last = now;
    try {
      if (!ctx) {
        ctx = new AudioContext({ latencyHint: 'interactive' });
        noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate / 2), ctx.sampleRate);
        const d = noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ctx.state !== 'running') void ctx.resume().catch(() => { /* bleibt still */ });
      const t = ctx.currentTime + 0.002, out = ctx.createGain();
      out.gain.value = vol; out.connect(ctx.destination);
      const j = 0.94 + Math.random() * 0.12;
      if (kind === 'move') click(ctx, t, 2600 * j, 3, 0.022, 0.16, out);
      else if (kind === 'change') click(ctx, t, 1700 * j, 2.5, 0.03, 0.2, out);
      else if (kind === 'ok') { click(ctx, t, 1500 * j, 1.4, 0.03, 0.34, out); thump(ctx, t, 150 * j, 0.2, out); click(ctx, t + 0.055, 2300 * j, 1.8, 0.035, 0.26, out); }
      else { click(ctx, t, 900 * j, 1.4, 0.04, 0.34, out); thump(ctx, t, 105 * j, 0.24, out); }
    } catch { /* ohne Menügeräusche spielt es sich auch */ }
  };
}
