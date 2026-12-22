import * as THREE from 'three';

/**
 * Bilder erst malen, wenn die Grafikkarte sie braucht. Das Haus hat mehrere hundert Schilder, Plakate und Flecken;
 * alle beim Start zu malen, war die Hälfte der Bauzeit und hielt jede Zeichenfläche dauerhaft im Speicher.
 *
 * three.js liest `texture.image` nur beim Hochladen. Genau dann wird gemalt, danach wird die Zeichenfläche geleert.
 * Kommt der Grafikkontext nach einem Aussetzer zurück, malt derselbe Weg das Bild neu. `paint` muss deshalb
 * mehrfach laufen dürfen und jedes Mal dasselbe Bild ergeben.
 */
export interface LazyTexture {
  readonly texture: THREE.CanvasTexture;
  /** Inhalt hat sich geändert: beim nächsten Hochladen neu malen, auf Wunsch in neuer Größe. */
  repaint(width?: number, height?: number): void;
}

export function lazyTexture(width: number, height: number, paint: (g: CanvasRenderingContext2D, w: number, h: number) => void, context?: CanvasRenderingContext2DSettings): LazyTexture {
  const canvas = document.createElement('canvas');
  let painted = false;
  const texture = new THREE.CanvasTexture(canvas);
  Object.defineProperty(texture.source, 'data', {
    configurable: true,
    get(): HTMLCanvasElement {
      if (!painted) {
        painted = true;
        canvas.width = width; canvas.height = height;
        const g = canvas.getContext('2d', context) as CanvasRenderingContext2D | null;
        if (g) paint(g, width, height);
      }
      return canvas;
    },
  });
  texture.onUpdate = () => { painted = false; canvas.width = canvas.height = 0; };
  return {
    texture,
    repaint(w = width, h = height) {
      if (w !== width || h !== height) { width = w; height = h; texture.dispose(); } // andere Größe braucht neuen Platz auf der Karte
      painted = false;
      texture.needsUpdate = true;
    },
  };
}
