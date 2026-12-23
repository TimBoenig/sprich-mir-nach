/**
 * Fängt Abbrüche auf, statt das Spiel stehen zu lassen:
 *  - merkt sich die letzten Fehler und den aktuellen Abschnitt (nur Text, nur auf diesem Gerät)
 *  - zeigt bei einem echten Abbruch eine Tafel mit „Weiterspielen“ ab dem letzten Stand
 *  - erkennt beim nächsten Start, dass die letzte Sitzung ohne normales Ende abgerissen ist
 * Hängt bewusst an keinem anderen Modul außer der Ladeanzeige (eigenes DOM, eigene Stile), damit es auch dann läuft, wenn eines kaputt ist.
 */
import { tr } from '../i18n/lang';
import { loadingDone } from './loading';
import { copyText } from './report';

export type CrashReason = 'graphics' | 'loop' | 'story' | 'session';

const SESSION_KEY = 'horrorgame.session.v1';
const REPORT_KEY = 'horrorgame.report.v1';
const RESUME_KEY = 'horrorgame.resume.v1';
const MAX_LOG = 12;

interface SessionMark { phase: string; since: number; info: string; log: string[] }

function text(err: unknown): string {
  const e = err as { stack?: string; message?: string } | undefined;
  return String(e?.stack ?? e?.message ?? err ?? '').slice(0, 600);
}

function read<T>(store: () => Storage, key: string): T | null {
  try { return JSON.parse(store().getItem(key) ?? 'null') as T | null; } catch { return null; }
}
function write(store: () => Storage, key: string, value: unknown): void {
  try { if (value === null) store().removeItem(key); else store().setItem(key, JSON.stringify(value)); } catch { /* Speicher gesperrt oder voll */ }
}
const local = (): Storage => localStorage;
const tab = (): Storage => sessionStorage;

export class CrashGuard {
  private log: string[] = [];
  private phase: string | null = null;
  private since = 0;
  private panel: HTMLElement | null = null;
  /** Technische Angaben für den Bericht (Grafikkarte, Stufe). Setzt der Kern. */
  info: () => string = () => '';
  /** Der ganze Technik-Bericht (report.ts), hängt am Fehlerbericht. Setzt der Kern. */
  tech: () => string = () => '';

  constructor() {
    window.addEventListener('error', (e) => this.note('window', e.error ?? e.message));
    window.addEventListener('unhandledrejection', (e) => {
      // `Abort` (story/script.ts): ein Nebenablauf eines verlassenen Abschnitts endet, das ist kein Fehler.
      if ((e.reason as Error | undefined)?.name === 'Abort') { e.preventDefault(); return; }
      this.note('promise', e.reason);
    });
    // Normales Schließen oder Neuladen ist kein Abbruch.
    window.addEventListener('pagehide', () => write(local, SESSION_KEY, null));
    window.addEventListener('pageshow', (e) => { if (e.persisted) this.mark(); });
  }

  get open(): boolean { return this.panel !== null; }

  note(where: string, err: unknown): void {
    this.log.push(`${new Date().toISOString()} [${where}] ${text(err)}`);
    if (this.log.length > MAX_LOG) this.log.shift();
    this.mark();
  }

  /** Aktueller Story-Abschnitt; null, wenn gerade nicht gespielt wird (Titel). */
  setPhase(phase: string | null): void {
    this.phase = phase;
    this.since = Date.now();
    this.mark();
  }

  private mark(): void {
    const m: SessionMark | null = this.phase ? { phase: this.phase, since: this.since, info: this.info(), log: this.log } : null;
    write(local, SESSION_KEY, m);
  }

  /** Beim Start: Soll nach einem Abbruch direkt weitergespielt werden? Verbraucht die Markierung. */
  takeInterrupted(): { reason: CrashReason; phase: string } | null {
    const wanted = read<{ reason: CrashReason; phase: string }>(tab, RESUME_KEY);
    write(tab, RESUME_KEY, null);
    const mark = read<SessionMark>(local, SESSION_KEY);
    write(local, SESSION_KEY, null);
    if (wanted) return wanted;
    if (!mark?.phase) return null;
    this.saveReport('session', mark);
    return { reason: 'session', phase: mark.phase };
  }

  private saveReport(reason: CrashReason, m: SessionMark): void {
    write(local, REPORT_KEY, [
      `SPRICH MIR NACH · ${reason} · ${new Date().toISOString()}`,
      `Abschnitt: ${m.phase} (seit ${new Date(m.since).toISOString()})`,
      m.info, ...m.log,
    ].join('\n'));
  }

