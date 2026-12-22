/**
 * Fallback implementations so the game runs before the area threads land.
 * They are installed with { fallback: true }; any real ctx.services.provide(...) replaces them.
 */
import * as THREE from 'three';
import type { GameContext } from './context';
import type { AudioApi, MenuId, SoundHandle, UiApi, WorldApi } from './types';

export function installStubs(ctx: GameContext, uiRoot: HTMLElement): void {
  ctx.services.provide('world', new StubWorld(ctx), { fallback: true });
  ctx.services.provide('audio', new StubAudio(), { fallback: true });
  ctx.services.provide('ui', new StubUi(uiRoot), { fallback: true });
  // Stub world builds its scene lazily so a real world module can replace it first.
  ctx.bus.once('game:ready', () => {
    if (ctx.services.isStub('world')) (ctx.services.get('world') as StubWorld).build();
  });
}

// ---------------------------------------------------------------- world
class StubWorld implements WorldApi {
  private colliders: THREE.Box3[] = [];
  private group = new THREE.Group();
  constructor(private ctx: GameContext) {}

  build(): void {
    const scene = this.ctx.render.scene;
    scene.background = new THREE.Color(0x0b0b10);
    scene.fog = new THREE.Fog(0x0b0b10, 6, 22);
    scene.add(this.group);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshStandardMaterial({ color: 0x8a8f7a }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xe8e1cf });
    const wall = (x: number, z: number, w: number, d: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 3, d), wallMat);
      m.position.set(x, 1.5, z);
      m.receiveShadow = true;
      this.group.add(m);
      this.colliders.push(new THREE.Box3().setFromObject(m));
    };
    wall(0, -6, 12, 0.2); wall(0, 6, 12, 0.2); wall(-6, 0, 0.2, 12); wall(6, 0, 0.2, 12);
    const desk = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.8, 0.8), new THREE.MeshStandardMaterial({ color: 0x6b4f3a }));
    desk.position.set(0, 0.4, -3);
    desk.castShadow = true;
    this.group.add(desk);
    this.colliders.push(new THREE.Box3().setFromObject(desk));
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), new THREE.MeshStandardMaterial({ color: 0xffe9a8, emissive: 0xffd27a, emissiveIntensity: 1 }));
    lamp.position.set(0, 1.0, -3);
    this.group.add(lamp);
    const light = new THREE.PointLight(0xffd9a0, 8, 12, 1.6);
    light.position.set(0, 2.6, -1);
    light.castShadow = true;
    this.group.add(light);
    this.group.add(new THREE.HemisphereLight(0xbfd4ff, 0x302820, 0.35));
    this.ctx.interaction.add({
      id: 'stub.lamp', object: lamp,
      prompt: () => (light.visible ? 'Licht ausschalten' : 'Licht einschalten'),
      onInteract: () => { light.visible = !light.visible; (lamp.material as THREE.MeshStandardMaterial).emissiveIntensity = light.visible ? 1 : 0; },
    });
  }

  getColliders(): readonly THREE.Box3[] { return this.colliders; }
  getSpawn(): { position: THREE.Vector3; yaw: number } { return { position: new THREE.Vector3(0, 0, 3), yaw: 0 }; }
  getObject(name: string): THREE.Object3D | null { return this.group.getObjectByName(name) ?? null; }
}

// ---------------------------------------------------------------- audio
class StubAudio implements AudioApi {
  context: AudioContext | null = null;
  async resume(): Promise<void> {
    if (!this.context && typeof AudioContext !== 'undefined') this.context = new AudioContext();
    await this.context?.resume();
  }
  play(): SoundHandle | null { return null; }
  setAmbience(): void {}
}

// ---------------------------------------------------------------- ui
const BTN = 'display:block;margin:10px auto;padding:10px 22px;min-width:240px;font:15px system-ui;background:#1d1d22;color:#eee;border:1px solid #555;border-radius:4px;cursor:pointer';

class StubUi implements UiApi {
  private prompt: HTMLDivElement;
  private sub: HTMLDivElement;
  private menu: HTMLDivElement | null = null;
  private fader: HTMLDivElement;
  private subTimer = 0;

  constructor(private root: HTMLElement) {
    this.prompt = this.el('position:fixed;left:50%;top:58%;transform:translateX(-50%);font:14px system-ui;color:#fff;text-shadow:0 0 4px #000;pointer-events:none');
    this.sub = this.el('position:fixed;left:50%;bottom:9%;transform:translateX(-50%);max-width:70%;text-align:center;font:18px system-ui;color:#fff;text-shadow:0 0 6px #000;pointer-events:none');
    this.fader = this.el('position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity 0s');
    const dot = this.el('position:fixed;left:50%;top:50%;width:4px;height:4px;margin:-2px;border-radius:50%;background:rgba(255,255,255,.6);pointer-events:none');
    dot.className = 'crosshair';
    void dot;
  }

