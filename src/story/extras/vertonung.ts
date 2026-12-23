/**
 * Zweite Hälfte von act2.foley, „Vertonung“ (docs/story.md, Abschnitt 30): Das Band ist mitgelaufen, und zu dem Band gibt es einen Film.
 * Er zeigt diesen Raum, in diesem Moment, von der Leinwand aus: Man sieht sich selbst am Mikrofon stehen. Dem Film fehlt nur der Ton.
 *
 * Erst die Aufnahme: Drei Stellen spricht der Spieler nach, sobald der Text die Marke erreicht: „Hallo?“, „Wer ist da?“ und einen Schrei.
 * Was im Film hinter ihm geschieht, geschieht nur im Film. Wer sich umdreht, sieht eine geschlossene Tür.
 * Dann die Vorführung: derselbe Film, derselbe Countdown, die eigene Stimme. Nur geht diesmal auch die Tür hinter ihm wirklich auf.
 * Er kennt jeden Einsatz und weiß, dass nach der dritten Eins sein eigener Schrei kommt.
 *
 * Schreien muss niemand: Jede Stimme zählt, und wer schweigt, bekommt einen stummen Film. Der verlangte Schrei kostet nichts (`scream_free`).
 */
import * as THREE from 'three';
import type { FilmOpts, ImBild } from '../../dread/cctv';
import type { Script } from '../script';
import { T } from './text';
import { around, move, sfx, shock, situation } from './util';

const RAUM = 'geraeuschkammer', LEINWAND = 'geraeusch_leinwand', TUER = 'geraeusch_tuer';
/** Wer im Film durch die Tür kommt: der Pförtner, dessen Gesicht selbst eine Tür ist (docs/figuren.md). */
const WER = 'pfoertner';
/** So lange läuft der Text auf die Marke zu, s. Die letzten drei Sekunden zählen herunter. */
export const LAUF = 3.6;
/** So lange wartet die Marke auf eine Stimme. */
const FENSTER = 5;
/** Die drei Stellen: Text im Film, Name der Aufnahme, was zu hören ist, wenn der Spieler geschwiegen hat. */
export const STELLEN = [
  { text: 'A2_VER_C1', clip: 'FILM_1', sub: 'SUB_91' },
  { text: 'A2_VER_C2', clip: 'FILM_2', sub: 'SUB_92' },
  { text: 'A2_VER_C3', clip: 'FILM_3', sub: 'SUB_93' },
] as const;

const MARKE = 0.24, SAND = '#f0d9a8', DUNKEL = '#120c07', ROT = '#e2543a';
const SCHRIFT = (px: number): string => `${px}px VT323, monospace`;

/** Was gerade über dem Film steht. */
export interface Schrift {
  /** Zwischentitel: große Zeile, kleine Zeile. */
  titel?: [string, string];
  /** Vorspann: Ziffer, Beschriftung und wie weit der Zeiger ist (0 bis 1). */
  zahl?: { n: number; wort: string; u: number };
  /** Lauftext: Sekunden bis zur Marke (negativ: er steht auf der Marke). `an`: Aufnahme läuft. `ton`: Es war eine Stimme zu hören. */
  takt?: { text: string; rest: number; an: boolean; ton: number };
}

/** Linke Kante des Lauftexts als Anteil der Breite. An der Marke bleibt er stehen. */
export const laufX = (rest: number): number => MARKE + Math.max(0, rest) * 0.27;
/** Ziffer im Countdown, 0 = keine. */
export const ziffer = (rest: number): number => (rest > 0 && rest <= 3 ? Math.ceil(rest) : 0);

function kreis(g: CanvasRenderingContext2D, x: number, y: number, r: number, n: number, u: number): void {
  g.strokeStyle = SAND; g.lineWidth = Math.max(2, r * 0.035);
  for (const k of [1, 0.88]) { g.beginPath(); g.arc(x, y, r * k, 0, Math.PI * 2); g.stroke(); }
  g.globalAlpha = 0.28; g.fillStyle = SAND;
  g.beginPath(); g.moveTo(x, y); g.arc(x, y, r * 0.88, -Math.PI / 2, -Math.PI / 2 + u * Math.PI * 2); g.fill();
  g.globalAlpha = 1;
  g.font = SCHRIFT(Math.round(r * 1.7)); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(String(n), x, y + r * 0.04);
}

