import { describe, expect, it } from 'vitest';
import { BlindPhase, BlinkRoom, DontLook, EraseTape, ExitDoor, Inventory, Listen, MirrorIntrusion, SmileLock, VoiceLock } from '../src/horror';
import { Sim, blinking } from './horror.sim';

const act = (n: 1 | 2 | 3 | 4, seed = 7, profile = {}) => { const s = new Sim(seed, profile); s.sys.setAct(n); s.run(1); return s; };
const closed = { eyesClosed: 0.95 };

describe('Situation 1: Blind-Phase', () => {
  it('Augen zu und still bis Summen + "Jetzt" = bestanden, nichts gegeben', async () => {
    const sim = act(2);
    const p = sim.sys.run(new BlindPhase({ passage: 12 }));
    sim.run(18.5, closed);
    expect(sim.of('sound').some(e => e.cue === 'juna_hum_true')).toBe(true);
    expect(sim.of('line').some(e => e.id === 'blind.now')).toBe(true);
    sim.run(1, {});
    await expect(p).resolves.toBe('passed');
    expect(sim.pct).toBe(0);
  });

  it('der Chat sieht den Rohling, solange die Augen zu sind', () => {
    const sim = act(2);
    void sim.sys.run(new BlindPhase({ passage: 12 }));
    sim.run(3, closed);
    expect(sim.of('entity').filter(e => e.id.endsWith('_unseen')).at(-1)!.action).toBe('spawn');
  });

  it('bei 100 % geht das Lid wieder auf und bleibt auf', async () => {
    const sim = act(2);
    const p = sim.sys.run(new BlindPhase({ passage: 60 }));
    sim.run(4, closed);
    sim.sys.completeness.give('give.noise', 99);
    sim.run(3, { ...closed, rel: 30 });
    await expect(p).resolves.toBe('failed');
    expect(sim.of('eyelid').at(-1)!.amount).toBe(0);
    expect(sim.of('meter').filter(e => e.id === 'noise').at(-1)!.visible).toBe(false);
  });

  it('erstes Öffnen warnt hörbar und kostet nichts, wenn die Augen gleich wieder zugehen', () => {
    const sim = act(2);
    void sim.sys.run(new BlindPhase({ passage: 20 }));
    sim.run(4, closed);
    sim.run(2, {});
    sim.run(3, closed);
    expect(sim.of('line').filter(e => e.id === 'blind.keepClosed')).toHaveLength(1);
    expect(sim.pct).toBe(0);
  });

  it('Blinzeln mit flackernder Erkennung treibt die Zahl nicht in Sekunden hoch', () => {
    const sim = act(2);
    void sim.sys.run(new BlindPhase({ passage: 20 }));
    sim.run(4, closed);
    sim.run(10, t => (t % 0.8 < 0.4 ? {} : closed));
    expect(sim.gave('give.eyesOpen')).toBeGreaterThanOrEqual(5);
    expect(sim.gave('give.eyesOpen')).toBeLessThan(20); // vorher: 5 % bei jedem Flackern
  });

  it('zu früh öffnen und offen lassen: nach der Warnung +5, dann +3 je Sekunde (story.md)', () => {
    const sim = act(2);
    void sim.sys.run(new BlindPhase({ passage: 20 }));
    sim.run(4, closed);
    sim.run(2.5 + 2.25, {});
    expect(sim.gave('give.eyesOpen')).toBeGreaterThan(5 + 3 * 1.8);
    expect(sim.gave('give.eyesOpen')).toBeLessThan(5 + 3 * 2.2);
    expect(sim.of('entity').some(e => e.action === 'lunge')).toBe(true);
  });

  it('falsche Entwarnung ohne Summen geglaubt = fakeJuna', () => {
    const sim = act(3, 3);
    const m = new BlindPhase({ passage: 20, fakes: ['no_hum'] });
    void sim.sys.run(m);
    let openAt = -1;
    sim.run(22, t => {
      if (openAt < 0 && sim.of('sound').some(e => e.cue === 'fake_juna_now')) openAt = t + 0.5;
      return openAt > 0 && t > openAt && t < openAt + 0.6 ? {} : closed;
    });
    expect(m.fooled).toBe(1);
    expect(sim.gave('give.fakeJuna')).toBe(5);
  });

  it('Geräusch während des Durchgangs kostet', () => {
    const sim = act(2);
    void sim.sys.run(new BlindPhase({ passage: 12 }));
    sim.run(2, closed);
    sim.run(1, { ...closed, rel: 20 });
    expect(sim.gave('give.noise')).toBeGreaterThan(2);
  });

  it('Story-Zeilen werden während des Durchgangs gespielt', () => {
    const sim = act(2);
    void sim.sys.run(new BlindPhase({ passage: 12, lines: ['A2_BLIND_01', 'A2_BLIND_02'] }));
    sim.run(14, closed);
    expect(sim.of('line').map(l => l.id)).toEqual(expect.arrayContaining(['A2_BLIND_01', 'A2_BLIND_02']));
  });
});

