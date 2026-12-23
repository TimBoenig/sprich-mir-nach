import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { EventBus } from '../src/core/events';
import { TABLES, tx, duration, clock, timeKey, type ExtraKey } from '../src/extras/lines';
import { MetaStore, META_KEY } from '../src/extras/meta';
import { Keepsake, pickShots } from '../src/extras/keepsake';
import extras from '../src/extras';
import { nextFact, headphonesFrom, whenWas, type FactInput } from '../src/extras/facts';
import { StatsTracker, emptyStats, sanitizeStats } from '../src/extras/stats';

const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');

describe('Extras-Texte', () => {
  it('jeder Text gibt es auf Deutsch und Englisch, mit denselben Platzhaltern', () => {
    const keys = Object.keys(TABLES.de) as ExtraKey[];
    expect(Object.keys(TABLES.en).sort()).toEqual([...keys].sort());
    for (const k of keys) {
      expect(TABLES.en[k].length, k).toBeGreaterThan(0);
      expect(vars(TABLES.en[k]), k).toBe(vars(TABLES.de[k]));
    }
  });
  it('Dauer, Uhrzeit, Tageszeit', () => {
    expect(duration('de', 60_000)).toBe('Eine Minute');
    expect(duration('de', 5 * 60_000)).toBe('5 Minuten');
    expect(duration('en', 3 * 3600_000)).toBe('3 hours');
    expect(duration('en', 26 * 3600_000)).toBe('one day');
    const d = new Date(2026, 11, 21, 0, 40);
    expect(clock('de', d)).toBe('0:40 Uhr');
    expect(clock('en', d)).toBe('12:40 AM');
    expect(timeKey(23)).toBe('time.night');
    expect(timeKey(3)).toBe('time.night');
    expect(timeKey(7)).toBe('time.morning');
    expect(timeKey(15)).toBe('time.day');
    expect(tx('de', 'away.1', { n: 14 })).toBe('Du warst weg. Ich hab gewartet. [14 Sekunden]');
  });
});

describe('MetaStore', () => {
  const kv = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m }; };

  it('merkt sich Enden über Durchgänge, ohne Doppelte', () => {
    const s = kv();
    const a = new MetaStore(s);
    a.ending('a'); a.ending('a'); a.ending('c');
    const b = new MetaStore(s);
    expect(b.data.endings).toEqual(['a', 'c']);
    expect(b.data.lastEnding).toBe('c');
    expect(b.returnLine()).toBe('ng.c');
    expect(b.titleWhisper()).toBe('whisper.c');
  });
  it('ignoriert kaputte oder manipulierte Daten', () => {
    const s = kv();
    s.setItem(META_KEY, JSON.stringify({ endings: ['a', 'x', 'a'], runs: -3, abandoned: { at: 'no' } }));
    const m = new MetaStore(s);
    expect(m.data.endings).toEqual(['a']);
    expect(m.data.runs).toBe(0);
    expect(m.data.abandoned).toBeNull();
    s.setItem(META_KEY, '{kaputt');
    expect(new MetaStore(s).data.endings).toEqual([]);
  });
  it('mitten im Spiel geschlossen: Titel flüstert, einmal abholbar', () => {
    const m = new MetaStore(kv());
    expect(m.titleWhisper()).toBeNull();
    expect(m.returnLine()).toBeNull();
    m.leave(1000, 'act3');
    expect(m.titleWhisper()).toBe('whisper.left');
    expect(m.takeAbandoned()).toEqual({ at: 1000, act: 'act3' });
    expect(m.takeAbandoned()).toBeNull();
    for (const e of ['a', 'b', 'c', 'd'] as const) m.ending(e);
    expect(m.titleWhisper()).toBe('whisper.all');
  });
});

describe('Andenken', () => {
  it('behält das Vorher-Bild und die stärksten Schrecken, in Zeitfolge', () => {
    const shots = [
      { kind: 'shock' as const, at: 5, score: 0.6 },
      { kind: 'before' as const, at: 1, score: 0 },
      { kind: 'scream' as const, at: 9, score: 1.3 },
      { kind: 'shock' as const, at: 7, score: 1.0 },
      { kind: 'shock' as const, at: 3, score: 0.2 },
    ];
    expect(pickShots(shots, 3).map((s) => s.at)).toEqual([1, 7, 9]);
  });
  it('Abstand zwischen Fotos, ohne Kamera kein Foto', () => {
    let now = 0;
    let cam = true;
    const k = new Keepsake(() => (cam ? document.createElement('canvas') : null), () => now);
    expect(k.take('before', 0)).toBe(true);
    expect(k.take('before', 0)).toBe(false);
    expect(k.take('shock', 1)).toBe(true);
    now = 5000;
    expect(k.take('shock', 1)).toBe(false);
    now = 20000;
    cam = false;
    expect(k.take('shock', 1)).toBe(false);
    cam = true;
    expect(k.take('scream', 1)).toBe(true);
    expect(k.count).toBe(3);
  });
});

