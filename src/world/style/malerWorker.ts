/**
 * Malt Muster neben dem Spiel (eigener Faden). Eines kostet auf einem durchschnittlichen PC 20 bis 60 ms, auf Hoch das Vierfache:
 * Im Spielfaden stünde dabei jedes Mal das Bild. Auftraggeber ist maler.ts.
 */
import { malen, type PatternName } from './textures';

export interface MalAuftrag { id: number; pattern: PatternName; base: string; accent: string; size: number }
export interface MalErgebnis { id: number; bild: ImageBitmap | null }

const post = self as unknown as { postMessage(m: MalErgebnis, transfer?: Transferable[]): void };

self.onmessage = (e: MessageEvent<MalAuftrag>) => {
  const { id, pattern, base, accent, size } = e.data;
  try {
    const roh = new OffscreenCanvas(size, size), g = roh.getContext('2d', { willReadFrequently: true })!;
    malen(g as unknown as CanvasRenderingContext2D, size, pattern, base, accent);
    // WebGL dreht ein ImageBitmap beim Hochladen nicht um, eine Zeichenfläche schon: also hier drehen
    const fertig = new OffscreenCanvas(size, size), f = fertig.getContext('2d')!;
    f.translate(0, size); f.scale(1, -1); f.drawImage(roh, 0, 0);
    const bild = fertig.transferToImageBitmap();
    post.postMessage({ id, bild }, [bild]);
  } catch { post.postMessage({ id, bild: null }); }
};
