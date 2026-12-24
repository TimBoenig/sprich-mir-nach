/**
 * Prüfstand für die Mischung, läuft im Browser (gestartet von mischung.mjs). Rechnet die echte AudioEngine schneller als in
 * Echtzeit durch und liefert Ausgang und Busse getrennt. Zeitgeber laufen auf einer künstlichen Uhr, die der Klang vorantreibt.
 */
import { AudioEngine } from '../../src/audio/engine';
import { ROOM_SOUNDS, PROP_SOUNDS } from '../../src/audio/rooms';
import { Speech } from '../../src/audio/speech';

type Step = { t: number } & Record<string, unknown>;
export interface Take {
  room: string; phase: string; tension: number; seconds: number; steps?: Step[];
  /** Typen klingender Requisiten im Raum, je 3 m entfernt. */ props?: string[];
  settings?: { masterVolume: number; musicVolume: number; sfxVolume: number; voiceVolume: number };
}

const SR = 44100, TICK = 0.04;
const real = { setTimeout: window.setTimeout.bind(window) };
let now = 0, seq = 1, pending = 0;
const timers = new Map<number, { at: number; every: number; fn: () => void }>();
const add = (fn: () => void, ms = 0, every = 0): number => { const id = seq++; timers.set(id, { at: now + Math.max(0, ms), every, fn }); return id; };
const count = <A extends unknown[], R>(f: (...a: A) => Promise<R>) => (...a: A): Promise<R> => { pending++; return f(...a).finally(() => { pending--; }); };

window.setTimeout = ((fn: () => void, ms?: number) => add(fn, ms)) as never;
window.setInterval = ((fn: () => void, ms = 0) => add(fn, ms, ms)) as never;
window.clearTimeout = window.clearInterval = ((id: number) => { timers.delete(id); }) as never;
performance.now = () => now;
window.fetch = count(window.fetch.bind(window)) as never;
const decode = BaseAudioContext.prototype.decodeAudioData;
BaseAudioContext.prototype.decodeAudioData = function (this: BaseAudioContext, d: ArrayBuffer) { return count(() => decode.call(this, d))(); } as never;

