import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameContext } from '../src/core';
import { createMappe, unterschieben, type Mappe } from '../src/story/extras/mappe';
import { blattWinkel, UMBRUCH, umbrechen } from '../src/story/extras/buch';

describe('Umbruch', () => {
  const passt = (s: string[]): boolean => s.join('').length <= 4;
  it('legt Blöcke ganz auf Seiten und behält die Reihenfolge', () => {
    expect(umbrechen(['aa', 'bb', 'ccc', 'dd'], passt)).toEqual([['aa', 'bb'], ['ccc'], ['dd']]);
    expect(umbrechen(['zulang', 'b'], passt)).toEqual([['zulang'], ['b']]);
    expect(umbrechen(['a', UMBRUCH, 'b'], passt)).toEqual([['a'], ['b']]);
    expect(umbrechen([], passt)).toEqual([[]]);
  });
  it('der Überblick bleibt bei zwei Seiten', () => {
    expect(umbrechen(['aaa', 'bbb', 'c', UMBRUCH, 'ddd', 'eee'], passt, true)).toEqual([['aaa'], ['ddd']]);
  });
});

describe('Blatt', () => {
  it('dreht von rechts nach links und nie durch die Buchdecke', () => {
    expect(blattWinkel(0).ruecken).toBeCloseTo(0);
    expect(blattWinkel(1).ruecken).toBeCloseTo(180);
    for (let t = 0; t <= 1; t += 0.05) {
      const { ruecken, biegung } = blattWinkel(t);
      expect(ruecken + biegung).toBeGreaterThanOrEqual(-1e-6);
      expect(ruecken + biegung).toBeLessThanOrEqual(180 + 1e-6);
    }
  });
});

describe('Untergeschobene Notizen', () => {
  it('stehen zwischen echten, nie als Neuestes', () => {
    let l = ['A', 'B', 'C', 'D', 'E', 'G', 'H'];
    for (const f of ['F1', 'F2', 'F3']) l = unterschieben(l, f);
    expect(l.filter((x) => !/^F\d/.test(x))).toEqual(['A', 'B', 'C', 'D', 'E', 'G', 'H']);
    expect(l.at(-1)).toBe('H');
    for (let i = 1; i < l.length; i++) expect(/^F\d/.test(l[i]) && /^F\d/.test(l[i - 1])).toBe(false);
  });
});

describe('Mappe als Buch', () => {
  let ctx: GameContext, mappe: Mappe, flags: Map<string, unknown>;
  const druck = (code: string): void => { window.dispatchEvent(new KeyboardEvent('keydown', { code, cancelable: true })); };
  const q = (s: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(`#story-mappe ${s}`)];
  const texte = (s: string): string[] => q(s).map((e) => e.textContent ?? '');

  beforeEach(() => {
    document.body.innerHTML = '';
    vi.stubGlobal('matchMedia', () => ({ matches: true })); // ohne Bewegung: jede Seite liegt sofort
    flags = new Map();
    const time = { paused: false };
    ctx = {
      flags: { get: (k: string, d?: unknown) => flags.get(k) ?? d, set: (k: string, v: unknown) => { flags.set(k, v); } },
      services: { get: () => ({ notice: () => {}, isMenuOpen: () => false }), tryGet: () => undefined },
      bus: { on: () => () => {}, emit: () => {} },
      director: { current: 'act4.room', act: 'act4' },
      input: { enabled: true, device: 'keyboard', label: () => 'M', getBinding: () => ['KeyM'] },
      time, timers: { wait: () => Promise.resolve(), after: () => 0 }, settings: {},
      pause: () => { time.paused = true; }, resume: () => { time.paused = false; }, lockPointer: () => {},
    } as unknown as GameContext;
    mappe = createMappe(ctx);
  });
  // Jede Mappe hört auf das Fenster: offene schließen, damit die nächste Prüfung allein ist.
  const zu = (): void => { mappe.close(); };

  it('hält das Spiel an und lässt es beim Schließen weiterlaufen', () => {
    for (const taste of ['KeyM', 'Escape', 'KeyE']) {
      druck('KeyM');
      expect(mappe.isOpen).toBe(true);
      expect(ctx.time.paused).toBe(true);
      druck('KeyD');
      druck(taste);
      expect(mappe.isOpen).toBe(false);
      expect(ctx.time.paused).toBe(false);
      expect(ctx.input.enabled).toBe(true);
      expect(document.querySelector('#story-mappe.on')).toBeNull();
    }
    druck('KeyM');
    document.querySelector<HTMLElement>('#story-mappe')!.click(); // neben das Buch
    expect(ctx.time.paused).toBe(false);
  });

  it('zeigt überall das Neueste oben', () => {
    mappe.note('FILM'); mappe.fund('01'); mappe.note('KIPP'); mappe.fund('03');
    druck('KeyM');
    const neu = texte('.seite.l .eintrag');
    expect(neu).toHaveLength(4);
    expect(neu[0]).toContain('Kinderfunk');
    expect(neu[3]).toContain('Studio Morgenrot');
    druck('KeyS'); // Was bisher geschah
    const nr = texte('.seite.l .absatz > b').map(Number);
    expect(nr).toEqual([...nr].sort((a, b) => b - a));
    expect(nr.length).toBeGreaterThan(5);
    druck('KeyS'); druck('KeyS'); // Was ich weiß
    expect(texte('.seite.l .notiz')[0]).toContain('weitergelächelt');
    zu();
  });

  it('kennt Fundstücke und Notizen aus alten Spielständen', () => {
    flags.set('mappe_notes', 'FILM,KIPP'); flags.set('mappe_funde', '01,05,M2');
    druck('KeyM');
    expect(q('.seite.l .eintrag')).toHaveLength(5);
    q('[data-k]').find((m) => m.textContent === 'Fundstücke')!.click();
    expect(texte('.seite.l .zeile')).toHaveLength(3);
    expect(texte('.seite.r .fund')).toHaveLength(3);
    zu();
  });

  it('blättert per Klick und springt von einem Eintrag auf seine Seite', () => {
    mappe.note('FILM');
    druck('KeyM');
    q('.seite.r')[0].click();
    expect(texte('.seite.l h2')).toEqual(['Was bisher geschah']);
    q('.seite.l')[0].click();
    expect(texte('.seite.l h2')).toEqual(['Überblick']);
    q('.eintrag')[0].click();
    expect(texte('.seite.l h2')).toEqual(['Was ich weiß']);
    expect(mappe.isOpen).toBe(true);
    zu();
  });

  it('kündigt fremde Notizen nicht im Überblick an', () => {
    mappe.note('FILM'); mappe.forge('F1');
    expect(mappe.notes()).toContain('F1');
    druck('KeyM');
    expect(texte('.seite.l .eintrag')).toHaveLength(1);
    zu();
  });
});
