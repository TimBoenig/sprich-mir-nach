/**
 * Fälle, an denen die Erkennung mit echten Gesichtern und Stimmen gescheitert ist. Die Gesichtswerte hat MediaPipe
 * an Testbildern gemessen (zwei erfundene Personen, eine mit Brille), siehe docs/camera.md.
 */
import { describe, expect, it } from 'vitest';
import { countFaces } from '../src/sensor/camera/analysis/face';
import { CameraSignalProcessor, DEFAULT_CALIBRATION } from '../src/sensor/camera/processor';
import { SmileLock } from '../src/horror/mechanics/smileLock';
import type { Signals } from '../src/horror/signals';
import { MelodyTracker, MicAnalyzer, MicSystem, MORGENLIED, Synth } from '../src/sensor/mic';
import type { MicSignals } from '../src/sensor/mic/types';

const PERSON = {
  mann: {
    neutral: { blinkL: 0.15, blinkR: 0.1, smile: 0.01, lidGap: 0.35, pitch: -3 },
    runter: { blinkL: 0.42, blinkR: 0.42, smile: 0, lidGap: 0.18, pitch: -11 },
    zu: { blinkL: 0.79, blinkR: 0.68, smile: 0.03, lidGap: 0.03, pitch: -2 },
    kleinesLaecheln: { blinkL: 0.17, blinkR: 0.12, smile: 0.69, lidGap: 0.31, pitch: -4 },
    breitesLaecheln: { blinkL: 0.27, blinkR: 0.24, smile: 0.93, lidGap: 0.26, pitch: -4 },
    zuUndLaecheln: { blinkL: 0.68, blinkR: 0.66, smile: 0.93, lidGap: 0.04, pitch: -8 },
    lachen: { blinkL: 0.25, blinkR: 0.33, smile: 0.66, lidGap: 0.21, pitch: 13 },
  },
  frau: {
    neutral: { blinkL: 0.07, blinkR: 0.06, smile: 0.25, lidGap: 0.36, pitch: -5 },
    runter: { blinkL: 0.21, blinkR: 0.31, smile: 0.38, lidGap: 0.28, pitch: -6 },
    zu: { blinkL: 0.81, blinkR: 0.8, smile: 0.25, lidGap: 0.01, pitch: -5 },
    kleinesLaecheln: { blinkL: 0.09, blinkR: 0.08, smile: 0.79, lidGap: 0.33, pitch: -6 },
    breitesLaecheln: { blinkL: 0.22, blinkR: 0.19, smile: 0.95, lidGap: 0.26, pitch: -1 },
    zuUndLaecheln: { blinkL: 0.75, blinkR: 0.69, smile: 0.97, lidGap: 0.02, pitch: -2 },
    lachen: { blinkL: 0.36, blinkR: 0.21, smile: 0.79, lidGap: 0.22, pitch: 15 },
  },
};
type Pose = keyof typeof PERSON.mann;

function camera() {
  const p = new CameraSignalProcessor('mock', () => {}, {}, DEFAULT_CALIBRATION);
  p.setStatus('running');
  let t = 0;
  const show = (seconds: number, f: Partial<(typeof PERSON.mann)['neutral']> & { yaw?: number }) => {
    for (const end = t + seconds * 1000; t < end;) {
      t += 33;
      p.update({ t, faceCount: 1, hands: null, stats: { brightness: 0.4, contrast: 0.18, diff: 0.006 },
        face: { gazeX: 0, gazeY: 0, yaw: 0, pitch: 0, roll: 0, smile: 0, blinkL: 0, blinkR: 0, mouthOpen: 0, browUp: 0, frown: 0, cheekPuff: 0, pucker: 0, browOuterUp: 0, x: 0.5, y: 0.45, size: 0.3, ...f } });
    }
    return p.signals;
  };
  return { show };
}

