/**
 * Fotos, Gemälde, Plakatmotive und Kinderzeichnungen als Dateien (public/bilder, Doku docs/bilder.md).
 * Ein Verweis ist der Dateiname, bei Bögen mit Feldnummer: 'ausflug' oder 'stimmen:8'.
 * Bis die Datei da ist (oder wenn sie fehlt) steht das gemalte Bild aus gemalt.ts da. Niemand wartet auf ein Bild.
 */
import type * as THREE from 'three';
import { picture } from './shapes';

type G = CanvasRenderingContext2D;
type Draw = (g: G, w: number, h: number) => void;

/** Bögen mit mehreren gleich großen Bildern: Spalten, Zeilen. */
const BOEGEN: Record<string, [number, number]> = {
  stimmen: [3, 3], stimmen_leer: [3, 3],
  gaeste: [3, 3], gaeste_leer: [3, 3],
  kinder: [3, 2], kinder_2: [3, 2],
};

/**
 * Bilder, die sich ändern, wenn niemand hinsieht: ab welchem Verfall welche Fassung hängt.
 * Im Aufnahmetag liegt der Verfall unter 0,2, nach dem Kipp-Moment über 0,5.
 */
export const FASSUNGEN: Record<string, [ab: number, bild: string][]> = {
  ausflug: [[0.1, 'ausflug_2'], [0.5, 'ausflug_3'], [0.82, 'ausflug_4']],
  chor: [[0.5, 'chor_2']],
  landschaft: [[0.5, 'landschaft_2']],
  haus: [[0.5, 'haus_2']],
  ruhe: [[0.5, 'ruhe_2']],
  kinderfunk: [[0.5, 'kinderfunk_2']],
  kinder: [[0.5, 'kinder_2']],
};

/** Welche Fassung bei diesem Verfall hängt. Die Feldnummer eines Bogens bleibt erhalten. */
export function fassung(ref: string, decay: number): string {
  const [name, feld] = ref.split(':');
  let out = name;
  for (const [ab, bild] of FASSUNGEN[name] ?? []) if (decay >= ab) out = bild;
  return feld === undefined ? out : `${out}:${feld}`;
}

/** Ausschnitt eines Bogens in Pixeln, etwas nach innen gerückt, damit kein Nachbar durchblitzt. */
export function ausschnitt(ref: string, w: number, h: number): { x: number; y: number; w: number; h: number } {
  const [name, feld] = ref.split(':');
  const bogen = BOEGEN[name];
  if (!bogen || feld === undefined) return { x: 0, y: 0, w, h };
  const [sp, ze] = bogen, i = Number(feld) % (sp * ze), cw = w / sp, ch = h / ze, rand = 0.02;
  return { x: ((i % sp) + rand) * cw, y: (Math.floor(i / sp) + rand) * ch, w: cw * (1 - 2 * rand), h: ch * (1 - 2 * rand) };
}

const geladen = new Map<string, HTMLImageElement>();
const laufend = new Map<string, Promise<HTMLImageElement | null>>();

/** Lädt die Datei zu einem Verweis (einmal). null, wenn das nicht geht. */
export function ladeBild(ref: string): Promise<HTMLImageElement | null> {
  const name = ref.split(':')[0];
  if (typeof Image === 'undefined') return Promise.resolve(null);
  let p = laufend.get(name);
  if (!p) {
    p = new Promise((done) => {
      const img = new Image();
      img.decoding = 'async';
      img.setAttribute('fetchpriority', 'low');
      img.onload = () => { geladen.set(name, img); done(img); };
      img.onerror = () => done(null);
      img.src = `${import.meta.env.BASE_URL}bilder/${name}.webp`;
    });
    laufend.set(name, p);
  }
  return p;
}
export const bildDa = (ref: string): boolean => geladen.has(ref.split(':')[0]);

/** Malt das Bild formatfüllend (beschnitten) in die Fläche. */
function male(g: G, W: number, H: number, ref: string, img: HTMLImageElement): void {
  const a = ausschnitt(ref, img.naturalWidth, img.naturalHeight), s = Math.max(W / a.w, H / a.h), w = W / s, h = H / s;
  g.drawImage(img, a.x + (a.w - w) / 2, a.y + (a.h - h) / 2, w, h, 0, 0, W, H);
}

/** Abzüge sind dunkler als weißes Papier. Ohne das frisst das Taschenlicht sie aus. Nachtfassungen hängen immer im Lichtkegel. */
function abdunkeln(g: G, W: number, H: number, ref: string): void {
  g.fillStyle = `rgba(14,9,5,${/_/.test(ref) ? 0.46 : 0.28})`;
  g.fillRect(0, 0, W, H);
}

export interface BildOptionen {
  px?: number;
  /** Malt über das Bild, z. B. Schrift oder Kratzer. Läuft nur mit Datei, nicht über dem gemalten Ersatz. */
  darueber?: Draw;
}

/** Bildfläche. `ersatz` malt, solange die Datei fehlt. userData.setBild(ref) wechselt das Motiv. */
export function bildFlaeche(w: number, h: number, ref: string, ersatz: Draw, o: BildOptionen = {}): THREE.Mesh {
  const mesh = picture(w, h, ersatz, o.px);
  let soll = '';
  mesh.userData.setBild = (r: string): void => {
    if (r === soll) return;
    soll = r;
    void ladeBild(r).then((img) => {
      if (!img || soll !== r) return;
      mesh.userData.redraw?.((g: G, W: number, H: number) => { male(g, W, H, r, img); abdunkeln(g, W, H, r); o.darueber?.(g, W, H); });
    });
  };
  if (typeof document !== 'undefined') mesh.userData.setBild(ref);
  return mesh;
}

/** Dasselbe Bild für die Oberfläche (großes Blatt der Mappe). null ohne DOM. */
export function bildElement(ref: string, breite: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.hidden = true;
  void ladeBild(ref).then((img) => {
    const g = img && c.getContext('2d');
    if (!img || !g) return;
    const a = ausschnitt(ref, img.naturalWidth, img.naturalHeight);
    c.width = breite; c.height = Math.round((breite * a.h) / a.w);
    male(g, c.width, c.height, ref, img);
    c.hidden = false;
  });
  return c;
}
