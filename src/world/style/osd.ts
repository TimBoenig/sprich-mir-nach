import type { Style } from './index';

export interface TapeOsd {
  readonly element: HTMLElement;
  /** Einmal pro Bild oder seltener aufrufen. */
  update(style: Style): void;
  remove(): void;
}

/**
 * Einblendung des Videorekorders: PLAY oben links, Datum und Bandzähler unten.
 * Kippt mit dem Verfall zu REC und einem kaputten Datum. Reine Zierde ohne Spielinformation,
 * die Menüs können sie übernehmen, ersetzen oder weglassen.
 */
export function createTapeOsd(parent: HTMLElement, options: { date?: string } = {}): TapeOsd {
  const el = document.createElement('div');
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText =
    'position:absolute;inset:0;pointer-events:none;color:#f2f2f2;letter-spacing:0.1em;' +
    'font:700 clamp(12px,2.3vh,26px)/1 "VCR OSD Mono","DejaVu Sans Mono","Lucida Console",monospace;' +
    'text-shadow:2px 0 rgba(0,0,0,.5),-1px 0 rgba(255,0,0,.25),1px 0 rgba(0,170,255,.25);filter:blur(.6px)';
  const mk = (css: string): HTMLDivElement => {
    const d = document.createElement('div');
    d.style.cssText = `position:absolute;${css}`;
    el.appendChild(d);
    return d;
  };
  const tl = mk('left:4.5%;top:6.5%');
  const bl = mk('left:4.5%;bottom:6.5%');
  const br = mk('right:4.5%;bottom:6.5%');
  parent.appendChild(el);
  const date = options.date ?? '12.03.1979';
  const pad = (n: number): string => String(Math.floor(n)).padStart(2, '0');
  return {
    element: el,
    update(style) {
      const d = style.decay;
      const rec = d >= 0.5;
      const blink = Math.floor(style.time * 1.5) % 2 === 0;
      tl.textContent = rec ? `REC ${blink ? '●' : ' '}` : 'PLAY ▶';
      tl.style.color = rec ? '#ff4030' : '';
      // das Datum zerfällt Stelle für Stelle
      const broken = Math.round(Math.max(0, d - 0.4) / 0.6 * 8);
      let shown = '';
      let digits = 0;
      for (const ch of date) {
        if (ch === '.') shown += ch;
        else shown += digits++ < broken ? '-' : ch;
      }
      bl.textContent = shown;
      const t = style.time * (1 + d * 40);
      br.textContent = `SP ${Math.floor(t / 3600) % 10}:${pad((t / 60) % 60)}:${pad(t % 60)}`;
    },
    remove() {
      el.remove();
    },
  };
}
