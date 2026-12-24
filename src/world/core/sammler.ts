/**
 * Fasst stehende Dinge eines Raums zu wenigen großen Meshes zusammen. Jeder Zeichenaufruf kostet Rechenzeit, und die ist auf fast allen
 * PCs der Engpass, nicht die Grafikkarte.
 *
 * Die Originale bleiben unverändert im Raum (Greifen, Erschrecken, Umbauen geht wie immer), sie liegen nur auf einer Ebene, die keine
 * Kamera zeichnet. Vor jedem Bild wird verglichen: Hat sich eines bewegt, ist es weg, versteckt oder trägt es ein anderes Material,
 * steigt es im selben Bild aus und wird wieder einzeln gezeichnet. Niemand muss dem Sammler etwas melden.
 *
 * Schatten kennen keine Farben: Dafür reicht je Zelle ein einziger Körper aus allem, was steht. Er heißt `koerper` und wird im normalen
 * Bild übersprungen (World.hookScene). Wer darin steckt, hat `castShadow` aus und `userData.imSchatten` an.
 */
import * as THREE from 'three';
import { EBENE_GESAMMELT } from '@core/layers';
import { mergeGeometrien, shadowOnly } from '../build/shapes';

/** Größere Teile lohnen nicht: Sie sparen einen Aufruf, kosten aber den Speicher doppelt. */
const MAX_ECKEN = 2500;
/** Im Schatten zählt jeder Aufruf doppelt (Sonne und Taschenlampe), deshalb dürfen die Teile dort größer sein. */
const MAX_ECKEN_SCHATTEN = 12000;
/** Höchstens so viele Ecken je Schritt, sonst ruckelt das Zusammenfassen selbst. */
const MAX_SCHRITT = 16000;
/** Kantenlänge der Zellen in Metern. Ein großer Saal soll nicht ganz gezeichnet werden, wenn nur eine Ecke im Bild ist. */
const ZELLE = 12;

type Lage = THREE.Object3D & { __lage?: { version: number } };
/** Gruppe über einem Teil: Wird sie versteckt oder ausgehängt, steigt alles darunter aus. */
interface Stufe { o: THREE.Object3D; parent: THREE.Object3D | null; ueber: Stufe | null; gut: boolean }
/** Stück eines Sammelmeshes, das zu einem Original gehört. */
interface Anteil { sammel: Sammel; von: number; zahl: number }
interface Teil {
  mesh: THREE.Mesh; stufe: Stufe; parent: THREE.Object3D | null; material: THREE.Material; geometry: THREE.BufferGeometry;
  /** Lage beim Einsammeln und der Zähler dazu (core/matrices.ts). */
  matrix: THREE.Matrix4; lage: number;
  punkte: THREE.BufferAttribute; form: number;
  schatten: boolean; empfaengt: boolean; reihe: number;
  /** Im gezeichneten Sammelmesh, im Schattenkörper oder in beiden. */
  bild: Anteil | null; koerper: Anteil | null;
}
interface Sammel { mesh: THREE.Mesh; uebrig: number }

const lageVon = (o: THREE.Object3D): number => (o as Lage).__lage?.version ?? -1;
const gleich = (a: THREE.Matrix4, b: THREE.Matrix4): boolean => { for (let i = 0; i < 16; i++) if (Math.abs(a.elements[i] - b.elements[i]) > 1e-6) return false; return true; };

/** Materialien, deren Aussehen nicht davon abhängt, wo der Ursprung des Meshes liegt. */
function geeignet(m: THREE.Material): boolean {
  if (m.transparent || !m.visible) return false;
  if (m.defines && 'SB_PATTERN_OBJECT' in m.defines) return false;
  if ((m as THREE.MeshBasicMaterial).isMeshBasicMaterial) return m.onBeforeCompile === THREE.Material.prototype.onBeforeCompile;
  return !!(m as THREE.MeshStandardMaterial).isMeshStandardMaterial && /^band79:\d:\d$/.test(m.customProgramCacheKey());
}

/** Ein gewöhnliches Mesh, das sich zusammenfassen lässt. */
function steht(m: THREE.Mesh): boolean {
  if (!m.isMesh || (m as unknown as THREE.SkinnedMesh).isSkinnedMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh || Array.isArray(m.material) || m.layers.mask !== 1 || !m.frustumCulled || m.name === 'sammel') return false;
  const g = m.geometry, p = g.attributes.position;
  return !!p && p.count <= MAX_ECKEN_SCHATTEN && !g.morphAttributes.position && g.drawRange.start === 0 && g.drawRange.count === Infinity && m.matrixWorld.determinant() > 0;
}

