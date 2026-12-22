/**
 * Ein aufgeschlagenes Buch als Oberfläche: Einband, Papier, Register am Rand, Blätter, die sich beim Umblättern wirklich
 * biegen. Kennt keine Spielinhalte, die liefert `mappe.ts` als Kapitel aus fertigem HTML.
 *
 * Umbruch: Jeder Block wandert ganz auf eine Seite, passt er nicht mehr, beginnt die nächste. Jedes Kapitel beginnt links.
 * Blatt: Ein bewegtes Blatt besteht aus ineinander gehängten Streifen, die sich je ein Stück weiter drehen als ihr Vorgänger.
 */
import '@fontsource/kalam/latin-400.css';
import '@fontsource/kalam/latin-700.css';
import { bildElement } from '../../world/build/bilder';
import { BUCH_CSS } from './buchStil';

export interface Kapitel {
  id: string;
  titel: string;
  /** Farbe des Registerblatts. */
  farbe: string;
  /** HTML-Blöcke in Lesereihenfolge. `UMBRUCH` beginnt eine neue Seite. */
  bloecke: string[];
  /** Es gibt hier etwas, das man noch nicht gesehen hat. */
  neu?: boolean;
  /** Genau eine Doppelseite: Was nicht passt, fällt weg (Überblick). */
  fest?: boolean;
}

export const UMBRUCH = '<!--seite-->';

/** Verteilt Blöcke auf Seiten. `passt` prüft, ob eine Seite mit diesen Blöcken noch reicht. */
export function umbrechen(bloecke: string[], passt: (seite: string[], nr: number) => boolean, fest = false): string[][] {
  const seiten: string[][] = [[]];
  let voll = false;
  for (const b of bloecke) {
    const s = seiten[seiten.length - 1];
    if (b === UMBRUCH) { seiten.push([]); voll = false; continue; }
    if (voll) continue;
    if (!s.length || passt([...s, b], seiten.length - 1)) s.push(b);
    else if (fest) voll = true;
    else seiten.push([b]);
  }
  return seiten;
}

/** Winkel eines Blatts zur Zeit t (0..1) beim Vorblättern: am Rücken und zusätzliche Biegung bis zur Außenkante, in Grad. */
export function blattWinkel(t: number): { ruecken: number; biegung: number } {
  const e = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
  // Erst zieht die Hand die Außenkante voraus, am Ende fällt sie dem Rücken hinterher. Nie durch die Buchdecke hindurch.
  const soll = 78 * Math.sin(2 * Math.PI * t);
  return { ruecken: 180 * e, biegung: Math.max(-180 * e, Math.min(180 - 180 * e, soll)) };
}

const STREIFEN = 9;
const DAUER = 640;
const VERSATZ = 95;

export interface Buch {
  readonly el: HTMLElement;
  /** Inhalt setzen. Bleibt auf der gleichen Stelle, außer `start` nennt ein Kapitel. */
  zeige(kapitel: Kapitel[], start?: string): void;
  /** Mit aufschwingendem Einband öffnen. */
  auf(): void;
  /** Eine Doppelseite vor oder zurück. false am Anfang und am Ende. */
  blaettern(richtung: 1 | -1): boolean;
  /** Zum nächsten oder vorigen Kapitel. */
  kapitel(richtung: 1 | -1): void;
  /** Mausklick im Buch. false, wenn er daneben ging. */
  klick(e: MouseEvent): boolean;
  /** Laufende Bewegung sofort zu Ende bringen. */
  fertig(): void;
  /** Kapitel und Seitenzahl links (für Tests). */
  readonly stelle: { kapitel: string; seite: number; seiten: number };
}

const div = (cls: string, html = ''): HTMLDivElement => {
  const d = document.createElement('div');
  d.className = cls;
  d.innerHTML = html;
  return d;
};

/** cloneNode kopiert gemalte Flächen nicht mit. */
const kopie = (seite: HTMLElement): HTMLElement => {
  const k = seite.cloneNode(true) as HTMLElement;
  const von = seite.querySelectorAll('canvas');
  k.querySelectorAll('canvas').forEach((c, i) => { if (von[i].width && !von[i].hidden) c.getContext('2d')?.drawImage(von[i], 0, 0); });
  return k;
};

let geladen: Promise<unknown> | null = null;
/** Schriften des Buchs vorab holen, damit das erste Aufschlagen schon stimmt. */
export const schriften = (): Promise<unknown> => (geladen ??= typeof document === 'undefined' || !document.fonts?.load ? Promise.resolve()
  : Promise.all(['400 1em Kalam', '700 1em Kalam', '1em "Special Elite"', '1em "Alfa Slab One"'].map((f) => document.fonts.load(f, 'Aä'))).catch(() => { /* Ersatzschrift */ }));

