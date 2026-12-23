/**
 * act4.echo, „Der Hallraum“ (Fassung 5, Raum neu gebaut am 22.12.): Hinter der Archivwand liegt der Raum, durch den Morgenroth jedes Band geschickt hat. Hell ist es
 * nur, solange die Stimme des Spielers nachklingt. Flüstern reicht für ein paar Schritte. Wer laut wird, sieht alles, und etwas
 * antwortet und kommt näher. Im Dunkeln kommt es auch. Drei Filzvorhänge schlucken den Hall, dann hört man, was als Letztes
 * übrig ist: Junas „Bis gleich, Papa“ vom Morgen des Unfalls. Der Spieler darf es abschalten oder laufen lassen.
 */
import { scene, type Script } from '../script';
import { T } from './text';
import { move, sfx, shock, situation } from './util';

const ROOM = 'hallraum', GUEST = 'hall_gast', CHAMBER = 'hall_kammer';
/** Lichtstärke je Stimme: Flüstern, Sprechen, Rufen. */
export const LIGHT = { whisper: 0.55, speech: 1.1, shout: 2.2 } as const;
/** So viel näher kommt es nach einem lauten Ton (m) und nach zu langer Dunkelheit. */
export const STEP = { speech: 1.2, shout: 2.4, dark: 0.8 } as const;
const START = 7, DARK_AFTER = 11, WARN_S = 3.5, REACH = 1.0;

export class EchoRoom {
  /** Nachklang als Licht, 0 bis 2,2. */
  light = 0;
  /** Abstand der Gestalt. */
  distance = START;
  private loud = 0;
  private calm = 0;
  private dark = 0;
  /** Zugezogene Vorhänge: Der Raum klingt kürzer nach. */
  dead = 0;
  /** Einen Schritt weiter; Rückgabe: was die Gestalt getan hat. */
  update(voice: string, dt: number): 'speech' | 'shout' | 'dark' | null {
    const v = voice === 'shout' ? LIGHT.shout : voice === 'speech' ? LIGHT.speech : voice === 'whisper' ? LIGHT.whisper : 0;
    if (v >= this.light) this.light += (v - this.light) * Math.min(1, dt * 7);
    else this.light = Math.max(v, this.light - dt * (0.16 + this.dead * 0.06));
    this.calm = Math.max(0, this.calm - dt);
    this.loud = v >= LIGHT.speech ? this.loud + dt : Math.max(0, this.loud - dt * 2);
    this.dark = this.light < 0.08 ? this.dark + dt : 0;
    if (this.calm > 0) return null;
    const what = this.loud > 0.45 ? (voice === 'shout' ? 'shout' : 'speech') : this.dark > DARK_AFTER ? 'dark' : null;
    if (!what) return null;
    this.distance -= STEP[what];
    this.calm = 1.8; this.loud = 0; this.dark = 0;
    return what;
  }
  /** Gleich kommt es aus dem Dunkeln: Zeit für ein Flüstern. */
  get restless(): boolean { return this.dark > DARK_AFTER - WARN_S; }
  get touching(): boolean { return this.distance < REACH; }
  /** Nach einer Berührung oder einem Vorhang weicht es zurück. */
  retreat(to = START): void { this.distance = Math.max(this.distance, to); this.calm = 4; }
}

/** Runde Kammer in Weltkoordinaten: Mitte mit dem Lautsprecher, dazwischen und davor bleibt die Gestalt (Maße: world/props/schallkammer.ts). */
export const KREIS = { x: -21.8, z: -29, innen: 1.5, aussen: 3.0 } as const;
/** Nächster Ort, an dem die Gestalt stehen kann. */
export function standort(x: number, z: number): { x: number; z: number } {
  const dx = x - KREIS.x, dz = z - KREIS.z, d = Math.hypot(dx, dz) || 1, r = Math.min(KREIS.aussen, Math.max(KREIS.innen, d));
  return { x: KREIS.x + (dx / d) * r, z: KREIS.z + (dz / d) * r };
}

