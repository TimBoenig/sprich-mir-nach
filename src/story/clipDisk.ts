/**
 * Bewahrt die Sprachaufnahmen des Spielers mit seinem Spielstand auf, damit seine Stimme auch beim Weiterspielen an einem
 * anderen Tag noch da ist. Sie liegen in der IndexedDB dieses Geräts und werden nie verschickt. Bilder kommen hier nie hinein.
 *
 * Alle Aufträge laufen nacheinander. Ein gesperrter oder voller Speicher hält das Spiel nicht an: Dann gibt es die
 * Aufnahmen nur bis zum Schließen.
 */
import { DEMO_GUEST } from '../platform/demo';

export interface StoredClip { name: string; sampleRate: number; pcm: Int16Array }

export interface ClipDisk {
  save(slot: number, name: string, data: Float32Array, sampleRate: number): Promise<void>;
  load(slot: number): Promise<StoredClip[]>;
  remove(slot: number, name: string): Promise<void>;
  /** Alles einer Kassette löschen, ohne `slot` alles überhaupt. */
  clear(slot?: number): Promise<void>;
}

interface Row extends StoredClip { slot: number }
const STORE = 'clips';
const DB = DEMO_GUEST ? 'demo.horrorgame.stimme' : 'horrorgame.stimme';

export function toPcm(data: Float32Array): Int16Array {
  const out = new Int16Array(data.length);
  for (let i = 0; i < data.length; i++) out[i] = Math.round(Math.max(-1, Math.min(1, data[i])) * 32767);
  return out;
}
export function fromPcm(pcm: Int16Array): Float32Array {
  const out = new Float32Array(pcm.length);
  for (let i = 0; i < pcm.length; i++) out[i] = pcm[i] / 32767;
  return out;
}

export function createClipDisk(factory: IDBFactory | undefined = globalThis.indexedDB): ClipDisk {
  let db: Promise<IDBDatabase> | null = null;
  let queue: Promise<unknown> = Promise.resolve();
  const open = (): Promise<IDBDatabase> => (db ??= new Promise((resolve, reject) => {
    if (!factory) { reject(new Error('keine IndexedDB')); return; }
    const r = factory.open(DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore(STORE, { keyPath: ['slot', 'name'] }).createIndex('slot', 'slot'); };
    r.onsuccess = () => { const d = r.result; d.onclose = () => { db = null; }; d.onversionchange = () => { d.close(); db = null; }; resolve(d); };
    r.onerror = () => { db = null; reject(r.error); };
  }));
  const run = <T>(mode: IDBTransactionMode, fallback: T, work: (s: IDBObjectStore, done: (v: T) => void) => void): Promise<T> => {
    const job = queue.then(async () => {
      const d = await open();
      return new Promise<T>((resolve, reject) => {
        let value = fallback;
        const t = d.transaction(STORE, mode);
        t.oncomplete = () => resolve(value);
        t.onerror = t.onabort = () => reject(t.error);
        work(t.objectStore(STORE), (v) => { value = v; });
      });
    }).catch((e) => { console.warn('[clips] Aufnahmen auf diesem Gerät nicht erreichbar', e); return fallback; });
    queue = job;
    return job;
  };
  return {
    save: (slot, name, data, sampleRate) => { const row: Row = { slot, name, sampleRate, pcm: toPcm(data) }; return run<void>('readwrite', undefined, (s) => { s.put(row); }); },
    load: (slot) => run<StoredClip[]>('readonly', [], (s, done) => { const r = s.index('slot').getAll(slot); r.onsuccess = () => done(r.result as Row[]); }),
    remove: (slot, name) => run<void>('readwrite', undefined, (s) => { s.delete([slot, name]); }),
    clear: (slot) => run<void>('readwrite', undefined, (s) => {
      if (slot === undefined) { s.clear(); return; }
      const r = s.index('slot').getAllKeys(slot);
      r.onsuccess = () => { for (const k of r.result) s.delete(k); };
    }),
  };
}
