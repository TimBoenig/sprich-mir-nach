import { describe, expect, it } from 'vitest';
import { MicAnalyzer } from '../src/sensor/mic/analyzer';
import { Synth } from '../src/sensor/mic/synth';
import { MicSignals } from '../src/sensor/mic/types';

const SR = 48000, N = 1024, DT = N / SR;
/** Spielt `seconds` Sekunden Material ab und liefert alle Signale. */
function run(a: MicAnalyzer, t0: number, seconds: number, gen: () => Float32Array) {
  const out: MicSignals[] = []; let t = t0;
  for (let i = 0; i < Math.round(seconds / DT); i++) { out.push(a.push(gen(), SR, t)); t += DT; }
  return { out, t, last: out[out.length - 1] };
}

describe('MicAnalyzer', () => {
  it('Raumrauschen ist silent, quietFor wächst', () => {
    const s = new Synth(SR, 1), a = new MicAnalyzer();
    const r = run(a, 0, 5, () => s.room(N, -60));
    expect(r.last.cls).toBe('silent');
    expect(r.last.quietFor).toBeGreaterThan(4.5);
    expect(Math.abs(r.last.relDb)).toBeLessThan(2);
    expect(r.last.sensor).toBe('ok');
  });

  it('unterscheidet Flüstern, Sprechen, Schreien', () => {
    const s = new Synth(SR, 2), a = new MicAnalyzer();
    run(a, 0, 1, () => s.room(N, -60));
    const w = run(a, 1, 1.5, () => s.whisper(N, -47));
    expect(w.last.cls).toBe('whisper');
    run(a, 3, 1, () => s.room(N, -60));
    const sp = run(a, 4, 1.5, () => s.voiced(N, -34, 130));
    expect(sp.last.cls).toBe('speech');
    expect(sp.last.f0!).toBeGreaterThan(110); expect(sp.last.f0!).toBeLessThan(150);
    const sh = run(a, 6, 1, () => s.voiced(N, -15, 200));
    expect(sh.last.cls).toBe('shout');
    expect(a.drainEvents().some((e) => e.type === 'shout')).toBe(true);
  });

  it('digitale Stille heißt stumm, außer das Mikrofon hat eine Rauschsperre', () => {
    const s = new Synth(SR, 31), a = new MicAnalyzer();
    const zero = () => new Float32Array(N);
    run(a, 0, 1, () => s.room(N, -60));
    expect(run(a, 1, 2, zero).last.sensor).toBe('muted');
    let t = 3;
    for (let i = 0; i < 4; i++) { t = run(a, t, 0.8, () => s.voiced(N, -30, 140)).t; t = run(a, t, 1, zero).t; }
    const gated = run(a, t, 6, zero);
    expect(gated.last.sensor).toBe('ok');
    expect(run(a, gated.t, 25, zero).last.sensor).toBe('muted');
  });

  it('Sprechen setzt quietFor zurück und erzeugt vocal-start/-end', () => {
    const s = new Synth(SR, 3), a = new MicAnalyzer();
    run(a, 0, 3, () => s.room(N, -60));
    a.drainEvents();
    const sp = run(a, 3, 1, () => s.voiced(N, -34));
    expect(sp.last.vocal).toBe(true);
    expect(sp.last.quietFor).toBe(0);
    run(a, 4, 1, () => s.room(N, -60));
    const ev = a.drainEvents();
    expect(ev.find((e) => e.type === 'vocal-start')).toBeTruthy();
    const end = ev.find((e) => e.type === 'vocal-end') as any;
    expect(end.durationS).toBeGreaterThan(0.8);
  });

  it('erkennt Knall als spike, Sprechbeginn nicht', () => {
    const s = new Synth(SR, 4), a = new MicAnalyzer();
    run(a, 0, 3, () => s.room(N, -60));
    a.drainEvents();
    const r = run(a, 3, 0.2, () => s.click(N, -25));
    expect(r.out.some((o) => o.spike)).toBe(true);
    run(a, 3.2, 2, () => s.room(N, -60));
    a.drainEvents();
    run(a, 5.2, 1, () => s.voiced(N, -34));
    expect(a.drainEvents().some((e) => e.type === 'spike')).toBe(false);
  });

  it('erkennt Atemzüge und schätzt Rate (4 s Periode ≈ 15/min)', () => {
    const s = new Synth(SR, 5), a = new MicAnalyzer();
    const r = run(a, 0, 30, () => { const x = s.room(N, -60); const b = s.breath(N, -52, 4); for (let i = 0; i < N; i++) x[i] += b[i]; return x; });
    const breaths = a.drainEvents().filter((e) => e.type === 'breath');
    expect(breaths.length).toBeGreaterThanOrEqual(5);
    expect(breaths.length).toBeLessThanOrEqual(9);
    expect(r.last.breathsPerMin!).toBeGreaterThan(11);
    expect(r.last.breathsPerMin!).toBeLessThan(19);
  });

  it('digitale Stille => muted, danach unmuted', () => {
    const s = new Synth(SR, 6), a = new MicAnalyzer();
    run(a, 0, 2, () => s.room(N, -60));
    const m = run(a, 2, 2, () => new Float32Array(N));
    expect(m.last.sensor).toBe('muted');
    expect(m.last.vocal).toBe(false);
    const u = run(a, 4, 1, () => s.room(N, -60));
    expect(u.last.sensor).toBe('ok');
    const evs = a.drainEvents().filter((e) => e.type === 'sensor').map((e: any) => e.to);
    expect(evs).toContain('muted');
  });

  it('Track-Status des Browsers überstimmt (muted/ended/denied)', () => {
    const s = new Synth(SR, 7), a = new MicAnalyzer();
    a.setSourceState({ trackMuted: true });
    expect(run(a, 0, 0.2, () => s.room(N, -60)).last.sensor).toBe('muted');
    a.setSourceState({ trackMuted: false, ended: true });
    expect(run(a, 1, 0.2, () => s.room(N, -60)).last.sensor).toBe('lost');
    a.setSourceState({ ended: false, permission: 'denied' });
    expect(run(a, 2, 0.2, () => s.room(N, -60)).last.sensor).toBe('denied');
  });

  it('ausbleibende Frames => lost (tick)', () => {
    const s = new Synth(SR, 8), a = new MicAnalyzer();
    run(a, 0, 1, () => s.room(N, -60));
    expect(a.tick(3)!.sensor).toBe('lost');
  });

  it('Standbild der Seite ist kein Mikrofonausfall, echter Ausfall danach schon', () => {
    const s = new Synth(SR, 8), a = new MicAnalyzer();
    run(a, 0, 1, () => s.room(N, -60));
    a.tick(1);
    expect(a.tick(3)!.sensor).toBe('ok');
    expect(a.tick(3.4)!.sensor).toBe('ok');
    expect(a.tick(3.6)!.sensor).toBe('lost');
  });

  it('coveredSuspect, wenn Pegel klar unter Ruhepegel fällt', () => {
    const s = new Synth(SR, 9), a = new MicAnalyzer();
    run(a, 0, 2, () => s.room(N, -60));
    const r = run(a, 2, 5, () => s.room(N, -80));
    expect(r.last.coveredSuspect).toBe(true);
    expect(r.last.sensor).toBe('ok');
  });

  it('leises Mikro: Raum wird gelernt, normale Stimme zählt als Sprechen', () => {
    const s = new Synth(SR, 21), a = new MicAnalyzer();
    run(a, 0, 6, () => s.room(N, -76));
    expect(a.floor).toBeLessThan(-72);
    const sp = run(a, 6, 1.2, () => s.voiced(N, -55, 140));
    expect(['speech', 'shout']).toContain(sp.last.cls);
  });

  it('lauter Raum: Rauschen ist still, Stimme darüber ist Sprechen', () => {
    const s = new Synth(SR, 22), a = new MicAnalyzer();
    run(a, 0, 6, () => s.room(N, -46));
    const q = run(a, 6, 2, () => s.room(N, -46));
    expect(q.last.cls).toBe('silent');
    const sp = run(a, 8, 1.2, () => s.voiced(N, -28, 140));
    expect(sp.last.cls).toBe('speech');
  });
});

describe('Regler Mikrofon-Empfindlichkeit', () => {
  it('höher gestellt zählt eine leise Stimme als Stimme, Raumrauschen bleibt still', () => {
    const heard = (db: number) => {
      const s = new Synth(SR, 3), a = new MicAnalyzer(); a.setSensitivity(db);
      const room = run(a, 0, 2, () => s.room(N, -60));
      expect(room.last.cls).toBe('silent');
      return run(a, room.t, 1, () => s.voiced(N, -53, 140)).out.some((x) => x.vocal);
    };
    expect(heard(0)).toBe(false);
    expect(heard(8)).toBe(true);
  });
});