function wirft(m: THREE.Mesh): boolean {
  const s = m.material as THREE.MeshStandardMaterial;
  return m.castShadow && !m.customDepthMaterial && s.visible && s.side === THREE.FrontSide && s.shadowSide === null && !(s.alphaTest > 0) && !s.alphaMap;
}

function zeichenbar(m: THREE.Mesh): boolean {
  if (m.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender || m.onAfterRender !== THREE.Object3D.prototype.onAfterRender) return false;
  const a = m.geometry.attributes;
  return !!a.normal && !!a.uv && Object.keys(a).length === 3 && a.position.count <= MAX_ECKEN && m.material !== shadowOnly && geeignet(m.material as THREE.Material);
}

const NICHTS = (): void => { /* Strahlen treffen die Originale */ };

export class Sammler {
  private readonly teile: Teil[] = [];
  private readonly nachMesh = new Map<THREE.Mesh, Teil>();
  private readonly stufen: Stufe[] = [];
  /** Schattenkörper, im normalen Bild auszublenden. */
  readonly koerper: THREE.Mesh[] = [];

  /** `x0`, `z0`: Ecke des Raums, von dort zählen die Zellen. */
  constructor(private readonly raum: THREE.Object3D, private readonly x0 = 0, private readonly z0 = 0) {}

  /** Baut erst den Schattenkörper, dann die Sammelmeshes, eines je Schritt. Ein Schritt dauert höchstens wenige Millisekunden. */
  *bauen(): Generator<void, void, void> {
    const { raum } = this, alle: { mesh: THREE.Mesh; stufe: Stufe; zelle: string }[] = [], mitte = new THREE.Vector3();
    raum.updateWorldMatrix(true, true); // Räume hinter Türen führen ihre Lagen sonst nur selten nach
    const gehen = (o: THREE.Object3D, stufe: Stufe): void => {
      for (const k of o.children) {
        if (!k.visible) continue;
        const m = k as THREE.Mesh;
        if (steht(m)) {
          if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
          mitte.copy(m.geometry.boundingSphere!.center).applyMatrix4(m.matrixWorld);
          alle.push({ mesh: m, stufe, zelle: `${Math.floor((mitte.x - this.x0) / ZELLE)},${Math.floor((mitte.z - this.z0) / ZELLE)}` });
        }
        if (k.children.length) { const s: Stufe = { o: k, parent: k.parent, ueber: stufe, gut: true }; this.stufen.push(s); gehen(k, s); }
      }
    };
    gehen(raum, { o: raum, parent: raum.parent, ueber: null, gut: true });
    yield;
    for (const [art, passt, schluessel] of [
      ['schatten', wirft, () => ''],
      ['bild', zeichenbar, (m: THREE.Mesh) => [(m.material as THREE.Material).uuid, m.castShadow, m.receiveShadow, m.renderOrder].join()],
    ] as const) {
      const gruppen = new Map<string, typeof alle>();
      for (const e of alle) if (passt(e.mesh)) { const key = `${e.zelle}|${schluessel(e.mesh)}`, l = gruppen.get(key); if (l) l.push(e); else gruppen.set(key, [e]); }
      for (const l of gruppen.values()) {
        for (let i = 0; i < l.length;) {
          const da: typeof alle = [];
          // Zwischen zwei Schritten kann sich etwas geändert haben, also hier noch einmal ansehen
          for (let ecken = 0; i < l.length && ecken < MAX_SCHRITT; i++) {
            const { mesh, stufe } = l[i];
            if (mesh.visible && mesh.parent && stufe.gut && steht(mesh) && passt(mesh)) { da.push(l[i]); ecken += mesh.geometry.attributes.position.count; }
          }
          if (da.length > 1) { this.zusammen(da, art === 'schatten'); yield; }
        }
      }
    }
  }

