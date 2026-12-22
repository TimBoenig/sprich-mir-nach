/** Ladeanzeige aus index.html (#laden). Sie steht schon, bevor das Spiel geladen ist; hier nur Fortschritt und Ende. */
const root = (): HTMLElement | null => (typeof document === 'undefined' ? null : document.getElementById('laden'));

/** Fortschritt 0 bis 1. */
export function loadingProgress(k: number): void { root()?.style.setProperty('--k', String(k)); }

export function loadingDone(): void { root()?.remove(); }

/** Dem Browser ein Bild gönnen, bevor er lange rechnet. Im Hintergrund-Tab gibt es keine Bilder, daher die Frist. */
export function nextPaint(): Promise<void> {
  return new Promise((done) => {
    requestAnimationFrame(() => setTimeout(done, 0));
    setTimeout(done, 100);
  });
}