describe('Situation 2: Lauschen', () => {
  it('Stille besteht; Lärm über der Schwelle kostet +2 je halbe Sekunde', async () => {
    const sim = act(2);
    const p = sim.sys.run(new Listen({ duration: 20, provocations: [] }));
    sim.run(5, {});
    expect(sim.pct).toBe(0);
    sim.run(2.3, { rel: 15 });
    expect(sim.gave('give.noise')).toBeGreaterThan(2 + 4 * 1.8);
    sim.run(14, {});
    await expect(p).resolves.toBe('passed');
  });

  it('Lampe in Wellen: aus = Fenster ohne Strafe', () => {
    const sim = act(2);
    const m = new Listen({ duration: 0, waves: [3, 3], provocations: [] });
    void sim.sys.run(m);
    sim.run(3.2, {});
    expect(m.lampOn).toBe(false);
    sim.run(2, { rel: 20, voice: true });
    expect(sim.pct).toBe(0);
  });

  it('provoziert mit dem eigenen Lachen, wenn es aufgenommen wurde', () => {
    const sim = act(3, 7, { voiceClips: ['LACHEN'] });
    void sim.sys.run(new Listen({ duration: 30, provocations: ['own_laugh'] }));
    sim.run(20, {});
    expect(sim.of('voice_echo').some(e => e.clip === 'LACHEN')).toBe(true);
  });

  it('Mikro stumm schalten hilft nicht: Lockdown und nach 8 s steigt die Zahl', () => {
    const sim = act(2);
    void sim.sys.run(new Listen({ duration: 0, provocations: [] }));
    sim.run(12, { muted: true });
    expect(sim.of('lockdown').some(e => e.active && e.reason === 'mic')).toBe(true);
    expect(sim.gave('give.muted')).toBeGreaterThan(2);
  });
});

describe('Situation 3: Blinzel-Raum', () => {
  it('Starren hält sie auf; normales Blinzeln bis zum Ausgang überlebt', async () => {
    const sim = act(2, 1, { blinkRatePerMin: 15 });
    const m = new BlinkRoom({ provoke: false, expectedS: 30 });
    const p = sim.sys.run(m);
    sim.run(5, {});
    expect(m.nearest).toBeCloseTo(9);
    sim.run(25, blinking(4));
    m.complete(); sim.run(0.1);
    await expect(p).resolves.toBe('passed');
  });

  it('Summen lässt sie schlafen: Blinzeln kostet dann nichts', () => {
    const sim = act(2);
    const m = new BlinkRoom({ provoke: false });
    void sim.sys.run(m);
    sim.run(10, blinking(0.8, { hum: true }));
    expect(m.nearest).toBeCloseTo(9);
    expect(m.asleep).toBe(true);
  });

  it('erreicht: +12 % und Tod mit Abgleichsprotokoll', async () => {
    const sim = act(2);
    const p = sim.sys.run(new BlinkRoom({ provoke: false, startDistance: 3 }));
    sim.run(6, { away: true });
    await expect(p).resolves.toBe('failed');
    expect(sim.gave('give.reached')).toBe(12);
    const d = sim.of('death')[0]!;
    expect(d.cause).toBe('reached');
    expect(d.card.samples.length).toBeGreaterThan(20);
  });

  it('Kamera abdecken hilft nicht', () => {
    const sim = act(2);
    const m = new BlinkRoom({ provoke: false });
    void sim.sys.run(m);
    sim.run(3, { covered: true });
    expect(m.nearest).toBeLessThan(8);
  });

  it('Schrittweite passt sich an Vielblinzler an', () => {
    const a = act(2, 1, { blinkRatePerMin: 10 }), b = act(2, 1, { blinkRatePerMin: 30 });
    const ma = new BlinkRoom(), mb = new BlinkRoom();
    void a.sys.run(ma); void b.sys.run(mb);
    expect(mb.step).toBeLessThan(ma.step);
  });
});