export function male(g: CanvasRenderingContext2D, w: number, h: number, b: Schrift): void {
  if (b.titel) {
    g.fillStyle = 'rgba(14,9,5,0.94)'; g.fillRect(-4, -4, w + 8, h + 8);
    g.fillStyle = SAND; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = SCHRIFT(86); g.fillText(b.titel[0], w / 2, h * 0.42, w * 0.86);
    g.font = SCHRIFT(38); g.fillText(b.titel[1], w / 2, h * 0.62, w * 0.86);
    g.strokeStyle = SAND; g.lineWidth = 3; g.strokeRect(w * 0.05, h * 0.07, w * 0.9, h * 0.86);
    return;
  }
  if (b.zahl) {
    g.fillStyle = 'rgba(14,9,5,0.94)'; g.fillRect(-4, -4, w + 8, h + 8);
    g.strokeStyle = SAND; g.lineWidth = 2; g.globalAlpha = 0.5;
    g.beginPath(); g.moveTo(0, h * 0.44); g.lineTo(w, h * 0.44); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke(); g.globalAlpha = 1;
    kreis(g, w / 2, h * 0.44, h * 0.32, b.zahl.n, b.zahl.u);
    g.font = SCHRIFT(44); g.fillText(b.zahl.wort, w / 2, h * 0.89, w * 0.8);
  }
  const t = b.takt;
  if (!t) return;
  // Lichtspur mit dem Text, wie im Synchronstudio: Er läuft auf die Marke zu, dort wird gesprochen.
  const y = h * 0.8, hoch = h * 0.17, x = w * laufX(t.rest), jetzt = t.rest <= 0;
  g.fillStyle = 'rgba(14,9,5,0.72)'; g.fillRect(-4, y, w + 8, hoch);
  g.strokeStyle = 'rgba(240,217,168,0.35)'; g.lineWidth = 2;
  for (const k of [0, 1]) { g.beginPath(); g.moveTo(-4, y + hoch * k); g.lineTo(w + 4, y + hoch * k); g.stroke(); }
  g.font = SCHRIFT(64); g.textAlign = 'left'; g.textBaseline = 'middle';
  const breit = g.measureText(t.text).width;
  if (jetzt) { g.fillStyle = t.an ? ROT : SAND; g.fillRect(x, y + 5, breit + 26, hoch - 10); }
  g.fillStyle = jetzt ? DUNKEL : SAND; g.fillText(t.text, x + 13, y + hoch / 2 + 3);
  // Die Marke
  g.fillStyle = jetzt && t.an ? ROT : SAND; g.fillRect(w * MARKE - 4, y - 14, 5, hoch + 28);
  const n = ziffer(t.rest);
  if (n) { g.fillStyle = SAND; kreis(g, w * 0.86, h * 0.2, h * 0.13, n, t.rest > 0 ? 1 - (t.rest % 1 || 1) : 1); }
  if (t.an) { // Aufnahmepunkt, wächst mit der Stimme
    g.fillStyle = ROT; g.beginPath(); g.arc(w * 0.09, h * 0.13, 11 + t.ton * 12, 0, Math.PI * 2); g.fill();
    g.font = SCHRIFT(40); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(T('A2_VER_REC'), w * 0.14, h * 0.135);
  }
}

export interface Ergebnis { /** Wie viele der drei Stellen eine Stimme bekommen haben. */ gesagt: number }

/** `geraeusche`: die fünf Geräusche des Spielers, für den Vorspann (abspielen und Name). */
export const vertonung = (s: Script, geraeusche: { play: () => void; wort: string }[]): Promise<Ergebnis> => situation(s, 'vertonung', () => film(s, geraeusche));

