/** Baut aus den Statistik-Zahlen die Zeilen des Abschlussprotokolls (nur Anzeige, keine Spiellogik). */
import { t, getLang } from './i18n';

/** Zahlen aus src/stats (hier nur als Form, damit die UI nichts importieren muss). */
export interface StatsView {
  playSec: number; blinks: number; eyesClosedSec: number; longestEyesClosedSec: number;
  screams: number; loudestDb: number | null; smileSec: number; longestSmileSec: number;
  speakingSec: number; humSec: number; longestQuietSec: number; lookAwayCount: number; lookAwaySec: number;
  noFaceSec: number; coveredCam: number; mutedMic: number; grimaces: number; secondFaceSec: number;
  watchedSec: number; failures: number; completeness: number; mock?: boolean;
}

/** „34 Min 12 s“ / „34 min 12 s“, unter einer Minute nur Sekunden (mit einer Nachkommastelle unter 10 s). */
export function durationText(sec: number): string {
  const s = Math.max(0, sec);
  const min = getLang() === 'de' ? 'Min' : 'min';
  if (s < 10) return `${s.toFixed(1).replace('.', getLang() === 'de' ? ',' : '.')} s`;
  const total = Math.round(s);
  const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), r = total % 60;
  if (h > 0) return `${h} h ${m} ${min}`;
  if (m > 0) return `${m} ${min} ${r} s`;
  return `${r} s`;
}

export function statLines(s: StatsView): string[] {
  const out: string[] = [];
  const n = (v: number) => String(Math.round(v));
  out.push(t('stats.time', { time: durationText(s.playSec) }));
  if (s.blinks > 0) {
    const rate = s.watchedSec > 30 ? s.blinks / (s.watchedSec / 60) : s.playSec > 30 ? s.blinks / (s.playSec / 60) : 0;
    out.push(rate > 0 ? t('stats.blinks', { n: s.blinks, rate: n(rate) }) : t('stats.blinks', { n: s.blinks, rate: '?' }));
  } else out.push(t('stats.blinks.none'));
  out.push(s.eyesClosedSec >= 1
    ? t('stats.eyes', { time: durationText(s.eyesClosedSec), longest: durationText(s.longestEyesClosedSec) })
    : t('stats.eyes.none'));
  const db = s.loudestDb === null ? '?' : n(s.loudestDb);
  out.push(s.screams > 1 ? t('stats.scream.many', { n: s.screams, db }) : s.screams === 1 ? t('stats.scream.one', { db }) : t('stats.scream.none'));
  out.push(s.smileSec >= 1
    ? t('stats.smile', { time: durationText(s.smileSec), longest: durationText(s.longestSmileSec) })
    : t('stats.smile.none'));
  if (s.speakingSec >= 3) out.push(t('stats.speak', { time: durationText(s.speakingSec) }));
  if (s.humSec >= 2) out.push(t('stats.hum', { time: durationText(s.humSec) }));
  if (s.longestQuietSec >= 8) out.push(t('stats.quiet', { time: durationText(s.longestQuietSec) }));
  if (s.lookAwayCount > 0) out.push(t('stats.away', { n: s.lookAwayCount, time: durationText(s.lookAwaySec) }));
  if (s.noFaceSec >= 5) out.push(t('stats.noface', { time: durationText(s.noFaceSec) }));
  if (s.secondFaceSec >= 1) out.push(t('stats.second', { time: durationText(s.secondFaceSec) }));
  out.push(s.coveredCam + s.mutedMic > 0 ? t('stats.cover', { n: s.coveredCam, m: s.mutedMic }) : t('stats.cover.none'));
  if (s.grimaces > 0) out.push(t('stats.grimace', { n: s.grimaces }));
  out.push(s.failures > 0 ? t('stats.fail', { n: s.failures }) : t('stats.fail.none'));
  out.push(t('stats.complete', { n: n(s.completeness) }));
  out.push(t('stats.final'));
  return out;
}