describe('Situation 4: Stimmschloss', () => {
  it('Stimme lang genug = Tür auf', async () => {
    const sim = act(2);
    const p = sim.sys.run(new VoiceLock({ doorId: 'regie', needS: 1.5 }));
    sim.run(2, { voice: true, rel: 15 });
    await expect(p).resolves.toBe('passed');
    expect(sim.of('door').some(d => d.id === 'regie' && d.open)).toBe(true);
  });

  it('bei leuchtender Lampe: flüstern geht, sprechen kostet', () => {
    const a = act(2); void a.sys.run(new VoiceLock({ needS: 1.5, waves: [10, 3] }));
    a.run(2, { whisper: true, rel: 4 });
    expect(a.pct).toBe(0);
    const b = act(2); void b.sys.run(new VoiceLock({ needS: 5, waves: [10, 3] }));
    b.run(1.5, {}); b.run(2, { voice: true, rel: 18 });
    expect(b.pct).toBeGreaterThan(2);
  });

  it('wer bei dunkler Lampe anfängt, zahlt nie: nicht beim Weiterreden, nicht für Lautstärke, nicht im Augenblick des Angehens', () => {
    const wave = () => { const s = act(2), m = new VoiceLock({ needS: 60, waves: [4, 5] }); void s.sys.run(m); s.run(4.2, {}); expect(m.lampOn).toBe(false); return { s, m }; };
    const talk = wave(); talk.s.run(4, {}); talk.s.run(3, { voice: true, rel: 25 });
    expect(talk.m.lampOn).toBe(false);
    talk.s.run(1, {}); expect(talk.m.lampOn).toBe(true);
    const shout = wave(); shout.s.run(1.5, { voice: true, shout: true, rel: 35 });
    const late = wave(); late.s.run(5, {}); late.s.run(0.2, {}); expect(late.m.lampOn).toBe(true);
    late.s.run(2, { voice: true, rel: 25 }); late.s.run(1, {});
    for (const x of [talk, shout, late]) expect(x.s.pct).toBe(0);
    late.s.run(0.5, { voice: true, rel: 25 });
    expect(late.s.pct).toBeGreaterThan(0);
  });

  it('Mikrofon macht aus der Stimme ein Rauschen: Nach einer Weile zählt jeder Laut, und am Ende geht die Tür auch so auf', async () => {
    const a = act(2); const pa = a.sys.run(new VoiceLock({ needS: 1.2 }));
    a.run(5, { rel: 15 }); expect(a.of('door').length).toBe(0);
    a.run(21, {}); a.run(4, { rel: 15 });
    await expect(pa).resolves.toBe('passed');
    const b = act(2); const pb = b.sys.run(new VoiceLock({ needS: 1.2 }));
    b.run(80, {});
    await expect(pb).resolves.toBe('passed');
  });

  it('falsche Juna: Namen sagen = +15 %, schweigen = Klappe geht auf', async () => {
    const a = act(3); const la = new VoiceLock({ trap: true });
    const pa = a.sys.run(la); a.run(1, { voice: true });
    await expect(pa).resolves.toBe('passed');
    expect(la.obeyed).toBe(true); expect(a.gave('give.fakeJuna')).toBe(15);
    const b = act(3); const lb = new VoiceLock({ trap: true });
    const pb = b.sys.run(lb); b.run(21, {});
    await expect(pb).resolves.toBe('passed');
    expect(lb.obeyed).toBe(false); expect(b.pct).toBe(0);
  });
});