  private zusammen(l: { mesh: THREE.Mesh; stufe: Stufe }[], schatten: boolean): void {
    const erstes = l[0].mesh, inv = new THREE.Matrix4().copy(this.raum.matrixWorld).invert();
    const geo = mergeGeometrien(l.map(({ mesh }) => ({ geo: mesh.geometry, matrix: new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld) })), schatten);
    if (schatten) { // Normalen und UV liest der Schatten nicht. Die leeren Normalen bleiben, damit es derselbe Shader ist
      geo.deleteAttribute('uv');
      geo.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(geo.attributes.position.count * 4), 4, true));
    }
    const mesh = new THREE.Mesh(geo, schatten ? shadowOnly : erstes.material), sammel: Sammel = { mesh, uebrig: l.length };
    mesh.name = 'sammel';
    mesh.castShadow = schatten || erstes.castShadow; mesh.receiveShadow = !schatten && erstes.receiveShadow; mesh.renderOrder = schatten ? 0 : erstes.renderOrder;
    mesh.userData.ownGeometry = true;
    mesh.raycast = NICHTS;
    let von = 0;
    for (const { mesh: m, stufe } of l) {
      const zahl = m.geometry.index?.count ?? m.geometry.attributes.position.count, anteil: Anteil = { sammel, von, zahl };
      von += zahl;
      if (schatten) { m.castShadow = false; m.userData.imSchatten = true; }
      if (!schatten || m.material === shadowOnly) m.layers.set(EBENE_GESAMMELT);
      const da = this.nachMesh.get(m);
      if (da) { da.bild = anteil; continue; } // steckt schon im Schattenkörper
      const punkte = m.geometry.attributes.position as THREE.BufferAttribute;
      const t: Teil = { mesh: m, stufe, parent: m.parent, material: m.material as THREE.Material, geometry: m.geometry, matrix: m.matrixWorld.clone(), lage: lageVon(m), punkte, form: punkte.version, schatten: m.castShadow, empfaengt: m.receiveShadow, reihe: m.renderOrder, bild: schatten ? null : anteil, koerper: schatten ? anteil : null };
      this.teile.push(t); this.nachMesh.set(m, t);
    }
    this.raum.add(mesh);
    if (schatten) this.koerper.push(mesh);
    mesh.updateMatrixWorld();
  }

  /**
   * Vor jedem Bild, nachdem die Lagen gerechnet sind: Was nicht mehr so dasteht wie beim Einsammeln, steigt aus.
   * `kurzWeg`: nur für dieses Bild ausgeblendet (World.cullRooms), das zählt nicht.
   */
  pruefen(kurzWeg: readonly THREE.Object3D[]): void {
    for (const s of this.stufen) s.gut = s.gut && (s.o.visible || kurzWeg.includes(s.o)) && s.o.parent === s.parent && (!s.ueber || s.ueber.gut);
    const t = this.teile;
    for (let i = t.length - 1; i >= 0; i--) {
      const e = t[i], m = e.mesh;
      if (e.stufe.gut && m.visible && m.parent === e.parent && m.material === e.material && m.geometry === e.geometry && m.castShadow === e.schatten && m.receiveShadow === e.empfaengt && m.renderOrder === e.reihe && e.punkte.version === e.form) {
        const lage = lageVon(m);
        if (lage === e.lage && lage >= 0) continue;
        if (gleich(m.matrixWorld, e.matrix)) { e.lage = lage; continue; }
      }
      this.raus(e);
      t[i] = t[t.length - 1]; t.pop();
    }
  }

  private raus(e: Teil): void {
    this.nachMesh.delete(e.mesh);
    e.mesh.layers.set(0);
    if (e.koerper) {
      if (e.mesh.castShadow === e.schatten) e.mesh.castShadow = true; // sonst hat es gerade jemand anders gesetzt
      e.mesh.userData.imSchatten = false;
      if (this.leeren(e.koerper)) this.koerper.splice(this.koerper.indexOf(e.koerper.sammel.mesh), 1);
    }
    if (e.bild) this.leeren(e.bild);
  }

  /** Alle Ecken auf einen Punkt: Diese Dreiecke zeichnet die Grafikkarte nicht mehr. True, wenn das Sammelmesh damit leer ist. */
  private leeren({ sammel, von, zahl }: Anteil): boolean {
    const index = sammel.mesh.geometry.index!;
    (index.array as Uint16Array).fill(0, von, von + zahl);
    index.addUpdateRange(von, zahl);
    index.needsUpdate = true;
    if (--sammel.uebrig > 0) return false;
    sammel.mesh.removeFromParent(); sammel.mesh.geometry.dispose();
    return true;
  }

  /** Wie viele Teile gerade vertreten werden (Tests, Messung). */
  get zahl(): number { return this.teile.length; }
}
