/**
 * Jede wichtige Figur klingt nach sich selbst, damit man sie erkennt, bevor man sie sieht: Der Pförtner trägt Schlüssel, der
 * Kameramann dreht, der Mann aus der Tapete reißt. Die Szenen müssen dafür nichts tun: Spielt eine von ihnen dort, wo eine
 * Figur steht, `barefoot_step` oder `breath`, kommt deren eigener Klang. Bewegt sie sich stumm, hört man sie trotzdem, und wer
 * nur dasteht, macht ab und zu sein Geräusch.
 *
 * Die Kopie ist anders: Sie geht in den Schritten des Spielers, eine gute halbe Sekunde zu spät. Sie atmet nur ein. Und um sie
 * herum hört der Raum auf zu klingen. Nichts davon braucht Kopfhörer oder eine Richtung.
 *
 * Die Klänge selbst rechnet tools/sound/figuren.py.
 */
import type { GameContext } from '@core';
import type { World } from '../world/World';
import { gastFuer } from '../world/style/figur';
import type { AudioService } from './service';
import type { SfxName } from './sfx';
import { type Vec3, clamp, rand } from './synth';

export interface FigurKlang {
  /** Ersetzt den Schritt: Klänge mit Anteil, die zusammen einen Schritt ergeben. */
  schritt: [SfxName, number][];
  /** Ersetzt den Atem. Ohne Angabe bleibt der gewöhnliche. */
  atem?: SfxName;
  /** Macht sie von selbst, wenn sie nur dasteht. */
  da?: SfxName;
  /** Abstand dazwischen in Sekunden. */
  alle?: [number, number];
}

const BARFUSS: [SfxName, number] = ['barefoot_step', 1];
const SCHUH: [SfxName, number] = ['footstep', 0.9];

export const FIGUR_KLANG: Record<string, FigurKlang> = {
  kopie: { schritt: [BARFUSS], atem: 'fig_kopie_atem', da: 'fig_kopie_atem', alle: [7, 13] },
  pfoertner: { schritt: [SCHUH, ['fig_schluessel', 1]], da: 'fig_schloss', alle: [6, 11] },
  kameramann: { schritt: [['fig_stativ', 1]], atem: 'fig_filmlauf', da: 'fig_filmlauf', alle: [6, 11] },
  tapetenmann: { schritt: [['fig_papier', 1]], atem: 'fig_riss', da: 'fig_riss', alle: [5, 10] },
  blindekuh: { schritt: [BARFUSS, ['fig_tasten', 0.9]], atem: 'fig_summen', da: 'fig_summen', alle: [7, 12] },
  kauernde: { schritt: [['fig_nass', 1]], atem: 'fig_schluchzen', da: 'fig_schluchzen', alle: [5, 9] },
  lauscher: { schritt: [SCHUH, ['fig_messing', 0.8]], atem: 'fig_horchen', da: 'fig_horchen', alle: [7, 12] },
  nachhall: { schritt: [BARFUSS, ['fig_bandschritt', 1]], atem: 'fig_muender', da: 'fig_muender', alle: [6, 11] },
  margit: { schritt: [BARFUSS, ['fig_kette', 1]], atem: 'fig_haut', da: 'fig_haut', alle: [7, 12] },
  margit_heil: { schritt: [SCHUH, ['fig_kette', 1]] },
  morgenroth: { schritt: [SCHUH], atem: 'fig_pfeifatem', da: 'fig_pfeifatem', alle: [9, 15] },
  /** Gäste: solange sie heil sind, gewöhnliche Schuhe. Leer gehen sie barfuß und ziehen ein Bein nach. */
  gast: { schritt: [SCHUH] },
  gast_leer: { schritt: [BARFUSS, ['fig_nachziehen', 1]] },
};

/** Unter diesem Verfall sind Gäste und Margit noch heil (gestaltMotion.ts). */
const LEER_AB = 0.3;

/** Wer ist diese Requisite? Dieselbe Regel wie `rohling` in src/world/props/studio.ts. null: keine Figur. */
export function werIst(type: string, id: string, params: Record<string, unknown> | undefined, decay: number): string | null {
  if (type === 'nachhall' || type === 'morgenroth') return type;
  if (type !== 'rohling') return null;
  const p = params ?? {};
  const wer = String(p.wer ?? (p.bare || p.color ? 'kopie' : gastFuer(String(p.wie ?? id))));
  const leer = p.zustand ? p.zustand === 'leer' : decay > LEER_AB;
  if (wer === 'margit') return leer ? 'margit' : 'margit_heil';
  if (FIGUR_KLANG[wer]) return wer;
  return leer ? 'gast_leer' : 'gast';
}

