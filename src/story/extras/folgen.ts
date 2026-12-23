/**
 * Was aus den Entscheidungen wurde, als Bilder statt als Text auf Schwarz (docs/enden.md, Abschnitt „Folgen“).
 * aufbruch: Margit, Helga und das Taxi vor dem Tor. folgen: ein Blick auf jeden Ort, an dem der Spieler etwas entschieden hat.
 * heimkehr: seine eigene Haustür. klingeln: dieselbe Tür von innen, und draußen steht die Kopie (Ende B).
 */
import * as THREE from 'three';
import { tr } from '../../i18n/lang';
import { bildnis } from '../../world/build/gemalt';
import type { Card, P3, Shot } from '../../kino';
import { fill, line } from '../lines';
import type { Script } from '../script';
import { Buehne, cues } from './buehne';
import { drive } from './enden';
import { createHaustuer, type Haustuer } from './haustuer';

const flag = (s: Script, name: string): unknown => s.ctx.flags.get(name);
const text = (s: Script, id: string): string => fill(line(id).text, { prozent: Math.round(s.ctx.completeness.value) });
/** Klein, was der Spieler getan hat, darunter, was daraus wurde. */
const karte = (s: Script, id: string, kicker?: string, o: Partial<Card> = {}): Card => ({ kicker, title: '', text: text(s, id), at: 0.5, ...o });
const sagen = (s: Script, id: string, o?: Parameters<Script['say']>[1]) => (): void => { void s.say(id, o).catch(() => { /* Abschnitt verlassen */ }); };
/** So lange braucht man, um die Karte in Ruhe zu lesen. */
const lesezeit = (c: Card, mindestens: number): number => Math.max(mindestens, (c.text?.length ?? 0) / 15 + 2);
const SUED = 0, NORD = 180;

/** Wo das Taxi vor dem Tor hält. */
export const TAXI_X = 7.2;
export const taxi = (s: Script, x: number | null = TAXI_X): void => s.ctx.bus.emit('story:cue', { id: 'outside.taxi', data: x === null ? {} : { x } });

