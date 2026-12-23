import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { World } from '../src/world/World';
import { PlayerController } from '../src/world/player/PlayerController';
import '../src/world/props';
import { SCHRITTE } from '../src/world/props/lichtstudio';
import { studioMorgenrot as L } from '../src/world/levels/studioMorgenrot';

/** Welt mit einer Kamera, die im Raum `id` steht und auf einen Punkt des Raums schaut. */
function buehne(id: string, variant?: string): { w: World; call: (id: string, fn: string, ...a: unknown[]) => unknown; schau: (x: number, z: number, nachX: number, nachZ: number) => void; lauf: (s: number) => void } {
  const camera = new THREE.PerspectiveCamera(70, 16 / 9, 0.05, 50), scene = new THREE.Scene(), w = new World({ scene, camera, def: L, player: new PlayerController(camera) }) /* eigener Spieler: World führt die Kamera dann nicht selbst */, r = L.rooms.find((o) => o.id === id)!;
  if (variant) w.setRoomVariant(id, variant);
  w.teleportTo(id, r.w / 2, r.d / 2, 0);
  scene.updateMatrixWorld(true); // sonst macht das der Renderer
  return {
    w,
    call: (p, fn, ...a) => (w.prop(p)!.api[fn] as (...x: unknown[]) => unknown)(...a),
    schau: (x, z, nx, nz) => { const y = (r.y ?? 0) + 1.6; camera.position.set(r.x + x, y, r.z + z); camera.lookAt(r.x + nx, y, r.z + nz); camera.updateMatrixWorld(true); },
    lauf: (s) => { for (let i = 0; i < s * 20; i++) w.update(0.05); },
  };
}

/** Stellen (Raster 5 cm), an denen ein Körper mit Radius `r` Platz hat; mit `start` nur, was er von dort aus erreicht. */
function platz(w: World, id: string, r: number, start?: readonly [number, number]): Set<string> {
  const raum = L.rooms.find((o) => o.id === id)!, y = raum.y ?? 0, S = 0.05;
  const boxen = w.colliders().filter((c) => c.maxX > raum.x && c.minX < raum.x + raum.w && c.maxZ > raum.z && c.minZ < raum.z + raum.d && (c.maxY ?? 9) > y + 0.3);
  const frei = (i: number, k: number): boolean => {
    const x = raum.x + i * S, z = raum.z + k * S;
    if (i * S < r || k * S < r || i * S > raum.w - r || k * S > raum.d - r) return false;
    return !boxen.some((c) => Math.hypot(x - Math.max(c.minX, Math.min(c.maxX, x)), z - Math.max(c.minZ, Math.min(c.maxZ, z))) < r);
  };
  const da = new Set<string>();
  if (!start) { for (let i = 0; i * S < raum.w; i++) for (let k = 0; k * S < raum.d; k++) if (frei(i, k)) da.add(`${i},${k}`); return da; }
  const offen: [number, number][] = [[Math.round(start[0] / S), Math.round(start[1] / S)]];
  while (offen.length) {
    const [i, k] = offen.pop()!, key = `${i},${k}`;
    if (da.has(key) || !frei(i, k)) continue;
    da.add(key); offen.push([i + 1, k], [i - 1, k], [i, k + 1], [i, k - 1]);
  }
  return da;
}

describe('Klemmstellen', () => {
  // Der Spieler (Radius 0,28) rutscht auch durch Spalte, die etwas zu eng sind, und kommt schwer wieder heraus. Darum darf es dahinter gar keinen Platz geben.
  it.each([['lichtstudio', undefined, [1, 3.1]], ['lichtstudio', 'nachhall', [1, 3.1]], ['dunkelkammer', undefined, [2.2, 2.2]]] as const)('%s (%s) hat keine Tasche hinter einem engen Spalt', (id, variant, start) => {
    const { w } = buehne(id, variant), eng = platz(w, id, 0.27), weit = platz(w, id, 0.31, start);
    expect(weit.size).toBeGreaterThan(500);
    const tasche = [...eng].filter((k) => { const [i, j] = k.split(',').map(Number); for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) if (weit.has(`${i + a},${j + b}`)) return false; return true; });
    expect(tasche.map((k) => k.split(',').map((n) => (+n * 0.05).toFixed(2)).join(' '))).toEqual([]);
    w.dispose();
  });
});

