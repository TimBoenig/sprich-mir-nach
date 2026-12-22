/** Oberfläche der Sofortbildkamera: Sucher, der Abzug, der sich langsam entwickelt, und das Zahlenschloss. */
const CSS = `
#photo-finder{position:fixed;inset:0;z-index:20;pointer-events:none;opacity:0;transition:opacity .12s;display:flex;align-items:center;justify-content:center}
#photo-finder.on{opacity:1}
#photo-finder .rahmen{position:relative;width:72vmin;height:72vmin;border-radius:3vmin;box-shadow:0 0 0 200vmax rgba(6,5,4,.62),inset 0 0 6vmin rgba(0,0,0,.6)}
#photo-finder i{position:absolute;width:7vmin;height:7vmin;border:solid rgba(255,244,214,.8);border-width:0}
#photo-finder i:nth-child(1){left:5vmin;top:5vmin;border-left-width:3px;border-top-width:3px}
#photo-finder i:nth-child(2){right:5vmin;top:5vmin;border-right-width:3px;border-top-width:3px}
#photo-finder i:nth-child(3){left:5vmin;bottom:5vmin;border-left-width:3px;border-bottom-width:3px}
#photo-finder i:nth-child(4){right:5vmin;bottom:5vmin;border-right-width:3px;border-bottom-width:3px}
#photo-finder .skala{position:absolute;right:-5vmin;top:20%;height:60%;width:1.4vmin;border-radius:1vmin;background:linear-gradient(#e2543a,#e2b04a 35%,#3a6466)}
#photo-finder .nadel{position:absolute;right:-7vmin;width:5vmin;height:3px;background:#fff4d6;bottom:20%;transition:bottom .12s linear}
#photo-finder .rahmen::after{content:'';position:absolute;inset:0;border-radius:3vmin;border:4px solid transparent;transition:border-color .1s}
#photo-finder.bereit .rahmen::after{border-color:#9be08a}
#photo-finder .wort{position:absolute;left:50%;top:3vmin;transform:translateX(-50%);padding:.2em .8em;border-radius:.3em;background:rgba(12,10,8,.78);color:#fff4d6;font:max(18px,2.6vmin)/1.5 'Courier New',ui-monospace,monospace;white-space:nowrap}
#photo-finder.bereit .wort{background:#9be08a;color:#12200d}
#photo-finder .pfeil{position:absolute;color:#e2b04a;font-size:8vmin;line-height:1;text-shadow:0 0 1vmin #000}
#photo-finder .pfeil.left{left:2vmin;top:46%} #photo-finder .pfeil.right{right:2vmin;top:46%}
#photo-finder .pfeil.up{left:50%;top:11vmin;transform:translateX(-50%)} #photo-finder .pfeil.down{left:50%;bottom:11vmin;transform:translateX(-50%)}
#photo-finder .tasten{position:absolute;left:50%;bottom:2.5vmin;transform:translateX(-50%);padding:.2em .8em;border-radius:.3em;background:rgba(12,10,8,.78);color:#fff4d6;font:max(16px,2.1vmin)/1.5 'Courier New',ui-monospace,monospace;white-space:nowrap}
#photo-finder .streifen{position:absolute;left:calc(100% + 9vmin);top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:1.4vmin}
#photo-finder .streifen div{position:relative;width:12vmin;height:12vmin;background:#efe6d2;padding:.7vmin;box-sizing:border-box;color:#33261b;font:bold 5vmin/10.6vmin 'Courier New',ui-monospace,monospace;text-align:center}
#photo-finder .streifen div.leer{background:rgba(20,17,14,.75);color:rgba(255,244,214,.55);outline:2px dashed rgba(255,244,214,.4)}
#photo-finder .streifen canvas{display:block;width:100%;height:100%}
.photo-print{position:fixed;left:50%;top:45%;z-index:21;pointer-events:none;width:58vmin;padding:2.2vmin 2.2vmin 0;border-radius:.5vmin;background:radial-gradient(circle at 88% 96%,rgba(120,74,30,.28),transparent 22%),linear-gradient(105deg,#e2d6b6,#d9cba6 60%,#cbbb92);box-shadow:0 12px 34px rgba(0,0,0,.65);transform:translate(-50%,-150vh) rotate(6deg);transition:transform .55s cubic-bezier(.2,.8,.3,1),opacity .5s;font-family:'Segoe Print','Bradley Hand','Comic Sans MS',cursive}
.photo-print.on{transform:translate(-50%,-50%) rotate(-1.5deg)}
.photo-print.on.klein{transform:translate(calc(50vw - 78%),-50%) scale(.52) rotate(3deg)}
.photo-print.off{opacity:0}
.photo-print canvas{display:block;width:100%;aspect-ratio:1;background:#1b2622}
.photo-print .chemie{position:absolute;left:2.2vmin;right:2.2vmin;top:2.2vmin;aspect-ratio:1;background:#26332e;transition:opacity 1.3s ease-in .2s}
.photo-print.on .chemie{opacity:0}
.photo-print::after{content:'';position:absolute;left:2.2vmin;right:2.2vmin;top:2.2vmin;aspect-ratio:1;box-shadow:inset 0 0 0 1px rgba(30,20,10,.55),inset 0 0 5vmin rgba(40,22,8,.45);background:linear-gradient(118deg,transparent 32%,rgba(255,244,214,.09) 38%,rgba(255,244,214,.03) 52%,transparent 54%)}
.photo-print div.text{min-height:2em;line-height:2em;text-align:center;font-size:max(20px,3.6vmin);color:#33261b}
.photo-print.klein div.text{font-size:max(34px,4.4vmin)}
#photo-lock{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4vmin;background:rgba(8,7,6,.9);color:#f3e6c4;font-family:'Courier New',ui-monospace,monospace}
#photo-lock .bilder{display:flex;gap:2vmin}
#photo-lock .bild{width:min(19vmin,21vw);padding:1vmin 1vmin 0;background:linear-gradient(105deg,#e2d6b6,#cbbb92);box-shadow:0 1vmin 2.4vmin rgba(0,0,0,.55);color:#33261b;text-align:center;font-size:max(16px,2vmin);line-height:2em}
#photo-lock .bild:nth-child(odd){transform:rotate(-2deg)} #photo-lock .bild:nth-child(even){transform:rotate(1.5deg)}
#photo-lock .bild canvas,#photo-lock .bild .leer{display:block;width:100%;aspect-ratio:1;background:#1b1916}
#photo-lock .walzen{display:flex;gap:1.6vmin;position:relative;padding:4vmin 6vmin 2.4vmin;border-radius:1.6vmin;background:radial-gradient(circle at 2vmin 2vmin,#bdb59c .75vmin,transparent .85vmin),radial-gradient(circle at calc(100% - 2vmin) 2vmin,#bdb59c .75vmin,transparent .85vmin),radial-gradient(circle at 2vmin calc(100% - 2vmin),#bdb59c .75vmin,transparent .85vmin),radial-gradient(circle at calc(100% - 2vmin) calc(100% - 2vmin),#bdb59c .75vmin,transparent .85vmin),linear-gradient(170deg,#2f6f72,#20565a 45%,#153d40);box-shadow:inset 0 .3vmin 0 rgba(170,220,210,.28),inset 0 -.5vmin 0 rgba(0,0,0,.35),0 2vmin 5vmin rgba(0,0,0,.65)}
#photo-lock .walzen::before{content:'MORGENROT';position:absolute;left:50%;top:.8vmin;transform:translateX(-50%);padding:0 1.2vmin;background:#8f2f1c;color:#ead9b0;font:700 1.7vmin/2.4vmin Helvetica,Arial,sans-serif;letter-spacing:.14em;border-radius:.2vmin}
#photo-lock .walze{width:11vmin;text-align:center;cursor:pointer;user-select:none}
#photo-lock .walze b{display:block;font-size:11vmin;line-height:14vmin;background:linear-gradient(rgba(0,0,0,.85),transparent 34%,rgba(255,240,205,.1) 47%,transparent 62%,rgba(0,0,0,.85)),#24201c;color:#ead9b0;border-radius:.8vmin;border:.5vmin solid #a89f86;box-shadow:inset 0 0 1vmin #000,0 .3vmin .6vmin rgba(0,0,0,.4)}
#photo-lock .walze.an b{border-color:#e2b04a;box-shadow:inset 0 0 1vmin #000,0 0 1.6vmin rgba(226,176,74,.55)}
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

export interface FinderState {
  /** Ausschlag der Nadel, 0 bis 1. */
  level: number;
  /** Ein Motiv ist im Bild. */
  ready: boolean;
  /** Was gerade zu tun ist, und in welche Richtung. */
  text: string;
  turn: 'left' | 'right' | 'up' | 'down' | null;
  /** Bilder einer Reihe, null = fehlt noch. */
  slots: (HTMLCanvasElement | null)[];
  keys: string;
}
const ARROWS = { left: '◀', right: '▶', up: '▲', down: '▼' };
const copyOf = (c: HTMLCanvasElement): HTMLCanvasElement => { const n = document.createElement('canvas'); n.width = c.width; n.height = c.height; n.getContext('2d')?.drawImage(c, 0, 0); return n; };

/** Sucher. `set(null)` blendet ihn aus. */
export function createFinder(): { set(s: FinderState | null): void } {
  let ui: { root: HTMLElement; pin: HTMLElement; word: HTMLElement; arrow: HTMLElement; keys: HTMLElement; strip: HTMLElement } | null = null;
  let shown: (HTMLCanvasElement | null)[] = [];
  const build = () => {
    styles();
    const root = el(''), frame = el('rahmen'), pin = el('nadel'), word = el('wort'), arrow = el('pfeil'), keys = el('tasten'), strip = el('streifen');
    root.id = 'photo-finder';
    for (let i = 0; i < 4; i++) frame.append(el('', '', 'i'));
    frame.append(el('skala'), pin, word, arrow, keys, strip);
    root.append(frame);
    document.body.append(root);
    return { root, pin, word, arrow, keys, strip };
  };
  return {
    set(s) {
      if (!s) { ui?.root.classList.remove('on'); return; }
      const u = (ui ??= build());
      u.root.classList.add('on');
      u.root.classList.toggle('bereit', s.ready);
      u.pin.style.bottom = `${20 + s.level * 60}%`;
      if (u.word.textContent !== s.text) u.word.textContent = s.text;
      if (u.keys.textContent !== s.keys) u.keys.textContent = s.keys;
      u.arrow.className = `pfeil ${s.turn ?? ''}`;
      u.arrow.textContent = s.turn ? ARROWS[s.turn] : '';
      if (s.slots.length !== shown.length || s.slots.some((c, i) => c !== shown[i])) {
        shown = [...s.slots];
        u.strip.replaceChildren(...shown.map((c, i) => { const d = el(c ? '' : 'leer', c ? '' : String(i + 1)); if (c) d.append(copyOf(c)); return d; }));
      }
    },
  };
}

let current: HTMLElement | null = null, big = false, bigFor = 0, smallFor = 0;
/** Liegt der Abzug gerade groß vor dem Spieler? */
export const printIsBig = (): boolean => big;
/** Abzug zeigen: erst `big` Sekunden groß in der Mitte (0 = gar nicht), dann `small` Sekunden klein am Rand. Ein neuer löst den alten ab. */
export function showPrint(canvas: HTMLCanvasElement, caption: string, time: { big: number; small: number }): void {
  styles();
  dropPrint();
  const root = el(`photo-print${time.big ? '' : ' klein'}`);
  root.append(copyOf(canvas), el('chemie'), el('text', caption));
  document.body.append(root);
  current = root; big = time.big > 0;
  void root.offsetWidth;
  root.classList.add('on');
  bigFor = time.big; smallFor = time.small;
}
/** Uhr des Abzugs in Spielzeit: In der Pause bleibt er liegen. */
export function tickPrint(dt: number): void {
  if (!current) return;
  if (big) { if ((bigFor -= dt) <= 0) dockPrint(); } else if ((smallFor -= dt) <= 0) dropPrint();
}
/** Den großen Abzug zur Seite legen. */
export function dockPrint(): void { big = false; current?.classList.add('klein'); }
export function dropPrint(): void {
  const r = current;
  current = null; big = false;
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
