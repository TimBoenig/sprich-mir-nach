/**
 * Muss als allererstes importiert werden (src/main.ts): setzt die Sprache, bevor irgendein Modul
 * Texte (Schilder, Ziele) erzeugt. Liest direkt aus dem localStorage, dieselben Schlüssel wie Kern und UI.
 */
import { getLang, setGameLang, type Lang } from './lang';

function readLang(): Lang {
  try {
    const raw = localStorage.getItem('horrorgame.settings.v1');
    if (raw) { const l = JSON.parse(raw)?.language; if (l === 'en' || l === 'de') return l; }
    const raw2 = localStorage.getItem('schicht.settings.v1');
    if (raw2) { const l = JSON.parse(raw2)?.lang; if (l === 'en' || l === 'de') return l; }
  } catch { /* gesperrter Speicher */ }
  const nav = typeof navigator !== 'undefined' ? navigator.language : 'de';
  return nav.toLowerCase().startsWith('de') ? 'de' : 'en';
}

setGameLang(readLang());
if (typeof document !== 'undefined') document.documentElement.lang = getLang();
