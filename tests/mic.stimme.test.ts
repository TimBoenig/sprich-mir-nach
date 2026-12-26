/** Tims Meldung vom 22.12.2026: Das Spiel meinte, er habe gesprochen, obwohl er still war. Geräusche und der Ton des Spiels sind keine Stimme. */
import { describe, expect, it } from 'vitest';
import { MicAnalyzer, Synth } from '../src/sensor/mic';
import { SpeechMeter } from '../src/sensor/mic/speechMeter';
import type { MicSignals } from '../src/sensor/mic/types';

const SR = 48000, N = 1024, DT = N / SR;
function setup() {
  const s = new Synth(SR, 7), a = new MicAnalyzer();
  let t = 0;
  /** Raum mit Eigenrauschen, dazu `gen`; `out` ist der Pegel, den das Spiel dabei ausgibt. */
  const play = (seconds: number, gen?: (i: number) => Float32Array | null, out = -100): MicSignals[] => Array.from({ length: Math.round(seconds / DT) }, (_, i) => {
    const x = s.room(N, -60), hiss = s.whisper(N, -66), y = gen?.(i);
    for (let j = 0; j < N; j++) x[j] += hiss[j] + (y ? y[j] : 0);
    a.setPlayback(out);
    const r = a.push(x, SR, t); t += DT;
    return r;
  });
  play(4);
  return { s, a, play };
}
const vocal = (r: MicSignals[]) => r.filter((x) => x.vocal).length;
/** Abklingender Ton, wie ein Stoß an den Tisch. */
const thump = (db: number, hz: number) => { const x = new Float32Array(N), g = 10 ** (db / 20) * 2; for (let j = 0; j < N; j++) x[j] = g * Math.sin((2 * Math.PI * hz * j) / SR) * Math.exp(-j / 500); return x; };

describe('Geräusche sind keine Stimme', () => {
  for (const db of [-48, -42, -36]) {
    it(`Atmen, Tippen, Stöße, Lüfter und Handy bei ${db} dB`, () => {
      const cases: Record<string, (s: Synth) => (i: number) => Float32Array | null> = {
        atmen: (s) => () => s.breath(N, db, 2),
        rauschen: (s) => (i) => (i % 40 < 25 ? s.room(N, db) : null),
        tippen: (s) => (i) => (i % 7 ? null : s.click(N, db)),
        tisch: () => (i) => (i % 20 ? null : thump(db, 110)),
        luefter: (s) => () => s.hum(N, db, 120),
        handy: (s) => (i) => (i % 50 < 22 ? s.hum(N, db, 165) : null),
      };
      for (const [name, make] of Object.entries(cases)) { const { s, play } = setup(); expect(vocal(play(4, make(s))), name).toBe(0); }
    });
  }
  it('leises Sprechen und Flüstern zählen weiter', () => {
    for (const say of [(s: Synth) => s.voiced(N, -47, 120), (s: Synth) => s.voiced(N, -47, 230), (s: Synth) => s.whisper(N, -46)]) {
      const { s, play } = setup();
      const r = play(1.2, () => say(s));
      expect(vocal(r) * DT).toBeGreaterThan(0.6);
      // Die Zeit bis zum Erkennen zählt als gesprochen mit, sonst fehlt ein kurzer Name.
      expect(r.find((x) => x.vocal)!.vocalFor).toBeGreaterThan(0.12);
    }
  });
  it('eine Stimme unter der Schwelle ist als leise Stimme zu sehen, ein Brummen nicht', () => {
    const quiet = setup(); expect(quiet.play(1, () => quiet.s.voiced(N, -51)).some((x) => x.voiceSeen)).toBe(true);
    const hum = setup(); expect(hum.play(2, () => hum.s.hum(N, -51)).some((x) => x.voiceSeen)).toBe(false);
  });
});

