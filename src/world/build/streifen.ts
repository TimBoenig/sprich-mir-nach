import * as THREE from 'three';

/** Bänder als ein einziges Netz: flache, verdrehte Streifen entlang von Kurven. */
export class Streifen {
  private readonly pos: number[] = [];
  private readonly idx: number[] = [];
  band(kurve: THREE.Curve<THREE.Vector3>, stuecke: number, breite: number, dreh: number, drall: number): void {
    const p = new THREE.Vector3(), t = new THREE.Vector3(), q = new THREE.Vector3(), r = new THREE.Vector3(), start = this.pos.length / 3;
    for (let i = 0; i <= stuecke; i++) {
      const u = i / stuecke;
      kurve.getPoint(u, p); kurve.getTangent(u, t);
      q.set(0, 1, 0); if (Math.abs(t.y) > 0.9) q.set(1, 0, 0);
      q.cross(t).normalize(); r.crossVectors(t, q);
      const a = dreh + drall * u, c = Math.cos(a) * breite * 0.5, s = Math.sin(a) * breite * 0.5;
      this.pos.push(p.x + q.x * c + r.x * s, p.y + q.y * c + r.y * s, p.z + q.z * c + r.z * s, p.x - q.x * c - r.x * s, p.y - q.y * c - r.y * s, p.z - q.z * c - r.z * s);
      if (i) { const k = start + i * 2; this.idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
    }
  }
  netz(mat: THREE.Material): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((this.pos.length / 3) * 2), 2));
    g.setIndex(this.idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.userData.ownGeometry = true;
    return m;
  }
}
