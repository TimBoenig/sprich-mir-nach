/**
 * Die Gestalt der ersten Aufnahme: der Körper des Spielers, aber nur als Bandbild. Nie fest, nie gefährlich, sie wirft kein
 * Licht. Sie geht einen Weg, sieht den Spieler an, legt einen Zettel hin und löst sich auf.
 */
import * as THREE from 'three';
import type { World } from '../world/World';
import { put } from '../world/build/shapes';
import { blatt, druck, HAND, papierGrund } from '../world/props/druck';
import { registerProp } from '../world/props/registry';
import { aufWeg, laenge, type P } from './spur';

export const ICH = 'w_ich';
const TEMPO = 1.15;
type Api = Record<string, ((...a: unknown[]) => unknown) | undefined>;

registerProp('w_zettel', (b) => {
  // Ein Blatt am Boden, in der eigenen Handschrift beschrieben. Ein schwacher, atmender Schein hebt es vom übrigen Papier ab.
  const g = put(b.group, new THREE.Group(), 0, 0.012, 0, 0, 0.35, 0);
  blatt(g, 0.21, 0.27, druck(b, 'w_zettel', 256, 330, (c, W, H, r) => {
    papierGrund(c, W, H, r, '#cfc39c');
    c.strokeStyle = '#1f2c48'; c.lineWidth = W * 0.014; c.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const y = H * (0.2 + i * 0.1), ende = 0.5 + r() * 0.36;
      let x = 0.12;
      c.beginPath(); c.moveTo(W * x, y);
      while (x < ende) { x += 0.04; c.quadraticCurveTo(W * (x - 0.03), y - H * (0.012 + r() * 0.03), W * x, y - r() * H * 0.008); }
      c.stroke();
    }
    c.fillStyle = '#8f2f1c'; c.font = `${H * 0.09}px ${HAND}`; c.fillText('0417', W * 0.62, H * 0.95);
  }), 0, 0.012);
  const schein = put(b.group, new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9fd8d0, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, alphaMap: hof() })), 0, 0.007, 0);
  g.userData.keep = schein.userData.keep = true;
  schein.userData.dispose = () => { schein.geometry.dispose(); schein.material.dispose(); };
  // Zum Anvisieren: Auf flaches Papier trifft man im Stehen schlecht
  const griff = put(b.group, new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.42), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })), 0, 0.06, 0);
  griff.userData.keep = true;
  griff.userData.dispose = () => { griff.geometry.dispose(); griff.material.dispose(); };
  b.onUpdate((_, time) => { schein.material.opacity = 0.16 + 0.1 * Math.sin(time * 2.1); });
});

let hofBild: THREE.CanvasTexture | null = null;
function hof(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (hofBild) return hofBild;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); if (!g) return null;
  const v = g.createRadialGradient(32, 32, 4, 32, 32, 32); v.addColorStop(0, '#fff'); v.addColorStop(1, '#000');
  g.fillStyle = v; g.fillRect(0, 0, 64, 64);
  return (hofBild = new THREE.CanvasTexture(c));
}

/** Bandbild statt Stoff und Haut: heller Rand, laufende Zeilen, Aussetzer. Ein Material für den ganzen Körper. */
function bandbild(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: true, side: THREE.FrontSide,
    uniforms: { uZeit: { value: 0 }, uStark: { value: 0 } },
    vertexShader: /* glsl */`
      #include <common>
      #include <skinning_pars_vertex>
      #include <morphtarget_pars_vertex>
      uniform float uZeit;
      varying vec3 vN; varying vec3 vV; varying float vY;
      void main() {
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <morphtarget_vertex>
        #include <skinning_vertex>
        vec4 o = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          o = instanceMatrix * o;
        #endif
        vec4 w = modelMatrix * o;
        vY = w.y;
        // Zeilensprung: Streifen rutschen seitlich weg, wie bei schlechter Spurlage
        float band = step(0.93, fract(sin(floor(w.y * 14.0 + uZeit * 5.0) * 12.9898) * 43758.5453));
        vec4 mv = viewMatrix * w;
        mv.x += band * 0.05 * sin(uZeit * 31.0);
        vN = normalize(normalMatrix * objectNormal); vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uZeit; uniform float uStark;
      varying vec3 vN; varying vec3 vV; varying float vY;
      void main() {
        float rand = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.6);
        float zeile = 0.62 + 0.38 * sin(vY * 260.0 - uZeit * 9.0);
        float lauf = smoothstep(0.0, 0.12, abs(fract(vY * 0.45 - uZeit * 0.23) - 0.5));
        float an = 0.86 + 0.14 * step(0.12, fract(sin(floor(uZeit * 12.0) * 78.233) * 43758.5453));
        vec3 farbe = mix(vec3(0.20, 0.42, 0.44), vec3(0.95, 0.92, 0.74), rand);
        gl_FragColor = vec4(farbe * (0.14 + rand * 0.85) * zeile * (0.55 + 0.45 * lauf) * an, uStark);
      }`,
  });
}

export interface Buehne {
  world: World;
  ton(id: string, at: THREE.Vector3, laut?: number): void;
  riss(stark: number, sekunden: number): void;
}
type Teil = 'kommt' | 'geht' | 'schaut' | 'legt' | 'erhebt' | 'loest' | 'steht';