// ---------------------------------------------------------------- Ende A, Aufbruch
export function aufbruchShots(s: Script, b: Buehne): Shot[] {
  const helga = !!flag(s, 'helga'), shots: Shot[] = [];
  if (flag(s, 'margit_free')) {
    const margit = { wer: 'margit' };
    shots.push({
      // Sie tritt über die Schwelle, blinzelt, und die Sonne trifft zum ersten Mal wieder ihr Gesicht
      seconds: 5.5, path: [[5.5, 1.35, 9.6], [5.15, 1.45, 9.3]], look: [[4, 1.35, 6], [4, 1.5, 7.4]], fov: [44, 34], shake: 0.5, room: 'vorplatz',
      onStart: () => {
        s.cue('dawn.outside'); b.door('glastuer', true);
        b.put('ende_margit', 'empfang', 4, 4.4, SUED, margit); b.call('ende_margit', 'setZustand', 'heil'); b.call('ende_margit', 'setGang', 'gehen');
      },
      onFrame: ((once) => (t: number) => { b.walk('ende_margit', [[4, 4.4], [4, 7.4]], t, 0.95); once(t); })(cues([
        [0.9, sagen(s, 'EA_08')], [3.3, () => b.call('ende_margit', 'setHead', 0, -14, 4)],
      ])),
    });
    shots.push(helga ? {
      // Am Tor wartet jemand, seit gestern
      seconds: 9, path: [[6.7, 1.5, 9.3], [6.0, 1.5, 9.9]], look: [[4.1, 1.3, 11.9], [4.05, 1.42, 12.1]], fov: [48, 30], shake: 0.4, ease: 'inOut', room: 'vorplatz',
      card: { kicker: tr('Du hast Helga verbunden'), title: '', at: 0.4, until: 3 },
      onStart: () => {
        b.put('ende_helga', 'vorplatz', 4.05, 12.9, NORD, { wer: 'oma' }); b.call('ende_helga', 'setZustand', 'heil');
        b.call('ende_margit', 'releaseHead'); b.move('ende_margit', 4, 9.4, SUED);
      },
      onFrame: ((once) => (t: number) => {
        b.walk('ende_margit', [[4, 9.4], [4.05, 12.05]], t, 0.7);
        b.move('ende_helga', 4.05, 12.9 - 0.22 * Math.min(1, Math.max(0, t - 4) / 1.6), NORD);
        once(t);
      })(cues([[0.7, sagen(s, 'EA_11', { label: tr('Helga') })], [5.2, () => { b.call('ende_helga', 'setArms', 62, 62); b.call('ende_helga', 'setHead', 0, 0, 8); }], [6, () => { b.call('ende_margit', 'setArms', 55, 55); b.call('ende_margit', 'setHead', 0, 12, -10); }]])),
    } : {
      seconds: 7, path: [[6.4, 1.5, 9.4], [6.9, 1.7, 9.0]], look: [[4.2, 1.35, 12.2], [4.4, 1.3, 13]], fov: [34, 46], shake: 0.4, ease: 'inOut', room: 'vorplatz',
      card: karte(s, 'EA_20', tr('Helga hast du nicht erreicht')),
      onStart: () => { b.call('ende_margit', 'releaseHead'); b.move('ende_margit', 4, 10.9, SUED); },
      onFrame: ((once) => (t: number) => { b.walk('ende_margit', [[4, 10.9], [4, 12.1]], t, 0.6); once(t); })(cues([
        [2.8, () => b.call('ende_margit', 'setHead', -55, 0, 0)], [4.8, () => b.call('ende_margit', 'setHead', 55, 4, 0)],
      ])),
    });
  }
  if (flag(s, 'taxi')) shots.push({
    seconds: 8.2, path: [[2.3, 1.5, 13.3], [3.1, 1.35, 13.5]], look: [[TAXI_X - 0.6, 0.95, 14.7], [TAXI_X - 0.4, 0.95, 14.8]], fov: [48, 42], shake: 0.5, ease: 'inOut', room: 'vorplatz',
    card: { kicker: tr('Du hast den Taxifahrer verbunden'), title: '', at: 0.4, until: 3 },
    onStart: () => { s.cue('dawn.outside'); taxi(s); },
    onFrame: cues([[0.7, sagen(s, 'EA_10', { label: 'Taxi Krüger' })]]),
  });
  return shots;
}

/** Nach „Kommen Sie gut nach Hause“: Wer mit hinauskommt und wer draußen wartet. Danach steht der Spieler wieder in der Tür. */
export async function aufbruch(s: Script): Promise<void> {
  const b = new Buehne(s.ctx), shots = aufbruchShots(s, b);
  if (!shots.length) return;
  try { await drive(s, null, shots, { hold: null }); } finally { b.strike(); }
}