describe('Situation 5: Sieh nicht hin', () => {
  it('Auge offen + hinsehen kostet +4/s, weggedreht nichts; Vorwarnung vor dem Öffnen', () => {
    const sim = act(3);
    const m = new DontLook({ openS: [10, 10], closedS: [3, 3] });
    void sim.sys.run(m);
    sim.run(1.5, {});
    expect(sim.of('sound').some(e => e.cue === 'eye_creak')).toBe(true);
    sim.run(1, { away: true, yaw: 60 });
    expect(m.eyeOpen).toBe(true);
    sim.run(4, { away: true, yaw: 60 });
    expect(sim.pct).toBe(0);
    sim.run(2.4, {});
    expect(sim.gave('give.looked')).toBeGreaterThan(7);
  });
});

describe('Situation 6: Lächel-Schleuse', () => {
  it('30 s lächeln, letzte 5 s Augen zu = offen; Abbruch = +5 und Rückfall', async () => {
    const sim = act(3);
    const m = new SmileLock({ duration: 30 });
    const p = sim.sys.run(m);
    sim.run(10, { smile: true });
    sim.run(0.6, { smile: false }); // a short dip is forgiven
    expect(m.restarts).toBe(0);
    sim.run(2, { smile: false });
    expect(m.restarts).toBe(1);
    expect(sim.gave('give.smile')).toBe(5);
    sim.run(26.5, { smile: true });
    sim.run(6, { smile: true, eyesClosed: 0.95 });
    await expect(p).resolves.toBe('passed');
    expect(sim.of('line').some(l => l.id === 'smile.notReal')).toBe(false); // nach einem Rückfall keine Lüge mehr
  });

  it('ohne Rückfall lügt der Monitor, ab dem dritten Rückfall kostet nichts mehr', () => {
    const clean = act(3); void clean.sys.run(new SmileLock({ duration: 30 }));
    clean.run(23, { smile: true });
    expect(clean.of('line').some(l => l.id === 'smile.notReal')).toBe(true);
    const sim = act(3), m = new SmileLock({ duration: 30 });
    void sim.sys.run(m);
    for (let i = 0; i < 4; i++) { sim.run(8, { smile: true }); sim.run(2.5, { smile: false }); }
    expect(m.restarts).toBe(4);
    expect(sim.gave('give.smile')).toBe(10);
    expect(m.held).toBeGreaterThan(12);
  });

  it('Rückfall kostet nur 10 s, nicht alles', () => {
    const sim = act(3);
    const m = new SmileLock({ duration: 30 });
    void sim.sys.run(m);
    sim.run(16, { smile: true });
    sim.run(2.5, { smile: false });
    expect(m.restarts).toBe(1);
    expect(m.held).toBeGreaterThan(4);
    expect(m.held).toBeLessThan(6.5);
  });
});

describe('Band löschen und Ausgangstür', () => {
  it('8 s Augen zu und Stille = −8 %', async () => {
    const sim = act(2);
    sim.sys.completeness.give('give.noise', 20);
    const p = sim.sys.run(new EraseTape());
    sim.run(9, { eyesClosed: 0.95 });
    await expect(p).resolves.toBe('passed');
    expect(sim.pct).toBe(12);
  });

  it('Ausgangstür: neue Grimassen öffnen; ab 75 % kennt es die erste', async () => {
    const low = act(4); const dl = new ExitDoor();
    const pl = low.sys.run(dl);
    low.run(1, { expr: 'wink' }); low.run(0.3, {}); low.run(1, { expr: 'puff' });
    await expect(pl).resolves.toBe('passed');
    const high = act(4); high.sys.completeness.give('give.noise', 80);
    const dh = new ExitDoor(); const ph = high.sys.run(dh);
    high.run(1, { expr: 'wink' }); high.run(0.3, {}); high.run(1, { expr: 'puff' }); high.run(0.3, {}); high.run(1, { expr: 'kiss' });
    await expect(ph).resolves.toBe('passed');
    expect(dh.stolen).toEqual(['wink']);
    expect(high.gave('give.copied')).toBe(4);
  });

  it('Ausgangstür: Erkennt die Kamera im Gesicht nichts, geht sie trotzdem auf; wer nicht da ist, verliert', async () => {
    const there = act(4), p = there.sys.run(new ExitDoor());
    there.run(61, { live: true });
    await expect(p).resolves.toBe('passed');
    const gone = act(4), q = gone.sys.run(new ExitDoor());
    gone.run(61, { live: true, face: false });
    await expect(q).resolves.toBe('failed');
    const keys = act(4), k = keys.sys.run(new ExitDoor());
    keys.run(61, {});
    await expect(k).resolves.toBe('failed');
  });
});

