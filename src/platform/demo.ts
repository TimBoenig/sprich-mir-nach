/**
 * Demo: dasselbe Spiel, es endet nur nach der Teeküche (docs/demo.md). Zwei Wege hinein:
 * - `npm run build:demo` baut sie als eigenes Programm (Modus „demo“, `.env.demo`),
 * - `?demo=1` macht aus jeder gewöhnlichen Fassung eine Demo, zum Ausprobieren.
 */
const built = import.meta.env?.VITE_DEMO === '1';
const asked = typeof location !== 'undefined' && new URLSearchParams(location.search).has('demo');

export const DEMO: boolean = built || asked;
/** Nur über die Adresse: teilt sich den Browser mit dem ganzen Spiel und braucht deshalb eigene Speicherplätze. */
export const DEMO_GUEST: boolean = asked && !built;

/** Letzter Abschnitt der Demo und der Schluss, der danach kommt. */
export const DEMO_LAST = 'act2.kitchen';
export const DEMO_END = 'ending.demo';

/**
 * Seite des ganzen Spiels auf Steam (`https://store.steampowered.com/app/<nummer>/`). Es gibt sie noch nicht:
 * Solange hier null steht, bittet der Schluss nur in Worten um die Wunschliste, ohne Knopf.
 */
export const STEAM_PAGE: string | null = null;

/** Speicher mit eigenem Vorsatz: Wer die Demo ausprobiert, behält Spielstand und Einstellungen des ganzen Spiels. */
export function prefixed(store: Storage, prefix: string): Storage {
  const names = (): string[] => Array.from({ length: store.length }, (_, i) => store.key(i)!).filter((k) => k.startsWith(prefix));
  return {
    getItem: (k) => store.getItem(prefix + k),
    setItem: (k, v) => store.setItem(prefix + k, v),
    removeItem: (k) => store.removeItem(prefix + k),
    clear: () => names().forEach((k) => store.removeItem(k)),
    key: (i) => names()[i]?.slice(prefix.length) ?? null,
    get length() { return names().length; },
  };
}