// ---------------------------------------------------------------- Ende A, Folgen
/** Das Foto aus der Dunkelkammer (dieselben Bildnisse wie dort, levels/dunkelkammer.ts), auf dem Stoff der Jacke. `wer` ist `fixed`. */
function fotoSzene(s: Script, wer: string): { scene: THREE.Scene; dispose(): void } {
  const scene = new THREE.Scene(), W = 384, H = 480, c = document.createElement('canvas'), weg: { dispose(): void }[] = [];
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#e6dabb'; g.fillRect(0, 0, W, H);
    g.save(); g.translate(26, 26);
    bildnis(g, 0, 0, W - 52, H - 110, { juna: 7, margit: 16, du: 17 }[wer] ?? 7, wer === 'du' ? 'leer' : 'heil');
    g.restore();
    g.fillStyle = 'rgba(120,80,30,.16)'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#4a3320'; g.font = '30px "VT323", monospace'; g.textAlign = 'center';
    g.fillText({ juna: 'Juna, 1979', margit: 'Margit, 1979', du: '0417' }[wer] ?? '', W / 2, H - 38);
  }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const stoff = document.createElement('canvas'); stoff.width = stoff.height = 128;
  const f = stoff.getContext('2d');
  if (f) { f.fillStyle = '#2b2620'; f.fillRect(0, 0, 128, 128); for (let i = 0; i < 128; i += 4) { f.fillStyle = i % 8 ? 'rgba(0,0,0,.35)' : 'rgba(150,130,100,.13)'; f.fillRect(i, 0, 2, 128); f.fillRect(0, i, 128, 1); } }
  const web = new THREE.CanvasTexture(stoff); web.colorSpace = THREE.SRGBColorSpace; web.wrapS = web.wrapT = THREE.RepeatWrapping; web.repeat.set(9, 9);
  const boden = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4, 24, 24), new THREE.MeshStandardMaterial({ map: web, roughness: 1 }));
  const p = boden.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 9 + p.getY(i) * 4) * 0.012 - 0.018); boden.geometry.computeVertexNormals();
  const bild = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.25, 8, 8), new THREE.MeshStandardMaterial({ map, roughness: 0.42 }));
  const q = bild.geometry.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, 0.006 + q.getX(i) ** 2 * 1.4); bild.geometry.computeVertexNormals(); bild.rotation.z = -0.13;
  boden.receiveShadow = bild.castShadow = true;
  const sonne = new THREE.SpotLight('#ffc98a', 5, 4, 0.5, 0.8, 1.6); sonne.position.set(-0.7, 0.5, 0.8); sonne.castShadow = true;
  scene.add(boden, bild, sonne, sonne.target, new THREE.HemisphereLight('#7f8fb0', '#2a1c10', 0.7));
  weg.push(map, web, sonne, boden.geometry, boden.material as THREE.Material, bild.geometry, bild.material as THREE.Material);
  return { scene, dispose: () => { for (const x of weg) x.dispose(); } };
}

