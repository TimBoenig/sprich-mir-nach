import { Vector3, type Material, type Object3D } from 'three';
import { ball, capsule, put } from '../build/shapes';
import type { Figur } from './figur';

/** Tränen: ein Tropfen je Auge, der sich sammelt, über die wirkliche Wange läuft, stockt und eine nasse Spur zieht. */
export interface Traenen { start(): void; weg(): void; update(dt: number): void }

export function createTraenen(kopf: Object3D, figur: Figur, nass: Material): Traenen {
  const hoch = new Vector3(0, 1, 0), v = new Vector3();
  const liste = [-1, 1].map((s) => {
    const tropfen = put(kopf, ball(0.0034, nass, 8)), spur = put(kopf, capsule(0.0013, 0.01, nass));
    tropfen.visible = spur.visible = false;
    return { s, tropfen, spur, t: -1, verz: 0, weg: null as Vector3[] | null, form: figur.form };
  });
  /** Weg der Träne: vom Lid über die Wange, auf der wirklichen Gesichtsfläche. */
  const wegFinden = (s: number): Vector3[] | null => {
    const form = figur.form;
    if (!form) return null;
    const p = form.nah.getAttribute('position'), [von, anzahl] = form.kopf.parts.kopf ?? [0, p.count], k = form.kopf.joints[3], eye = form.kopf.eye, out: Vector3[] = [];
    for (let i = 0; i <= 6; i++) {
      const x = s * (0.030 + 0.0012 * i), y = eye - 0.013 - i * 0.0075;
      let best = -Infinity;
      for (let n = von; n < von + anzahl; n++) if (Math.abs(p.getX(n) - x) < 0.006 && Math.abs(p.getY(n) - y) < 0.006 && p.getZ(n) > best) best = p.getZ(n);
      if (best > -Infinity) out.push(new Vector3(x - k[0], y - k[1], best - k[2] + 0.0005));
    }
    return out.length > 2 ? out : null;
  };
  return {
    start() { for (const t of liste) { t.t = 0; t.verz = t.s > 0 ? 1.4 : 0; } },
    weg() { for (const t of liste) { t.t = -1; t.tropfen.visible = t.spur.visible = false; } },
    update(dt) {
      for (const t of liste) {
        if (t.t < 0) continue;
        if (t.form !== figur.form) { t.form = figur.form; t.weg = null; }
        t.weg ??= wegFinden(t.s);
        if (!t.weg) continue;
        t.t += dt;
        // Erst sammelt sie sich, dann läuft sie, stockt und läuft weiter
        const u = Math.max(0, t.t - 0.9 - t.verz) / 3.4, k = Math.min(1, u < 0.4 ? u * 0.75 : u < 0.6 ? 0.3 + (u - 0.4) * 0.15 : 0.33 + (u - 0.6) * 1.675), n = (t.weg.length - 1) * k, i = Math.min(t.weg.length - 2, Math.floor(n));
        t.tropfen.visible = k < 1 && t.t > t.verz; t.spur.visible = k > 0.03;
        t.tropfen.position.lerpVectors(t.weg[i], t.weg[i + 1], n - i);
        t.tropfen.scale.setScalar(Math.min(1, Math.max(0.01, t.t - t.verz) / 0.8)).multiply(v.set(0.8, 1.25, 0.6));
        const a = t.weg[0], len = a.distanceTo(t.tropfen.position);
        t.spur.position.copy(a).lerp(t.tropfen.position, 0.5);
        t.spur.quaternion.setFromUnitVectors(hoch, v.copy(t.tropfen.position).sub(a).normalize());
        t.spur.scale.set(0.8, Math.max(0.1, len / 0.0126), 0.5);
      }
    },
  };
}
