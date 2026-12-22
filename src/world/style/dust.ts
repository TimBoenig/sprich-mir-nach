import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, ShaderMaterial, Vector3, type PerspectiveCamera, type Scene } from 'three';

/**
 * Staub in der Luft: schwebt in einem Würfel um die Kamera und leuchtet nur dort auf, wo Licht ist.
 * Im Hellen kaum zu sehen, im Taschenlicht deutlich. Ein Zeichenaufruf, keine Rechnung auf der CPU.
 */
const COUNT = 1200;
const SIZE = 7;

export class Dust {
  private readonly points: Points;
  private readonly material: ShaderMaterial;
  private readonly dir = new Vector3();

  constructor(private readonly scene: Scene) {
    const pos = new Float32Array(COUNT * 3), seed = new Float32Array(COUNT);
    let s = 4242;
    const r = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < COUNT; i++) {
      pos[i * 3] = r() * SIZE; pos[i * 3 + 1] = r() * SIZE; pos[i * 3 + 2] = r() * SIZE;
      seed[i] = r();
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new BufferAttribute(seed, 1));
    this.material = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: {
        uTime: { value: 0 }, uCam: { value: new Vector3() }, uDir: { value: new Vector3(0, 0, -1) },
        uTorch: { value: 0 }, uRoom: { value: 0 }, uPx: { value: 540 },
      },
      vertexShader: /* glsl */ `
        attribute float aSeed;
        uniform float uTime, uTorch, uRoom, uPx;
        uniform vec3 uCam, uDir;
        varying float vA;
        void main() {
          vec3 drift = vec3(sin(uTime * 0.21 + aSeed * 40.0), -uTime * (0.03 + aSeed * 0.05) + sin(uTime * 0.5 + aSeed * 90.0) * 0.05, cos(uTime * 0.17 + aSeed * 70.0)) * vec3(0.3, 1.0, 0.3);
          vec3 p = mod(position + drift - uCam, ${SIZE.toFixed(1)}) - ${(SIZE / 2).toFixed(1)};
          float d = length(p);
          float cone = smoothstep(0.84, 0.97, dot(p / max(d, 0.01), uDir));
          vA = (uTorch * cone * 0.55 / (0.4 + d) + uRoom * 0.10) * smoothstep(0.25, 0.8, d) * smoothstep(${(SIZE / 2).toFixed(1)}, 2.0, d) * (0.4 + aSeed);
          vec4 mv = viewMatrix * vec4(p + uCam, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(uPx * (0.004 + 0.006 * aSeed) / -mv.z, 1.0, 9.0);
        }`,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main() {
          float r = length(gl_PointCoord - 0.5) * 2.0;
          gl_FragColor = vec4(vec3(0.95, 0.97, 0.9) * vA * smoothstep(1.0, 0.1, r), 1.0);
        }`,
    });
    this.points = new Points(geo, this.material);
    this.points.name = 'style:dust';
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    scene.add(this.points);
  }

  /** torch: Taschenlicht 0 bis 1. room: Helligkeit des Hauslichts 0 bis 1. */
  update(time: number, camera: PerspectiveCamera, torch: number, room: number): void {
    const u = this.material.uniforms;
    u.uTime.value = time;
    camera.getWorldPosition(u.uCam.value);
    u.uDir.value.copy(camera.getWorldDirection(this.dir));
    u.uTorch.value = torch;
    u.uRoom.value = room;
    this.points.visible = torch + room > 0.02;
  }

  /** Zahl der Staubkörner, 0 blendet den Staub aus. */
  setCount(n: number): void { this.points.geometry.setDrawRange(0, Math.min(COUNT, n)); this.points.removeFromParent(); if (n > 0) this.scene.add(this.points); }

  dispose(): void { this.points.removeFromParent(); this.points.geometry.dispose(); this.material.dispose(); }
}