export function folgenShots(s: Script, b: Buehne, o: { soft: boolean; low: boolean }): { shots: Shot[]; dispose(): void } {
  const shots: Shot[] = [], weg: (() => void)[] = [];
  const zeig = (shot: Omit<Shot, 'seconds'> & { card: Card }, mindestens = 5.2): void => { shots.push({ ...shot, seconds: lesezeit(shot.card, mindestens) }); };
  const titel = text(s, 'EA_04');
  shots.push({ seconds: 3.4, path: [0, 0, 1], look: [0, 0, 0], scene: new THREE.Scene(), card: { title: titel, place: 'title', at: 0.3 }, fadeIn: o.soft ? { color: 'white', seconds: 1 } : undefined });

  // Der Sessel neben dem Vater, der für den Spieler bestimmt war
  zeig({
    path: [[-4.6, -1.1, -28.6], [-5.3, -1.35, -28.6]], look: [[-6.7, -1.95, -26.4], [-7.0, -1.9, -26.3]], fov: [50, 40], shake: 0.3, ease: 'inOut', room: 'archiv', fadeIn: { seconds: 0.8 },
    card: karte(s, 'EA_05', tr('Deine Kopie')),
    onStart: () => {
      s.ctx.bus.emit('decay:set', { value: 0.35, instant: true }); b.light('archiv', true);
      b.put('ende_kopie', 'archiv', -7.65, -26.28, 165, { pose: 'sitzen', color: 'paper' });
      b.call('ende_kopie', 'setHead', 0, 22, 0);
    },
  });
  const verbrannt = ({ NAME: 'EA_23', LACHEN: 'EA_24', FOTO_SCHLAF: 'EA_25' } as Record<string, string>)[String(flag(s, 'burned') ?? '')];
  zeig({
    path: [[-7.2, -1.62, -28.1], [-7.42, -1.68, -27.55]], look: [[-7.62, -1.8, -26.3], [-7.63, -1.74, -26.3]], fov: [34, 26], shake: 0.3, ease: 'inOut', room: 'archiv',
    card: verbrannt ? karte(s, verbrannt, tr('Du hast es im Kessel verbrannt')) : karte(s, o.low ? 'EA_06' : 'EA_07'),
    onFrame: (t) => { b.call('ende_kopie', 'setHead', 0, 22 - 20 * THREE.MathUtils.smoothstep(t, 1.6, 3.4), t > 3.6 ? 9 * Math.min(1, (t - 3.6) / 1.2) : 0); },
    onEnd: () => b.hide('ende_kopie'),
  });

  // Das Band unter dem Haus
  if (s.ctx.flags.has('echo_off')) {
    const still = !!flag(s, 'echo_off');
    zeig({
      path: [[-18.9, -1.0, -27.1], [-19.9, -1.35, -27.7]], look: [[-21.8, -2.0, -29], [-21.8, -1.9, -29]], fov: [58, 46], shake: 0.25, ease: 'inOut', room: 'hallraum',
      card: karte(s, still ? 'EA_14' : 'EA_15', still ? tr('Du hast den Lautsprecher abgeschaltet') : tr('Du hast den Lautsprecher laufen lassen')),
      onStart: () => { b.call('hall_anlage', 'run', !still); b.call('hall_licht', 'set', -20.4, -27.6, still ? 0.35 : 0.7); if (still) b.sfx('tape_stop', 0.6); },
      onFrame: still ? undefined : cues([[1.2, sagen(s, 'A4_HAL_07', { wait: false })], [1.3, () => { b.call('hall_anlage', 'spricht', 1.6); b.call('hall_kammer', 'welle', -21.8, -29, 1, 2); }], [2.6, () => b.call('hall_kammer', 'welle', -21.8, -29, 0.8, 2)], [4.2, () => b.call('hall_kammer', 'welle', -21.8, -29, 0.5, 2)]]),
      onEnd: () => { b.call('hall_licht', 'set', -20.4, -27.6, 0); b.call('hall_anlage', 'run', !still); },
    }, 6);
  }
  // Wer sich nicht verabschiedet hat, sieht, wer noch wartet
  if (!flag(s, 'farewell_given') && !flag(s, 'echo_off')) zeig({
    path: [[-7.3, -1.25, -35.9], [-7.8, -1.45, -36.5]], look: [[-9.2, -1.95, -38], [-8.9, -1.85, -38]], fov: [52, 42], shake: 0.3, ease: 'inOut', room: 'junas_zimmer',
    card: karte(s, 'EA_19', tr('Du hast Juna nicht Auf Wiedersehen gesagt')),
    onStart: () => { s.ctx.bus.emit('decay:set', { value: 0.2, instant: true }); b.light('junas_zimmer', true); b.call('juna_plattenspieler', 'run', true); },
    onFrame: cues([[3.4, () => b.light('junas_zimmer', false)]]),
    onEnd: () => { b.call('juna_plattenspieler', 'run', false); b.light('junas_zimmer', true); },
  });
  const foto = String(flag(s, 'fixed') ?? ''), satz = ({ juna: 'EA_16', margit: 'EA_21', du: 'EA_22' } as Record<string, string>)[foto];
  if (satz && typeof document !== 'undefined') {
    const f = fotoSzene(s, foto);
    weg.push(f.dispose);
    zeig({ path: [[0.1, -0.42, 0.5], [0.03, -0.2, 0.42]], look: [[0, -0.05, 0], [0, -0.045, 0]], fov: [44, 40], shake: 0.35, scene: f.scene, card: karte(s, satz, { juna: tr('Du hast Junas Bild gerettet'), margit: tr('Du hast Margits Bild gerettet'), du: tr('Du hast dein eigenes Bild gerettet') }[foto]) });
  }
  return { shots, dispose: () => { for (const w of weg) w(); } };
}

/** Statt Text auf Schwarz: ein Blick auf jeden Ort, an dem der Spieler etwas entschieden hat. */
export async function folgen(s: Script, o: { soft: boolean; low: boolean }): Promise<void> {
  const b = new Buehne(s.ctx), f = folgenShots(s, b, o), audio = s.ctx.services.get('audio') as unknown as { stopScore?(fade?: number): void };
  try { await drive(s, 'mus_erinnerung', f.shots); } finally { audio.stopScore?.(1.6); b.strike(); f.dispose(); s.decay(0, true); }
}