describe.each(['mann', 'frau'] as const)('Gesicht ohne Kalibrierung: %s', (who) => {
  const pose = (p: Pose) => { const c = camera(); c.show(4, PERSON[who].neutral); return c.show(1.5, PERSON[who][p]); };

  it.each(['neutral', 'runter', 'kleinesLaecheln', 'breitesLaecheln', 'lachen'] as Pose[])('%s: Augen gelten als offen', (p) => {
    expect(pose(p).eyes.state).toBe('open');
  });
  it.each(['zu', 'zuUndLaecheln'] as Pose[])('%s: Augen gelten als zu', (p) => { expect(pose(p).eyes.state).toBe('closed'); });
  it.each(['neutral', 'runter', 'zu'] as Pose[])('%s ist kein Lächeln', (p) => { expect(pose(p).expression.smiling).toBe(false); });
  it.each(['kleinesLaecheln', 'breitesLaecheln', 'zuUndLaecheln', 'lachen'] as Pose[])('%s ist ein Lächeln', (p) => {
    expect(pose(p).expression.smiling).toBe(true);
  });
  it('30 s Lächeln werden nicht zum neuen Ruhegesicht, Aufhören wird erkannt', () => {
    const c = camera();
    c.show(60, PERSON[who].neutral);
    expect(c.show(30, PERSON[who].kleinesLaecheln).expression.smiling).toBe(true);
    expect(c.show(1.5, PERSON[who].neutral).expression.smiling).toBe(false);
  });
});

it('ein zweites Gesicht zählt nur, wenn es wirklich woanders ist', () => {
  expect(countFaces([{ x: 0.48, y: 0.52, w: 0.33 }, { x: 0.5, y: 0.49, w: 0.28 }], 0)).toBe(1); // Geist im dunklen Bild
  expect(countFaces([{ x: 0.5, y: 0.5, w: 0.3 }, { x: 0.2, y: 0.3, w: 0.03 }], 0)).toBe(1);
  expect(countFaces([{ x: 0.5, y: 0.5, w: 0.3 }, { x: 0.2, y: 0.4, w: 0.15 }], 0)).toBe(2);
});

describe('Lächel-Schleuse: Gesicht kurz im Dunkeln verschwunden', () => {
  const run = (hiddenS: number) => {
    const lock = new SmileLock({ distractions: false, eyesClosedLastS: 0 });
    const ctx = { emit() {}, director: { give: () => false } } as never;
    lock.start(ctx);
    let t = 0, gone = 0;
    const step = (seconds: number, seen: boolean, smile = seen) => {
      for (const end = t + seconds; t < end;) {
        t += 0.05; gone = smile ? 0 : gone + 0.05;
        lock.update({ t, dt: 0.05, cameraOk: true, seen, smiling: smile, smilingFor: smile ? t : 0, smileLostFor: gone, eyesClosed: false } as Signals, ctx);
      }
    };
    step(8, true);
    const before = lock.held;
    step(hiddenS, false);
    step(0.4, true, false); // Gesicht wieder da, Lächeln noch nicht ausgewertet
    step(1, true);
    return { lock, before };
  };
  it('3 s weg: Zeit hält an, kein Rückfall', () => { const r = run(3); expect(r.lock.restarts).toBe(0); expect(r.lock.held).toBeGreaterThan(r.before); });
  it('dauerhaft weg ist kein Ausweg', () => { expect(run(7).lock.restarts).toBe(1); });
});

// ---------------------------------------------------------------- Mikrofon

const SR = 48000, N = 1024, DT = N / SR;
function mic() {
  const s = new Synth(SR, 11), a = new MicAnalyzer(), m = new MelodyTracker();
  let t = 0;
  const play = (seconds: number, gen: (i: number) => Float32Array): MicSignals[] => {
    const out: MicSignals[] = [];
    for (let i = 0; i < Math.round(seconds / DT); i++) { const r = a.push(gen(i), SR, t); m.feed(r); out.push(r); t += DT; }
    return out;
  };
  return { s, a, m, play };
}

