/** Oberfläche der Sofortbildkamera: Sucher, der Abzug, der sich langsam entwickelt, und das Zahlenschloss. */
const CSS = `
#photo-finder{position:fixed;inset:0;z-index:20;pointer-events:none;opacity:0;transition:opacity .12s;display:flex;align-items:center;justify-content:center}
#photo-finder.on{opacity:1}
#photo-finder .rahmen{position:relative;width:72vmin;height:72vmin;border-radius:3vmin;box-shadow:0 0 0 200vmax rgba(6,5,4,.86),inset 0 0 6vmin rgba(0,0,0,.6)}
#photo-finder i{position:absolute;width:7vmin;height:7vmin;border:solid rgba(255,244,214,.8);border-width:0}
#photo-finder i:nth-child(1){left:5vmin;top:5vmin;border-left-width:3px;border-top-width:3px}
#photo-finder i:nth-child(2){right:5vmin;top:5vmin;border-right-width:3px;border-top-width:3px}
#photo-finder i:nth-child(3){left:5vmin;bottom:5vmin;border-left-width:3px;border-bottom-width:3px}
#photo-finder i:nth-child(4){right:5vmin;bottom:5vmin;border-right-width:3px;border-bottom-width:3px}
#photo-finder .skala{position:absolute;right:-5vmin;top:20%;height:60%;width:1.4vmin;border-radius:1vmin;background:linear-gradient(#e2543a,#e2b04a 35%,#3a6466)}
#photo-finder .nadel{position:absolute;right:-7vmin;width:5vmin;height:3px;background:#fff4d6;bottom:20%;transition:bottom .12s linear}
.photo-print{position:fixed;right:3vw;top:16vh;z-index:21;pointer-events:none;width:clamp(210px,31vmin,380px);padding:14px 14px 0;background:#efe6d2;box-shadow:0 12px 34px rgba(0,0,0,.65);transform:translateY(-70vh) rotate(6deg);transition:transform .7s cubic-bezier(.2,.8,.3,1),opacity .5s;font-family:'Segoe Print','Bradley Hand','Comic Sans MS',cursive}
.photo-print.on{transform:rotate(3deg)}
.photo-print.off{opacity:0;transform:translateX(30vw) rotate(12deg)}
.photo-print canvas{display:block;width:100%;aspect-ratio:1;background:#1b2622}
.photo-print .chemie{position:absolute;left:14px;right:14px;top:14px;aspect-ratio:1;background:#26332e;transition:opacity 2.4s ease-in}
.photo-print.on .chemie{opacity:0}
.photo-print div.text{min-height:2.4em;line-height:2.4em;text-align:center;font-size:19px;color:#33261b}
#photo-lock{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4vmin;background:rgba(8,7,6,.9);color:#f3e6c4;font-family:'Courier New',ui-monospace,monospace}
#photo-lock .bilder{display:flex;gap:2vmin}
#photo-lock .bild{width:min(19vmin,21vw);padding:1vmin 1vmin 0;background:#efe6d2;color:#33261b;text-align:center;font-size:max(16px,2vmin);line-height:2em}
#photo-lock .bild:nth-child(odd){transform:rotate(-2deg)} #photo-lock .bild:nth-child(even){transform:rotate(1.5deg)}
#photo-lock .bild canvas,#photo-lock .bild .leer{display:block;width:100%;aspect-ratio:1;background:#1b1916}
#photo-lock .walzen{display:flex;gap:1.6vmin;padding:3vmin 4vmin;background:#6e6a62;border-radius:1.4vmin;box-shadow:inset 0 0 0 4px #3d3a35,0 2vmin 5vmin rgba(0,0,0,.6)}
#photo-lock .walze{width:11vmin;text-align:center;cursor:pointer;user-select:none}
#photo-lock .walze b{display:block;font-size:11vmin;line-height:14vmin;background:linear-gradient(#0d0c0b,#2b2824 50%,#0d0c0b);color:#f3e6c4;border-radius:.8vmin;border:3px solid transparent}
#photo-lock .walze.an b{border-color:#e2b04a}
#photo-lock .walze span{display:block;font-size:max(18px,3vmin);line-height:4vmin}
#photo-lock .falsch{animation:photo-shake .4s}
@keyframes photo-shake{25%{transform:translateX(-1.6vmin)}75%{transform:translateX(1.6vmin)}}
#photo-lock .fuss{font-size:max(16px,2.1vmin)}
#photo-lock .auf{cursor:pointer;border:2px solid #e2b04a;padding:.4em 1.4em;border-radius:.4em}
@media (prefers-reduced-motion:reduce){.photo-print,#photo-lock .falsch{transition-duration:.01s;animation:none}}
`;

let styled = false;
function styles(): void {
  if (styled) return;
  styled = true;
  const s = document.createElement('style');
  s.textContent = CSS;
  document.head.appendChild(s);
}
const el = (cls: string, text = '', tag = 'div'): HTMLElement => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };

