import type { Services } from './types';

export class ServiceRegistry {
  private map = new Map<keyof Services, unknown>();
  private fallback = new Set<keyof Services>();
  private listeners = new Set<(name: keyof Services) => void>();

  /** Provide an implementation. Real modules override stubs; two real providers -> warning, last wins. */
  provide<K extends keyof Services>(name: K, impl: Services[K], opts: { fallback?: boolean } = {}): void {
    if (opts.fallback) {
      if (this.map.has(name)) return; // never replace a real one with a stub
      this.fallback.add(name);
    } else {
      if (this.map.has(name) && !this.fallback.has(name)) console.warn(`[services] "${String(name)}" provided twice, last wins`);
      this.fallback.delete(name);
    }
    this.map.set(name, impl);
    for (const fn of this.listeners) fn(name);
  }

  get<K extends keyof Services>(name: K): Services[K] {
    const impl = this.map.get(name);
    if (!impl) throw new Error(`[services] no provider for "${String(name)}"`);
    return impl as Services[K];
  }

  tryGet<K extends keyof Services>(name: K): Services[K] | null {
    return (this.map.get(name) as Services[K]) ?? null;
  }

  has(name: keyof Services): boolean {
    return this.map.has(name);
  }

  isStub(name: keyof Services): boolean {
    return this.fallback.has(name);
  }

  onProvide(fn: (name: keyof Services) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
}
