/** Was passiert, wenn man etwas anfasst. Tags benimmt es sich, nachts spricht es nach. Doku: docs/anfassen.md. */
import * as THREE from 'three';
import type { GameContext } from '@core';
import type { World } from '../world/World';
import type { SfxName } from '../audio/sfx';
import { tr } from '../i18n/lang';
import { Drehstuhl, Echo, eigeneAufnahme } from './logik';

type Api = Record<string, ((...a: unknown[]) => unknown) | undefined>;

export interface Umwelt {
  ctx: GameContext;
  welt: World;
  /** Ab Akt 2, außer am falschen Morgen. */
  nacht(): boolean;
  /** Gerade nichts anderes los: kein Mikro-Ziel, keine Situation. Nur dann rührt sich etwas von selbst. */
  frei(): boolean;
  ton(id: SfxName, wo?: THREE.Vector3, laut?: number): void;
  /** Etwas, das der Spieler aufgenommen hat, sonst Geflüster. */
  stimme(wo: THREE.Vector3 | undefined, effekt: string, laut: number): void;
  /** Sieht der Spieler gerade dorthin? */
  imBild(wo: THREE.Vector3): boolean;
}

export interface Ding {
  /** Requisite, an der es hängt. */
  prop: string;
  range?: number;
  /** null: nichts anzubieten. */
  prompt(): string | null;
  use(): void;
  /** Jedes Bild, aber nur solange der Spieler im selben Raum ist. */
  update?(dt: number): void;
  /** Neuer Abschnitt: alles an seinen Platz. */
  abschnitt?(phase: string): void;
}

const api = (u: Umwelt, id: string): Api => (u.welt.prop(id)?.api ?? {}) as unknown as Api;
const ort = (u: Umwelt, id: string, hoch = 0): THREE.Vector3 => {
  const v = new THREE.Vector3();
  u.welt.prop(id)?.group.getWorldPosition(v);
  v.y += hoch;
  return v;
};
const weit = (u: Umwelt, id: string): number => { const o = ort(u, id), p = u.ctx.player.position; return Math.hypot(o.x - p.x, o.z - p.z); };

/** Abspielgerät im Schneideraum und im Archiv. Zuerst rückwärts, dann vorwärts. Beim dritten Mal ist nur jemand zu hören, der zuhört. */
export function tonband(u: Umwelt, id: string): Ding {
  let laeuft = false, t = 0, mal = 0, gesprochen = false;
  const halt = (): void => { if (!laeuft) return; laeuft = false; api(u, id).run?.(false); u.ton('tape_stop', ort(u, id, 1)); };
  return {
    prop: id,
    prompt: () => (laeuft ? tr('Band anhalten') : tr('Band abspielen')),
    use() {
      if (laeuft) { halt(); return; }
      laeuft = true; t = 0; gesprochen = false; mal++;
      api(u, id).run?.(true);
      u.ton('tape_play', ort(u, id, 1));
    },
    update(dt) {
      // Die Requisite bietet es selbst an, ohne dass etwas passiert, auch nach jedem Umbau des Raums
      api(u, id).setPrompt?.(null);
      if (!laeuft) return;
      t += dt;
      const wo = ort(u, id, 1);
      if (!gesprochen && t > 1.3) {
        gesprochen = true;
        if (mal % 3 === 1) u.stimme(wo, 'reverse', 0.9);
        else if (mal % 3 === 2) u.stimme(wo, 'tape', 0.9);
        else u.ton('breath', wo, 0.8);
      }
      if (t > 7) halt();
    },
    abschnitt() { if (laeuft) { laeuft = false; api(u, id).run?.(false); } },
  };
}

