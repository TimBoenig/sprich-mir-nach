/**
 * Blindgang: Augen zu wird zum Laufen. Mit geschlossenen Augen ist das Bild schwarz, man geht auf Junas Summen zu,
 * das hörbar aus einer Richtung kommt. Mit offenen Augen steigt die Vollständigkeit (give.eyesOpen).
 * Zwei Formen: im Gang (ein falsches Summen von hinten, wenn Junas Band stehen bleibt) und im offenen Raum
 * (das falsche Summen kommt aus einer anderen Richtung, wer dort ankommt, gibt).
 */
import * as THREE from 'three';
import type { Script } from '../script';
import { humNotes, humSeconds, type HumKind } from '../hum';

export interface BlindWalkOpts {
  /** Weltname der Stelle, von der Juna summt. */
  target: string;
  /** Ziel erreicht. */
  done: () => boolean;
  /** Bereich, in dem offene Augen kosten. */
  zone: () => boolean;
  /** Prozent je Sekunde mit offenen Augen (Standard 3). */
  cost?: number;
  /** Gang: Stelle hinter dem Spieler, von der der Nachhall einmal falsch summt. */
  fakeBehind?: string;
  /** Offener Raum: Stellen, von denen der Nachhall falsch summt. Wer dort ankommt, gibt 5 %. */
  decoys?: string[];
  lines: {
    /** Nachhall, wenn die Augen im Bereich aufgehen (einmal). */
    opened?: string;
    /** Juna nach dem ersten Drittel. */
    mid?: string;
    /** Falsche Juna zum falschen Summen. */
    fake?: string;
    /** Juna danach. */
    notFake?: string;
    /** Juna zum ersten echten Summen (offener Raum). */
    real?: string;
    /** Clip kurz vor dem Ziel. */
    nearClip?: string;
    /** Nachhall, wenn der Spieler beim falschen Summen ankommt. */
    decoy?: string;
    left: string; right: string; back: string; ahead: string;
  };
  /** Wird aufgerufen, wenn die Augen im Bereich zum ersten Mal aufgehen (Figuren heben die Arme). */
  onOpened?: () => void;
  /** Wird aufgerufen, wenn der Spieler bei einem falschen Summen ankommt. */
  onDecoy?: (name: string) => void;
}

export interface BlindWalkResult { ok: boolean; opened: number; decoys: number }

type Side = 'left' | 'right' | 'ahead' | 'back';

/** Juna: „Nicht aufmachen. Egal was du hörst.“ */
const KEEP_CLOSED = 'A2_BLI_01';

let ownCtx: AudioContext | null = null;

