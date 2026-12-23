/**
 * act3.slides, „Lichtbildvortrag“ (Fassung 5): Im leeren Sendesaal läuft Morgenroths Diaprojektor. Er schaltet weiter, wenn jemand
 * blinzelt. Auf manchen Bildern steht der Nachhall: Auf einem Foto kann er sich nicht verstecken. Solange der Spieler hinsieht,
 * bleibt er im Bild. Blinzelt er, ist das Bild leer, und im Saal sitzt einer mehr. Der Saal füllt sich mit jedem Lidschlag;
 * dieses Publikum bleibt für die Sendung (act3.show).
 *
 * Ohne Kamera zählt die Taste J. Die Bilder liegen in public/dia, die Gestalt wird erst hier hineingemalt.
 */
import { scene, type Script } from '../script';
import { T } from './text';
import { move, sfx, shock, situation } from './util';

const W = 840, H = 560;
export const SCREEN = 'saal_leinwand';
/** Wer sich wann setzt: erst weit weg, dann näher. Platz 12 ist der neben dem Spieler und kommt zuletzt. */
export const ARRIVALS = [0, 6, 3, 13, 11, 2, 7, 4, 8, 1, 10, 5, 9];
export const NEIGHBOUR = 12;

/** Gestalt im Bild: Mitte des Kopfs und Körperhöhe als Anteil der Bildhöhe. `cut`: ab hier (Anteil) verdeckt sie etwas. */
interface Shape { x: number; y: number; size: number; alpha: number; cut: number }
export interface Slide {
  img: string | null;
  /** Beschriftung auf dem Rahmen. */
  caption: string;
  /** Junas Satz dazu. */
  line?: string;
  figure?: Shape;
  /** So lange nicht blinzeln (s). */
  hold?: number;
}

export const SLIDES: Slide[] = [
  { img: null, caption: 'A3_DIA_K1' },
  { img: 'kueche', caption: 'A3_DIA_K3', line: 'A3_DIA_05', figure: { x: 0.93, y: 0.16, size: 0.95, alpha: 0.8, cut: 0.36 }, hold: 5 },
  { img: 'meer', caption: 'A3_DIA_K4', line: 'A3_DIA_07' },
  { img: 'auto', caption: 'A3_DIA_K6', line: 'A3_DIA_08' },
  { img: 'weihnacht', caption: 'A3_DIA_K7', line: 'A3_DIA_09', figure: { x: 0.165, y: 0.16, size: 0.6, alpha: 0.6, cut: 0.78 }, hold: 7 },
  { img: 'vierzig', caption: 'A3_DIA_K8', line: 'A3_DIA_10' },
];
/** Beim ersten Bild mit Gestalt erklärt Juna die Regel. */
const LEARN = SLIDES.findIndex((d) => d.figure);

/** Blasse, unscharfe Gestalt: klein gemalt und groß gezogen, damit sie so weich ist wie das Foto. */
function paintFigure(g: CanvasRenderingContext2D, f: Shape): void {
  const k = 6, c = document.createElement('canvas');
  c.width = W / k; c.height = H / k;
  const q = c.getContext('2d');
  if (!q) return;
  const x = (f.x * W) / k, y = (f.y * H) / k, u = (f.size * H) / k;
  q.fillStyle = '#0b0807';
  q.beginPath(); q.moveTo(x - u * 0.05, y + u * 0.08); q.quadraticCurveTo(x - u * 0.17, y + u * 0.15, x - u * 0.16, y + u);
  q.lineTo(x + u * 0.16, y + u); q.quadraticCurveTo(x + u * 0.17, y + u * 0.15, x + u * 0.05, y + u * 0.08); q.fill();
  q.fillStyle = '#b9ab92'; q.beginPath(); q.ellipse(x, y, u * 0.065, u * 0.09, 0.12, 0, Math.PI * 2); q.fill();
  q.fillStyle = 'rgba(20,12,8,.75)';
  for (const s of [-1, 1]) { q.beginPath(); q.ellipse(x + s * u * 0.026, y - u * 0.012, u * 0.016, u * 0.011, 0, 0, Math.PI * 2); q.fill(); }
  g.save();
  g.beginPath(); g.rect(0, 0, W, f.cut * H); g.clip();
  g.globalAlpha = f.alpha; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(c, 0, 0, W, H);
  g.restore();
}