async function film(s: Script, geraeusche: { play: () => void; wort: string }[]): Promise<Ergebnis> {
  const { ctx } = s, clips = ctx.services.get('clips'), cctv = ctx.services.tryGet('cctv'), welt = ctx.services.tryGet('worldStage')?.world;
  const raum = welt?.room(RAUM)?.def, tuer = welt?.prop(TUER), blatt = tuer?.group.getObjectByName('blatt');
  const schirm = s.obj('foley.screen')?.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, -1.0, 0));
  const welt3 = (x: number, z: number): [number, number] => [(raum?.x ?? 0) + x, (raum?.z ?? 0) + z];
  const tor = welt3(1.55, 1.35); // in der Tür
  const b: Schrift = {};
  const jetzt = (): number => ctx.time.now;
  const gesagt = [false, false, false];

  /** Wie weit die Tür im Bild offen steht (0 bis 1), gleich ob sie es wirklich ist. */
  let auf = 0, soll = 0;
  let gast: ImBild | null = null;
  /** Jemand steht im Bild `d` Meter hinter dem Spieler (0: in der Tür). */
  const steht = (d: number | null, extra: Partial<ImBild> = {}): void => {
    if (d === null) gast = null;
    else if (d === 0) gast = { wer: WER, x: tor[0], z: tor[1], ...extra };
    else { // auf der Linie von der Tür zum Spieler, zuletzt genau hinter ihm
      const p = ctx.player.position, k = Math.min(1, d / 2), hx = p.x - 0.12, hz = p.z - 0.62;
      gast = { wer: WER, x: hx + (tor[0] - hx) * k, z: hz + (tor[1] - hz) * k, ...extra };
    }
    cctv?.gast(gast);
  };
  const opts: FilmOpts = { hoehe: 1.75, male: (g, w, h) => male(g, w, h, b) };

  const titel = async (gross: string, klein: string, seconds: number): Promise<void> => { b.titel = [T(gross), T(klein)]; sfx(s, 'switch', 'foley.screen', 0.6); await s.wait(seconds); b.titel = undefined; };
  /** Der Text läuft auf die Marke zu, ein Klick je Ziffer. Kommt zurück, wenn er da ist. `beiZiffer`: 3, 2, 1. */
  const lauf = async (i: number, an: boolean, beiZiffer?: (n: number) => void): Promise<void> => {
    const ende = jetzt() + LAUF, t = (b.takt = { text: T(STELLEN[i].text), rest: LAUF, an, ton: 0 });
    let zuletzt = 0;
    const stop = s.every(() => {
      t.rest = ende - jetzt();
      const n = ziffer(t.rest);
      if (n && n !== zuletzt) { zuletzt = n; sfx(s, 'clock_tick', 'foley.screen', 1.2); beiZiffer?.(n); }
    });
    try { await s.until(() => jetzt() >= ende); } finally { stop(); t.rest = 0; }
  };
  /** Eine Stelle aufnehmen. Wer früh dran ist, wird trotzdem gehört: Das Band läuft ab der Eins. */
  const aufnahme = async (i: number, beiZiffer?: (n: number) => void): Promise<void> => {
    const mic = ctx.sensors.mic;
    let take: { stop(): Promise<boolean> } | undefined, da = 0, still = 0;
    const horch = s.every((dt) => {
      const an = !!take && (mic.speaking || mic.screaming || ['whisper', 'speech', 'shout'].includes(mic.voiceClass));
      if (an) { da += dt; still = 0; } else still += dt;
      if (b.takt) b.takt.ton += ((an ? 1 : 0) - b.takt.ton) * Math.min(1, dt * 12);
      cctv?.spricht(an ? 0.7 : 0);
    });
    const g = s.goal(T(i === 2 ? 'ZIEL_FIL_3' : 'ZIEL_FIL_2', { text: T(STELLEN[i].text) }), { kind: 'do', sense: i === 2 ? 'shout' : 'speak' });
    try {
      await lauf(i, true, (n) => { if (n === 1) take = clips.take(STELLEN[i].clip, FENSTER + 3); beiZiffer?.(n); });
      await s.until(() => da > 0.12 && still > 0.55, da > 0.12 ? 3 : FENSTER);
    } finally { horch(); s.clearGoal(g); cctv?.spricht(0); }
    const ok = await take?.stop();
    s.check();
    gesagt[i] = ok === true || da > 0.12;
    if (!gesagt[i]) { b.takt!.text = T('A2_VER_OT'); await s.wait(1.1); }
    b.takt = undefined;
  };
  /** Eine Stelle vorführen. Ohne Aufnahme bleibt der Mund im Film trotzdem offen. */
  const ton = (i: number, at: THREE.Vector3 | undefined, effect: string, volume: number): void => {
    const h = clips.play(STELLEN[i].clip, { effect, volume, position: at, fear: 0 });
    if (gesagt[i]) s.sub(STELLEN[i].sub); else s.sub('SUB_94');
    if (!h) sfx(s, i === 2 ? (gesagt[i] ? 'gasp' : 'breath') : gesagt[i] ? 'whisper' : 'tape_garble', at, volume);
    const dauer = Math.min(2.5, clips.getAudio(STELLEN[i].clip)?.duration ?? 1.1), t0 = jetzt();
    const stop = s.every(() => { const t = jetzt() - t0; cctv?.spricht(t < dauer ? 0.45 + 0.4 * Math.abs(Math.sin(t * 11)) : 0); if (t > dauer) stop(); });
  };

  ctx.player.movementLocked = true;
  ctx.flags.set('scream_free', true);
  const tick = s.every((dt) => { auf += (soll - auf) * Math.min(1, dt * 1.4); });
  let echt = false;
  try {
    s.cue('torch:off');
    s.cue(`room.lights:${RAUM}`, { on: false });
    move(s, LEINWAND, 'setDown', true);
    sfx(s, 'drag', 'foley.screen', 0.7);
    if (schirm) void ctx.player.lookAt(schirm, 1.2);
    await s.say('A2_FOL_13');
    b.titel = ['', ''];
    const an = cctv?.start({ monitor: LEINWAND, corner: [2.6, 4.7], label: '', film: opts }) ?? false;
    if (an && blatt) cctv?.nurImBild(() => { const y = blatt.rotation.y; blatt.rotation.y = -auf * 1.5; tuer!.group.updateMatrixWorld(true); return () => { blatt.rotation.y = y; tuer!.group.updateMatrixWorld(true); }; });
    sfx(s, 'tape_play', 'foley.screen');
    await s.wait(0.5);
    b.titel = undefined;
    // Vorspann: rückwärts gezählt mit den fünf Geräuschen, die er gerade gemacht hat
    for (let k = 0; k < geraeusche.length; k++) {
      const z = (b.zahl = { n: geraeusche.length - k, wort: geraeusche[k].wort, u: 0 }), t0 = jetzt();
      geraeusche[k].play();
      const stop = s.every(() => { z.u = Math.min(1, (jetzt() - t0) / 0.95); });
      await s.wait(0.95); stop();
    }
    b.zahl = undefined;
    await titel('A2_VER_T1', 'A2_VER_T1B', 2.4);
    await s.wait(1.6); // Man sieht sich selbst stehen

    await aufnahme(0);
    await s.wait(0.7);
    soll = 1; // Im Film geht hinter ihm die Tür auf. Kein Laut.
    await s.wait(1.5);
    await aufnahme(1);
    steht(0);
    await s.wait(1.8);
    await aufnahme(2, (n) => steht([0, 0.35, 1.0, 1.7][n]));
    await s.wait(0.5);
    ctx.flags.set('scream_free', false);
    cctv?.blende(0);
    steht(null); soll = auf = 0;
    await titel('A2_VER_T2', 'A2_VER_T2B', 2.6);

    // Die Vorführung. Dasselbe noch einmal, mit Ton, und diesmal nicht nur im Film.
    cctv?.blende(1);
    await s.wait(1.2);
    await lauf(0, false); ton(0, schirm, 'tape', 1);
    await s.wait(1.9);
    b.takt = undefined;
    soll = 1; echt = true;
    sfx(s, 'knock', 'foley.door', 0.5);
    sfx(s, 'door_creak', 'foley.door', 1.2);
    move(s, 'foley.door', 'swing', 1);
    await s.wait(1.6);
    await lauf(1, false); ton(1, schirm, 'tape', 1);
    await s.wait(0.5);
    steht(0);
    await s.wait(1.6);
    b.takt = undefined;
    await lauf(2, false, (n) => { steht([0, 0.35, 1.0, 1.7][n]); sfx(s, 'footstep', around(s, 180, [0, 0.8, 1.6, 2.6][n]), 1.6); });
    // Auf der Marke: schwarz. Dann der eigene Schrei, von hinten.
    cctv?.blende(0); b.takt = undefined;
    await s.wait(0.9);
    const hinten = around(s, 180, 0.8, 1.6), f = ctx.player.forward().setY(0).normalize(), p = ctx.player.position;
    s.cue('actor.place:foley_gast', { room: RAUM, wx: p.x - f.x * 0.95, wz: p.z - f.z * 0.95, face: true, params: { wer: WER } });
    move(s, 'foley_gast', 'setFace', 'schrei');
    steht(0.35, { gesicht: 'schrei', pose: 'packen' });
    cctv?.blende(1.25);
    ton(2, hinten, 'plain', 1.25);
    shock(s, 'film_schrei', 1);
    await s.wait(0.95);
    cctv?.blende(0);
    cctv?.stop();
    move(s, LEINWAND, 'setTexture', null);
    await s.wait(0.5);
    s.cue('torch:on');
    ctx.player.movementLocked = false;
    // Wer sich umdreht, sieht ihn noch. Einen Augenblick lang.
    let gesehen = 0;
    const blick = s.every((dt) => { if (s.lookingAt('foley_gast', 28)) gesehen += dt; });
    await s.until(() => gesehen > 0.7, 5);
    blick();
    sfx(s, 'flicker'); s.cue('torch:off');
    await s.wait(0.35);
    s.cue('actor.hide:foley_gast'); s.cue('torch:on');
    return { gesagt: gesagt.filter(Boolean).length };
  } finally {
    tick();
    ctx.flags.set('scream_free', false);
    ctx.player.movementLocked = false;
    cctv?.stop();
    move(s, LEINWAND, 'setTexture', null);
    move(s, LEINWAND, 'setDown', false);
    s.cue('actor.hide:foley_gast');
    s.cue('torch:on');
    if (!echt) move(s, 'foley.door', 'swing', 0);
  }
}
