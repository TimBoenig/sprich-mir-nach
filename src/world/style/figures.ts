import { CapsuleGeometry, Group, Mesh, SphereGeometry, TorusGeometry, type BufferGeometry, type Material } from 'three';
import type { StyleMaterials } from './materials';

export interface RohlingOptions {
  /** Körpergröße in Metern, Standard 1.95. Rohlinge sind immer etwas zu groß. */
  height?: number;
  /** Zu breites, dünnes Lächeln im sonst leeren Gesicht. */
  smile?: boolean;
  /** Kopf zur Seite geneigt, in Bogenmaß. Schon 0.2 wirkt falsch. */
  headTilt?: number;
  /** Ohne Kleidung: ganz bleich, wie frisch aus der Form. */
  bare?: boolean;
}

/**
 * Ein Rohling: unfertige Figur früherer Spender. Dunkle Kleidung, bleicher Kopf ohne Gesicht,
 * Arme etwas zu lang. Auf Band und aus der Ferne liest man ihn als Menschen, und genau das ist falsch.
 * Die Gruppe steht mit den Füßen im Ursprung und schaut nach +Z.
 * `userData.head` ist die Kopf-Gruppe (zum Nachdrehen), `userData.face` der Punkt für ein Webcam-Gesicht.
 */
export function createRohling(materials: StyleMaterials, options: RohlingOptions = {}): Group {
  const skin = materials.get('rohling');
  const cloth = options.bare ? skin : materials.get('cloth');
  const root = new Group();
  root.name = 'rohling';
  const part = (geo: BufferGeometry, mat: Material, x: number, y: number, z = 0, parent: Group = root): Mesh => {
    const m = new Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  part(new CapsuleGeometry(0.085, 0.72, 4, 12), cloth, -0.1, 0.45);
  part(new CapsuleGeometry(0.085, 0.72, 4, 12), cloth, 0.1, 0.45);
  part(new CapsuleGeometry(0.2, 0.42, 6, 16), cloth, 0, 1.2).scale.set(1, 1, 0.6);
  part(new CapsuleGeometry(0.055, 0.84, 4, 12), cloth, -0.27, 0.99).rotation.z = -0.06;
  part(new CapsuleGeometry(0.055, 0.84, 4, 12), cloth, 0.27, 0.99).rotation.z = 0.06;
  part(new CapsuleGeometry(0.04, 0.07, 4, 10), skin, -0.305, 0.5);
  part(new CapsuleGeometry(0.04, 0.07, 4, 10), skin, 0.305, 0.5);
  part(new CapsuleGeometry(0.048, 0.1, 4, 10), skin, 0, 1.59);

  const head = new Group();
  head.position.set(0, 1.66, 0.01);
  head.rotation.z = options.headTilt ?? 0;
  root.add(head);
  part(new SphereGeometry(0.105, 24, 16), skin, 0, 0.11, 0, head).scale.set(0.9, 1.22, 1);
  const face = new Group();
  face.position.set(0, 0.11, 0.106);
  head.add(face);
  if (options.smile) {
    const dark = materials.make({ color: 'black', grime: 0 });
    const smile = part(new TorusGeometry(0.075, 0.005, 6, 28, Math.PI * 0.86), dark, 0, 0.085, 0.07, head);
    smile.rotation.z = Math.PI + (Math.PI * 0.14) / 2;
    smile.rotation.x = -0.25;
    smile.castShadow = false;
  }
  root.userData.head = head;
  root.userData.face = face;
  root.scale.setScalar((options.height ?? 1.95) / 1.87);
  return root;
}