describe('Ton des Spiels aus den Lautsprechern', () => {
  /** Eine Figur spricht mit wechselnder Lautstärke, das Mikrofon hört sie 22 dB leiser und 0,1 s später. */
  const figure = (i: number) => (i % 90 < 65 ? -22 + 5 * Math.sin(i / 9) : -100);
  const talk = (x: ReturnType<typeof setup>, seconds: number, gain: number, player?: (i: number) => Float32Array) => {
    const all: MicSignals[] = [];
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      const heard = figure(i - 5) + gain;
      all.push(...x.play(DT, () => {
        const y = heard > -90 ? x.s.voiced(N, heard, 200) : new Float32Array(N), p = player?.(i);
        if (p) for (let j = 0; j < N; j++) y[j] += p[j];
        return y;
      }, figure(i)));
    }
    return all;
  };
  it('zählt nach kurzem Mithören weder als Stimme noch als Lärm', () => {
    const x = setup(); talk(x, 6, -22);
    const r = talk(x, 10, -22);
    expect(vocal(r)).toBe(0);
    expect(Math.max(...r.map((s) => s.relDb))).toBeLessThan(6);
  });
  it('der Spieler kommt auch dann durch, wenn gerade eine Figur spricht', () => {
    const x = setup(); talk(x, 8, -22);
    const me = new Synth(SR, 9);
    expect(vocal(talk(x, 2, -22, () => me.voiced(N, -30, 120))) * DT).toBeGreaterThan(1);
  });
  it('mit Kopfhörern bleibt die Erkennung so fein wie ohne Spielton', () => {
    const x = setup(); talk(x, 8, -80);
    const me = new Synth(SR, 9);
    expect(vocal(talk(x, 1.5, -80, () => me.voiced(N, -47, 120))) * DT).toBeGreaterThan(0.8);
  });
  it('ein Dauerton des Spiels, den das Mikrofon für den Raum hält, verdeckt die Lautsprecher nicht', () => {
    const x = setup(), bed = (seconds: number) => { for (let i = 0; i < seconds / DT; i++) x.play(DT, () => x.s.whisper(N, -26 - 18), -26); };
    talk(x, 6, -18); bed(16);
    const r: MicSignals[] = [];
    for (let i = 0; i < 6 / DT; i++) r.push(...x.play(DT, () => { const y = x.s.whisper(N, -26 - 18), v = figure(i - 5) > -90 ? x.s.voiced(N, figure(i - 5) + 6 - 18, 200) : null; if (v) for (let j = 0; j < N; j++) y[j] += v[j]; return y; }, Math.max(-26, figure(i) + 6)));
    expect(vocal(r)).toBe(0);
  });
  it('lernt die Stimme einer Figur aus lauten Boxen nicht als Stimme des Spielers', () => {
    const x = setup(); talk(x, 30, -14);
    expect(x.a.voiceLevel).toBeNull();
  });
});

/** Gemessen mit tools/sensortest/ton.mjs. */
describe('Fremde Mikrofone und Räume', () => {
  it('Netzbrummen, so laut wie die Stimme: Sprechen kommt durch, Schweigen ist still', () => {
    const { s, play } = setup();
    const hum = () => s.hum(N, -38, 50);
    play(6, hum);
    const still = play(4, hum);
    expect(vocal(still)).toBe(0);
    expect(Math.max(...still.map((x) => x.overRoom))).toBeLessThan(7);
    const said = play(1.5, () => { const x = hum(), v = s.voiced(N, -36, 140); for (let i = 0; i < N; i++) x[i] += v[i]; return x; });
    expect(vocal(said) * DT).toBeGreaterThan(0.5);
  });
  it('unruhige Straße: Wer schweigt, gilt nicht als laut', () => {
    const { s, play } = setup();
    const cars = (i: number) => s.room(N, -50 + 9 * Math.sin(i / 60));
    play(30, cars);
    const r = play(10, cars);
    expect(r.filter((x) => x.overRoom > 7).length / r.length).toBeLessThan(0.05);
  });
  it('normales Sprechen ist auch an einem lauten Mikrofon kein Schrei', () => {
    const { s, play } = setup();
    expect(play(4, (i) => (i % 30 < 24 ? s.voiced(N, -11, 150) : null)).some((x) => x.cls === 'shout')).toBe(false);
  });
  it('ein einzelnes kurzes Wort auf einer Tonhöhe zählt, wenn das Spiel darum gebeten hat', () => {
    const { s, play } = setup(), m = new SpeechMeter();
    for (const x of play(1.2, (i) => (i > 10 && i < 22 ? s.voiced(N, -34, 130) : null))) m.push(x, DT);
    expect(m.heard).toBeGreaterThan(0.2);
  });
  it('Hintergrund: Was viel leiser ist als die eigene Stimme, zählt bei Aufnahmen nicht, die eigene Stimme weiter', () => {
    const { s, a, play } = setup(), far = new SpeechMeter();
    a.seedVoice(-28);
    const tv = (i: number) => (i % 40 < 26 ? s.voiced(N, -42, 170 + 20 * Math.sin(i / 7)) : null);
    for (const x of play(6, tv)) far.push(x, DT);
    expect(far.heard).toBe(0);
    const own = new SpeechMeter();
    for (const x of play(1.5, (i) => { const x = tv(i) ?? new Float32Array(N); s.voiced(N, -28, 130 + 15 * Math.sin(i / 6)).forEach((v, j) => (x[j] += v)); return x; })) own.push(x, DT);
    expect(own.heard).toBeGreaterThan(0.6);
    expect(a.voiceLevel!).toBeGreaterThan(-32); // der Fernseher hat die gelernte Lautstärke nicht heruntergezogen
    const shy = new SpeechMeter(), b = setup(); b.a.seedVoice(-24);
    for (const x of b.play(12, (i) => (i % 40 < 26 ? b.s.voiced(N, -37, 150 + 15 * Math.sin(i / 7)) : null))) shy.push(x, DT);
    expect(shy.heard).toBeGreaterThan(0.4); // wer heute viel leiser spricht, kommt nach ein paar Sekunden auch durch
  });
  it('SpeechMeter: Lüfter und Tippen zählen auch nach einer Minute nicht', () => {
    const { s, play } = setup(), m = new SpeechMeter();
    for (const x of play(40, (i) => { const x = s.hum(N, -45, 120); if (i % 9 === 0) s.click(N, -40).forEach((v, j) => (x[j] += v)); return x; })) m.push(x, DT);
    expect(m.heard).toBeLessThan(0.3);
  });
});