describe('Lichtstudio', () => {
  it('die Wand leuchtet nach dem Blitz nach und klingt im Dunkeln ab', () => {
    const { w, call, lauf } = buehne('lichtstudio');
    w.setRoomLights('lichtstudio', false); lauf(60);
    const vorher = call('studio_wand', 'getLeuchten') as number;
    call('studio_wand', 'blitz', null); lauf(1);
    const hell = call('studio_wand', 'getLeuchten') as number;
    expect(hell).toBeGreaterThan(vorher * 2);
    lauf(90);
    expect(call('studio_wand', 'getLeuchten') as number).toBeLessThan(hell * 0.6);
    w.dispose();
  });

  it('der Schatten vom Nachmittag rückt nur nach, wenn man wegsieht, und fehlt am Ende', () => {
    const { w, call, schau, lauf } = buehne('lichtstudio', 'nachhall');
    schau(2, 3.1, 6.9, 3.1); lauf(6);
    expect(call('studio_wand', 'schritt')).toBe(0);
    for (let i = 1; i <= SCHRITTE.length; i++) {
      schau(2, 3.1, 0, 3.1); lauf(2); expect(call('studio_wand', 'schritt')).toBe(i);
      schau(2, 3.1, 6.9, 3.1); lauf(2);
    }
    schau(2, 3.1, 0, 3.1); lauf(4);
    expect(call('studio_wand', 'schritt')).toBe(SCHRITTE.length);
    w.dispose();
  });

  it('vom Hocker aus ist der Weg zur Kamera und zur Tür frei', () => {
    const { w } = buehne('lichtstudio'), r = L.rooms.find((o) => o.id === 'lichtstudio')!;
    const frei = (x: number, z: number): boolean => !w.colliders().some((c) => c.owner?.startsWith('studio_') && c.owner !== 'studio_hocker' && r.x + x > c.minX - 0.28 && r.x + x < c.maxX + 0.28 && r.z + z > c.minZ - 0.28 && r.z + z < c.maxZ + 0.28);
    for (let x = 0.5; x < 2.6; x += 0.1) expect(frei(x, 3.1), `x ${x}`).toBe(true);
    for (let x = 4.2; x < 5.6; x += 0.1) expect(frei(x, 3.1), `x ${x}`).toBe(true);
    w.dispose();
  });
});

describe('Dunkelkammer', () => {
  it('das Bild im Bad entwickelt sich von selbst', () => {
    const { w, call, lauf } = buehne('dunkelkammer');
    const a = call('dunkel_abzug', 'stand') as number; lauf(10);
    expect(call('dunkel_abzug', 'stand') as number).toBeGreaterThan(a);
    call('dunkel_abzug', 'fertig'); expect(call('dunkel_abzug', 'stand') as number).toBeGreaterThanOrEqual(0.8);
    w.dispose();
  });

  it('die Figur verschwindet erst, wenn niemand hinsieht', () => {
    const { w, call, schau, lauf } = buehne('dunkelkammer'), p = w.prop('dunkel_abzug')!.group.getWorldPosition(new THREE.Vector3()), r = L.rooms.find((o) => o.id === 'dunkelkammer')!;
    const x = p.x - r.x, z = p.z - r.z, mx = r.w / 2, mz = r.d / 2;
    schau(mx, mz, x, z); lauf(1); call('dunkel_abzug', 'leer', true); lauf(3);
    expect(call('dunkel_abzug', 'istLeer')).toBe(false);
    schau(mx, mz, 2 * mx - x, 2 * mz - z); lauf(1);
    expect(call('dunkel_abzug', 'istLeer')).toBe(true);
    w.dispose();
  });

  it('ab dem Telefonat ist der Abzug schon leer', () => {
    const { w, call, lauf } = buehne('dunkelkammer', 'leer'); lauf(0.5);
    expect(call('dunkel_abzug', 'istLeer')).toBe(true);
    w.dispose();
  });
});