// ---------------------------------------------------------------- Ende A, die eigene Haustür
const DRAUSSEN: P3 = [-0.42, 1.56, 1.75];
export function heimkehrShots(s: Script, tuer: Haustuer): Shot[] {
  const gewarnt = !!flag(s, 'zuhause_gewarnt'), weich = THREE.MathUtils.smoothstep;
  const c = karte(s, gewarnt ? 'EA_17' : 'EA_18', gewarnt ? tr('Du hast zu Hause gewarnt') : tr('Du hast zu Hause niemanden gewarnt'));
  return [{
    seconds: gewarnt ? 13 : 9.5, path: gewarnt ? [DRAUSSEN, [-0.3, 1.56, 1.5], [0.02, 1.58, 1.0]] : [DRAUSSEN, [-0.36, 1.56, 1.6]], look: gewarnt ? [[0.35, 1.42, 0], [0.3, 1.4, -0.6], [0.15, 1.35, -2]] : [[0.35, 1.42, 0], [0.34, 1.42, -0.2]], fov: [46, 50], shake: 0.7, ease: 'inOut', scene: tuer.scene,
    fadeIn: { seconds: 1 }, fadeOut: { color: gewarnt ? 'white' : 'black', seconds: gewarnt ? 2.4 : 1.4 }, card: c,
    onStart: () => { tuer.licht(1); tuer.stelle(1.08, -1.05, -70); tuer.kette(gewarnt); s.ctx.services.get('audio').play('doorbell', { volume: 0.8 }); },
    onFrame: ((once) => (t: number, _u: number, dt: number) => {
      if (gewarnt) {
        // Einen Spalt weit, zu, die Kette fällt, ganz auf
        const spalt = 17 * (weich(t, 1.6, 2.4) - weich(t, 6.6, 7.1)), ganz = 96 * weich(t, 8.3, 10.2);
        tuer.auf(spalt + ganz);
        const arme = 1.25 * weich(t, 9.6, 11); tuer.figur.setArms(arme, arme); // nur der Schatten geht auf dich zu
      } else tuer.auf(24 * weich(t, 1.6, 3.4) - 5 * weich(t, 6, 8));
      tuer.frame(t, dt);
      once(t);
    })(cues(gewarnt ? [
      [1.6, () => sfx(s, 'door_open')], [2.3, () => sfx(s, 'keys', 0.5)], [7, () => sfx(s, 'door_close', 0.6)], [7.5, () => { tuer.kette(false); sfx(s, 'keys'); }], [8.3, () => sfx(s, 'door_open')],
    ] : [[1.6, () => sfx(s, 'door_creak')]])),
  }];
}
const sfx = (s: Script, name: string, volume = 1): void => { s.ctx.services.get('audio').play(name, { volume }); };

export async function heimkehr(s: Script): Promise<void> {
  if (!s.ctx.flags.has('zuhause_gewarnt')) return;
  const tuer = createHaustuer(s.ctx, 'jemand');
  if (!tuer) return;
  tuer.warm();
  try { await drive(s, null, heimkehrShots(s, tuer)); } finally { tuer.dispose(); }
}

