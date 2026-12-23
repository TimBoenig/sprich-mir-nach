/**
 * Lagematrizen nur rechnen, wenn sich etwas bewegt hat.
 *
 * three.js setzt in jedem Bild jede Matrix der Szene neu zusammen, auch die von stehenden Möbeln in Räumen, die niemand sieht.
 * Bei rund 12.000 Objekten war das ein Drittel der ganzen Rechenzeit eines Bildes. Hier merkt sich jedes Objekt, aus welcher
 * Position, Drehung und Größe seine Matrix entstand und welchen Stand der Eltern sie kennt; nur bei einer Abweichung wird gerechnet.
 * Das Ergebnis ist dasselbe. `tests/matrices.test.ts` vergleicht beide Wege.
 */
import { Object3D } from 'three';

interface Memo {
  px: number; py: number; pz: number;
  qx: number; qy: number; qz: number; qw: number;
  sx: number; sy: number; sz: number;
  /** Zählt mit, sooft sich matrixWorld geändert hat. */
  version: number;
  parent: Object3D | null;
  parentVersion: number;
}
type Node = Object3D & { __lage?: Memo; pivot?: unknown };

function memo(o: Node): Memo {
  // NaN ist nie gleich, also wird beim ersten Mal sicher gerechnet.
  return (o.__lage ??= { px: NaN, py: 0, pz: 0, qx: 0, qy: 0, qz: 0, qw: 0, sx: 0, sy: 0, sz: 0, version: 0, parent: null, parentVersion: -1 });
}

/** Eigene Matrix und Weltmatrix eines Objekts nachführen. Sagt, ob sich die Weltmatrix geändert hat. */
function refresh(o: Node, force: boolean): boolean {
  const m = memo(o);
  if (o.matrixAutoUpdate) {
    const p = o.position, q = o.quaternion, s = o.scale;
    if (m.px !== p.x || m.py !== p.y || m.pz !== p.z || m.qx !== q.x || m.qy !== q.y || m.qz !== q.z || m.qw !== q.w
      || m.sx !== s.x || m.sy !== s.y || m.sz !== s.z || o.pivot) {
      m.px = p.x; m.py = p.y; m.pz = p.z; m.qx = q.x; m.qy = q.y; m.qz = q.z; m.qw = q.w; m.sx = s.x; m.sy = s.y; m.sz = s.z;
      o.updateMatrix(); // setzt matrixWorldNeedsUpdate
    }
  } else m.px = NaN; // von Hand gesetzte Matrix: beim Zurückschalten neu zusammensetzen
  const parent = o.parent as Node | null, pv = parent ? parent.__lage?.version ?? 0 : 0;
  if (!force && !o.matrixWorldNeedsUpdate && m.parent === parent && m.parentVersion === pv) return false;
  if (o.matrixWorldAutoUpdate) {
    if (parent) o.matrixWorld.multiplyMatrices(parent.matrixWorld, o.matrix);
    else o.matrixWorld.copy(o.matrix);
  }
  m.parent = parent;
  m.parentVersion = pv;
  m.version++;
  o.matrixWorldNeedsUpdate = false;
  return true;
}

let installed = false;

/** Einmal beim Start. Klassen, die `updateMatrixWorld` erweitern (Kamera, Figuren), rufen weiter hierher durch. */
export function installMatrixMemo(): void {
  if (installed) return;
  installed = true;
  Object3D.prototype.updateMatrixWorld = function (this: Object3D, force?: boolean): void {
    if ((this as Asleep).schlaeft && !force) return;
    const changed = refresh(this, !!force), children = this.children;
    for (let i = 0; i < children.length; i++) children[i].updateMatrixWorld(changed);
  };
  Object3D.prototype.updateWorldMatrix = function (this: Object3D, parents: boolean, children: boolean, force = false): void {
    if (parents && this.parent) this.parent.updateWorldMatrix(true, false);
    const changed = refresh(this, force);
    if (children) for (let i = 0; i < this.children.length; i++) (this.children[i] as Object3D).updateWorldMatrix(false, true, changed);
  };
}

type Asleep = Object3D & { schlaeft?: boolean };
/** Teilbaum aus dem Rundgang je Bild nehmen (Räume hinter geschlossenen Türen). `updateMatrixWorld(true)` und `updateWorldMatrix` gelten weiter. */
export function setAsleep(o: Object3D, asleep: boolean): void { (o as Asleep).schlaeft = asleep; }
