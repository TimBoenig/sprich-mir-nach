import * as THREE from 'three';

/**
 * Bilder erst malen, wenn die Grafikkarte sie braucht. Das Haus hat mehrere hundert Schilder, Plakate und Flecken;
 * alle beim Start zu malen, war die Hälfte der Bauzeit und hielt jede Zeichenfläche dauerhaft im Speicher.
 *
 * three.js liest `texture.image` nur beim Hochladen. Genau dann wird gemalt, danach wird die Zeichenfläche geleert.
 * Kommt der Grafikkontext nach einem Aussetzer zurück, malt derselbe Weg das Bild neu. `paint` muss deshalb
 * mehrfach laufen dürfen und jedes Mal dasselbe Bild ergeben.
 *
 * `nebenher` malt dasselbe Bild (quadratisch, auf dem Kopf) ohne das Spiel aufzuhalten. warmup.ts stößt es über
 * `texture.userData.vormalen` an. Mit `'stueckweise'` ist `paint` ein Generator und malt auf demselben Weg in kleinen Stücken über mehrere Bilder
 * (`yield` nach je ein bis zwei Millisekunden Arbeit). Braucht die Grafikkarte das Bild vorher, malt `paint` wie sonst sofort.
 */
export interface LazyTexture {
  readonly texture: THREE.CanvasTexture;
  /** Inhalt hat sich geändert: beim nächsten Hochladen neu malen, auf Wunsch in neuer Größe. */
  repaint(width?: number, height?: number): void;
  /** Quadratisch in neuer Größe. Liegt das Bild schon auf der Karte, wird es erst nebenher gemalt; dann ist die Antwort `true` und es kann hoch. */
  resize(size: number): Promise<boolean>;
}

/** So lange darf ein Stück höchstens dauern, und so lange ist dann Pause (ms). */
const STUECK = 2, PAUSE = 12;
type Malerei = Generator<void, void, void>;

export function lazyTexture(width: number, height: number, paint: (g: CanvasRenderingContext2D, w: number, h: number) => void | Malerei, context?: CanvasRenderingContext2DSettings, nebenher?: ((size: number) => Promise<ImageBitmap | null>) | 'stueckweise'): LazyTexture {
  const canvas = document.createElement('canvas');
  let painted = false, onCard = false;
  /** Neben dem Spiel gemalt, wartet aufs Hochladen. */
  let ready: ImageBitmap | null = null;
  const drop = (): void => { ready?.close(); ready = null; };
  /** Angefangen, aber noch nicht fertig gemalt. */
  let half: Malerei | null = null;
  const begin = (): Malerei | null => {
    canvas.width = width; canvas.height = height;
    const g = canvas.getContext('2d', context) as CanvasRenderingContext2D | null;
    return (g && paint(g, width, height)) || null;
  };
  const texture = new THREE.CanvasTexture(canvas);
  Object.defineProperty(texture.source, 'data', {
    configurable: true,
    get(): HTMLCanvasElement | ImageBitmap {
      if (ready) return ready;
      if (!painted) {
        const rest = half ?? begin();
        half = null;
        painted = true;
        if (rest) for (const _ of rest); // die Grafikkarte wartet: in einem Zug fertig malen
      }
      return canvas;
    },
  });
  texture.onUpdate = () => { onCard = true; painted = false; half = null; canvas.width = canvas.height = 0; drop(); };
  if (typeof nebenher === 'function') {
    texture.userData.vormalen = async (): Promise<void> => {
      const want = width, bild = await nebenher(want);
      if (!bild) return;
      if (want !== width || painted) { bild.close(); return; } // Größe hat gewechselt oder das Spiel war schneller
      drop();
      ready = bild;
    };
  }
  if (nebenher === 'stueckweise') {
    texture.userData.vormalen = async (): Promise<void> => {
      if (painted || half) return;
      const mine = (half = begin());
      if (!mine) { painted = true; return; }
      while (half === mine) {
        const end = performance.now() + STUECK;
        do { if (mine.next().done) { half = null; painted = true; return; } } while (performance.now() < end);
        await new Promise((ok) => setTimeout(ok, PAUSE));
      }
    };
  }
  return {
    texture,
    async resize(size) {
      if (size === width && size === height) return false;
      if (!onCard) { width = height = size; painted = false; half = null; drop(); return false; }
      const bild = typeof nebenher === 'function' ? await nebenher(size) : null;
      width = height = size;
      painted = false; half = null;
      drop();
      ready = bild;
      texture.dispose(); // andere Größe braucht neuen Platz auf der Karte
      texture.needsUpdate = true;
      return true;
    },
    repaint(w = width, h = height) {
      if (w !== width || h !== height) { width = w; height = h; texture.dispose(); } // andere Größe braucht neuen Platz auf der Karte
      painted = false; half = null;
      drop();
      texture.needsUpdate = true;
    },
  };
}