// ---------------------------------------------------------------- Ende B: Es klingelt
/** Wer drinnen steht, sieht durch den Spalt genau das Gesicht, das er erwartet. */
export function klingelnShots(s: Script, tuer: Haustuer): Shot[] {
  const gewarnt = !!flag(s, 'zuhause_gewarnt'), weich = THREE.MathUtils.smoothstep;
  const drin: P3 = [0.72, 1.5, -1.5];
  /** Der Mund geht mit, solange der Satz läuft. */
  const mund = (t: number, ab: number, dauer = 1.7): void => { if (t > ab && t < ab + dauer) tuer.figur.lippen(null, (t - ab) / dauer, 0.75); };
  return [
    {
      // Die Tür von innen. Es ist früh, im Flur brennt noch das Licht
      seconds: 5.6, path: [[0.5, 1.45, -2.9], [0.55, 1.48, -2.3]], look: [[0.05, 1.3, 0], [0.05, 1.34, 0]], fov: [50, 46], shake: 0.5, ease: 'linear', scene: tuer.scene, fadeIn: { seconds: 1.2 },
      card: karte(s, gewarnt ? 'EB_09B' : 'EB_09', gewarnt ? tr('Du hast zu Hause gewarnt') : tr('Du hast zu Hause niemanden gewarnt')),
      onStart: () => { tuer.licht(1); tuer.stelle(-0.02, 0.62, NORD); tuer.kette(gewarnt); tuer.auf(0); },
      onFrame: ((once) => (t: number, _u: number, dt: number) => { tuer.frame(t, dt); once(t); })(cues([[0.9, () => sfx(s, 'doorbell')], [3.6, () => sfx(s, 'doorbell')]])),
    },
    gewarnt ? {
      seconds: 14, path: [drin, [0.66, 1.52, -1.2], [0.63, 1.54, -1.02]], look: [[0.2, 1.5, 0], [0.16, 1.55, 0.4], [0.13, 1.6, 0.6]], fov: [46, 30], shake: 0.6, ease: 'inOut', scene: tuer.scene,
      card: karte(s, 'EB_10', undefined, { at: 5.2, until: 12.2 }),
      onStart: () => { tuer.stelle(0.02, 0.62, 158); tuer.figur.setPose('gerade'); tuer.figur.setHead(0, 0, 0); },
      onFrame: ((once) => (t: number, _u: number, dt: number) => {
        tuer.auf(26 * weich(t, 0.4, 1.3) - 26 * weich(t, 13.1, 13.35));
        // Zweimal genau dasselbe: Haltung, Mund, Satz
        mund(t, 2.2); mund(t, 7.4);
        if (t > 10) tuer.figur.setHead(0, 0, 0.42 * weich(t, 10, 11.8));
        tuer.frame(t, dt); once(t);
      })(cues([
        [0.4, () => sfx(s, 'door_open')], [1.2, () => sfx(s, 'keys', 0.5)], [2.2, sagen(s, 'EB_03', { wait: false })], [7.4, sagen(s, 'EB_03', { wait: false })],
        [10.6, () => { tuer.ganz(false); tuer.figur.setFace('offen'); }], [13.2, () => sfx(s, 'door_slam', 0.7)],
      ])),
    } : {
      seconds: 11, path: [[0.35, 1.5, -2.2], [0.2, 1.52, -2.35]], look: [[0, 1.42, 0], [0, 1.5, 0]], fov: [48, 40], shake: 0.6, ease: 'inOut', scene: tuer.scene,
      card: karte(s, 'EB_11', undefined, { at: 5, until: 9.4 }), fadeOut: { seconds: 0.5 },
      onStart: () => { tuer.stelle(-0.02, 0.62, NORD); tuer.figur.setPose('gerade'); tuer.figur.setHead(0, 0, 0); tuer.figur.setGang('gehen'); },
      onFrame: ((once) => (t: number, _u: number, dt: number) => {
        tuer.auf(98 * weich(t, 0.4, 2.2));
        mund(t, 2.6);
        // Niemand hält es auf
        tuer.stelle(-0.02 + 0.12 * weich(t, 6.4, 10.4), 0.62 - 1.75 * weich(t, 6.4, 10.6), NORD);
        tuer.frame(t, dt); once(t);
      })(cues([
        [0.4, () => sfx(s, 'door_open')], [2.6, sagen(s, 'EB_03', { wait: false })], [5.6, () => { tuer.ganz(false); tuer.figur.setFace('offen'); }],
        [9.2, () => { tuer.licht(0); sfx(s, 'switch'); }],
      ])),
    },
  ];
}

export async function klingeln(s: Script): Promise<void> {
  const tuer = createHaustuer(s.ctx, 'kopie');
  if (!tuer) return;
  tuer.warm();
  try { await drive(s, null, klingelnShots(s, tuer)); } finally { tuer.dispose(); }
}