/** Wie nah die Kopie ist: 0 ab sechs Metern, 1 auf Armlänge. */
export const naehe = (d: number): number => clamp((6 - d) / 4.6);

/** So spät kommen ihre Schritte. Lang genug, dass man es für ein Echo hält, bis man stehen bleibt. */
export const ECHO_S = 0.6;
/** Weiter weg fällt eine Figur nicht mehr auf. */
const HOERWEITE = 8;
/** Nur die nächsten klingen von selbst, sonst wird aus einem Saal voller Gäste Lärm. */
const HOECHSTENS = 2;
/** Ab diesem Sprung wurde sie umgestellt und ist nicht gegangen (rohling, `versetzt`). */
const SPRUNG = 1.7;
const SCHRITTLAENGE = 0.75;

interface Figur { id: string; wer: string; at: Vec3; weg: number; naechster: number; blick: number }

export function attachFiguren(ctx: GameContext, svc: AudioService): { schritt(gain: number): void; update(dt: number): void } {
  const stage = (): { world?: World; style?: { decay?: number } } | null => ctx.services.tryGet('worldStage') as never;
  const da = new Map<string, Figur>();
  /** Wer eben noch da war: Wer flieht oder verschwindet, klingt noch ein paar Schritte lang nach sich. */
  let eben: { wer: string; at: Vec3; bis: number } | null = null;
  let raum: string | null = null, raeume: string[] = [], raeumeBis = 0;
  let zeit = 0, nachsehen = 0, gehoert = 0, zaehne = 0;
  /** Zuletzt gespielter Schritt je Figur, damit stumme Bewegung nicht doppelt klingt. */
  const trat = new Map<string, number>();

  const abstand = (a: Vec3, b: Vec3): number => Math.hypot(a.x - b.x, a.z - b.z);
  const nah = (at: Vec3, weit: number): Figur | null => {
    let best: Figur | null = null, d = weit;
    for (const f of da.values()) { const k = abstand(f.at, at); if (k < d) { d = k; best = f; } }
    return best;
  };

  const uebersetze = (name: SfxName, at: Vec3): [SfxName, number][] | null => {
    if (name !== 'barefoot_step' && name !== 'breath' && name !== 'footstep') return null;
    const e = svc.engine;
    if (!e) return null;
    const f = nah(at, name === 'breath' ? 1.7 : 1.3);
    // Gewöhnliche Schritte gehören meist dem Spieler oder dem Haus. Nur die Blinde Kuh kommt mit ihnen näher (blind_phase).
    if (name === 'footstep' && f?.wer !== 'blindekuh') return null;
    const wer = f?.wer ?? (eben && zeit < eben.bis && abstand(eben.at, at) < 5 ? eben.wer : null);
    const klang = wer ? FIGUR_KLANG[wer] : null;
    if (!klang) return null;
    if (f) trat.set(f.id, zeit);
    const list: [SfxName, number][] = name === 'breath' ? (klang.atem ? [[klang.atem, 1.15]] : []) : klang.schritt;
    // Solange die Aufnahmen noch laden, klingt es wie früher.
    return list.length && list.every(([n]) => !n.startsWith('fig_') || e.samples.has(n)) ? list : null;
  };

  const sammle = (): void => {
    const s = stage(), w = s?.world, hier = w?.currentRoom ?? null;
    if (hier !== raum || zeit > raeumeBis) {
      raum = hier;
      raeumeBis = zeit + 1;
      // Auch wer im Nachbarraum hinter der offenen Tür steht, gehört dazu
      raeume = !w || !hier ? [] : [hier, ...w.passages().filter((q) => (q.a === hier || q.b === hier) && q.open && (w.door(q.id)?.isOpen ?? true)).map((q) => (q.a === hier ? q.b : q.a))];
    }
    const decay = s?.style?.decay ?? 0, p = ctx.player.position;
    const gesehen = new Set<string>();
    for (const prop of raeume.flatMap((id) => [...(w?.room(id)?.props.values() ?? [])])) {
      const type = prop.def.type;
      if (type !== 'rohling' && type !== 'nachhall' && type !== 'morgenroth') continue;
      if (!prop.group.visible) continue;
      const m = prop.group.matrixWorld.elements, at = { x: m[12], y: m[13], z: m[14] };
      if (abstand(at, p) > HOERWEITE) continue;
      const wer = werIst(type, prop.id, prop.def.params as Record<string, unknown> | undefined, decay);
      if (!wer) continue;
      gesehen.add(prop.id);
      const alt = da.get(prop.id);
      if (!alt || alt.wer !== wer) { da.set(prop.id, { id: prop.id, wer, at, weg: 0, naechster: zeit + rand(1.5, 4), blick: 0 }); continue; }
      const d = abstand(alt.at, at);
      alt.weg = d > SPRUNG ? 0 : alt.weg + d;
      alt.at = at;
    }
    for (const [id, f] of da) if (!gesehen.has(id)) { eben = { wer: f.wer, at: f.at, bis: zeit + 3 }; da.delete(id); trat.delete(id); }
  };

  const naechste = (): Figur[] => { const p = ctx.player.position; return [...da.values()].sort((a, b) => abstand(a.at, p) - abstand(b.at, p)); };
  const hoehe = (f: Figur, h: number): Vec3 => ({ x: f.at.x, y: f.at.y + h, z: f.at.z });

  ctx.bus.on('phase:change', () => { da.clear(); trat.clear(); eben = null; });

  return {
    /** Der Spieler hat einen Schritt gemacht. Steht die Kopie in der Nähe, macht sie ihn nach. */
    schritt(gain) {
      const e = svc.engine;
      if (!e || e.listening || e.covered) return;
      const kopie = naechste().find((f) => f.wer === 'kopie');
      if (!kopie) return;
      const surface = svc.surface;
      e.clock.after(ECHO_S * 1000, () => {
        const f = da.get(kopie.id);
        if (f && !e.listening) e.sfx.play('footstep', { at: hoehe(f, 0.1), surface, gain: gain * 1.1, reach: 2.4, raw: true });
      });
    },

    update(dt) {
      const e = svc.engine;
      if (!e) return;
      e.figur ??= uebersetze;
      zeit += dt;
      if ((nachsehen -= dt) > 0) return;
      const seit = 0.15 - nachsehen;
      nachsehen = 0.15;
      sammle();
      const reihe = naechste(), p = ctx.player.position;
      const kopie = reihe.find((f) => f.wer === 'kopie');
      e.ambience.setNear(kopie && !e.covered ? naehe(abstand(kopie.at, p)) : 0);
      if (e.covered) return;

      // Wer sich stumm bewegt, hat trotzdem Füße
      for (const f of reihe) {
        if (f.weg < SCHRITTLAENGE) continue;
        f.weg = 0;
        if (e.listening || zeit - (trat.get(f.id) ?? -9) < 0.7 || zeit - gehoert < 0.2) continue;
        gehoert = zeit;
        e.sfx.play('barefoot_step', { at: hoehe(f, 0.1), gain: 0.8, reach: 1.6, surface: svc.surface });
      }

      const frei = !e.listening && !e.speaking && !e.isStill;
      // Wer die Kopie anstarrt, hört, wie das Grinsen aufgeht
      if (kopie) {
        const fwd = ctx.player.forward(), d = abstand(kopie.at, p) || 1;
        const hin = ((kopie.at.x - p.x) * fwd.x + (kopie.at.z - p.z) * fwd.z) / d / (Math.hypot(fwd.x, fwd.z) || 1);
        kopie.blick = d < 6 && hin > 0.95 && !ctx.sensors.camera.eyesClosed ? kopie.blick + seit : 0;
        if (kopie.blick > 1.5 && zeit > zaehne && !e.listening && !e.speaking) { zaehne = zeit + rand(18, 30); kopie.naechster = zeit + rand(4, 7); e.sfx.play('fig_kopie_zaehne', { at: hoehe(kopie, 1.65), reach: 2.4 }); }
      }
      reihe.slice(0, HOECHSTENS).forEach((f) => {
        const k = FIGUR_KLANG[f.wer];
        if (!k.da || !k.alle || zeit < f.naechster) return;
        if (!frei) { f.naechster = zeit + rand(1.5, 3.5); return; }
        const dauer = e.sfx.play(k.da, { at: hoehe(f, 1.4), gain: 0.85, reach: 2 });
        // Zwei klingen nacheinander, nie zugleich
        for (const g of da.values()) g.naechster = Math.max(g.naechster, zeit + dauer + 0.8);
        f.naechster = zeit + dauer + rand(...k.alle);
      });
    },
  };
}
