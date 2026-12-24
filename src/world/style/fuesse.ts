import type { Fuss } from './gang';

/**
 * Füße, die stehen bleiben (docs/figuren.md, Stehen). Dreht sich jemand oder stellt er sich anders hin, bleibt jeder Fuß, wo er ist,
 * bis der Körper zu weit weg ist. Dann setzt er um: erst der eine, dann der andere, angehoben und im Bogen. Der tragende Fuß rutscht nie.
 */
interface Tritt { x: number; z: number; gier: number; y: number; nick: number; t: number; vx: number; vz: number; vg: number }
/** Lage des Körpers in der Welt. `ziel`: Richtung, in die er sich gerade dreht. */
export interface Koerper { x: number; z: number; gier: number; ziel: number; scale: number }

const SCHRITT = 0.52;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const ruck = (t: number): number => t * t * t * (10 + t * (6 * t - 15));

export function createFuesse() {
  const f: [Tritt, Tritt] = [0, 1].map(() => ({ x: 0, z: 0, gier: 0, y: 0, nick: 0, t: 1, vx: 0, vz: 0, vg: 0 })) as [Tritt, Tritt];
  let da = false, pause = 0, vor = 0;
  const soll = { x: 0, z: 0, g: 0 };
  /** Wo der Fuß in der Welt hingehört, wenn der Körper `gier` hat. */
  const wohin = (ziel: Fuss, k: Koerper, gier: number): void => {
    const c = Math.cos(gier), s = Math.sin(gier);
    soll.x = k.x + (ziel.x * c + ziel.z * s) * k.scale; soll.z = k.z + (-ziel.x * s + ziel.z * c) * k.scale; soll.g = gier + ziel.gier;
  };
  return {
    /** Die Füße gehören wieder dem Gang. */
    loese(): void { da = false; },
    /** `aus` enthält die Füße dieses Bildes im Körperraum und bekommt die umgesetzten zurück. Rückgabe: welcher Fuß trägt (-1 links, 1 rechts, 0 beide). */
    update(dt: number, ziele: readonly [Fuss, Fuss], k: Koerper, aus: readonly [Fuss, Fuss]): number {
      if (!da) {
        da = true; pause = vor = 0;
        f.forEach((t, i) => { wohin(aus[i], k, k.gier); t.x = soll.x; t.z = soll.z; t.gier = soll.g; t.t = 1; t.y = t.nick = 0; });
      }
      const rest = wrap(k.ziel - k.gier);
      // Der Fuß tritt dorthin, wo der Körper gleich ist. Gleitend, sonst spränge ein Fuß in der Luft, wenn man es sich anders überlegt
      vor += (Math.max(-0.6, Math.min(0.6, rest)) - vor) * (1 - Math.exp(-dt / 0.15));
      const vorhalt = k.gier + vor;
      let tritt = f[0].t < 1 ? 0 : f[1].t < 1 ? 1 : -1;
      if (tritt < 0 && (pause -= dt) <= 0) {
        // Der Fuß auf der Seite, zu der es geht, macht auf, der andere zieht nach
        const not = f.map((t, i) => { wohin(ziele[i], k, vorhalt); const dreh = wrap(soll.g - t.gier); return Math.hypot(soll.x - t.x, soll.z - t.z) / 0.09 + Math.abs(dreh) / 0.4 + ((dreh > 0) === (i === 0) ? 0.25 : 0); });
        const i = not[0] > not[1] ? 0 : 1;
        if (not[i] > (Math.abs(rest) > 0.25 ? 1 : 0.55)) { tritt = i; const t = f[i]; t.t = 0; t.vx = t.x; t.vz = t.z; t.vg = t.gier; }
      }
      if (tritt >= 0) {
        const t = f[tritt]; t.t = Math.min(1, t.t + dt / SCHRITT);
        wohin(ziele[tritt], k, vorhalt);
        const s = ruck(t.t), hub = Math.sin(Math.PI * Math.min(1, t.t * 1.05)), weit = Math.min(1, Math.hypot(soll.x - t.vx, soll.z - t.vz) / 0.2 + Math.abs(wrap(soll.g - t.vg)) / 0.8);
        t.x = t.vx + (soll.x - t.vx) * s; t.z = t.vz + (soll.z - t.vz) * s; t.gier = t.vg + wrap(soll.g - t.vg) * s;
        t.y = Math.max(0, hub) * (0.02 + 0.03 * weit); t.nick = 0.3 * weit * Math.max(0, Math.sin(Math.PI * Math.min(1, t.t * 1.6)));
        if (t.t >= 1) { t.y = t.nick = 0; pause = 0.06; }
      }
      const c = Math.cos(k.gier), s = Math.sin(k.gier);
      f.forEach((t, i) => {
        const x = (t.x - k.x) / k.scale, z = (t.z - k.z) / k.scale, a = aus[i];
        a.x = x * c - z * s; a.z = x * s + z * c; a.gier = wrap(t.gier - k.gier); a.y = ziele[i].y + t.y; a.nick = ziele[i].nick + t.nick;
      });
      return tritt < 0 || f[tritt].t >= 1 ? 0 : tritt === 0 ? 1 : -1;
    },
  };
}