/** Papierkorn, einmal gemalt. */
let korn: string | null = null;
function papierkorn(): string {
  if (korn !== null) return korn;
  korn = '';
  try {
    const c = document.createElement('canvas');
    c.width = c.height = 160;
    const g = c.getContext('2d');
    if (g) {
      const d = g.createImageData(160, 160);
      for (let i = 0; i < d.data.length; i += 4) { const v = Math.random(); d.data[i] = 70; d.data[i + 1] = 48; d.data[i + 2] = 24; d.data[i + 3] = v > 0.985 ? 46 : v * 15; }
      g.putImageData(d, 0, 0);
      korn = `url(${c.toDataURL()})`;
    }
  } catch { /* ohne Korn */ }
  return korn;
}

export function createBuch(o: { deckel: { oben: string; titel: string }; ton: (was: 'auf' | 'blatt') => void; ruhig?: () => boolean }): Buch {
  const st = document.createElement('style');
  st.textContent = BUCH_CSS;
  document.head.appendChild(st);

  const el = div('buch-buehne');
  if (papierkorn()) el.style.setProperty('--korn', papierkorn());
  const buch = div('buch', '<div class="decke l"></div><div class="decke r"></div><div class="register"></div><div class="stapel l"></div><div class="stapel r"></div>');
  const slotL = div('seite l'), slotR = div('seite r'), wurfL = div('wurf l'), wurfR = div('wurf r'), falz = div('falz'), messe = div('seite messe');
  const register = buch.querySelector<HTMLElement>('.register')!;
  buch.append(slotL, slotR, wurfL, wurfR, falz);
  el.append(buch, messe);

  let kapitel: Kapitel[] = [];
  /** Alle Seiten, immer eine gerade Zahl. */
  let seiten: HTMLElement[] = [];
  /** Erste Doppelseite je Kapitel. */
  let anfang: number[] = [];
  let bogen = 0;
  let lauf: { schritt: (ms: number) => void; dauer: number; ende: () => void } | null = null;
  let masse = '';

  const letzter = (): number => seiten.length / 2 - 1;
  const kapitelVon = (b: number): number => { let k = 0; anfang.forEach((a, i) => { if (a <= b) k = i; }); return k; };

  const setze = (): void => {
    const b = bogen, an = kapitelVon(b), p = letzter() ? b / letzter() : 0;
    slotL.replaceChildren(seiten[b * 2]);
    slotR.replaceChildren(seiten[b * 2 + 1]);
    zeichneRand(an, p);
  };
  const zeichneRand = (an: number, p: number): void => {
    buch.style.setProperty('--links', p.toFixed(3));
    slotL.classList.toggle('ende', bogen <= 0);
    slotR.classList.toggle('ende', bogen >= letzter());
    register.querySelectorAll<HTMLElement>('.blattmarke').forEach((m, i) => {
      m.classList.toggle('links', i <= an);
      m.classList.toggle('an', i === an);
    });
  };

  const baue = (): void => {
    seiten = [];
    anfang = [];
    for (const k of kapitel) {
      anfang.push(seiten.length / 2);
      const seite = (bl: string[], erste: boolean): HTMLElement => div('papier', `${erste ? `<h2>${k.titel}</h2>` : ''}<div class="text">${bl.join('')}</div>`);
      const teile = umbrechen(k.bloecke, (bl, nr) => {
        const probe = seite(bl, nr === 0);
        messe.replaceChildren(probe);
        const t = probe.querySelector('.text')!;
        return t.scrollHeight <= t.clientHeight + 1;
      }, k.fest);
      teile.forEach((bl, i) => {
        const s = seite(bl, i === 0);
        messe.replaceChildren(s);
        const t = s.querySelector('.text')!;
        if (t.scrollHeight > t.clientHeight + 1) s.classList.add('eng');
        seiten.push(s);
      });
      if (seiten.length % 2) seiten.push(div('papier leer', '<div class="text"></div>'));
    }
    messe.replaceChildren();
    seiten.forEach((s, i) => { s.classList.add(`f${(i * 5 + (i >> 2)) % 7}`); s.append(div(`nr ${i % 2 ? 'r' : 'l'}`, String(i + 1))); });
    // Verweise auf andere Seiten bekommen ihre Seitenzahl, Fotos ihr Bild.
    for (const s of seiten) {
      s.querySelectorAll<HTMLElement>('[data-zu]').forEach((v) => {
        const i = seiten.findIndex((z) => z.querySelector(`[data-anker="${v.dataset.zu}"]`));
        if (i < 0) return;
        v.dataset.bogen = String(i >> 1);
        const z = v.querySelector('.z');
        if (z) z.textContent = String(i + 1);
      });
      s.querySelectorAll<HTMLElement>('[data-bild]').forEach((f) => { const b = bildElement(f.dataset.bild!, 480); if (b) f.append(b); });
    }
    register.replaceChildren(...kapitel.map((k, i) => {
      const m = div(`blattmarke${k.neu ? ' neu' : ''}`, `<span>${k.titel}</span>`);
      m.dataset.k = String(i);
      m.style.setProperty('--i', String(i));
      m.style.setProperty('--f', k.farbe);
      return m;
    }));
    masse = `${el.clientWidth}x${el.clientHeight}`;
  };

  const halt = (): void => {
    const l = lauf;
    if (!l) return;
    lauf = null;
    l.ende();
    if (!masse) neuUmbrechen();
  };
  const starte = (dauer: number, schritt: (ms: number) => void, ende: () => void): void => {
    const l = { dauer, schritt, ende };
    lauf = l;
    schritt(0);
    if (o.ruhig?.() || typeof requestAnimationFrame === 'undefined') { halt(); return; }
    let t0 = -1;
    const bild = (t: number): void => {
      if (lauf !== l) return;
      if (t0 < 0) t0 = t;
      if (t - t0 >= dauer) { halt(); return; }
      l.schritt(t - t0);
      requestAnimationFrame(bild);
    };
    requestAnimationFrame(bild);
  };

  /** Bewegtes Blatt: vorn die Seite, die rechts lag, hinten die, die links zu liegen kommt. */
  const blatt = (vorn: HTMLElement, hinten: HTMLElement): { el: HTMLElement; stelle: (t: number, hebe: number) => void } => {
    const b = div('blatt-bewegt'), streifen: HTMLElement[] = [], schatten: HTMLElement[][] = [];
    let eltern: HTMLElement = b;
    for (let i = 0; i < STREIFEN; i++) {
      const s = div('streif'), v = div('s v'), h = div('s h'), sv = div('sch'), sh = div('sch');
      s.style.left = i ? 'var(--sb)' : '0';
      const iv = kopie(vorn), ih = kopie(hinten);
      iv.style.left = `calc(var(--sb) * ${-i})`;
      ih.style.left = `calc(var(--sb) * ${-(STREIFEN - 1 - i)})`;
      v.append(iv, sv);
      h.append(ih, sh);
      s.append(v, h);
      eltern.append(s);
      eltern = s;
      streifen.push(s);
      schatten.push([sv, sh]);
    }
    return {
      el: b,
      stelle(t, hebe) {
        const { ruecken, biegung } = blattWinkel(t), je = biegung / (STREIFEN - 1);
        b.style.transform = `translateZ(${hebe}px)`;
        // Licht von links oben: Die Vorderseite dreht sich in den Schatten, die Rückseite kommt aus ihm heraus. An den Knicken
        // treffen sich die Helligkeiten der Nachbarn, damit man die Streifen nicht sieht.
        const dunkel = (k: number): number => Math.sin((Math.max(0, Math.min(180, ruecken + je * k)) * Math.PI) / 180);
        streifen.forEach((s, i) => {
          s.style.transform = `rotateY(${-(i ? je : ruecken)}deg)`;
          const innen = dunkel(i - 0.5), aussen = dunkel(i + 0.5);
          schatten[i][0].style.background = `linear-gradient(90deg,rgba(22,13,5,${(0.5 * innen).toFixed(3)}),rgba(22,13,5,${(0.5 * aussen).toFixed(3)}))`;
          schatten[i][1].style.background = `linear-gradient(90deg,rgba(22,13,5,${(0.3 * aussen).toFixed(3)}),rgba(22,13,5,${(0.3 * innen).toFixed(3)}))`;
        });
      },
    };
  };

  const zu = (ziel: number): boolean => {
    halt();
    const von = bogen;
    ziel = Math.max(0, Math.min(letzter(), ziel));
    if (ziel === von) return false;
    const vor = ziel > von, n = Math.min(3, Math.abs(ziel - von)), d = vor ? 1 : -1;
    const linksAlt = seiten[von * 2], rechtsAlt = seiten[von * 2 + 1];
    const blaetter = Array.from({ length: n }, (_, j) => {
      const da = von + d * j, dort = j === n - 1 ? ziel : von + d * (j + 1);
      return vor ? blatt(seiten[da * 2 + 1], seiten[dort * 2]) : blatt(seiten[dort * 2 + 1], seiten[da * 2]);
    });
    bogen = ziel;
    slotL.replaceChildren(vor ? linksAlt : seiten[ziel * 2]);
    slotR.replaceChildren(vor ? seiten[ziel * 2 + 1] : rechtsAlt);
    buch.append(...blaetter.map((b) => b.el));
    zeichneRand(kapitelVon(ziel), letzter() ? ziel / letzter() : 0);
    o.ton('blatt');
    starte(DAUER + VERSATZ * (n - 1), (ms) => {
      let l = 0, r = 0;
      blaetter.forEach((b, j) => {
        const t = Math.max(0, Math.min(1, (ms - j * VERSATZ) / DAUER));
        b.stelle(vor ? t : 1 - t, 1 + (n - j) * (1 - t) + (j + 1) * t);
        const s = Math.sin(Math.PI * t), w = vor ? t : 1 - t;
        l = Math.max(l, s * w); r = Math.max(r, s * (1 - w));
      });
      wurfL.style.opacity = l.toFixed(3);
      wurfR.style.opacity = r.toFixed(3);
    }, () => {
      for (const b of blaetter) b.el.remove();
      wurfL.style.opacity = wurfR.style.opacity = '0';
      setze();
    });
    return true;
  };

  const neuUmbrechen = (): void => {
    if (!kapitel.length || !el.isConnected || masse === `${el.clientWidth}x${el.clientHeight}`) return;
    halt();
    const k = kapitelVon(bogen), ab = bogen - anfang[k];
    baue();
    bogen = Math.min(anfang[k] + ab, (anfang[k + 1] ?? letzter() + 1) - 1);
    setze();
  };
  if (typeof window !== 'undefined') window.addEventListener('resize', () => { if (el.clientWidth) neuUmbrechen(); });
  // Mit der Ersatzschrift gemessene Seiten stimmen nicht, sobald die richtige da ist. Eine laufende Bewegung darf erst enden.
  void schriften().then(() => { masse = ''; if (!lauf && el.clientWidth) neuUmbrechen(); });

  return {
    el,
    zeige(ks, start) {
      halt();
      kapitel = ks;
      baue();
      const k = start ? ks.findIndex((x) => x.id === start) : -1;
      bogen = k >= 0 ? anfang[k] : Math.min(bogen, letzter());
      setze();
    },
    auf() {
      halt();
      o.ton('auf');
      const d = div('blatt-bewegt deckel'), v = div('s v einband', `<div class="praegung"><i></i><b>${o.deckel.oben}</b></div><div class="etikett">${o.deckel.titel}</div>`), h = div('s h einband');
      h.append(kopie(seiten[bogen * 2]));
      d.append(v, h);
      buch.append(d);
      buch.classList.add('geht-auf');
      starte(720, (ms) => {
        const t = Math.min(1, ms / 720), e = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2, a = 1 - (1 - Math.min(1, t * 1.7)) ** 3;
        buch.style.transform = `translate(${(-25 * (1 - e)).toFixed(2)}%, ${(9 * (1 - a)).toFixed(2)}%) rotateX(${(16 * (1 - e)).toFixed(2)}deg)`;
        d.style.transform = `translateZ(6px) rotateY(${(-180 * e).toFixed(2)}deg)`;
        wurfR.style.opacity = (0.8 * (1 - e)).toFixed(3);
      }, () => {
        d.remove();
        buch.classList.remove('geht-auf');
        buch.style.transform = '';
        wurfR.style.opacity = '0';
      });
    },
    blaettern: (r) => zu(bogen + r),
    kapitel(r) {
      const k = kapitelVon(bogen);
      zu(anfang[(k + r + kapitel.length) % kapitel.length]);
    },
    klick(e) {
      const ziel = e.target as HTMLElement;
      const marke = ziel.closest<HTMLElement>('[data-k]');
      if (marke) { zu(anfang[Number(marke.dataset.k)]); return true; }
      const verweis = ziel.closest<HTMLElement>('[data-bogen]');
      if (verweis && zu(Number(verweis.dataset.bogen))) return true;
      if (ziel.closest('.seite.l')) zu(bogen - 1);
      else if (ziel.closest('.seite.r')) zu(bogen + 1);
      else return !!ziel.closest('.buch');
      return true;
    },
    fertig: halt,
    get stelle() { return { kapitel: kapitel[kapitelVon(bogen)]?.id ?? '', seite: bogen * 2 + 1, seiten: seiten.length }; },
  };
}