/** „Bitte sprechen Sie Ihren Wunsch.“ Wer vor dem Automaten spricht, bekommt etwas. Nachts bekommt er, was er gesagt hat. */
export function automat(u: Umwelt, id: string): Ding {
  let hoert = 0, t = -1, kommt: 'flasche' | 'spule' = 'flasche', ruhe = 0, gegeben = 0;
  const liegt = (): string | null => (api(u, id).liegt?.() as string | null | undefined) ?? null;
  const vorn = (): boolean => weit(u, id) < 2.1 && u.imBild(ort(u, id, 1.2));
  return {
    prop: id,
    prompt: () => (t >= 0 ? null : liegt() === 'flasche' ? tr('Flasche nehmen') : liegt() === 'spule' ? tr('Spule nehmen') : tr('Knopf drücken')),
    use() {
      if (liegt()) {
        const spule = liegt() === 'spule';
        api(u, id).gib?.(null);
        u.ton('item_pickup');
        // Ohne Ort: Die Spule ist jetzt in seiner Hand.
        if (spule) u.stimme(undefined, 'whisper', 0.7);
        ruhe = 1;
        return;
      }
      // Der Knopf allein reicht nicht. Die Tafel blinkt: Er will angesprochen werden.
      u.ton('switch', ort(u, id, 1));
      api(u, id).blinken?.(1.6);
    },
    update(dt) {
      ruhe = Math.max(0, ruhe - dt);
      if (t < 0) {
        const m = u.ctx.sensors.mic;
        hoert = m.speaking && !liegt() && ruhe === 0 && u.frei() && vorn() ? hoert + dt : 0;
        if (hoert > 0.3) { hoert = 0; t = 0; kommt = u.nacht() && gegeben % 2 === 0 ? 'spule' : 'flasche'; }
        return;
      }
      const vor = t; t += dt;
      const bei = (s: number): boolean => vor < s && t >= s;
      // Erst ausreden lassen
      if (t > 0.7 && vor <= 0.7 && u.ctx.sensors.mic.speaking) { t = 0.7; return; }
      if (bei(0.9)) { api(u, id).blinken?.(2.2); u.ton('automat', ort(u, id, 0.8)); }
      if (bei(2.3)) { api(u, id).gib?.(kommt); u.ton('flasche_faellt', ort(u, id, 0.35)); gegeben++; }
      if (kommt === 'spule' && bei(3.6)) u.stimme(ort(u, id, 1.2), 'tape', 0.8);
      if (t > 4.5) { t = -1; ruhe = 5; }
    },
    abschnitt() { t = -1; hoert = 0; ruhe = 0; },
  };
}

/** Etwas, worauf man schlagen kann und das nachts im selben Takt antwortet. */
function mitEcho(u: Umwelt, o: { prop: string; prompt: () => string; range?: number; pause: number; runden: number; hoch: number; klang: SfxName; antwort: SfxName; schlag?: () => void }): Ding {
  const echo = new Echo(o.pause, o.runden);
  return {
    prop: o.prop, range: o.range, prompt: o.prompt,
    use() { u.ton(o.klang, ort(u, o.prop, o.hoch)); if (u.nacht()) echo.schlag(); o.schlag?.(); },
    // Ist gerade etwas anderes los, wartet die Antwort
    update(dt) { if (u.frei()) echo.step(dt, () => u.ton(o.antwort, ort(u, o.prop, o.hoch), 0.85)); },
    abschnitt() { echo.neu(); },
  };
}

export const klingel = (u: Umwelt): Ding => mitEcho(u, { prop: 'empfang_anmeldung', prompt: () => tr('Klingeln'), pause: 3.4, runden: 2, hoch: 0.05, klang: 'tischklingel', antwort: 'tischklingel' });

/** Tags stieben die Fische auseinander. Nachts rührt sich keiner, und dann klopft es von innen. */
export const aquarium = (u: Umwelt): Ding => mitEcho(u, {
  prop: 'aquarium', prompt: () => tr('Ans Glas klopfen'), range: 1.9, pause: 2.6, runden: 2, hoch: 1.4, klang: 'glas_klopfen', antwort: 'glas_klopfen',
  schlag() {
    const auge = u.ctx.render.camera.getWorldPosition(new THREE.Vector3()), blick = u.ctx.render.camera.getWorldDirection(new THREE.Vector3()), mitte = ort(u, 'aquarium');
    // Die Stelle am Glas, auf die er sieht
    const d = Math.max(0.2, Math.hypot(mitte.x - auge.x, mitte.z - auge.z) - 0.5);
    api(u, 'aquarium').klopfen?.(auge.addScaledVector(blick, d));
  },
});

/** Telefon ohne Anruf: Freizeichen. Nachts ist beim ersten Mal schon jemand dran. */
export function telefon(u: Umwelt, id: string, ruht: readonly string[]): Ding {
  let ab = false, t = 0, phase = '', gehoert = false, dran = false;
  const auflegen = (laut: boolean): void => { if (!ab) return; ab = false; api(u, id).layHandset?.(false); if (laut) u.ton('hoerer', ort(u, id, 0.1)); };
  return {
    prop: id, range: 1.9,
    // Ist der Hörer gar nicht da, hat ihn die Geschichte in der Hand.
    prompt: () => (ruht.includes(phase) || !u.welt.prop(id)?.anchors.speaker?.visible ? null : ab ? tr('Auflegen') : tr('Abheben')),
    use() {
      if (ab) { auflegen(true); return; }
      ab = true; t = 0; dran = u.nacht() && !gehoert;
      if (dran) gehoert = true;
      api(u, id).layHandset?.(true);
      u.ton('hoerer', ort(u, id, 0.1));
    },
    update(dt) {
      if (!ab) return;
      const vor = t; t += dt;
      const bei = (s: number): boolean => vor < s && t >= s;
      const wo = ort(u, id, 0.1);
      if (dran) {
        if (bei(1.4)) u.ton('breath', wo, 0.9);
        if (bei(4.2)) u.stimme(wo, 'whisper', 0.9);
        if (bei(8)) { u.ton('hoerer', wo, 0.6); dran = false; t = 20; }
      } else if (t < 20 && [0.35, 3.35, 6.35].some(bei)) u.ton('dial_tone', wo, 0.8);
      if (weit(u, id) > 4 && !u.imBild(wo)) auflegen(true);
    },
    abschnitt(p) { phase = p; auflegen(false); },
  };
}

