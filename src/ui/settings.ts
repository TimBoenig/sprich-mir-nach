import { isDifficulty } from '@core/difficulty';
import type { Settings, Consent } from './types';

const KEY = 'schicht.settings.v1';

export const defaultConsent: Consent = { given: false, camera: false, mic: false, at: null };

export function defaultSettings(): Settings {
  const nav = typeof navigator !== 'undefined' ? navigator.language : 'de';
  return {
    lang: nav.toLowerCase().startsWith('de') ? 'de' : 'en',
    masterVolume: 0.8,
    musicVolume: 0.7,
    voiceVolume: 1,
    sfxVolume: 1,
    micSensitivity: 0.5,
    useCamera: true,
    streamSafe: false,
    reduceFlashes: false,
    subtitles: false,
    voiceover: true,
    dialogSubtitles: true,
    subtitleScale: 1,
    subtitleBackdrop: 0.88,
    subtitlePace: 1,
    uiScale: 1,
    crosshair: true,
    hudPinned: false,
    plainFont: false,
    graphics: 'auto',
    difficulty: 'donation',
    dreadScale: 1,
    dmcaSafeAudio: false,
    showStreamOverlay: false,
    consent: { ...defaultConsent }
  };
}

const clamp = (n: unknown, lo: number, hi: number, d: number) =>
  typeof n === 'number' && isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;

/** Bereinigt beliebige Eingaben (z. B. manipulierter localStorage) zu gültigen Einstellungen. */
export function sanitize(raw: unknown): Settings {
  const d = defaultSettings();
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Record<string, any>;
  const c = (r.consent ?? {}) as Record<string, any>;
  const s: Settings = {
    lang: r.lang === 'en' || r.lang === 'de' ? r.lang : d.lang,
    masterVolume: clamp(r.masterVolume, 0, 1, d.masterVolume),
    musicVolume: clamp(r.musicVolume, 0, 1, d.musicVolume),
    voiceVolume: clamp(r.voiceVolume, 0, 1, d.voiceVolume),
    sfxVolume: clamp(r.sfxVolume, 0, 1, d.sfxVolume),
    micSensitivity: clamp(r.micSensitivity, 0, 1, d.micSensitivity),
    useCamera: r.useCamera !== false,
    streamSafe: r.streamSafe === true,
    reduceFlashes: r.reduceFlashes === true,
    subtitles: r.subtitles === true,
    voiceover: r.voiceover !== false,
    dialogSubtitles: r.dialogSubtitles !== false,
    subtitleScale: clamp(r.subtitleScale, 0.5, 2, 1),
    subtitleBackdrop: clamp(r.subtitleBackdrop, 0.4, 1, d.subtitleBackdrop),
    subtitlePace: clamp(r.subtitlePace, 1, 1.8, 1),
    uiScale: clamp(r.uiScale, 0.8, 1.4, 1),
    crosshair: r.crosshair !== false,
    hudPinned: r.hudPinned === true,
    plainFont: r.plainFont === true,
    graphics: ['low', 'medium', 'high', 'ultra'].includes(r.graphics) ? r.graphics : 'auto',
    difficulty: isDifficulty(r.difficulty) ? r.difficulty : d.difficulty,
    dreadScale: clamp(r.dreadScale, 0, 1, 1),
    dmcaSafeAudio: r.dmcaSafeAudio === true,
    showStreamOverlay: r.showStreamOverlay === true,
    consent: {
      given: c.given === true,
      camera: c.camera === true,
      mic: c.mic === true,
      at: typeof c.at === 'number' ? c.at : null
    }
  };
  return applyStreamRules(s);
}

/** Stream-Modus erzwingt sichere Werte. */
export function applyStreamRules(s: Settings): Settings {
  if (s.streamSafe) return { ...s, reduceFlashes: true, subtitles: true };
  return s;
}

export function loadSettings(storage: Pick<Storage, 'getItem'> | undefined = safeStorage()): Settings {
  try {
    const v = storage?.getItem(KEY);
    return sanitize(v ? JSON.parse(v) : null);
  } catch {
    return defaultSettings();
  }
}

export function hasStoredSettings(storage: Pick<Storage, 'getItem'> | undefined = safeStorage()): boolean {
  try { return !!storage?.getItem(KEY); } catch { return false; }
}

export function saveSettings(s: Settings, storage: Pick<Storage, 'setItem'> | undefined = safeStorage()): void {
  try { storage?.setItem(KEY, JSON.stringify(s)); } catch { /* Speicher gesperrt: ignorieren */ }
}

function safeStorage(): Storage | undefined {
  try { return typeof localStorage !== 'undefined' ? localStorage : undefined; } catch { return undefined; }
}
