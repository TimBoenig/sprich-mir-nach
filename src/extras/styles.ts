/** CSS of the extras (album, title memory). Injected once; Videokassetten-Look like the rest of the UI. */
export const CSS = `
.xa-title { position: fixed; inset: 0; pointer-events: none; z-index: 900; font-family: 'Courier New', ui-monospace, monospace; }
.xa-osd { position: absolute; top: 22px; right: 28px; color: #f2ead8; font-size: 20px; letter-spacing: .08em;
  text-shadow: 2px 0 rgba(255,60,60,.55), -2px 0 rgba(60,200,255,.45); opacity: .85; }
.xa-osd::before { content: '● '; color: #ff4a3d; animation: xa-blink 1.2s steps(1) infinite; }
.xa-endings { position: absolute; right: 28px; bottom: 26px; color: #e9e1cf; font-size: 17px; letter-spacing: .06em;
  text-align: right; text-shadow: 1px 0 rgba(255,60,60,.5), -1px 0 rgba(60,200,255,.4); opacity: .8; }
.xa-endings-head { font-size: 19px; margin-bottom: 4px; }
.xa-ending { opacity: .45; }
.xa-ending.seen { opacity: 1; }
.xa-whisper { position: absolute; left: 0; right: 0; top: 62%; text-align: center; font-size: clamp(22px, 3.4vw, 46px);
  color: #fff; letter-spacing: .14em; opacity: 0; mix-blend-mode: screen;
  text-shadow: 4px 0 rgba(255,40,40,.8), -4px 0 rgba(40,220,255,.7); filter: blur(.4px); }
.xa-whisper.on { opacity: .9; transform: translateX(3px) skewX(-4deg); }
@keyframes xa-blink { 50% { opacity: 0; } }

.xa-album { position: fixed; inset: 0; z-index: 1000; background: rgba(8,7,6,.96); color: #e9e1cf; overflow-y: auto;
  display: flex; flex-direction: column; align-items: center; padding: 4vh 4vw; gap: 10px;
  font-family: 'Courier New', ui-monospace, monospace; animation: xa-in .8s ease-out both; }
.xa-album.out { opacity: 0; transition: opacity .4s; }
.xa-album h2 { margin: 0; font-size: clamp(24px, 3vw, 40px); letter-spacing: .12em; font-weight: normal;
  text-shadow: 3px 0 rgba(255,60,60,.6), -3px 0 rgba(60,200,255,.5); }
.xa-lead { margin: 0 0 8px; opacity: .8; font-size: 20px; }
.xa-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 280px)); gap: 26px 22px; justify-content: center; width: 100%; max-width: 1000px; }
.xa-grid figure { margin: 0; background: #ece4d2; padding: 10px 10px 6px; transform: rotate(var(--tilt)); box-shadow: 0 10px 30px rgba(0,0,0,.6);
  opacity: 0; animation: xa-drop .6s cubic-bezier(.2,.9,.3,1.2) forwards; }
.xa-grid img { display: block; width: 100%; aspect-ratio: 4 / 3; image-rendering: pixelated; }
.xa-grid figcaption { color: #2a2420; font-size: 18px; padding-top: 6px; letter-spacing: .06em; }
.xa-local { max-width: 640px; text-align: center; opacity: .65; font-size: 17px; margin: 14px 0 4px; }
.xa-row { display: flex; gap: 14px; }
.xa-btn { font: inherit; font-size: 22px; padding: 8px 22px; border: 2px solid #e9e1cf; background: #e9e1cf; color: #14110f; cursor: pointer; letter-spacing: .06em; }
.xa-btn.ghost { background: transparent; color: #e9e1cf; }
.xa-btn:focus-visible { outline: 3px solid #ff4a3d; outline-offset: 3px; }
@keyframes xa-in { from { opacity: 0; } }
@keyframes xa-drop { from { opacity: 0; transform: translateY(-30px) rotate(calc(var(--tilt) * 3)); } to { opacity: 1; transform: rotate(var(--tilt)); } }
.reduce-flashes .xa-whisper.on { opacity: .45; }
`;

let injected = false;
export function injectCss(): void {
  if (injected || typeof document === 'undefined') return;
  injected = true;
  const s = document.createElement('style');
  s.dataset.area = 'extras';
  s.textContent = CSS;
  document.head.append(s);
}
