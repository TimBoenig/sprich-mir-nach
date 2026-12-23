/** Muss vor allem anderen laufen (src/main.ts), auch vor der Sprache: Beides liest den Speicher. */
import { DEMO_GUEST, prefixed } from './demo';

if (DEMO_GUEST) {
  for (const name of ['localStorage', 'sessionStorage'] as const) {
    try { Object.defineProperty(window, name, { value: prefixed(window[name], 'demo.'), configurable: true }); } catch { /* gesperrter Speicher: main.ts nimmt den Arbeitsspeicher */ }
  }
}