export async function blindWalk(s: Script, o: BlindWalkOpts): Promise<BlindWalkResult> {
  const { ctx } = s;
  const cam = ctx.sensors.camera;
  const ui = ctx.services.get('ui');
  const cost = o.cost ?? 3;
  const posOf = (name: string): THREE.Vector3 | null => s.obj(name)?.getWorldPosition(new THREE.Vector3()) ?? null;
  const target = posOf(o.target);
  if (!target) { await s.wait(2); return { ok: true, opened: 0, decoys: 0 }; }
  const dist = (p: THREE.Vector3): number => Math.hypot(p.x - ctx.player.position.x, p.z - ctx.player.position.z);

  /** Winkel zur Stelle, in Grad: 0 = voraus, positiv = rechts. */
  const angleTo = (p: THREE.Vector3): number => {
    const f = ctx.player.forward();
    const dx = p.x - ctx.player.position.x, dz = p.z - ctx.player.position.z;
    return THREE.MathUtils.radToDeg(Math.atan2(f.x * dz - f.z * dx, f.x * dx + f.z * dz));
  };
  const sideOf = (p: THREE.Vector3): Side => {
    const a = angleTo(p);
    return Math.abs(a) < 35 ? 'ahead' : Math.abs(a) > 130 ? 'back' : a > 0 ? 'right' : 'left';
  };

  const playHum = (kind: HumKind, at: THREE.Vector3): number => {
    const side = sideOf(at);
    const wrong = kind === 'wrong';
    if (ctx.settings.subtitles) s.sub(`SUB_${(wrong ? 36 : 32) + ['left', 'right', 'ahead', 'back'].indexOf(side)}`);
    const h = ctx.services.tryGet('audio')?.play(`hum.${kind}`, { position: new THREE.Vector3(at.x, at.y, at.z), bus: 'voice', volume: 1 });
    if (!h) synthHum(s, kind, angleTo(at), dist(at));
    return humSeconds(kind);
  };

  const start = dist(target);
  let black = false, openFor = 0, inZoneOpen = 0, opened = 0, decoyHits = 0, saidOpened = false;
  let warned = false, firstOpen = true; // Das erste Öffnen kostet erst, wenn Juna gewarnt hat und Zeit zum Schließen war
  let sleepUntil = 0; // Sätze laufen: so lange kein neues Summen
  const decoys = (o.decoys ?? []).map((name) => ({ name, at: posOf(name), used: false })).filter((d) => d.at);
  const setBlack = (b: boolean): void => { if (b !== black) { black = b; void ui.fade?.(b ? 1 : 0, b ? 0.12 : 0.3); } };

  // Angekommen bleibt angekommen, auch wenn der Spieler während eines Satzes weiterläuft.
  let reached = false;
  const done = (): boolean => reached || (reached = o.done());
  const stop = s.every((dt) => {
    done();
    const closed = cam.eyesClosed;
    openFor = closed ? 0 : openFor + dt;
    // Kurzes Flackern der Erkennung zählt nicht als Öffnen.
    setBlack(closed || (black && openFor < 0.35));
    if (!black && cam.faceVisible && o.zone() && !reached) {
      inZoneOpen += dt;
      if (!warned && inZoneOpen > 0.3) { warned = true; void s.say(KEEP_CLOSED, { wait: false, hum: false }).catch(() => {}); }
      if (inZoneOpen > (firstOpen ? 3 : 1.2)) {
        ctx.completeness.giveRate('give.eyesOpen', cost, dt);
        if (!saidOpened) {
          saidOpened = true; opened++;
          o.onOpened?.();
          ctx.bus.emit('horror:scare', { id: 'blindwalk.opened', intensity: 0.7 });
          if (o.lines.opened) void s.say(o.lines.opened, { wait: false }).catch(() => {});
        }
      }
    } else { inZoneOpen = 0; if (warned) firstOpen = false; }
    for (const d of decoys) {
      if (d.used || dist(d.at!) > 1.7) continue;
      d.used = true; decoyHits++;
      ctx.completeness.give('give.fakeJuna', 5);
      o.onDecoy?.(d.name);
      ctx.bus.emit('horror:scare', { id: 'blindwalk.decoy', intensity: 0.9 });
      if (o.lines.decoy) void s.say(o.lines.decoy, { wait: false }).catch(() => {});
      sleepUntil = ctx.time.now + 3;
    }
  });

  const say = async (id: string): Promise<void> => { sleepUntil = Infinity; try { await s.say(id, { hum: false }); } finally { sleepUntil = ctx.time.now + 0.4; } };

  try {
    let n = 0, midSaid = false, fakeDone = !o.fakeBehind, nearDone = !o.lines.nearClip, realSaid = !o.lines.real, fakeSaid = false;
    let best = start, bestAt = ctx.time.now;
    while (!done()) {
      if (ctx.time.now < sleepUntil) { await s.wait(0.2); continue; }
      const d = dist(target);
      const progress = start > 0.5 ? 1 - d / start : 1;
      if (d < best - 0.4) { best = d; bestAt = ctx.time.now; }

      // Gang: Junas Band bleibt stehen, der Nachhall summt von hinten.
      if (!fakeDone && progress > 0.5) {
        fakeDone = true;
        const behind = posOf(o.fakeBehind!) ?? target;
        s.sub('SUB_07');
        await s.wait(3.2);
        await s.wait(playHum('wrong', behind) + 0.2);
        if (o.lines.fake) await say(o.lines.fake);
        await s.wait(1.2);
        await s.wait(playHum('two', target) + 0.1);
        if (o.lines.notFake) await say(o.lines.notFake);
        best = dist(target); bestAt = ctx.time.now;
        continue;
      }
      if (!midSaid && o.lines.mid && progress > 0.3) { midSaid = true; await s.wait(playHum('two', target)); await say(o.lines.mid); continue; }
      if (!nearDone && progress > 0.82) { nearDone = true; void s.clip(o.lines.nearClip!).catch(() => {}); await s.wait(1.6); continue; }

      // Kommt der Spieler nicht voran, sagt Juna die Richtung.
      if (black && ctx.time.now - bestAt > 9) {
        bestAt = ctx.time.now;
        const side = sideOf(target);
        await s.wait(playHum('two', target));
        await say(o.lines[side === 'ahead' ? 'ahead' : side]);
        continue;
      }

      // Offener Raum: abwechselnd echtes und falsches Summen.
      const liveDecoy = decoys.find((x) => !x.used);
      if (liveDecoy && n % 3 === 1) {
        await s.wait(playHum('wrong', liveDecoy.at!) + 0.15);
        if (!fakeSaid && o.lines.fake) { fakeSaid = true; await say(o.lines.fake); }
      } else {
        const kind: HumKind = decoys.length || n % 3 === 0 ? 'full' : 'two';
        await s.wait(playHum(kind, target) + 0.15);
        if (!realSaid) { realSaid = true; await say(o.lines.real!); }
      }
      n++;
      await s.wait(decoys.length ? 1.1 : 0.9);
    }
  } finally {
    stop();
    black = false;
    void ui.fade?.(0, 0.5);
  }
  return { ok: opened === 0 && decoyHits === 0, opened, decoys: decoyHits };
}

