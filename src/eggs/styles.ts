/** Aussehen der Minispiel-Ebenen (Telespiel, Fotoautomat). Einmal in den Kopf der Seite gehängt. */
const CSS = `
.egg-tv, .egg-booth { position: fixed; inset: 0; z-index: 60; display: flex; flex-direction: column; align-items: center; justify-content: center; background: rgba(8,7,6,.92); animation: egg-in .25s ease-out; }
.egg-tv.off, .egg-booth.off { opacity: 0; transition: opacity .25s; }
@keyframes egg-in { from { opacity: 0; transform: scale(1.03); } to { opacity: 1; transform: none; } }
.egg-tv canvas { width: min(92vw, calc(88vh * 4 / 3)); height: auto; aspect-ratio: 4 / 3; border-radius: 28px / 22px; border: 18px solid #3b2a1c;
  box-shadow: 0 0 0 4px #1d140d, 0 20px 60px rgba(0,0,0,.7), inset 0 0 80px rgba(0,0,0,.8); filter: contrast(1.1) saturate(1.1) blur(.3px); image-rendering: pixelated; }
.egg-tv::after { content: ''; position: fixed; inset: 0; pointer-events: none;
  background: repeating-linear-gradient(0deg, rgba(0,0,0,.18) 0 2px, transparent 2px 4px); mix-blend-mode: multiply; }
.egg-booth { font-family: 'Courier New', monospace; color: #f3ecdc; gap: 14px; }
.egg-booth-head { font-weight: 800; letter-spacing: .3em; font-size: 22px; color: #ffd166; }
.egg-booth-view { width: min(70vw, 640px); height: auto; border: 10px solid #2f6f74; border-radius: 6px; transform: none; }
.egg-booth-info { font-size: 20px; min-height: 1.4em; text-align: center; }
.egg-booth-flash { position: fixed; inset: 0; background: #fffbe8; opacity: 0; pointer-events: none; }
.egg-booth-flash.on { animation: egg-flash .45s ease-out; }
@keyframes egg-flash { from { opacity: .95; } to { opacity: 0; } }
.egg-booth-flash.soft.on { animation-name: egg-flash-soft; animation-duration: 1s; }
@keyframes egg-flash-soft { from { opacity: .3; } to { opacity: 0; } }
.egg-booth.strip .egg-booth-strip { height: min(72vh, 820px); width: auto; box-shadow: 0 14px 40px rgba(0,0,0,.7); transform: rotate(-2deg); animation: egg-drop .9s cubic-bezier(.2,.8,.3,1); }
@keyframes egg-drop { from { transform: translateY(-60vh) rotate(-2deg); } to { transform: rotate(-2deg); } }
@media (prefers-reduced-motion: reduce) { .egg-booth-flash.on { animation-duration: 1.2s; } .egg-booth-strip { animation: none !important; } }
`;

let done = false;
export function injectEggStyles(): void {
  if (done || typeof document === 'undefined') return;
  done = true;
  const s = document.createElement('style');
  s.dataset.egg = '1';
  s.textContent = CSS;
  document.head.appendChild(s);
}