  private el(css: string): HTMLDivElement {
    const d = document.createElement('div');
    d.style.cssText = css;
    this.root.appendChild(d);
    return d;
  }

  showPrompt(text: string | null): void {
    const t = text ? `[E] ${text}` : '';
    if (this.prompt.textContent !== t) this.prompt.textContent = t;
  }

  subtitle(text: string, opts: { duration?: number; speaker?: string } = {}): void {
    this.sub.textContent = opts.speaker ? `${opts.speaker}: ${text}` : text;
    clearTimeout(this.subTimer);
    this.subTimer = window.setTimeout(() => (this.sub.textContent = ''), (opts.duration ?? 4) * 1000);
  }

  notice(text: string, kind: 'info' | 'warn' | 'system' = 'info'): void {
    const n = this.el(`position:fixed;right:16px;top:${16 + this.root.childElementCount * 2}px;padding:8px 12px;font:13px system-ui;background:${kind === 'warn' ? '#5a1d1d' : '#222'};color:#fff;border-radius:4px;pointer-events:none`);
    n.textContent = text;
    setTimeout(() => n.remove(), 4000);
  }

  isMenuOpen(): boolean { return !!this.menu; }

  closeMenu(): void {
    this.menu?.remove();
    this.menu = null;
  }

  async fade(to: number, seconds: number, color = '#000'): Promise<void> {
    this.fader.style.background = color;
    this.fader.style.transition = `opacity ${seconds}s linear`;
    this.fader.style.opacity = String(to);
    await new Promise((r) => setTimeout(r, seconds * 1000));
  }

  openMenu(id: MenuId, data?: unknown): Promise<unknown> {
    this.closeMenu();
    const m = this.el('position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(5,5,8,.88);color:#eee;font:15px system-ui;text-align:center');
    this.menu = m;
    return new Promise((resolve) => {
      const done = (v: unknown) => { this.closeMenu(); resolve(v); };
      const h = (t: string) => { const e = document.createElement('h1'); e.textContent = t; e.style.cssText = 'font:300 34px system-ui;letter-spacing:.2em;margin:0 0 24px'; m.appendChild(e); };
      const p = (t: string) => { const e = document.createElement('p'); e.textContent = t; e.style.cssText = 'max-width:560px;opacity:.8;line-height:1.5'; m.appendChild(e); };
      const b = (t: string, v: unknown) => { const e = document.createElement('button'); e.textContent = t; e.style.cssText = BTN; e.onclick = () => done(v); m.appendChild(e); };
      const d = (data ?? {}) as Record<string, unknown>;
      switch (id) {
        case 'title':
          h('HORRORGAME');
          p('Platzhalter-Titelbildschirm (Kern-Stub).');
          if (d.hasSave) b('Fortsetzen', 'continue');
          b('Neues Spiel', 'new');
          break;
        case 'optin':
          h('Kamera & Mikrofon');
          p('Dieses Spiel nutzt deine Kamera und dein Mikrofon als Spielmechanik. Alles wird nur lokal auf deinem Gerät ausgewertet, nichts wird gespeichert oder hochgeladen.');
          b('Kamera & Mikro nutzen', 'live');
          b('Ohne Hardware spielen (Tastatur-Ersatz)', 'mock');
          break;
        case 'pause':
          h('PAUSE');
          b('Weiter', 'resume');
          b('Zum Titel', 'quit');
          break;
        case 'death':
          h('SCHICHT ABGEBROCHEN');
          p(String(d.explanation ?? d.cause ?? ''));
          b('Erneut versuchen', 'retry');
          b('Zum Titel', 'quit');
          break;
        case 'consentForm': {
          h('Einverständniserklärung');
          p('Studio Morgenrot – Ihr Aufnahmetag. (Platzhalter, Texte A0_FORM_* aus story-lines.json)');
          b('Einverstanden', 'signed');
          break;
        }
        case 'nameEntry': {
          h('Wie sollen wir dich nennen?');
          const inp = document.createElement('input');
          inp.maxLength = 24;
          inp.style.cssText = 'font:16px system-ui;padding:8px;margin:8px;background:#111;color:#eee;border:1px solid #555';
          m.appendChild(inp);
          const ok = document.createElement('button'); ok.textContent = 'Weiter'; ok.style.cssText = BTN;
          ok.onclick = () => done(inp.value); m.appendChild(ok);
          break;
        }
        case 'credits':
          h(`ENDE ${String(d.ending ?? '').toUpperCase()}`);
          p(`Vollständigkeit: ${Math.round(Number(d.completeness ?? 0))} %`);
          b('Zum Titel', 'ok');
          break;
        default:
          h(String(id).toUpperCase());
          b('OK', 'ok');
      }
    });
  }
}