/** Sucher. `set(null)` blendet ihn aus, sonst Ausschlag der Nadel 0 bis 1. */
export function createFinder(): { set(level: number | null): void } {
  let root: HTMLElement | null = null, pin: HTMLElement | null = null;
  return {
    set(level) {
      if (level === null) { root?.classList.remove('on'); return; }
      if (!root) {
        styles();
        root = el(''); root.id = 'photo-finder';
        const frame = el('rahmen');
        for (let i = 0; i < 4; i++) frame.append(el('', '', 'i'));
        pin = el('nadel');
        frame.append(el('skala'), pin);
        root.append(frame);
        document.body.append(root);
      }
      root.classList.add('on');
      pin!.style.bottom = `${20 + level * 60}%`;
    },
  };
}

let current: HTMLElement | null = null;
/** Abzug zeigen; er entwickelt sich und verschwindet nach `seconds`. Ein neuer Abzug löst den alten ab. */
export function showPrint(canvas: HTMLCanvasElement, caption: string, seconds: number): void {
  styles();
  dropPrint();
  const root = el('photo-print');
  const copy = document.createElement('canvas');
  copy.width = canvas.width; copy.height = canvas.height;
  copy.getContext('2d')?.drawImage(canvas, 0, 0);
  root.append(copy, el('chemie'), el('text', caption));
  document.body.append(root);
  current = root;
  void root.offsetWidth;
  root.classList.add('on');
  setTimeout(() => { if (current === root) dropPrint(); }, seconds * 1000);
}
export function dropPrint(): void {
  const r = current;
  current = null;
  if (!r) return;
  r.classList.add('off');
  setTimeout(() => r.remove(), 600);
}

export interface LockHost {
  code: string;
  /** Die Fotos in der Reihenfolge der Zahlen; null = noch nicht gemacht. */
  pictures: (HTMLCanvasElement | null)[];
  /** Zeile unter den Walzen, je nach Gerät. */
  footer: string;
  openLabel: string;
  tick(): void;
  wrong(): void;
}
/** Zahlenschloss. true = geöffnet, false = weggegangen. Tasten: Ziffern, Pfeile oder WASD, Enter/E, Esc; Maus: Walzen anklicken. */
export function runLock(h: LockHost): Promise<boolean> {
  styles();
  return new Promise((resolve) => {
    const digits = [0, 0, 0, 0];
    let at = 0, done = false;
    const root = el(''); root.id = 'photo-lock';
    const pics = el('bilder');
    h.pictures.forEach((p, i) => {
      const box = el('bild');
      if (p) { const c = document.createElement('canvas'); c.width = p.width; c.height = p.height; c.getContext('2d')?.drawImage(p, 0, 0); box.append(c); } else box.append(el('leer'));
      box.append(el('', `${i + 1}.`));
      pics.append(box);
    });
    const reels = el('walzen');
    const cells = digits.map((_, i) => {
      const w = el('walze'), up = el('', '▲', 'span'), b = el('', '0', 'b'), down = el('', '▼', 'span');
      w.append(up, b, down);
      up.addEventListener('click', () => { at = i; turn(1); });
      down.addEventListener('click', () => { at = i; turn(-1); });
      b.addEventListener('click', () => { at = i; draw(); });
      reels.append(w);
      return w;
    });
    const open = el('auf', h.openLabel);
    open.addEventListener('click', () => tryIt());
    root.append(pics, reels, open, el('fuss', h.footer));
    const draw = (): void => cells.forEach((c, i) => { c.classList.toggle('an', i === at); c.querySelector('b')!.textContent = String(digits[i]); });
    const turn = (by: number): void => { digits[at] = (digits[at] + by + 10) % 10; h.tick(); draw(); };
    const finish = (ok: boolean): void => {
      if (done) return;
      done = true;
      window.removeEventListener('keydown', onKey, true);
      root.remove();
      resolve(ok);
    };
    const tryIt = (): void => {
      if (digits.join('') === h.code) { finish(true); return; }
      reels.classList.remove('falsch'); void reels.offsetWidth; reels.classList.add('falsch');
      h.wrong();
    };
    const onKey = (e: KeyboardEvent): void => {
      const n = /^(?:Digit|Numpad)(\d)$/.exec(e.code);
      if (n && e.isTrusted) { digits[at] = Number(n[1]); at = Math.min(3, at + 1); h.tick(); draw(); }
      else if (['ArrowLeft', 'KeyA'].includes(e.code)) { at = (at + 3) % 4; draw(); }
      else if (['ArrowRight', 'KeyD'].includes(e.code)) { at = (at + 1) % 4; draw(); }
      else if (['ArrowUp', 'KeyW'].includes(e.code)) turn(1);
      else if (['ArrowDown', 'KeyS'].includes(e.code)) turn(-1);
      else if (['Enter', 'KeyE', 'Space'].includes(e.code)) { if (!e.repeat) tryIt(); }
      else if (e.code === 'Escape') finish(false);
      else return;
      e.preventDefault(); e.stopPropagation();
    };
    window.addEventListener('keydown', onKey, true);
    document.body.append(root);
    draw();
  });
}
