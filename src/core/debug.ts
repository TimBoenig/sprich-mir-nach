/** Dev overlay (F3 toggles). Shows phase, sensors, fps. F2 = next phase, F9 = live/mock. */
import type { GameContext } from './context';
import { tr } from '../i18n/lang';
import { MOCK_KEYS } from './sensors';
import { FACE_GRIP, PAD, faceLabel } from './gamepad';
import { codeLabel } from './input';

export class DebugOverlay {
  private el: HTMLDivElement;
  private visible = false;
  private fpsAcc = 0;
  private fpsFrames = 0;
  private fps = 0;

  constructor(private ctx: GameContext, root: HTMLElement) {
    this.el = document.createElement('div');
    Object.assign(this.el.style, {
      position: 'fixed', top: '8px', left: '8px', padding: '8px 10px', background: 'rgba(0,0,0,0.7)',
      color: '#9f9', font: '11px/1.35 ui-monospace, monospace', whiteSpace: 'pre', pointerEvents: 'none',
      zIndex: '9999', display: 'none', borderRadius: '4px',
    } as CSSStyleDeclaration);
    root.appendChild(this.el);
  }

  update(): void {
    const c = this.ctx;
    if (c.input.wasKeyPressed('F3')) {
      this.visible = !this.visible;
      this.el.style.display = this.visible ? 'block' : 'none';
    }
    this.fpsAcc += c.time.realDt;
    this.fpsFrames++;
    if (this.fpsAcc >= 0.5) { this.fps = Math.round(this.fpsFrames / this.fpsAcc); this.fpsAcc = 0; this.fpsFrames = 0; }
    if (!this.visible) return;
    const cam = c.sensors.camera, mic = c.sensors.mic, p = c.player.position;
    const bar = (v: number) => '█'.repeat(Math.round(v * 20)).padEnd(20, '·');
    this.el.textContent = [
      `fps ${this.fps}   act ${c.director.act}   phase ${c.director.current}  (${c.director.time.toFixed(1)}s)`,
      `paused ${c.time.paused}  locked ${c.input.locked}  pos ${p.x.toFixed(2)} ${p.y.toFixed(2)} ${p.z.toFixed(2)}`,
      `sensors ${c.sensors.mode}  devOverrides ${c.sensors.devOverrides}`,
      `CAM ${cam.status}  face ${cam.faceVisible}  eyesClosed ${cam.eyesClosed}  covered ${cam.covered}  lost ${c.sensors.isLost('camera')}`,
      `    smile ${cam.smile.toFixed(2)}  blinks ${cam.blinkCount}  faces ${cam.faceCount}  grimace ${cam.grimace}  away ${cam.lookingAway}`,
      `    gesture ${cam.gesture}  roll ${cam.head.roll.toFixed(2)} pitch ${cam.head.pitch.toFixed(2)}  bright ${cam.brightness.toFixed(2)}`,
      `MIC ${mic.status}  ${bar(mic.level)} ${mic.db.toFixed(0)}dB  silent ${mic.silent}  speaking ${mic.speaking}  muted ${mic.muted}  lost ${c.sensors.isLost('mic')}`,
      `    class ${mic.voiceClass}  hum ${mic.humming}  semi ${mic.semitone?.toFixed(1) ?? '-'}  quiet ${mic.quietFor.toFixed(1)}s  scream ${mic.screaming}`,
      `focus ${c.interaction.focusedId}`,
      ``,
      `Mock: C=Augen zu  J=blinzeln  N=lächeln  K=wegsehen  V=sprechen  B=flüstern  L=summen  X=schreien  7-0=Grimassen  , .=neigen`,
      `      F6=Cam abdecken  F7=Mic stumm  F8=kein Gesicht  F10=2. Gesicht  F9=live/mock  F2=nächste Phase`,
    ].join('\n');
  }
}