  report(): string { return read<string>(local, REPORT_KEY) ?? ''; }
  /** Die letzten Fehler dieser Sitzung. */
  get errors(): readonly string[] { return this.log; }

  /** Echter Abbruch: Tafel zeigen. `resume` lädt neu, außer der Aufrufer kann ohne Neuladen weitermachen. */
  fatal(reason: CrashReason, err: unknown, resume?: () => void): void {
    if (this.panel) return;
    this.note(reason, err);
    const phase = this.phase ?? 'boot';
    this.saveReport(reason, { phase, since: this.since, info: this.info(), log: this.log });
    this.show(reason, resume ?? (() => {
      write(tab, RESUME_KEY, { reason, phase });
      location.reload();
    }));
  }

  /** Tafel „Bandriss“. Ein Klick oder Enter spielt weiter. */
  show(reason: CrashReason, go: () => void, toTitle?: () => void): void {
    this.close();
    if (document.pointerLockElement) document.exitPointerLock?.();
    const root = document.createElement('div');
    root.setAttribute('role', 'alertdialog');
    root.setAttribute('data-crash', reason);
    root.setAttribute('aria-label', tr('Bandriss'));
    root.style.cssText = 'position:fixed;inset:0;z-index:2147483600;background:#050403;color:#f3e6c4;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:24px;text-align:center;font:20px/1.5 VT323,ui-monospace,monospace';
    const h = document.createElement('div');
    h.textContent = tr('Bandriss');
    h.style.cssText = 'font-size:44px;letter-spacing:.06em;color:#f2a03d';
    const p = document.createElement('div');
    p.style.maxWidth = '36em';
    p.textContent = reason === 'graphics' ? tr('Die Grafikkarte hat kurz aufgegeben. Dein Stand ist gesichert.')
      : reason === 'session' ? tr('Die letzte Aufnahme ist abgerissen. Dein Stand ist gesichert.')
      : tr('Hier ist etwas schiefgegangen, das nicht zum Spiel gehört. Dein Stand ist gesichert.');
    const button = (label: string, main: boolean, fn: () => void): HTMLButtonElement => {
      const b = document.createElement('button');
      b.textContent = label;
      b.style.cssText = `font:inherit;padding:10px 22px;cursor:pointer;border:2px solid #f2a03d;background:${main ? '#f2a03d' : 'transparent'};color:${main ? '#1a120a' : '#f3e6c4'}`;
      b.addEventListener('click', fn);
      return b;
    };
    const main = button(tr('Weiterspielen'), true, () => { this.close(); go(); });
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:12px;flex-wrap:wrap;justify-content:center';
    row.append(main);
    if (toTitle) row.append(button(tr('Zum Titel'), false, () => { this.close(); toTitle(); }));
    const copy = button(tr('Fehlerbericht kopieren'), false, () => {
      let tech = '';
      try { tech = this.tech(); } catch { /* der Fehlerbericht allein reicht */ }
      void copyText([this.report(), tech].filter(Boolean).join('\n\n')).then((ok) => { copy.textContent = ok ? tr('Kopiert') : tr('Kopieren ging nicht'); });
    });
    row.append(copy);
    root.append(h, p, row);
    // Tasten gehören der Tafel, nicht dem Spiel dahinter.
    root.addEventListener('keydown', (e) => {
      e.stopPropagation();
      const by = e.code === 'ArrowRight' || e.code === 'ArrowDown' ? 1 : e.code === 'ArrowLeft' || e.code === 'ArrowUp' ? -1 : 0;
      if (!by) return;
      const all = [...root.querySelectorAll('button')];
      all[(all.indexOf(document.activeElement as HTMLButtonElement) + by + all.length) % all.length].focus();
      e.preventDefault();
    });
    document.body.append(root);
    this.panel = root;
    main.focus();
  }

  close(): void { this.panel?.remove(); this.panel = null; }
}

/** Wenn schon der Start scheitert (z. B. WebGL gesperrt), gibt es noch kein Spiel, nur diesen Hinweis. */
export function showStartFailure(err: unknown): void {
  console.error('[game] Start fehlgeschlagen', err);
  loadingDone();
  const d = document.createElement('div');
  d.setAttribute('role', 'alert');
  d.style.cssText = 'position:fixed;inset:0;background:#050403;color:#f3e6c4;display:flex;align-items:center;justify-content:center;padding:32px;text-align:center;font:20px/1.5 ui-monospace,monospace';
  d.textContent = tr('Die Grafik konnte nicht starten. Bitte schließe den Browser ganz, öffne ihn neu und prüfe, ob die Hardwarebeschleunigung an ist. Dein Stand bleibt erhalten.');
  document.body.append(d);
}
