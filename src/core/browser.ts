/**
 * Browser-Hülle: Tastenkürzel und Zoom des Browsers unterbinden, Vollbild, Schutz vor versehentlichem Schließen.
 * In der Desktop-App macht das alles Electron, dort bleibt diese Schicht aus.
 *
 * Strg+W, Strg+T und Strg+N gibt der Browser einer Seite nie, außer im Vollbild mit Tastatursperre (Chrome, Edge).
 * Überall sonst fragt `beforeunload` nach, denn Strg ist ab Werk Ducken und W Vorwärts.
 */
export interface BrowserShellOptions {
  /** Der Spieler steuert gerade die Figur (kein Menü, kein Titel). */
  playing(): boolean;
  /** Ein Spiel läuft, auch wenn es pausiert. */
  running(): boolean;
  /** Einstellung „Vollbild“. */
  wanted(): boolean;
  setWanted(on: boolean): void;
  /** Vollbild betreten oder verlassen. `ours` = vom Spiel ausgelöst, sonst vom Browser (Esc). */
  onChange?(on: boolean, ours: boolean): void;
}

type FsElement = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
type FsDocument = Document & { webkitFullscreenElement?: Element | null; webkitFullscreenEnabled?: boolean; webkitExitFullscreen?: () => Promise<void> | void };
type KeyboardApi = { lock?(codes?: string[]): Promise<void> };

const doc = (): FsDocument => document as FsDocument;
export const fullscreenPossible = (): boolean => typeof document !== 'undefined' && !!(doc().fullscreenEnabled ?? doc().webkitFullscreenEnabled);
export const isFullscreen = (): boolean => !!(doc().fullscreenElement ?? doc().webkitFullscreenElement);

/** Nur was stört. Alt+Tab und die Windows-Taste bleiben beim System. F11 wertet Chrome im Vollbild sonst selbst aus. */
const LOCKED_KEYS = ['Escape', 'F11', 'ControlLeft', 'ControlRight', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((c) => `Key${c}`), ...'0123456789'.split('').map((d) => `Digit${d}`)];
/** In Textfeldern weiter erlaubt: kopieren, einfügen, alles markieren, rückgängig. */
const EDIT_KEYS = new Set(['a', 'c', 'v', 'x', 'y', 'z']);
/** So lange nach einem Wechsel gehört ein verlorener Mauszeiger zum Wechsel. */
const SWITCH_MS = 1200;

const isTextField = (t: EventTarget | null): boolean => !!(t as HTMLElement | null)?.matches?.('input:not([type=checkbox]):not([type=range]), textarea, [contenteditable]');

/** Darf der Browser diese Taste selbst auswerten? */
export function browserMayUse(e: Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey' | 'target'> & { getModifierState?(k: string): boolean }): boolean {
  const text = isTextField(e.target);
  if (text && e.getModifierState?.('AltGraph')) return true;
  const key = e.key.toLowerCase();
  if (e.ctrlKey || e.metaKey) {
    if (key === 'c' && !e.shiftKey) return true; // Fehlerbericht kopieren
    if (text && EDIT_KEYS.has(key)) return true;
    return (e.shiftKey || e.altKey) && ['i', 'j'].includes(key); // Entwicklerwerkzeuge
  }
  if (text) return true;
  // Alt allein öffnet in Firefox die Menüleiste, Alt+Pfeil blättert zurück, / und ' öffnen dort die Suche.
  if (e.altKey || key === 'alt') return e.code === 'F4';
  return key !== '/' && key !== "'";
}

export class BrowserShell {
  private switchedAt = -Infinity;
  private ours = false;
  private keysAllowed = false;
  private leaving = false;
  private off: (() => void)[] = [];

  constructor(private o: BrowserShellOptions) {}