describe('Stimme', () => {
  it('sehr leises Mikrofon: schon der erste Satz zählt', () => {
    const { s, play } = mic();
    play(1.6, () => s.room(N, -78));
    expect(play(0.4, () => s.voiced(N, -58)).some((x) => x.vocal)).toBe(true);
  });
  it('Zischlaute im Satz unterbrechen die Stimme nicht', () => {
    const { s, play } = mic();
    play(2, () => s.room(N, -60));
    const said = play(2, (i) => (i % 12 < 6 ? s.voiced(N, -34) : s.whisper(N, -36)));
    expect(said.slice(20).every((x) => x.vocal)).toBe(true);
  });
  it('das Satzende ist nach 0,2 s zu sehen', () => {
    const { s, play } = mic();
    play(2, () => s.room(N, -60));
    expect(play(1, () => s.voiced(N, -34)).at(-1)!.pauseFor).toBe(0);
    expect(play(0.6, () => s.room(N, -60)).at(-1)!.pauseFor).toBeGreaterThan(0.4);
  });
  it('Tippen ist keine Stimme', () => {
    const { s, play } = mic();
    play(2, () => s.room(N, -60));
    expect(play(10, (i) => (i % 9 ? s.room(N, -60) : s.click(N, -36))).filter((x) => x.vocal)).toHaveLength(0);
  });
  it('Headset mit Rauschsperre: normales Sprechen ist kein Schrei und wird nicht zum Raumpegel', () => {
    const { s, a, play } = mic();
    let last: MicSignals[] = [];
    for (let k = 0; k < 6; k++) { play(0.6, () => new Float32Array(N)); last = play(1.5, () => s.voiced(N, -30)); }
    expect(a.floor).toBeLessThan(-60);
    expect(last.at(-1)!.cls).toBe('speech');
  });
  it('sehr stiller Raum: Sprechen ist Sprechen, Rufen ist Rufen', () => {
    const { s, play } = mic();
    play(3, () => s.room(N, -85));
    expect(play(3, () => s.voiced(N, -38)).every((x) => x.cls !== 'shout')).toBe(true);
    play(0.5, () => s.room(N, -85));
    expect(play(0.6, () => s.voiced(N, -24, 220)).at(-1)!.cls).toBe('shout');
  });
  it('Ruckler: Tonstücke, die auf einmal ankommen, behalten ihre Länge', () => {
    let clock = 10;
    const sys = new MicSystem({ kind: 'web', start: async () => {}, stop() {} }, { clock: () => clock });
    const s = new Synth(SR, 4);
    for (let i = 0; i < 40; i++) { clock += DT; sys.onFrame(s.room(N, -60), SR); }
    clock += 6 * DT;
    const ts = Array.from({ length: 6 }, () => { sys.onFrame(s.room(N, -60), SR); return sys.signals!.t; });
    expect(ts[5] - ts[0]).toBeCloseTo(5 * DT, 5);
  });
});

describe('Summen von Laien', () => {
  /** Vibrato, Hineingleiten und verstimmte Schritte, wie Menschen wirklich summen. */
  const hum = (base: number, legato: boolean) => {
    const { s, m, play } = mic();
    play(2, () => s.room(N, -60));
    let phase = 0, prev = -2, best = 0, u = 0;
    for (const st of [0, -2.6, -7.3]) {
      u = 0;
      const from = prev;
      play(0.6, () => {
        const x = s.room(N, -60);
        for (let j = 0; j < N; j++, u += 1 / SR) {
          const semi = st + (from - st) * Math.exp(-u / 0.06) + 0.5 * Math.sin(2 * Math.PI * 5.2 * u);
          phase += (2 * Math.PI * base * 2 ** (semi / 12)) / SR;
          x[j] += 0.012 * (Math.sin(phase) + 0.5 * Math.sin(2 * phase));
        }
        return x;
      });
      best = Math.max(best, m.contour(MORGENLIED));
      if (!legato) play(0.2, () => s.room(N, -60));
      prev = st;
    }
    return best;
  };
  it.each([98, 147, 262, 440])('Grundton %i Hz, gebunden und getrennt', (f) => { expect(hum(f, true)).toBe(3); expect(hum(f, false)).toBe(3); });
  it('ein langer Ton geht nicht im gelernten Raumpegel unter', () => {
    const { s, play } = mic();
    play(2, () => s.room(N, -60));
    expect(play(18, () => s.hum(N, -38)).slice(20).every((x) => x.humming)).toBe(true);
  });
});