function loadImages(): Map<string, HTMLImageElement> {
  const out = new Map<string, HTMLImageElement>();
  if (typeof Image === 'undefined') return out;
  for (const name of [...SLIDES.flatMap((d) => d.img ?? []), 'saal']) {
    const i = new Image();
    i.src = `${import.meta.env.BASE_URL}dia/${name}.webp`;
    out.set(name, i);
  }
  return out;
}

/** Ein Dia auf die Leinwand: Bild, Gestalt, runde Rahmenecken, Beschriftung von Hand. */
function project(s: Script, images: Map<string, HTMLImageElement>, d: Slide, withFigure: boolean): void {
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d');
  if (!g) return;
  const img = d.img ? images.get(d.img) : null;
  g.fillStyle = '#d9c9a2'; g.fillRect(0, 0, W, H);
  // Fehlt das Bild, bleibt ein leeres, warmes Dia: Die Aufgabe geht trotzdem.
  if (img?.complete && img.naturalWidth) g.drawImage(img, 0, 0, W, H);
  if (withFigure && d.figure) paintFigure(g, d.figure);
  const text = T(d.caption);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (d.img) {
    g.font = '500 26px "Courier New", monospace';
    const w = g.measureText(text).width + 28;
    g.fillStyle = 'rgba(12,8,6,.62)'; g.fillRect(W / 2 - w / 2, H - 50, w, 36);
    g.fillStyle = '#f0e2bd'; g.fillText(text, W / 2, H - 31);
  } else {
    g.fillStyle = '#3a2417'; g.font = '700 44px "Courier New", monospace';
    text.split(' · ').forEach((l, i, a) => g.fillText(l, W / 2, H / 2 + (i - (a.length - 1) / 2) * 62));
  }
  s.cue(`prop.image:${SCREEN}`, { canvas });
}

