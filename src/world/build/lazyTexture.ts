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
 * `texture.userData.vormalen` an. Braucht die Grafikkarte das Bild vorher, malt `paint` wie sonst sofort.
 */
export interface LazyTexture {
  readonly texture: THREE.CanvasTexture;
  /** Inhalt hat sich geändert: beim nächsten Hochladen neu malen, auf Wunsch in neuer Größe. */
  repaint(width?: number, height?: number): void;
  /** Quadratisch in neuer Größe. Liegt das Bild schon auf der Karte, wird es erst nebenher gemalt; dann ist die Antwort `true` und es kann hoch. */
  resize(size: number): Promise<boolean>;
}

export function lazyTexture(width: number, height: number, paint: (g: CanvasRenderingContext2D, w: number, h: number) => void, context?: CanvasRenderingContext2DSettings, nebenher?: (size: number) => Promise<ImageBitmap | null>): LazyTexture {
  const canvas = document.createElement('canvas');
  let painted = false, onCard = false;
  /** Neben dem Spiel gemalt, wartet aufs Hochladen. */
  let ready: ImageBitmap | null = null;
  const drop = (): void => { ready?.close(); ready = null; };
  const texture = new THREE.CanvasTexture(canvas);
  Object.defineProperty(texture.source, 'data', {
    configurable: true,
    get(): HTMLCanvasElement | ImageBitmap {
      if (ready) return ready;
      if (!painted) {
        painted = true;
        canvas.width = width; canvas.height = height;
        const g = canvas.getContext('2d', context) as CanvasRenderingContext2D | null;
        if (g) paint(g, width, height);
      }
      return canvas;
    },
  });
  texture.onUpdate = () => { onCard = true; painted = false; canvas.width = canvas.height = 0; drop(); };
  if (nebenher) {
    texture.userData.vormalen = async (): Promise<void> => {
      const want = width, bild = await nebenher(want);
      if (!bild) return;
      if (want !== width || painted) { bild.close(); return; } // Größe hat gewechselt oder das Spiel war schneller
      drop();
      ready = bild;
    };
  }
  return {
    texture,
    async resize(size) {
      if (size === width && size === height) return false;
      if (!onCard) { width = height = size; painted = false; drop(); return false; }
      const bild = nebenher ? await nebenher(size) : null;
      width = height = size;
      painted = false;
      drop();
      ready = bild;
      texture.dispose(); // andere Größe braucht neuen Platz auf der Karte
      texture.needsUpdate = true;
      return true;
    },
    repaint(w = width, h = height) {
      if (w !== width || h !== height) { width = w; height = h; texture.dispose(); } // andere Größe braucht neuen Platz auf der Karte
      painted = false;
      drop();
      texture.needsUpdate = true;
    },
  };
}