/** Ersatz ohne Ton-Modul: dasselbe Summen wie in ../hum.ts, aber nach links oder rechts gelegt und mit der Entfernung leiser. */
function synthHum(s: Script, kind: HumKind, angleDeg: number, distance: number): void {
  const ctx = s.ctx;
  const ac = ctx.services.tryGet('audio')?.context ?? (typeof AudioContext !== 'undefined' ? (ownCtx ??= new AudioContext()) : null);
  if (!ac) return;
  const notes = humNotes(kind);
  const step = kind === 'two' || kind === 'broken' ? 0.48 : 0.6;
  const behind = Math.abs(angleDeg) > 110;
  const out = ac.createGain();
  out.gain.value = 0.14 * ctx.settings.masterVolume * Math.max(0.25, Math.min(1, 3 / Math.max(1, distance))) * (behind ? 0.6 : 1);
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = behind ? 520 : 900;
  const pan = typeof ac.createStereoPanner === 'function' ? ac.createStereoPanner() : null;
  if (pan) { pan.pan.value = Math.max(-1, Math.min(1, Math.sin(THREE.MathUtils.degToRad(angleDeg)))); lp.connect(pan).connect(out); } else lp.connect(out);
  out.connect(ac.destination);
  let t = ac.currentTime + 0.03;
  notes.forEach((semi, i) => {
    const last = i === notes.length - 1 && (kind === 'full' || kind === 'wrong');
    const len = last ? step * 2 : step;
    const osc = ac.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = 392 * Math.pow(2, semi / 12);
    const g = ac.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(1, t + 0.06);
    g.gain.setValueAtTime(1, t + len * 0.85);
    g.gain.linearRampToValueAtTime(0, t + len);
    osc.connect(g).connect(lp);
    osc.start(t);
    osc.stop(t + len + 0.05);
    t += len;
  });
}