export class Gestalt {
  private stoff = bandbild();
  private teil: Teil = 'kommt';
  private t = 0;
  private weg: P[] = [];
  private rot = 0;
  private schritt = 0;
  raum: string | null = null;
  bleibt = false;

  constructor(private b: Buehne) {}

  get da(): boolean { return this.raum !== null; }
  get ort(): P { return this.weg[this.weg.length - 1]; }
  private get prop() { return this.b.world.prop(ICH); }
  private api(name: string, ...a: unknown[]): void { (this.prop?.api as unknown as Api | undefined)?.[name]?.(...a); }

  /** `bleibt`: geht nur und bleibt stehen, ohne Zettel (an der Tür und vor dem Haus). */
  auf(raum: string, weg: P[], bleibt = false): boolean {
    this.ab();
    const w = this.b.world, r = w.room(raum);
    if (!r || !weg.length) return false;
    this.weg = weg; this.bleibt = bleibt; this.rot = aufWeg(weg, 0).rot;
    const p = w.spawnProp(raum, { id: ICH, type: 'rohling', x: weg[0].x - r.def.x, z: weg[0].z - r.def.z, rot: this.rot, params: { wer: 'kopie', solid: false, zustand: 'heil', pose: 'gerade' } });
    if (!p) return false;
    this.raum = raum;
    this.neu('kommt');
    this.b.ton('tape_play', this.hoehe(1.2), 0.7);
    this.b.riss(0.25, 0.12);
    this.stoffAn();
    return true;
  }
  ab(): void {
    if (!this.raum) return;
    this.b.world.removeProp(ICH);
    this.raum = null; this.stoff.uniforms.uStark.value = 0;
  }
  /** Sofort verschwinden, weil etwas Wichtigeres beginnt. */
  flieh(): void { if (this.da && this.teil !== 'loest') this.neu('loest'); }

  hoehe(y: number): THREE.Vector3 { const g = this.prop?.group.position; return new THREE.Vector3(g?.x ?? 0, (g?.y ?? 0) + y, g?.z ?? 0); }
  private neu(t: Teil): void { this.teil = t; this.t = 0; }
  private stoffAn(): void {
    this.prop?.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || m.material === this.stoff) return;
      m.material = this.stoff; m.castShadow = m.receiveShadow = false;
    });
  }

  /** Meldet 'legt' genau einmal, wenn der Zettel am Boden liegt, und 'fort' am Ende. */
  update(dt: number, spieler: P): 'legt' | 'fort' | null {
    const p = this.prop;
    if (!this.raum) return null;
    if (!p) { this.raum = null; return 'fort'; }
    this.stoffAn();
    const u = this.stoff.uniforms, pos = p.group.position;
    this.t += dt; u.uZeit.value += dt;
    const zu = (grad: number, tempo: number): void => { const d = ((grad - this.rot + 540) % 360) - 180; this.rot += d * Math.min(1, dt * tempo); p.group.rotation.y = (this.rot * Math.PI) / 180; };
    const zumSpieler = (Math.atan2(spieler.x - pos.x, spieler.z - pos.z) * 180) / Math.PI;
    const nah = Math.hypot(spieler.x - pos.x, spieler.z - pos.z) < 1;
    switch (this.teil) {
      case 'kommt':
        u.uStark.value = Math.min(1, this.t / 0.6);
        if (this.t > 0.6) { this.neu(this.weg.length > 1 ? 'geht' : 'steht'); this.schritt = 0; }
        return null;
      case 'geht': {
        const q = aufWeg(this.weg, this.t * TEMPO);
        pos.x = q.x; pos.z = q.z; zu(q.rot, 7);
        if (this.t * TEMPO > this.schritt) { this.schritt += 0.72; this.b.ton('barefoot_step', this.hoehe(0.05), 0.5); }
        if (q.fertig || (nah && !this.bleibt)) this.neu(this.bleibt ? 'steht' : 'schaut');
        return null;
      }
      case 'schaut':
        zu(zumSpieler, 4); this.api('lookAt', spieler.x, spieler.z, 70);
        if (this.t > 1.5) { this.neu('legt'); this.api('releaseHead'); this.api('setPose', 'kauern', 0.7); }
        return null;
      case 'legt':
        if (this.t > 1.1) { this.neu('erhebt'); this.b.ton('page_turn', this.hoehe(0.1), 0.9); return 'legt'; }
        return null;
      case 'erhebt':
        if (this.t - dt <= 0.4 && this.t > 0.4) this.api('setPose', 'gerade', 0.8);
        zu(zumSpieler, 4); if (this.t > 0.6) this.api('lookAt', spieler.x, spieler.z, 70);
        if (this.t > 1.9) { this.neu('loest'); this.b.ton('power_down', this.hoehe(1), 0.35); }
        return null;
      case 'loest':
        u.uStark.value = Math.max(0, 1 - this.t / 0.9);
        if (this.t > 0.9) { this.ab(); return 'fort'; }
        return null;
      case 'steht': this.api('lookAt', spieler.x, spieler.z, 60); return null;
    }
  }
  /** Dauer eines Auftritts in Sekunden, für die Ruhe vor anderem Spuk. */
  static dauer(weg: P[]): number { return 0.6 + laenge(weg) / TEMPO + 6; }
}