/** Key help for the keyboard substitute (Trockenlauf). F1 toggles; shown automatically when mock mode starts. */
export class MockKeyHelp {
  private el: HTMLDivElement;
  private visible = false;
  private hideAt = 0;
  constructor(private ctx: GameContext, root: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'mock-keys';
    Object.assign(this.el.style, {
      position: 'fixed', right: '12px', bottom: 'max(27vh, 210px)', padding: '10px 14px', background: 'rgba(10,8,6,0.82)',
      color: '#f2ead8', font: "max(16px, 2vh)/1.3 'VT323', 'Courier New', ui-monospace, monospace", letterSpacing: '.04em', whiteSpace: 'pre', pointerEvents: 'none',
      zIndex: '9998', display: 'none', borderRight: '4px solid #ffb24a',
    } as CSSStyleDeclaration);
    this.all = [
      tr('Trockenlauf: Tasten statt Kamera und Mikro   (F1 ein/aus)'),
      tr('C halten   Augen zu          J   blinzeln'),
      tr('N halten   lächeln           K halten   wegsehen'),
      tr('H antippen nicken            C   auch: Hand vor der Kamera'),
      tr('V halten   sprechen          B halten   flüstern'),
      tr('L halten   summen            X halten   schreien'),
      tr('7 8 9 0    Grimassen (zwinkern, Backen, Kussmund, Brauen)'),
      tr('WASD gehen · Maus schauen · E benutzen · Shift rennen · Esc Pause'),
    ].join('\n');
    // Ohne Kamera, mit echtem Mikrofon: nur die Tasten, die das Gesicht ersetzen.
    this.camera = [
      tr('Ohne Kamera: diese Tasten ersetzen dein Gesicht   (F1 ein/aus)'),
      tr('C halten   Augen zu          J   blinzeln'),
      tr('N halten   lächeln           K halten   wegsehen'),
      tr('H antippen nicken            C   auch: Hand vor der Kamera'),
      tr('7 8 9 0    Grimassen (zwinkern, Backen, Kussmund, Brauen)'),
    ].join('\n');
    // Dasselbe am Gamepad: RB und der Gesichts-Griff LB.
    this.cameraPad = () => {
      const f = (k: string): string => faceLabel(k, 'pad');
      const b = (code: string): string => codeLabel(`Pad${Object.keys(FACE_GRIP).find((i) => FACE_GRIP[Number(i)] === code)}`);
      return [
        tr('Ohne Kamera: diese Knöpfe ersetzen dein Gesicht   ({key} ein/aus)', { key: ctx.input.label('help') }),
        tr('{key} halten: Augen zu, auch Hand vor der Kamera', { key: f(MOCK_KEYS.eyesClosed) }),
        tr('{key} halten, dazu:', { key: codeLabel(`Pad${PAD.LB}`) }),
        tr('{a} lächeln   {b} blinzeln   {c} Hand heben   {d} wegsehen', { a: b(MOCK_KEYS.smile), b: b(MOCK_KEYS.blink), c: b(MOCK_KEYS.handRaise), d: b(MOCK_KEYS.lookAway) }),
        tr('{a} {b} Kopf neigen   {c} nicken', { a: b(MOCK_KEYS.tiltLeft), b: b(MOCK_KEYS.tiltRight), c: b(MOCK_KEYS.nod) }),
        tr('{a} zwinkern   {b} Backen   {c} Kussmund   {d} Brauen', { a: b(MOCK_KEYS.grimace1), b: b(MOCK_KEYS.grimace2), c: b(MOCK_KEYS.grimace3), d: b(MOCK_KEYS.grimace4) }),
      ].join('\n');
    };
    // Mit Kamera ersetzt keine Taste etwas: F1 zeigt dann die normale Steuerung.
    this.play = () => {
      const k = (a: string): string => ctx.input.label(a);
      return ctx.input.device === 'pad' ? tr('Die ganze Steuerung steht in der Pause.')
        : tr('{w}{a}{s}{d} gehen · Maus schauen · {e} benutzen · {q} Weg zeigen · {m} Mappe · Esc Pause', { w: k('forward'), a: k('left'), s: k('back'), d: k('right'), e: k('interact'), q: k('hint'), m: k('folder') });
    };
    root.appendChild(this.el);
    ctx.bus.on('sensor:mode', ({ mode }) => { if (mode === 'mock') this.show(12); else this.set(false); });
    ctx.bus.on('sensor:camera', ({ live }) => { if (live) this.set(false); else if (ctx.director.act !== 'boot') this.show(12); });
    ctx.bus.on('input:device', () => { if (this.visible) this.set(true); });
    ctx.bus.on('game:start', () => { if (!ctx.sensors.cameraLive) this.show(12); });
  }
  private all: string;
  private camera: string;
  private cameraPad: () => string;
  private grip = false;
  private play: () => string;
  private text(): string {
    const { sensors, input } = this.ctx;
    if (!sensors.faceKeys) return this.play();
    return input.device === 'pad' ? this.cameraPad() : sensors.mode === 'mock' ? this.all : this.camera;
  }
  private set(v: boolean): void { if (v) this.el.textContent = this.text(); this.visible = v; this.el.style.display = v ? 'block' : 'none'; }
  private show(seconds: number): void { this.set(true); this.hideAt = this.ctx.time.realNow + seconds; }
  update(): void {
    // Wer den Gesichts-Griff hält, sieht dabei, was die Knöpfe jetzt tun.
    const grip = this.ctx.gamepad?.grip ?? false;
    if (grip !== this.grip) { this.grip = grip; this.set(grip); this.hideAt = 0; }
    if (this.ctx.input.wasKeyPressed('F1') || this.ctx.input.wasPressed('help')) { this.set(!this.visible); this.hideAt = 0; }
    if (this.visible && this.hideAt && this.ctx.time.realNow > this.hideAt) { this.set(false); this.hideAt = 0; }
  }
}

/**
 * Ohne Kamera schließt eine Taste die Augen. Damit das dieselbe Prüfung bleibt (blind sein und zuhören),
 * wird das Bild dann wirklich schwarz. Mit Kamera ist der Spieler selbst blind, im Testlauf (?mock=1) bleibt es hell.
 */
export class KeyEyelids {
  private el: HTMLDivElement;
  private shut = false;
  constructor(private ctx: GameContext, root: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'key-eyelids';
    this.el.style.cssText = 'position:absolute;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity .16s ease-in';
    root.appendChild(this.el);
  }
  update(): void {
    const { sensors, director } = this.ctx;
    const shut = sensors.mode === 'live' && (!sensors.cameraLive ? sensors.camera.eyesClosed : sensors.cameraAssist && this.ctx.input.isKeyDown(MOCK_KEYS.eyesClosed)) && director.act !== 'boot';
    if (shut === this.shut) return;
    this.shut = shut;
    this.el.style.opacity = shut ? '0.985' : '0';
  }
}
