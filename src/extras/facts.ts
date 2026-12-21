/**
 * "Woher weiß er das?": Dinge, die der Rechner ohnehin weiß (Akku, Kopfhörer, zweiter Bildschirm,
 * Internet, Uhrzeit) plus das, was Kamera und Mikro mitgezählt haben. Alles bleibt lokal.
 */
import type { ExtraKey, Lang } from './lines';
import { clock, tx } from './lines';
import type { RunStats } from './stats';

export interface DeviceProbe {
  battery: { level: number; charging: boolean } | null;
  /** Brand name of the headphones (e.g. "AirPods Pro"), '' = some headset, null = none seen. */
  headphones: string | null;
  extendedScreen: boolean;
  online: boolean;
}

const BRAND = /(AirPods(?: Pro| Max)?|Galaxy Buds\s?\w*|Pixel Buds\s?\w*|Beats \w+|Bose \w+(?: \w+)?|Jabra \w+|WH-\w+|WF-\w+|HyperX \w+|Arctis \w+|Sennheiser \w+|Razer \w+|Logitech G\w+)/i;
const HEADSET = /(headphone|headset|kopfhörer|earbud|buds|airpods|hands-?free|arctis|hyperx|jabra|bose|beats|sennheiser)/i;

/** Pick the headphone brand out of device labels. */
export function headphonesFrom(labels: string[]): string | null {
  for (const l of labels) { const m = l.match(BRAND); if (m) return m[1].trim(); }
  return labels.some((l) => HEADSET.test(l)) ? '' : null;
}

export async function probeDevice(): Promise<DeviceProbe> {
  const p: DeviceProbe = { battery: null, headphones: null, extendedScreen: false, online: true };
  if (typeof navigator === 'undefined') return p;
  p.online = navigator.onLine !== false;
  try {
    const nav = navigator as Navigator & { getBattery?: () => Promise<{ level: number; charging: boolean }> };
    if (nav.getBattery) { const b = await nav.getBattery(); p.battery = { level: b.level, charging: b.charging }; }
  } catch { /* nicht verfügbar */ }
  try {
    const devs = await navigator.mediaDevices?.enumerateDevices?.();
    if (devs) p.headphones = headphonesFrom(devs.filter((d) => d.kind !== 'videoinput').map((d) => d.label).filter(Boolean));
  } catch { /* nicht verfügbar */ }
  try { p.extendedScreen = (screen as Screen & { isExtended?: boolean }).isExtended === true; } catch { /* */ }
  return p;
}

const DAYS: Record<Lang, string[]> = {
  de: ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
};

export function weekday(lang: Lang, d: Date): string { return DAYS[lang][d.getDay()]; }

/** "gestern", "am Donnerstag", "vor 12 Tagen" for an earlier visit. */
export function whenWas(lang: Lang, then: Date, now: Date): string {
  const day = (d: Date) => Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000);
  const diff = day(now) - day(then);
  if (diff <= 0) return lang === 'de' ? 'heute schon mal' : 'earlier today';
  if (diff === 1) return lang === 'de' ? 'gestern' : 'yesterday';
  if (diff < 7) return lang === 'de' ? `am ${weekday('de', then)}` : `on ${weekday('en', then)}`;
  return lang === 'de' ? `vor ${diff} Tagen` : `${diff} days ago`;
}

export interface FactInput {
  lang: Lang;
  act: string;
  live: boolean;
  now: Date;
  device: DeviceProbe | null;
  stats: RunStats;
  /** Last play time from an earlier session (ms), or null. */
  previousVisit: number | null;
  said: (key: string) => boolean;
}

export interface Fact { key: ExtraKey; vars: Record<string, string | number> }

/** The next fact worth saying, most unsettling first. Each fact only once per run. */
export function nextFact(i: FactInput): Fact | null {
  const s = i.stats, d = i.device;
  const cands: (Fact | null)[] = [
    d && !d.online ? { key: 'fact.offline', vars: {} } : null,
    d && d.headphones ? { key: 'fact.headphones.brand', vars: { name: d.headphones } } : null,
    d && d.headphones === '' ? { key: 'fact.headphones', vars: {} } : null,
    i.live && s.smilesAct1 >= 2 && s.smilesLater === 0 && (i.act === 'act3' || i.act === 'act4') ? { key: 'fact.smiles', vars: { n: s.smilesAct1 } } : null,
    d?.battery && !d.battery.charging && d.battery.level <= 0.35 ? { key: 'fact.battery.low', vars: { n: Math.round(d.battery.level * 100) } } : null,
    d?.extendedScreen ? { key: 'fact.screens', vars: {} } : null,
    i.previousVisit && i.now.getTime() - i.previousVisit > 3 * 3600_000
      ? { key: 'fact.lastvisit', vars: { when: whenWas(i.lang, new Date(i.previousVisit), i.now), time: clock(i.lang, new Date(i.previousVisit)) } } : null,
    i.live && s.eyesClosedSec >= 45 ? { key: 'fact.eyesclosed', vars: { n: Math.round(s.eyesClosedSec) } } : null,
    i.live && s.blinks >= 40 ? { key: 'fact.blinks', vars: { n: s.blinks } } : null,
    i.live && s.lookAways >= 5 ? { key: 'fact.lookaway', vars: { n: s.lookAways } } : null,
    i.live && s.playSec >= 35 * 60 && s.leftSeat === 0 ? { key: 'fact.session', vars: { n: Math.round(s.playSec / 60) } } : null,
    { key: 'fact.weekday', vars: { day: weekday(i.lang, i.now) } },
    d?.battery?.charging && d.battery.level < 1 ? { key: 'fact.battery.charging', vars: {} } : null,
  ];
  for (const c of cands) if (c && !i.said(c.key)) return c;
  return null;
}

export function factText(lang: Lang, f: Fact): string { return tx(lang, f.key, f.vars); }
