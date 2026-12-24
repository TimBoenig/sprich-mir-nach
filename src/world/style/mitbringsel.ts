import { BoxGeometry, CylinderGeometry, Group, Mesh, TorusGeometry, type Material } from 'three';
import type { Mitbringsel } from './stehen';

/**
 * Was wartende Gäste in der linken Hand halten (docs/figuren.md, Stehen). Hängt am Handgelenk.
 * Im Raum der linken Hand zeigen die Finger nach -Y, die Handfläche nach +X und der Daumen nach +Z.
 */
export function createMitbringsel(art: Mitbringsel, stoff: (farbe: string) => Material): Group {
  const g = new Group(), teil = (geo: ConstructorParameters<typeof Mesh>[0], farbe: string): Mesh => { const m = new Mesh(geo, stoff(farbe)); m.castShadow = true; g.add(m); return m; };
  g.name = art;
  if (art === 'becher') {
    // Tasse aus dem Haus: orange, mit Henkel und einem Rest Kaffee
    g.position.set(0.052, -0.088, 0.012);
    teil(new CylinderGeometry(0.037, 0.031, 0.082, 18, 1).rotateX(Math.PI / 2), 'orange');
    teil(new CylinderGeometry(0.0325, 0.0325, 0.002, 18).rotateX(Math.PI / 2), 'brown').position.z = 0.0412;
    teil(new TorusGeometry(0.021, 0.0055, 7, 14, Math.PI).rotateX(Math.PI / 2), 'orange').position.y = -0.035;
    g.children[2].rotation.z = Math.PI;
  } else {
    // Programmheft, offen: Umschlag außen, zwei helle Seiten innen
    g.position.set(0.026, -0.155, 0.062); g.rotation.x = 0.66;
    for (const s of [-1, 1]) {
      const h = new Group(); h.rotation.z = s * 0.16; g.add(h);
      const deckel = new Mesh(new BoxGeometry(0.003, 0.118, 0.17), stoff('orange')), seite = new Mesh(new BoxGeometry(0.004, 0.112, 0.162), stoff('cream')), bild = new Mesh(new BoxGeometry(0.001, 0.08, s < 0 ? 0.07 : 0.1), stoff(s < 0 ? 'petrol' : 'sun'));
      for (const m of [deckel, seite, bild]) { m.position.y = s * 0.059; m.castShadow = true; h.add(m); }
      seite.position.x = 0.0035; bild.position.set(0.006, s * 0.059, s < 0 ? 0.03 : -0.015);
    }
  }
  return g;
}