describe('Spiegel', () => {
  it('lange hinsehen = jemand hinter dir, auf deiner Wegseh-Seite; umdrehen wird kommentiert', async () => {
    const sim = act(3, 1, { lookAwaySide: -1 });
    const p = sim.sys.run(new MirrorIntrusion());
    sim.run(3, {});
    expect(sim.of('mirror').find(e => e.action === 'intrude')?.side).toBe(-1);
    sim.run(2, { away: true }); sim.run(0.5, {}); // a real turn (>1 s), not a glance
    await expect(p).resolves.toBe('passed');
    expect(sim.sys.profile.facts['lookedBehind']).toBe(true);
  });
});

describe('Situation 7: Inventur', () => {
  const lines = [{ at: 2, id: 'HOR_INV_04' }, { at: 8, id: 'HOR_INV_08' }];
  const start = () => { const sim = act(4); const m = new Inventory({ lines, arriveAt: 7, duration: 14 }); return { sim, m, p: sim.sys.run(m) }; };

  it('Augen zu, still und reglos bis zum Summen = bestanden, nichts gegeben', async () => {
    const { sim, m, p } = start();
    sim.run(20, { ...closed, motion: 0.05 });
    sim.run(1, {});
    await expect(p).resolves.toBe('passed');
    expect(sim.pct).toBe(0);
    expect(m.moved).toBe(0);
    expect(sim.of('line').map((l) => l.id)).toEqual(expect.arrayContaining(['HOR_INV_04', 'HOR_INV_08', 'blind.now']));
  });

  it('erste Bewegung warnt nur, die zweite kostet; kurzes Zucken zählt nicht', () => {
    const { sim, m } = start();
    sim.run(3, closed);
    sim.run(0.2, { ...closed, motion: 0.8 });
    sim.run(0.5, closed);
    expect(m.moved).toBe(0);
    sim.run(0.6, { ...closed, motion: 0.8 });
    expect(m.moved).toBe(1);
    expect(sim.pct).toBe(0);
    sim.run(3, closed);
    sim.run(0.6, { ...closed, motion: 0.8 });
    expect(m.moved).toBe(2);
    expect(sim.gave('give.moved')).toBe(3);
  });

  it('wer auf seine Nummer antwortet oder hinsieht, gibt etwas', () => {
    const a = start();
    a.sim.run(3, closed);
    a.sim.run(0.6, { ...closed, rel: 25, voice: true });
    expect(a.sim.gave('give.noise')).toBeGreaterThanOrEqual(2);
    const b = start();
    b.sim.run(3, closed);
    b.sim.run(0.4, {});
    expect(b.sim.gave('give.eyesOpen')).toBe(0); // erst die Warnung
    b.sim.run(2.6, {});
    expect(b.sim.gave('give.eyesOpen')).toBeGreaterThanOrEqual(5);
    expect(b.sim.of('entity').some((e) => e.action === 'lunge')).toBe(true);
  });

  it('die Schritte kommen näher und bleiben vor dem Spieler stehen', () => {
    const { sim } = start();
    sim.run(13, closed);
    const steps = sim.of('entity').filter((e) => e.action === 'step').map((e) => e.distance!);
    for (let i = 1; i < steps.length; i++) expect(steps[i]).toBeLessThanOrEqual(steps[i - 1]);
    expect(steps.at(-1)).toBeLessThan(1);
  });
});

describe('Blind-Phase: das Umkreisen', () => {
  it('Schritte und Gestalt sind am selben Ort, rücken näher und enden vorn', () => {
    const sim = act(2);
    void sim.sys.run(new BlindPhase({ passage: 20 }));
    sim.run(19, closed);
    const sounds = sim.of('sound').filter((e) => e.cue === 'barefoot_steps');
    const steps = sim.of('entity').filter((e) => e.action === 'step');
    expect(sounds.length).toBeGreaterThan(8);
    for (const e of sounds) expect(steps.some((q) => q.angle === e.angle && q.distance === e.distance)).toBe(true);
    expect(steps.at(-1)!.angle! % 360).toBe(0);
    expect(steps.at(-1)!.distance).toBeLessThan(1);
  });
});
