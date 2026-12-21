import { describe, it, expect, beforeEach, vi } from 'vitest';
import { EventBus } from '../src/core/events';
import { ACHIEVEMENTS, BY_STORY, steamName } from '../src/achievements/defs';
import { AchievementStore } from '../src/achievements/store';
import { AchievementSystem, steamworksExport } from '../src/achievements/system';
import { AchievementView } from '../src/achievements/view';
import { createSteamBackend, localBackend } from '../src/achievements/backend';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
function setup(hour = 14) {
  const bus = new EventBus(); const storage = mem();
  const calls: string[] = [];
  const backend = { name: 't', unlock: (n: string) => void calls.push(n), setStat: () => {} };
  const sys = new AchievementSystem(bus, new AchievementStore(storage), backend, () => new Date(2026, 0, 1, hour));
  sys.start();
  return { bus, sys, storage, calls };
}

describe('Definitionen', () => {
  it('Ids eindeutig, DE+EN vorhanden, alle 22 Story-Erfolge abgedeckt', () => {
    expect(new Set(ACHIEVEMENTS.map((d) => d.id)).size).toBe(ACHIEVEMENTS.length);
    for (const d of ACHIEVEMENTS) for (const l of ['de', 'en'] as const) { expect(d.title[l]).toBeTruthy(); expect(d.text[l]).toBeTruthy(); }
    for (let i = 1; i <= 22; i++) expect(BY_STORY.has(`ERF_${String(i).padStart(2, '0')}`)).toBe(true);
  });
  it('Steam-Namen: nur Großbuchstaben, Ziffern, _', () => {
    for (const r of steamworksExport()) expect(r.apiName).toMatch(/^ACH_[A-Z0-9_]+$/);
    expect(steamName('smile_photo')).toBe('ACH_SMILE_PHOTO');
  });
});

describe('System', () => {
  let t: ReturnType<typeof setup>;
  beforeEach(() => { t = setup(); });

  it('Story-Erfolg wird einmal freigeschaltet, gespeichert und an Steam gemeldet', () => {
    const seen: string[] = [];
    t.bus.on('achievement:unlocked', (e) => seen.push(e.id));
    t.bus.emit('story:achievement', { id: 'ERF_01' });
    t.bus.emit('story:achievement', { id: 'ERF_01' });
    expect(seen).toEqual(['smile_photo']);
    expect(t.calls).toEqual(['ACH_SMILE_PHOTO']);
    expect(new AchievementStore(t.storage).has('smile_photo')).toBe(true);
  });
  it('unbekannte Ids werden ignoriert', () => {
    t.bus.emit('story:achievement', { id: 'ERF_99' });
    expect(t.sys.counts().unlocked).toBe(0);
  });
  it('Kamera abdecken, nur im Spiel', () => {
    t.bus.emit('sensor:lost', { kind: 'camera', reason: 'covered' } as any);
    expect(t.sys.isUnlocked('hands_over_eyes')).toBe(false);
    t.bus.emit('game:start', { newGame: true });
    t.bus.emit('sensor:lost', { kind: 'camera', reason: 'covered' } as any);
    t.bus.emit('sensor:lost', { kind: 'mic', reason: 'muted' } as any);
    expect(t.sys.isUnlocked('hands_over_eyes') && t.sys.isUnlocked('we_hear_anyway')).toBe(true);
  });
  it('Blinzeln zählt über Spiele hinweg und löst bei 500 aus', () => {
    t.bus.emit('game:start', { newGame: true });
    t.bus.emit('sensor:blink', { count: 300 });
    expect(t.sys.stat('blinks')).toBe(300);
    t.bus.emit('game:start', { newGame: false });
    t.bus.emit('sensor:blink', { count: 200 });
    expect(t.sys.isUnlocked('blinks_500')).toBe(true);
    expect(t.sys.isUnlocked('second_round')).toBe(true);
  });
  it('Schwellen, Scheitern und Enden', () => {
    t.bus.emit('completeness:threshold', { threshold: 50 });
    t.bus.emit('player:death', { cause: 'x', explanation: '' });
    expect(t.sys.isUnlocked('half_there') && t.sys.isUnlocked('first_fail')).toBe(true);
    for (const id of ['a', 'b', 'c', 'd'] as const) { t.bus.emit('story:ending', { id }); t.bus.emit('story:ending', { id }); }
    expect(t.sys.stat('endings')).toBe(4);
    expect(t.sys.isUnlocked('all_endings')).toBe(true);
  });
  it('Nachts spielen ist versteckter Erfolg', () => {
    const n = setup(2); n.bus.emit('game:start', { newGame: true });
    expect(n.sys.isUnlocked('late_shift')).toBe(true);
    t.bus.emit('game:start', { newGame: true });
    expect(t.sys.isUnlocked('late_shift')).toBe(false);
  });
  it('Sammlung komplett nach allen anderen', () => {
    for (const d of ACHIEVEMENTS) if (d.id !== 'everything') t.sys.unlock(d.id);
    expect(t.sys.isUnlocked('everything')).toBe(true);
  });
  it('lokaler Stand wird beim Start an Steam nachgemeldet', () => {
    t.sys.unlock('archived');
    const calls: string[] = [];
    const sys2 = new AchievementSystem(new EventBus(), new AchievementStore(t.storage), { name: 's', unlock: (n) => void calls.push(n), setStat() {} });
    sys2.start();
    expect(calls).toContain('ACH_ARCHIVED');
  });
});

describe('Steam-Bridge', () => {
  it('ruft Bridge auf und fängt Fehler ab', async () => {
    const activate = vi.fn().mockRejectedValue(new Error('offline'));
    const b = createSteamBackend({ activateAchievement: activate });
    b.unlock('ACH_X');
    expect(activate).toHaveBeenCalledWith('ACH_X');
    await Promise.resolve();
    expect(localBackend.name).toBe('local');
  });
});

describe('Anzeige', () => {
  it('Einblendung und Übersicht, versteckte bleiben verdeckt', () => {
    document.body.innerHTML = '';
    const t = setup();
    let lang: 'de' | 'en' = 'en';
    const v = new AchievementView(t.sys, () => lang, () => false);
    t.sys.unlock('smile_photo');
    v.toast('smile_photo');
    expect(document.querySelector('.ach-toast')?.textContent).toContain('ACHIEVEMENT UNLOCKED');
    expect(document.querySelector('.ach-toast')?.textContent).toContain('Say Cheese');
    const o = v.overview(() => {});
    expect(o.textContent).toContain('1 of ' + ACHIEVEMENTS.length);
    expect(o.textContent).toContain('???');
    expect(o.textContent).not.toContain('Hummed the fifth note');
    lang = 'de';
    expect(v.overview(() => {}).textContent).toContain('Erfolge');
  });
});