// Ein einziger Kanal für alle Runden: Unbenutzte räumt der Browser weg, bevor ihre Nachricht ankommt, dann hinge das Rechnen.
const turn = new MessageChannel();
let woken: () => void = () => {};
turn.port1.onmessage = () => woken();
async function settle(): Promise<void> {
  do { await new Promise<void>((r) => { woken = r; turn.port2.postMessage(0); }); if (pending) await new Promise((r) => real.setTimeout(r, 2)); } while (pending);
}
async function advance(to: number): Promise<void> {
  now = to;
  for (const [id, e] of [...timers]) {
    if (e.at > now) continue;
    if (e.every) e.at += e.every; else timers.delete(id);
    e.fn();
  }
  await settle();
}
function seeded(seed: number): () => number { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Kanäle: 0/1 Ausgang, dann je zwei für Stimme, Musik, Raum, Effekte (vor der Summe). Dazu der Pegel, den das Mikro-Modul erfährt. */
export async function render(o: Take): Promise<{ pcm: string; out: number[] }> {
  timers.clear(); now = 0; Math.random = seeded(417);
  const ctx = new OfflineAudioContext(10, Math.round(SR * o.seconds), SR);
  Object.defineProperty(ctx, 'state', { get: () => 'running' });
  ctx.destination.channelInterpretation = 'discrete';
  const e = new AudioEngine(ctx as unknown as AudioContext, '/');
  const merge = ctx.createChannelMerger(10);
  merge.channelInterpretation = 'discrete';
  merge.connect(ctx.destination);
  const inner = e as unknown as { speechDuck: Record<string, GainNode | null> };
  (['voice', 'music', 'ambience', 'sfx'] as const).forEach((b, i) => {
    const split = ctx.createChannelSplitter(2);
    const st = ctx.createGain(); st.channelCount = 2; st.channelCountMode = 'explicit';
    (inner.speechDuck[b] ?? e.buses[b].input).connect(st).connect(split);
    split.connect(merge, 0, 2 + i * 2); split.connect(merge, 1, 3 + i * 2);
  });
  const set = o.settings ?? { masterVolume: 0.8, musicVolume: 0.7, sfxVolume: 1, voiceVolume: 1 };
  e.applySettings(set);
  e.setListener({ x: 0, y: 1.6, z: 0 }, { x: 0, y: 0, z: -1 });
  const speech = new Speech(() => e, '/');
  await e.samples.start();
  await settle();
  const space = ROOM_SOUNDS[o.room];
  // Der eigene Klang des Raums steht einem schräg gegenüber, 2,5 m weg
  const own = (r: string) => (ROOM_SOUNDS[r].own ? [{ ...ROOM_SOUNDS[r].own!, own: true, at: e.around(-35, 2.5) }] : []);
  const sources = own(o.room).concat((o.props ?? []).filter((p) => PROP_SOUNDS[p]).map((p, i) => ({ ...PROP_SOUNDS[p], at: e.around(40 + i * 90, 3), own: false })));
  e.setTension(o.tension, 0);
  e.ambience.setSpace(space, sources);
  e.start();
  e.music.setPhase(o.phase);
  const steps = [...(o.steps ?? [])];
  const run = (s: Step): void => {
    const at = s.dist ? e.around(Number(s.angle ?? 20), Number(s.dist), Number(s.up ?? 0.6)) : null;
    if (s.line) speech.speak({ id: String(s.line), speaker: String(s.speaker), text: 'Wort', seconds: 3, lang: (s.lang ?? 'de') as 'de', at, volume: 1, carry: s.carry as number | undefined });
    if (s.sfx) e.sfx.play(s.sfx as never, { at: at ?? undefined, gain: Number(s.gain ?? 1), variant: s.variant as string, reach: s.reach as number | undefined, surface: s.surface as never });
    if (s.near !== undefined) e.ambience.setNear(Number(s.near));
    if (s.shock) void e.shocks.trigger(s.shock as never, { intensity: Number(s.intensity ?? 1), gap: 0.09 });
    if (s.tension !== undefined) e.setTension(Number(s.tension), 2);
    if (s.listening !== undefined) e.listening = !!s.listening;
    if (s.driving !== undefined) e.music.driving = !!s.driving;
    if (s.phase) e.music.setPhase(String(s.phase));
    if (s.score) void e.score.play(String(s.score), { room: Number(s.bed ?? 0.25), fade: 0.8 });
    if (s.jam) e.score.jam(Number(s.jam), 0.15);
    if (s.room) e.ambience.setSpace(ROOM_SOUNDS[String(s.room)], own(String(s.room)));
    if (s.call) (e as unknown as Record<string, (...a: unknown[]) => void>)[String(s.call)](...((s.args as unknown[]) ?? []));
  };
  const out: number[] = [];
  let busy = false;
  for (let k = 1; k * TICK < o.seconds; k++) {
    void ctx.suspend(k * TICK).then(async () => {
      busy = true;
      try {
        while (steps.length && steps[0].t <= k * TICK) run(steps.shift()!);
        await advance(k * TICK * 1000);
        out.push(e.outputDb());
      } finally { busy = false; void ctx.resume(); }
    });
  }
  await advance(1);
  // Selten geht ein resume() im Browser verloren (rund einmal in 20.000), dann noch einmal anstoßen.
  let seen = -1, done = false;
  const nudge = (): void => { if (done) return; if (!busy && out.length === seen) void ctx.resume().catch(() => {}); seen = out.length; real.setTimeout(nudge, 400); };
  real.setTimeout(nudge, 400);
  const buf = await ctx.startRendering();
  done = true;
  const n = buf.length, pcm = new Int16Array(n * 10);
  for (let c = 0; c < 10; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) pcm[i * 10 + c] = Math.max(-32768, Math.min(32767, d[i] * 16384)); }
  const bytes = new Uint8Array(pcm.buffer), parts: string[] = [];
  for (let i = 0; i < bytes.length; i += 32766) parts.push(String.fromCharCode(...bytes.subarray(i, i + 32766)));
  return { pcm: parts.map((p) => btoa(p)).join(''), out };
}