describe('Extras-Modul', () => {
  beforeEach(() => { localStorage.clear(); document.body.innerHTML = ''; vi.useFakeTimers(); });
  afterEach(() => vi.useRealTimers());

  function ctxWith(act: string) {
    const bus = new EventBus();
    const flags = new Map<string, unknown>();
    const subs: string[] = [];
    const ctx: any = {
      bus, debug: false,
      settings: { language: 'de', subtitles: true, streamerMode: false },
      director: { act, current: act + '.x' },
      flags: { get: (k: string, d?: unknown) => (flags.has(k) ? flags.get(k) : d), set: (k: string, v: unknown = true) => void flags.set(k, v) },
      time: { paused: false },
      completeness: { give: vi.fn() },
      sensors: { mode: 'mock', camera: {}, cameraSource: null },
      services: { tryGet: (n: string) => (n === 'ui' ? { isMenuOpen: () => false, subtitle: (t: string) => subs.push(t) } : null) },
      player: {},
      save: { data: { modules: {} } },
    };
    ctx.services.provide = () => {};
    extras.init(ctx);
    return { ctx, bus, subs };
  }

  it('neuer Durchgang nach einem Ende: der Nachhall erinnert sich', () => {
    new MetaStore(localStorage).ending('a');
    const { bus, subs } = ctxWith('act1');
    const lines: string[] = [];
    bus.on('story:line', (l) => lines.push(l.id));
    bus.emit('game:start', { newGame: true });
    vi.advanceTimersByTime(30_000);
    expect(lines).toEqual(['extra.ng.a']);
    expect(subs[0]).toBe('Letztes Mal bist du gegangen. Diesmal bleibst du.');
  });

  it('weitergespielt nach Schließen mitten im Spiel: "Du bist einfach gegangen"', () => {
    new MetaStore(localStorage).leave(Date.now() - 3 * 3600_000, 'act3');
    const { bus, subs } = ctxWith('act3');
    bus.emit('game:start', { newGame: false });
    bus.emit('story:goal', { id: 1, kind: 'go', target: 'zone.hall' });
    vi.advanceTimersByTime(7000);
    expect(subs[0]).toBe('Du bist einfach gegangen. Mitten im Satz. So lange war es hier dunkel. [3 Stunden]');
    expect(new MetaStore(localStorage).data.abandoned).toBeNull();
  });

  it('wartet, bis die Story-Zeile zu Ende ist', () => {
    new MetaStore(localStorage).leave(Date.now() - 120_000, 'act2');
    const { bus, subs } = ctxWith('act2');
    bus.emit('game:start', { newGame: false });
    bus.emit('story:goal', { id: 1, kind: 'go', target: 'zone.hall' });
    vi.advanceTimersByTime(5900);
    bus.emit('story:line', { id: 'X', speaker: 'JUNA', text: 'x', seconds: 5 });
    vi.advanceTimersByTime(3000);
    expect(subs).toEqual([]);
    vi.advanceTimersByTime(7000);
    expect(subs.length).toBe(1);
  });

  it('platzt nachts in keine Szene: weder in eine benannte Situation noch in eine Aufgabe', () => {
    new MetaStore(localStorage).leave(Date.now() - 120_000, 'act2');
    const { bus, subs } = ctxWith('act2');
    bus.emit('game:start', { newGame: false });
    bus.emit('story:goal', { id: 1, kind: 'go', target: 'zone.hall', rule: 'margit' });
    vi.advanceTimersByTime(15_000);
    bus.emit('story:goal', { id: 2, kind: 'go', target: 'zone.hall' });
    bus.emit('story:cue', { id: 'situation.on:kessel' });
    vi.advanceTimersByTime(15_000);
    expect(subs).toEqual([]);
    bus.emit('story:cue', { id: 'situation.off:kessel' });
    vi.advanceTimersByTime(1500);
    expect(subs.length).toBe(1);
  });

  it('Titel zeigt "zuletzt gesehen" und verschwindet beim Start', () => {
    const m = new MetaStore(localStorage); m.ending('b'); m.touch(Date.now());
    const { bus } = ctxWith('boot');
    bus.emit('phase:change', { from: null, to: 'boot.title', act: 'boot' });
    expect(document.querySelector('.xa-osd')!.textContent).toMatch(/^ZULETZT \d\d\.\d\d\.\d{4}/);
    expect(document.querySelector('.xa-whisper')!.textContent).toBe('0417 IST VOLLSTÄNDIG. DANKE.');
    bus.emit('phase:change', { from: 'boot.title', to: 'boot.optin', act: 'boot' });
    expect(document.querySelector('.xa-title')).toBeNull();
  });

  it('Ende: Messwerte gehen als extras:stats raus', () => {
    const { bus, ctx } = ctxWith('act4');
    bus.emit('game:start', { newGame: true });
    bus.emit('sensor:blink', { count: 1 }); bus.emit('sensor:blink', { count: 2 });
    bus.emit('sensor:scream', { db: -5 });
    let got: any = null;
    bus.on('extras:stats', (e) => (got = e));
    bus.emit('story:ending', { id: 'c' });
    expect(got.ending).toBe('c');
    expect(got.stats.blinks).toBe(2);
    expect(got.stats.screams).toBe(1);
    expect(ctx.save.data.modules.extras.stats.blinks).toBe(2);
  });
});