  attach(): void {
    const on = (target: EventTarget, type: string, fn: (e: never) => void, opts: AddEventListenerOptions = {}): void => {
      const all = { capture: true, passive: false, ...opts };
      target.addEventListener(type, fn as EventListener, all);
      this.off.push(() => target.removeEventListener(type, fn as EventListener, all));
    };
    const stop = (e: Event): void => e.preventDefault();

    on(window, 'keydown', (e: KeyboardEvent) => {
      if (e.code === 'F11' && fullscreenPossible()) { e.preventDefault(); if (!e.repeat) this.toggle(); return; }
      if (!browserMayUse(e)) e.preventDefault();
    });
    on(window, 'keyup', (e: KeyboardEvent) => { if (e.key === 'Alt') e.preventDefault(); });
    // Zoom: Strg+Mausrad und Auseinanderziehen auf dem Touchpad (kommt als Rad mit Strg an), in Safari eigene Gesten.
    on(window, 'wheel', (e: WheelEvent) => { if (e.ctrlKey || e.metaKey) e.preventDefault(); });
    for (const g of ['gesturestart', 'gesturechange', 'gestureend']) on(document, g, stop);
    on(document, 'contextmenu', (e: Event) => { if (!isTextField(e.target)) e.preventDefault(); });
    on(document, 'dragstart', stop);
    // Mausrad-Klick (Rollmodus) und die Seitentasten der Maus (Zurück, Vorwärts)
    const extra = (e: MouseEvent): void => { if (e.button === 1 || e.button === 3 || e.button === 4) e.preventDefault(); };
    on(window, 'mousedown', extra);
    on(window, 'mouseup', extra);

    on(window, 'beforeunload', (e: BeforeUnloadEvent) => {
      if (this.leaving || !this.o.running()) return;
      e.preventDefault();
      e.returnValue = '';
    });

    const changed = (): void => {
      const full = isFullscreen(), ours = this.ours;
      this.ours = false;
      if (ours) this.switchedAt = performance.now();
      this.o.onChange?.(full, ours);
    };
    on(document, 'fullscreenchange', changed);
    if (!('onfullscreenchange' in document)) on(document, 'webkitfullscreenchange', changed);
    // Vollbild geht nur aus einer Eingabe heraus. Klappt es beim Start nicht, holt es die nächste nach.
    const gesture = (e: Event): void => { if ((e as KeyboardEvent).code !== 'Escape' && this.o.playing()) this.enter(); };
    // Nach dem Einfangen der Maus (capture), denn Vollbild verbraucht in Chrome die Erlaubnis der Eingabe.
    on(window, 'mousedown', gesture, { capture: false });
    on(window, 'keydown', gesture, { capture: false });
  }

  dispose(): void { for (const f of this.off.splice(0)) f(); }

  /** Vor `location.reload()`: ohne Rückfrage gehen. */
  leave(): void { this.leaving = true; }

  /** Das Spiel wechselt gerade selbst ins Vollbild oder heraus: Ein verlorener Mauszeiger kommt dann davon, nicht von Esc. */
  get switching(): boolean { return this.ours || performance.now() - this.switchedAt < SWITCH_MS; }

  /** Tastatursperre anfragen (Chrome fragt den Spieler einmal). Wirkt nur im Vollbild; ohne sie läuft alles wie bisher. */
  async askForKeys(): Promise<void> {
    const kb = (navigator as unknown as { keyboard?: KeyboardApi }).keyboard;
    if (this.keysAllowed || !kb?.lock || !fullscreenPossible() || !this.o.wanted()) return;
    try { await kb.lock(LOCKED_KEYS); this.keysAllowed = true; } catch { /* abgelehnt: Esc verlässt dann das Vollbild */ }
  }

  /** Ins Vollbild, falls gewünscht und möglich. */
  enter(): void {
    if (!this.o.wanted() || isFullscreen() || !fullscreenPossible()) return;
    const el = document.documentElement as FsElement;
    this.ours = true;
    try {
      const p = el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : el.webkitRequestFullscreen?.();
      p?.catch?.(() => { this.ours = false; });
    } catch { this.ours = false; }
  }

  exit(): void {
    if (!isFullscreen()) return;
    this.ours = true;
    try {
      const p = doc().exitFullscreen ? doc().exitFullscreen() : doc().webkitExitFullscreen?.();
      p?.catch?.(() => { this.ours = false; });
    } catch { this.ours = false; }
  }

  toggle(): void { this.set(!isFullscreen()); }

  /** Schalter in den Einstellungen und F11: gilt sofort und wird gemerkt. */
  set(on: boolean): void {
    this.o.setWanted(on);
    if (on) { this.enter(); void this.askForKeys(); } else this.exit();
  }
}