export const slides = scene('act3.slides', 'act3', { spawn: 'booth2', next: 'act3.show', checkpoint: true, decay: 0.77 }, async (s) => {
  const { ctx } = s;
  const cam = ctx.sensors.camera;
  const images = loadImages();
  const queue = [...ARRIVALS];
  for (const i of [...ARRIVALS, NEIGHBOUR]) s.cue(`prop.show:saal_r_${i}`, { on: false });
  /** Einer mehr im Publikum. Leise, wenn er nur mit dem Bild gekommen ist. */
  const arrive = (loud: boolean): void => {
    const i = queue.shift();
    if (i === undefined) return;
    s.cue(`prop.show:saal_r_${i}`, { on: true });
    if (loud) { move(s, 'saal_pfeifen', 'gast', i); sfx(s, 'bed_creak', `saal_r_${i}`, 0.9); move(s, `saal_r_${i}`, 'lookAt', ctx.player.position.x, ctx.player.position.z, 170); }
  };
  const click = (): void => { move(s, 'saal_projektor', 'click'); sfx(s, 'switch', 'saal_projektor', 0.9); };
  const blinked = (): (() => boolean) => { const n = cam.blinkCount; return () => cam.blinkCount > n; };

  s.cue(`room.lights:sendesaal`, { on: false });
  // Im dunklen Saal leuchtet nur der Trichter über dem reservierten Platz.
  move(s, 'saal_pfeifen', 'still'); move(s, 'saal_pfeifen', 'platz', true);
  move(s, SCREEN, 'setDown', true);
  s.cue('prop.on:saal_projektor', { on: true });
  await s.lead('zone.sendesaal', T('ZIEL_DIA_1'), () => s.say('A3_DIA_01'));
  s.cue('sfx:tape_play');
  await s.lead('slides.seat', T('ZIEL_DIA_2'), () => s.say('A3_DIA_02'), { kind: 'use', prompt: T('ZIEL_DIA_2P') });
  await s.interact('slides.seat', T('ZIEL_DIA_2P'), { fallbackWait: 1, goal: T('ZIEL_DIA_2') });
  s.cue('torch:off');
  move(s, 'saal_pfeifen', 'platz', false);
  s.cue('ambient:0.3');
  ctx.player.movementLocked = true;
  const screen = s.obj('slides.screen');
  if (screen) void ctx.player.lookAt(screen.getWorldPosition(screen.position.clone()), 1.2);
  let escaped = 0;
  try {
    project(s, images, SLIDES[0], false);
    click();
    s.brief('slides');
    await s.say('A3_DIA_03');
    await situation(s, 'dias', async () => {
      for (const [n, d] of SLIDES.entries()) {
        if (n > 0) { project(s, images, d, true); click(); }
        if (d.line) await s.say(d.line);
        if (!d.figure) {
          if (n > 0 && !d.line) await s.wait(1.2);
          // Ein Lidschlag schaltet weiter. Wer nie blinzelt, wartet höchstens acht Sekunden.
          const done = blinked();
          await s.task(T('ZIEL_DIA_3'), () => s.until(done, 8), { kind: 'do', sense: 'blink', rule: 'slides' });
          arrive(false);
          continue;
        }
        if (n === LEARN) await s.say('A3_DIA_06');
        else await s.wait(0.8);
        const slip = blinked();
        const lost = await s.task(T('ZIEL_DIA_4'), () => s.until(slip, d.hold), { kind: 'do', sense: 'noBlink', rule: 'slides' });
        if (lost) {
          escaped++;
          project(s, images, d, false);
          ctx.completeness.give('give.blink', 3);
          arrive(true); arrive(false);
          await s.say(escaped === 1 ? 'A3_DIA_X1' : 'A3_DIA_X2');
        } else {
          sfx(s, 'task_ok', undefined, 0.5);
          arrive(false);
          await s.say(n === LEARN ? 'A3_DIA_R1' : 'A3_DIA_R2');
        }
      }
      // Das letzte Dia: dieser Saal, von hinten, jetzt.
      // Der Platz direkt vor dem Spieler bleibt bis zum Dunkel frei, sonst verdeckt er das Bild.
      while (queue.length > 1) arrive(false);
      project(s, images, { img: 'saal', caption: 'A3_DIA_K9' }, false);
      click();
      await s.wait(1.2);
      await s.say('A3_DIA_12');
      const slip = blinked();
      await s.task(T('ZIEL_DIA_4'), () => s.until(slip, 6), { kind: 'do', sense: 'noBlink', rule: 'slides' });
      // Lampe durchgebrannt. Als das Licht kommt, ist kein Platz mehr frei.
      s.cue(`prop.image:${SCREEN}`);
      s.cue('prop.on:saal_projektor', { on: false });
      s.cue('ambient:0.05');
      sfx(s, 'power_down');
      arrive(false);
      s.cue(`prop.show:saal_r_${NEIGHBOUR}`, { on: true });
      s.cue(`prop.change:saal_r_${NEIGHBOUR}`, { params: { pose: 'sitzen', color: 'paper' } });
      await s.wait(1.6);
      sfx(s, 'breath', `saal_r_${NEIGHBOUR}`, 1);
      await s.wait(1.4);
      for (const i of [...ARRIVALS, NEIGHBOUR]) move(s, `saal_r_${i}`, 'lookAt', ctx.player.position.x, ctx.player.position.z, 175);
      s.cue('room.lights:sendesaal', { on: true });
      s.cue('ambient:1');
      s.cue('sfx:flicker');
      const next = s.obj(`saal_r_${NEIGHBOUR}`);
      if (next) { const p = next.getWorldPosition(next.position.clone()); p.y += 1.15; void ctx.player.lookAt(p, 0.45); }
      shock(s, 'dia_nachbar', 0.9);
      await s.wait(2.4);
    });
    if (escaped === 0) ctx.completeness.erase(4);
    for (const i of [...ARRIVALS, NEIGHBOUR]) move(s, `saal_r_${i}`, 'setHead', 0, 0, 0);
    await s.say('A3_DIA_13');
  } finally {
    ctx.player.movementLocked = false;
    move(s, 'saal_pfeifen', 'platz', false); move(s, 'saal_pfeifen', 'still');
    s.cue('torch:on');
    s.cue('ambient:1');
    s.cue(`prop.image:${SCREEN}`);
    s.cue('prop.on:saal_projektor', { on: false });
    move(s, SCREEN, 'setDown', false);
  }
  s.next();
});
