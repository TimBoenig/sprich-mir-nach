import * as THREE from 'three';

/**
 * Die Taschenlampe, wie man sie selbst in der Hand sieht: Petrol-Rohr mit Griffrillen, Stahlkopf, oranger Schieber.
 * Reine Ansicht, das Licht macht `createFlashlight` (style/lights.ts). Sie steht im Rücken ihres eigenen Kegels, darum
 * trägt sie ihr Licht als gemalte Kugelspiegelung (Matcap) und braucht keine Lampe der Szene.
 * Nur auf Ebene 1: Spiegel, Bildschirme und die Sofortbildkamera sehen sie nicht.
 */
export interface Handlampe {
  /** `an`: Licht brennt. `weg`: Hand ist gerade nicht im Bild (Filmsequenz, Bildschirm, Gegenstand in der Hand). */
  update(dt: number, an: boolean, weg: boolean): void;
  dispose(): void;
}

const EBENE = 1;
/** Kopf und Ende des Rohrs im Kameraraum, vor dem Verkleinern. Nah an der Kamera und klein, damit nichts in Wände ragt. */
const KOPF = new THREE.Vector3(0.285, -0.215, -0.5), MASS = 0.5;

function matcap(dunkel: string, ton: string, hell: string, glanz: number): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = dunkel; g.fillRect(0, 0, 128, 128);
  // Licht kommt vom beleuchteten Raum vor der Lampe: oben links, dazu ein schmaler kalter Rand rechts
  const a = g.createRadialGradient(44, 34, 2, 52, 48, 66); a.addColorStop(0, hell); a.addColorStop(0.35, ton); a.addColorStop(1, dunkel); g.fillStyle = a; g.fillRect(0, 0, 128, 128);
  const k = g.createRadialGradient(64, 64, 52, 64, 64, 64); k.addColorStop(0, 'rgba(150,190,180,0)'); k.addColorStop(0.7, 'rgba(150,190,180,0.22)'); k.addColorStop(1, 'rgba(150,190,180,0)'); g.fillStyle = k; g.fillRect(64, 0, 64, 128);
  if (glanz) { const s = g.createRadialGradient(42, 30, 0, 42, 30, 12); s.addColorStop(0, `rgba(255,240,205,${glanz})`); s.addColorStop(1, 'rgba(255,240,205,0)'); g.fillStyle = s; g.fillRect(0, 0, 128, 128); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createHandlampe(camera: THREE.Camera, ziel: THREE.Object3D | null): Handlampe {
  if (typeof document === 'undefined' || !document.createElement('canvas').getContext('2d')) return { update() {}, dispose() {} };
  const maps: THREE.Texture[] = [], mats: THREE.MeshMatcapMaterial[] = [], geos: THREE.BufferGeometry[] = [];
  const stoff = (d: string, t: string, h: string, gl: number): THREE.MeshMatcapMaterial => { const map = matcap(d, t, h, gl); const m = new THREE.MeshMatcapMaterial({ matcap: map, fog: false }); maps.push(map); mats.push(m); return m; };
  const lack = stoff('#07191b', '#1b4b4d', '#3f7f7b', 0.3), stahl = stoff('#17150f', '#5f5b4e', '#aaa48e', 0.7), gummi = stoff('#060505', '#1d1a18', '#4a443c', 0.12), orange = stoff('#2c0f04', '#a8481a', '#e08a46', 0.3);

  const halter = new THREE.Group(), lampe = new THREE.Group(); halter.name = 'handlampe'; halter.add(lampe); halter.scale.setScalar(MASS);
  const setze = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh => { geos.push(geo); const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); lampe.add(o); return o; };
  /** Drehkörper entlang der Lampe: Profil aus [Halbmesser, z], vorn ist -Z. */
  const dreh = (profil: [number, number][], m: THREE.Material): void => { const g = new THREE.LatheGeometry(profil.map(([r, z]) => new THREE.Vector2(r, z)), 28); g.rotateX(Math.PI / 2); setze(g, m); };
  // Profile laufen von vorn nach hinten, dann zeigen die Flächen nach außen
  dreh([[0.044, -0.012], [0.05, -0.006], [0.052, 0.004], [0.052, 0.022], [0.048, 0.03]], stahl);
  dreh([[0.048, 0.03], [0.047, 0.048], [0.034, 0.082], [0.031, 0.09]], lack);
  dreh([[0.034, 0.088], [0.0345, 0.092], [0.0345, 0.1], [0.031, 0.104]], stahl);
  dreh([[0.0295, 0.1], [0.0295, 0.36]], lack);
  const rillen: [number, number][] = []; for (let i = 0; i <= 13; i++) { const z = 0.17 + i * 0.012; rillen.push([0.0302, z], [0.0325, z + 0.003], [0.0325, z + 0.007], [0.0302, z + 0.01]); } dreh(rillen, gummi);
  dreh([[0.031, 0.34], [0.0335, 0.345], [0.0335, 0.372], [0.028, 0.38], [0, 0.382]], stahl);
  // Schalter oben: Wanne und Schieber, vorn heißt an
  const box = (w: number, h: number, d: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d);
  setze(box(0.022, 0.008, 0.05), gummi, 0, 0.031, 0.132); const schieber = setze(box(0.014, 0.012, 0.018), orange, 0, 0.0365, 0.12);
  for (let i = -1; i <= 1; i++) { const r = new THREE.Mesh(geos[geos.length - 1], gummi); r.scale.set(0.9, 0.2, 0.1); r.position.set(0, 0.0062, i * 0.005); schieber.add(r); }
  // Prägeband mit der Inventarnummer
  const c = document.createElement('canvas'); c.width = 128; c.height = 32; const g = c.getContext('2d')!; g.fillStyle = '#6d2414'; g.fillRect(0, 0, 128, 32); g.fillStyle = '#d8c9a0'; g.font = '700 22px Helvetica, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('0417', 64, 17);
  const bt = new THREE.CanvasTexture(c); bt.colorSpace = THREE.SRGBColorSpace; const bm = new THREE.MeshBasicMaterial({ map: bt, fog: false }); const band = setze(new THREE.PlaneGeometry(0.044, 0.011), bm, -0.0185, 0.0236, 0.132); band.rotation.order = 'YXZ'; band.rotation.set(-0.9, -Math.PI / 2, 0);

  halter.traverse((o) => { o.layers.set(EBENE); o.castShadow = o.receiveShadow = false; o.frustumCulled = false; });
  camera.layers.enable(EBENE); camera.add(halter); halter.visible = false;

  const blick = new THREE.Vector3(), ort = new THREE.Vector3(), alt = new THREE.Vector3(), hoch = new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  let hub = 0, hell = 0, gang = 0, tempo = 0, zeit = 0;
  return {
    update(dt, an, weg) {
      hub = THREE.MathUtils.damp(hub, an && !weg ? 1 : 0, an ? 11 : 8, dt);
      hell = THREE.MathUtils.damp(hell, an ? 1 : 0, 22, dt);
      halter.visible = hub > 0.02 && !weg; if (!halter.visible) { camera.getWorldPosition(alt); return; }
      zeit += dt; camera.getWorldPosition(ort); const v = dt > 0 ? Math.min(3, Math.hypot(ort.x - alt.x, ort.z - alt.z) / dt) : 0; alt.copy(ort);
      tempo = THREE.MathUtils.damp(tempo, v, 8, dt); gang += tempo * dt * 4.2; const schritt = Math.min(1, tempo / 1.6);
      lampe.position.copy(KOPF); lampe.position.x += Math.sin(gang) * 0.009 * schritt; lampe.position.y += -Math.abs(Math.cos(gang)) * 0.01 * schritt + Math.sin(zeit * 1.3) * 0.002 - (1 - hub) * 0.32;
      // Zeigt dorthin, wo der Lichtkegel hingeht, nur ruhiger als er
      if (ziel) blick.copy(ziel.position).multiplyScalar(0.55); else blick.set(0, 0, -3.3); blick.x -= 0.5; blick.y += 0.95;
      m4.lookAt(lampe.position, blick, hoch); q.setFromRotationMatrix(m4); lampe.quaternion.copy(q);
      schieber.position.z = 0.142 - 0.02 * hell;
      const l = 0.16 + 0.62 * hell; for (const m of mats) m.color.setScalar(l); bm.color.setScalar(l * 0.8);
    },
    dispose() { halter.removeFromParent(); geos.forEach((x) => x.dispose()); mats.forEach((x) => x.dispose()); maps.forEach((x) => x.dispose()); bm.dispose(); bt.dispose(); },
  };
}