/** Gestalt in den Raum stellen: in Blickrichtung, wenn Platz ist, sonst dorthin, wo der Raum am längsten ist. */
function placeGuest(s: Script, dist: number): { x: number; z: number } {
  const p = s.ctx.player.position, f = s.ctx.player.forward();
  let best = standort(p.x + f.x * dist, p.z + f.z * dist), score = -Infinity;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a), x = p.x + dx * dist, z = p.z + dz * dist, c = standort(x, z);
    const v = -Math.hypot(c.x - x, c.z - z) * 3 + (dx * f.x + dz * f.z);
    if (v > score) { score = v; best = c; }
  }
  s.cue(`actor.place:${GUEST}`, { room: ROOM, wx: best.x, wz: best.z, face: true, params: { type: 'nachhall' } });
  return best;
}

export const echo = scene('act4.echo', 'act4', { spawn: 'archive', next: 'act4.return', checkpoint: true, decay: 0.94 }, async (s) => {
  const { ctx } = s;
  const mic = ctx.sensors.mic;
  await s.lead('zone.hallraum', T('ZIEL_HAL_1'), () => s.say('A4_HAL_01'));
  if (!s.obj('zone.hallraum')) { s.next(); return; }
  // Erst mitten in der Kammer fällt die Tür zu und das Licht aus: Das erste Flüstern soll den ganzen Raum zeigen, nicht den Vorraum
  await s.reach('hall.machine', { radius: 3.3, fallbackWait: 1, goal: T('ZIEL_HAL_1') });
  const room = new EchoRoom();
  let active = false, breathing = false;
  /** Wo die Gestalt steht: Ihre Antwort kommt als rote Welle von dort. */
  let guest: { x: number; z: number } = KREIS;
  const antwort = (kraft: number): void => { move(s, GUEST, 'rufe', kraft); move(s, CHAMBER, 'welle', guest.x, guest.z, kraft * 1.3, 1); };
  /** Stimme, die gerade eine Figur aus dem Lautsprecher hat, soll über die Boxen nicht als Spieler zählen. */
  const voice = (): string => (ctx.services.get('audio').voiceBusy?.() ? 'silent' : mic.voiceClass === 'silent' && mic.speaking ? 'speech' : mic.voiceClass);
  const tick = s.every((dt) => {
    const p = ctx.player.position;
    const v = voice(), did = room.update(v, dt);
    move(s, 'hall_licht', 'set', p.x, p.z, 0.05 + room.light);
    // Dieselbe Stimme läuft als Lichtwelle durch die Kammer und kommt aus jeder offenen Muschel zurück
    move(s, CHAMBER, 'stimme', p.x, p.z, v === 'shout' ? LIGHT.shout : v === 'speech' ? LIGHT.speech : v === 'whisper' ? LIGHT.whisper : 0);
    if (!active) { room.distance = START; return; }
    // Vor jedem Schritt im Dunkeln holt es Luft.
    if (room.restless !== breathing && (breathing = room.restless)) sfx(s, 'breath', GUEST, 1.5);
    if (!did) return;
    if (room.touching) {
      guest = placeGuest(s, 1.0);
      antwort(1);
      room.light = 2;
      shock(s, 'hall_beruehrung', 0.95);
      ctx.completeness.give(did === 'dark' ? 'give.reached' : 'give.noise', 5);
      room.retreat();
      ctx.timers.wait(0.7).then(() => { if (s.alive && active) guest = placeGuest(s, room.distance); }).catch(() => { /* Abschnitt verlassen */ });
      return;
    }
    guest = placeGuest(s, room.distance);
    // Jede Stimme im Raum macht ihm die Münder auf, einen nach dem anderen
    if (did !== 'dark') antwort(did === 'shout' ? 1 : 0.65);
    sfx(s, 'barefoot_step', GUEST, 1);
    if (did === 'dark') return;
    // Es antwortet mit der Stimme des Spielers, verzögert wie ein Echo
    // Hat der Schneideraum das Wort „ich“, antwortet es nur noch damit.
    const has = (n: string): boolean => ctx.services.get('clips').hasAudio(n);
    const names = has('ICH') ? ['ICH'] : ['S3', 'S5', 'NAME', 'S1', 'LAUT'].filter(has);
    if (names.length) ctx.services.get('clips').play(names[Math.floor(Math.random() * names.length)], { effect: 'echo', volume: 0.7 });
    else sfx(s, 'whisper', GUEST, 1);
  });
  /** Das alte Band spricht: Aus der Mitte läuft bei jedem Wort eine goldene Welle. */
  const band = async (id: string, words: number, o?: { hum: false; label: string }): Promise<void> => {
    move(s, 'hall_anlage', 'spricht', words * 0.7);
    let n = 0, t = 0.3;
    const stop = s.every((dt) => { if (n < words && (t -= dt) <= 0) { t = 0.7; n++; move(s, CHAMBER, 'welle', KREIS.x, KREIS.z, 0.75, 2); } });
    try { await s.say(id, o); } finally { stop(); }
  };
  let off = false;
  for (const n of [1, 2, 3]) { move(s, `hall_vorhang_${n}`, 'close', false); move(s, CHAMBER, 'zu', n, false); }
  move(s, 'hall_anlage', 'run', true);
  try {
    s.cue('door.lock:tuer_hall');
    sfx(s, 'door_slam');
    s.cue('torch:off');
    s.cue('ambient:0.1');
    s.cue('sfx:tape_play');
    await band('A4_HAL_02', 12);
    s.brief('echo');
    await s.say('A4_HAL_03');
    await s.task(T('ZIEL_HAL_2'), () => s.until(() => room.light > 0.3, 25), { kind: 'do', sense: 'whisper', rule: 'echo' });
    guest = placeGuest(s, START);
    await s.wait(1.5);
    await s.say('A4_HAL_04');
    await situation(s, 'hallraum', async () => {
      active = true;
      // Die Reihenfolge ist frei: Der Wegweiser zeigt auf den nächsten offenen Vorhang, zuziehen lässt sich jeder.
      const open = new Set([1, 2, 3]);
      let shut = 0;
      for (const n of open) s.offer(`hall.curtain${n}`, T('ZIEL_HAL_3P'), () => {
        open.delete(n);
        room.dead = ++shut;
        room.retreat(4);
        move(s, `hall_vorhang_${n}`, 'close', true);
        move(s, CHAMBER, 'zu', n, true);
        sfx(s, 'drawer', `hall_vorhang_${n}`, 1);
      });
      const far = (n: number): number => { const o = s.obj(`hall.curtain${n}`), p = ctx.player.position; return o ? Math.hypot(o.position.x - p.x, o.position.z - p.z) : 0; };
      for (const n of [1, 2, 3]) {
        const next = [...open].sort((x, y) => far(x) - far(y))[0];
        if (next) await s.task(T('ZIEL_HAL_3', { n }), () => s.until(() => shut >= n), { kind: 'use', target: `hall.curtain${next}`, prompt: T('ZIEL_HAL_3P'), hint: T('ZIEL_HAL_3H'), rule: 'echo' });
        if (n < 3) await s.say(n === 1 ? 'A4_HAL_05' : 'A4_HAL_06');
      }
      active = false;
      s.cue(`actor.hide:${GUEST}`);
    });
    // Tot. Kein Nachklang mehr, nur noch der Lautsprecher in der Mitte.
    s.cue('sfx:power_down');
    await s.wait(3);
    s.cue('ambient:0.5');
    s.cue('torch:on');
    await s.reach('hall.machine', { radius: 2.2, fallbackWait: 1, goal: T('ZIEL_HAL_4') });
    await band('A4_HAL_07', 3, { hum: false, label: T('A4_HAL_B') });
    await s.wait(1.2);
    await band('A4_HAL_07', 3, { hum: false, label: T('A4_HAL_B') });
    await s.say('A4_HAL_08');
    await s.say('A4_HAL_09');
    await s.say('A4_HAL_10');
    s.cue('door.unlock:tuer_hall');
    s.cue('door.open:tuer_hall');
    s.offer('hall.machine', T('ZIEL_HAL_5P'), () => { off = true; });
    await s.task(T('ZIEL_HAL_5'), () => s.until(() => off || s.near('zone.archive')), { kind: 'go', target: 'zone.archive' });
    if (off) {
      move(s, 'hall_anlage', 'run', false);
      sfx(s, 'tape_stop', 'hall_anlage', 1);
      ctx.completeness.erase(8);
      await s.wait(2.5);
    }
    await s.lead('zone.archive', T('ZIEL_HAL_6'), () => s.say(off ? 'A4_HAL_11' : 'A4_HAL_12'));
    ctx.flags.set('echo_off', off);
  } finally {
    active = false;
    tick();
    s.cue('torch:on');
    s.cue('ambient:1');
    s.cue(`actor.hide:${GUEST}`);
  }
  s.next();
});
