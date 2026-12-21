import { describe, it, expect } from 'vitest';
import { StatsTracker, sanitize, type Sample } from '../src/stats/tracker';
import { statLines, durationText } from '../src/ui/stats-report';
import { buildStatsReport } from '../src/ui/story-menus';
import { keys, setLang } from '../src/ui/i18n';

const base: Sample = {
  camera: { status: 'live', faceVisible: true, faceCount: 1, eyesClosed: false, smiling: false, lookingAway: false },
  mic: { status: 'live', speaking: false, humming: false, quietFor: 0, db: -50 },
};
const withCam = (c: Partial<Sample['camera']>): Sample => ({ ...base, camera: { ...base.camera, ...c } });

describe('StatsTracker', () => {
  it('sums eyes-closed time and keeps the longest run', () => {
    const t = new StatsTracker();
    for (let i = 0; i < 20; i++) t.tick(0.1, withCam({ eyesClosed: true }));
    t.tick(0.1, base);
    for (let i = 0; i < 5; i++) t.tick(0.1, withCam({ eyesClosed: true }));
    expect(t.data.eyesClosedSec).toBeCloseTo(2.5);
    expect(t.data.longestEyesClosedSec).toBeCloseTo(2);
  });
  it('counts look-away episodes, not frames', () => {
    const t = new StatsTracker();
    for (let i = 0; i < 5; i++) t.tick(0.1, withCam({ lookingAway: true }));
    t.tick(0.1, base);
    t.tick(0.1, withCam({ lookingAway: true }));
    expect(t.data.lookAwayCount).toBe(2);
  });
  it('ignores sensors that are off and zero dt', () => {
    const t = new StatsTracker();
    t.tick(1, withCam({ status: 'denied' as never, eyesClosed: true }));
    t.tick(0, withCam({ eyesClosed: true }));
    expect(t.data.eyesClosedSec).toBe(0);
  });
  it('tracks loudest scream, blinks and losses', () => {
    const t = new StatsTracker();
    t.scream(-20); t.scream(-8); t.scream(-30); t.blink(); t.blink(); t.lost('camera'); t.lost('mic'); t.lost('mic');
    expect([t.data.screams, t.data.loudestDb, t.data.blinks, t.data.coveredCam, t.data.mutedMic]).toEqual([3, -8, 2, 1, 2]);
  });
  it('sanitize keeps numbers only', () => {
    const d = sanitize({ blinks: 7, screams: 'x', evil: 1, loudestDb: null });
    expect(d.blinks).toBe(7);
    expect(d.screams).toBe(0);
    expect((d as unknown as Record<string, unknown>).evil).toBeUndefined();
  });
  it('survives a save round trip', () => {
    const t = new StatsTracker(); t.blink();
    expect(new StatsTracker(JSON.parse(JSON.stringify(t.data))).data.blinks).toBe(1);
  });
});

describe('report', () => {
  const snap = { ...new StatsTracker().data, playSec: 2052, failures: 0, completeness: 91 };
  it('has matching DE and EN keys', () => {
    const miss = keys('de').filter((k) => k.startsWith('stats.') && !keys('en').includes(k));
    expect(miss).toEqual([]);
    expect(keys('de').filter((k) => k.startsWith('stats.')).length).toBe(keys('en').filter((k) => k.startsWith('stats.')).length);
  });
  it('renders a sensible empty and a full report in both languages', () => {
    for (const l of ['de', 'en'] as const) {
      setLang(l);
      const empty = statLines(snap);
      expect(empty.some((x) => x.includes('{'))).toBe(false);
      const full = statLines({ ...snap, blinks: 400, watchedSec: 1800, eyesClosedSec: 200, longestEyesClosedSec: 31, screams: 3, loudestDb: -9.4, smileSec: 60, longestSmileSec: 12, speakingSec: 40, humSec: 9, longestQuietSec: 22, lookAwayCount: 4, lookAwaySec: 30, noFaceSec: 12, secondFaceSec: 3, coveredCam: 1, mutedMic: 1, grimaces: 4, failures: 2 });
      expect(full.length).toBeGreaterThan(empty.length);
      expect(full.some((x) => x.includes('{') || x.includes('NaN') || x.includes('undefined'))).toBe(false);
    }
    setLang('de');
  });
  it('formats durations', () => {
    setLang('de');
    expect(durationText(2052)).toBe('34 Min 12 s');
    expect(durationText(4.26)).toBe('4,3 s');
  });
  it('builds the DOM block with all lines', () => {
    const box = buildStatsReport(snap, 100000);
    expect(box.querySelectorAll('li').length).toBe(statLines(snap).length);
    expect(box.querySelectorAll('li.on').length).toBe(1);
    (box.querySelector('button') as HTMLButtonElement).click();
    expect(box.querySelectorAll('li.on').length).toBe(statLines(snap).length);
  });
});
