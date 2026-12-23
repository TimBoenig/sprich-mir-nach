/** Gibt Muster an malerWorker.ts weiter. Kann der Browser das nicht, malt das Spiel sie wie früher selbst (lazyTexture). */
import type { MalAuftrag, MalErgebnis } from './malerWorker';

let worker: Worker | null | undefined;
let next = 0;
const waiting = new Map<number, (b: ImageBitmap | null) => void>();

function aufgeben(): void {
  worker?.terminate();
  worker = null;
  for (const done of waiting.values()) done(null);
  waiting.clear();
}

function start(): Worker | null {
  if (worker !== undefined) return worker;
  worker = null;
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return null;
  try {
    worker = new Worker(new URL('./malerWorker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<MalErgebnis>) => {
      const done = waiting.get(e.data.id);
      waiting.delete(e.data.id);
      if (done) done(e.data.bild); else e.data.bild?.close();
    };
    worker.onerror = aufgeben;
  } catch { worker = null; }
  return worker;
}

/** Null, wenn es nebenher nicht geht. */
export function nebenherMalen(job: Omit<MalAuftrag, 'id'>): Promise<ImageBitmap | null> {
  const w = start();
  if (!w) return Promise.resolve(null);
  return new Promise((done) => {
    const id = next++;
    waiting.set(id, done);
    w.postMessage({ id, ...job } satisfies MalAuftrag);
  });
}