/** Friseurstuhl: ein Schubs, er läuft aus. Nachts bleibt er so stehen, dass er den Spieler ansieht. */
export function drehstuhl(u: Umwelt, id: string): Ding {
  const st = new Drehstuhl(0);
  return {
    prop: id,
    prompt: () => (st.still ? tr('Drehen') : null),
    use() {
      const g = u.welt.prop(id)?.group;
      if (!g) return;
      st.a = g.rotation.y;
      st.schubs(6.2);
      u.ton('stuhl_dreht', ort(u, id, 0.4));
    },
    update(dt) {
      const g = u.welt.prop(id)?.group;
      if (!g || st.still) return;
      const p = u.ctx.player.position;
      st.step(Math.min(dt, 0.05), u.nacht() ? Math.atan2(p.x - g.position.x, p.z - g.position.z) : null);
      g.rotation.y = st.a;
      if (st.still && u.nacht()) u.ton('creak', ort(u, id, 0.5), 0.6);
    },
    abschnitt() { st.w = 0; },
  };
}

const GRAD = Math.PI / 180;
/** Schiefe Bilder. Wer sie nachts gerade rückt und wegsieht, findet sie danach schiefer. Zweimal, dann lassen sie ihn. */
export function bild(u: Umwelt, id: string, schief: number): Ding {
  let soll = schief, ist = schief, weg = 0, mal = 0, gerade = false, heil = false;
  return {
    prop: id, range: 2.1,
    prompt: () => (!heil && Math.abs(soll) > 1.5 && Math.abs(ist - soll) < 0.4 ? tr('Gerade rücken') : null),
    use() { soll = 0; gerade = true; weg = 0; u.ton('bild_rueckt', ort(u, id), 0.9); },
    update(dt) {
      const g = u.welt.prop(id)?.group;
      if (!g) return;
      if (gerade && u.nacht() && mal < 2) {
        weg = u.imBild(ort(u, id)) ? 0 : weg + dt;
        if (weg > 2.5) { mal++; gerade = false; soll = ist = (mal % 2 ? -1 : 1) * Math.sign(schief) * (Math.abs(schief) + mal * 4); }
      }
      ist += (soll - ist) * Math.min(1, dt * 7);
      // Der falsche Morgen (act4.morning) fragt nach Fehlern im Gang: Dort hängt alles gerade.
      g.rotation.z = heil ? 0 : ist * GRAD;
    },
    abschnitt(p) { heil = p === 'act4.morning'; weg = 0; },
  };
}

/** Windmaschine: einmal kurbeln. Nachts dreht sie sich noch einmal, wenn man sie in Ruhe lässt. */
export function wind(u: Umwelt, id: string, ruht: readonly string[]): Ding {
  let t = -1, nach = -1, phase = '';
  const los = (): void => { t = 0; api(u, id).run?.(2.6); u.ton('windkurbel', ort(u, id, 0.7)); };
  return {
    prop: id,
    prompt: () => (t >= 0 || ruht.includes(phase) ? null : tr('Kurbeln')),
    use() { los(); nach = u.nacht() ? 7 : -1; },
    update(dt) {
      if (t >= 0 && (t += dt) > 1.6) { t = -1; api(u, id).run?.(0); }
      if (nach > 0 && u.frei() && t < 0 && !u.imBild(ort(u, id, 0.7)) && (nach -= dt) <= 0) { nach = -1; los(); }
    },
    abschnitt(p) { phase = p; nach = -1; if (t >= 0) { t = -1; api(u, id).run?.(0); } },
  };
}

export const alleDinge = (u: Umwelt): Ding[] => [
  klingel(u), aquarium(u), automat(u, 'foyer_automat'),
  tonband(u, 'schnitt_band_b'), tonband(u, 'archiv_band'),
  // Dort gehört der Apparat der Geschichte
  telefon(u, 'empfang_telefon', ['act2.phone', 'act3.calls']), telefon(u, 'tee_telefon', ['act3.home']),
  drehstuhl(u, 'maske_stuhl_1'), drehstuhl(u, 'maske_stuhl_2'),
  bild(u, 'empfang_bild', 3.5), bild(u, 'gang_bild1', -4.5), bild(u, 'gang_bild3', 4),
  wind(u, 'geraeusch_wind', ['act2.foley']),
];