describe('Woher weiß er das?', () => {
  const base = (o: Partial<FactInput> = {}): FactInput => ({
    lang: 'de', act: 'act3', live: true, now: new Date(2026, 11, 21, 23, 10), device: null,
    stats: emptyStats(0), previousVisit: null, said: () => false, ...o,
  });

  it('erkennt Kopfhörer aus Gerätenamen', () => {
    expect(headphonesFrom(['Standard - AirPods Pro von Tim (Bluetooth)'])).toBe('AirPods Pro');
    expect(headphonesFrom(['Headset Microphone (USB Audio)'])).toBe('');
    expect(headphonesFrom(['MacBook Pro Microphone', 'Built-in Output'])).toBeNull();
  });

  it('wählt den unheimlichsten Fakt zuerst, jeden nur einmal', () => {
    const device = { battery: { level: 0.2, charging: false }, headphones: 'AirPods Pro', extendedScreen: true, online: true };
    const said = new Set<string>();
    const order: string[] = [];
    for (let i = 0; i < 6; i++) {
      const f = nextFact(base({ device, said: (k) => said.has(k) }));
      if (!f) break;
      said.add(f.key); order.push(f.key);
    }
    expect(order).toEqual(['fact.headphones.brand', 'fact.battery.low', 'fact.screens', 'fact.weekday']);
  });

  it('Lächeln am Anfang, danach nie wieder', () => {
    const st = emptyStats(0); st.smilesAct1 = 4;
    expect(nextFact(base({ stats: st }))!.key).toBe('fact.smiles');
    expect(nextFact(base({ stats: st, live: false }))!.key).toBe('fact.weekday');
    st.smilesLater = 1;
    expect(nextFact(base({ stats: st }))!.key).toBe('fact.weekday');
  });

  it('letzter Besuch', () => {
    const now = new Date(2026, 11, 21, 23, 0);
    expect(whenWas('de', new Date(2026, 11, 20, 22, 0), now)).toBe('gestern');
    expect(whenWas('de', new Date(2026, 11, 17, 22, 0), now)).toBe('am Donnerstag');
    expect(whenWas('en', new Date(2026, 11, 1, 22, 0), now)).toBe('20 days ago');
    const f = nextFact(base({ previousVisit: new Date(2026, 11, 20, 1, 5).getTime(), now }))!;
    expect(f.key).toBe('fact.lastvisit');
    expect(tx('de', f.key, f.vars)).toBe('Du warst schon einmal hier. Ich weiß das noch. [gestern, 1:05 Uhr]');
  });
});

describe('Messwerte', () => {
  const frame = (o: Partial<Parameters<StatsTracker['frame']>[0]> = {}) => ({
    live: true, act: 'act2', dt: 0.5, eyesClosed: false, lookingAway: false, smiling: false, faceVisible: true, covered: false, faceCount: 1, db: -40, ...o,
  });
  it('zählt Flanken, Augen-zu-Zeit und Aufstehen', () => {
    const t = new StatsTracker(emptyStats(0));
    t.frame(frame({ act: 'act1', smiling: true })); t.frame(frame({ act: 'act1', smiling: true })); t.frame(frame({ act: 'act1' }));
    t.frame(frame({ lookingAway: true })); t.frame(frame({ lookingAway: true })); t.frame(frame());
    t.frame(frame({ eyesClosed: true, dt: 2 }));
    for (let i = 0; i < 50; i++) t.frame(frame({ faceVisible: false }));
    t.frame(frame({ db: -3, faceCount: 2 }));
    expect(t.s.smilesAct1).toBe(1);
    expect(t.s.lookAways).toBe(1);
    expect(t.s.eyesClosedSec).toBe(2);
    expect(t.s.leftSeat).toBe(1);
    expect(t.s.maxFaces).toBe(2);
    expect(t.s.loudestDb).toBe(-3);
  });
  it('Spielstand-Daten werden bereinigt', () => {
    expect(sanitizeStats({ blinks: 'x', screams: 3 }, 7)).toMatchObject({ blinks: 0, screams: 3, startedAt: 7 });
  });
});
