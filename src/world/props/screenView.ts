/**
 * Vollbild-Ansicht eines Bildschirms (Tims Wunsch 21.12.: am Fernseher nicht bücken müssen).
 * E oder Esc schließt. Zeigt die Bildfläche des Monitors live: Text, Webcam-Bild oder Bild.
 * Eigenes DOM-Element, damit src/ui unberührt bleibt. Das Spiel pausiert, solange die Ansicht offen ist.
 */
import type * as THREE from 'three';
import { tr } from '../../i18n/lang';

export interface ScreenViewHooks {
  /** Ansicht öffnet: Steuerung aus, Spielzeit anhalten. */
  start(): void;
  /** Ansicht schließt: Steuerung wieder an, Spielzeit weiter, Mauszeiger zurück. */
  end(): void;
}

let close: (() => void) | null = null;
let hooks: ScreenViewHooks | null = null;

/** Die Welt sagt der Ansicht, wie sie Steuerung und Zeit anhält (einmal beim Start setzen). */
export function configureScreenView(h: ScreenViewHooks): void { hooks = h; }

/** Ist gerade eine Bildschirm-Ansicht offen? */
export const screenViewOpen = (): boolean => close !== null;

/** Öffnet die Vollbild-Ansicht für einen Monitor. Ohne Bildinhalt passiert nichts. */
export function openScreenView(screen: THREE.Object3D): void {
  const h = hooks;
  if (close || !h || typeof document === 'undefined') return;
  const mat = (screen as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
  // Das Röhrenbild des Stils (makeScreen) hält seine Textur in einer Uniform. Immer neu lesen, denn das Bild kann
  // wechseln (Fernsehsendung), während die Ansicht offen ist.
  const image = (): CanvasImageSource | undefined => {
    const slot = (mat as unknown as THREE.ShaderMaterial | undefined)?.uniforms?.tMap as { value: THREE.Texture | null } | undefined;
    return ((slot ? slot.value : mat?.map)?.image ?? undefined) as CanvasImageSource | undefined;
  };
  const drawable = (i: unknown): boolean => i instanceof HTMLCanvasElement || i instanceof HTMLVideoElement || i instanceof HTMLImageElement;
  if (!drawable(image())) return; // z. B. das Überwachungsbild: liegt nur auf der Grafikkarte

  const root = document.createElement('div');
  root.setAttribute('data-screen-view', '');
  Object.assign(root.style, {
    position: 'fixed', inset: '0', zIndex: '2147483000', background: '#000',
    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
  });
  const canvas = document.createElement('canvas');
  canvas.style.maxWidth = '100vw';
  canvas.style.maxHeight = '88vh';
  canvas.style.imageRendering = 'auto';
  root.appendChild(canvas);
  const hint = document.createElement('div');
  hint.textContent = document.body.classList.contains('pad') ? tr('B: zurück zum Raum') : tr('E oder Esc: zurück zum Raum');
  Object.assign(hint.style, { marginTop: '12px', color: '#a8e6cf', font: '16px monospace', opacity: '0.7' });
  root.appendChild(hint);
  document.body.appendChild(root);

  const ctx2 = canvas.getContext('2d');
  let raf = 0;
  let ready = false;
  const armed = setTimeout(() => { ready = true; }, 350); // die Taste, mit der man öffnet, schließt nicht sofort
  const draw = (): void => {
    const src = image();
    if (!ctx2 || !src || !drawable(src)) return;
    const w = (src as { width?: number }).width || 512, h = (src as { height?: number }).height || 512;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w; canvas.height = h;
      canvas.style.width = `min(100vw, calc(88vh * ${w / h}))`;
    }
    ctx2.drawImage(src, 0, 0, w, h);
    raf = requestAnimationFrame(draw);
  };
  draw();

  const done = (): void => {
    if (!close) return;
    close = null;
    cancelAnimationFrame(raf);
    clearTimeout(armed);
    window.removeEventListener('keydown', onKey, true);
    root.remove();
    h.end();
  };
  const onKey = (e: KeyboardEvent): void => {
    if (!['KeyE', 'Escape', 'Space', 'Enter'].includes(e.code)) return;
    e.preventDefault();
    e.stopPropagation();
    if (ready) done();
  };
  root.addEventListener('click', () => { if (ready) done(); });
  window.addEventListener('keydown', onKey, true);
  close = done;
  h.start();
}

/** Schließt eine offene Ansicht (z. B. beim Neustart). */
export function closeScreenView(): void { close?.(); }
