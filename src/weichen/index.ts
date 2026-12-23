/**
 * Entscheidungen, Zurückspulen und die erste Aufnahme (Doku: docs/weichen.md).
 *  - merkt sich über alle Durchgänge, was an jeder Entscheidung getan wurde, und zeigt es im Hauptmenü und nach dem Ende
 *  - hebt den Spielstand zu Beginn jeder Entscheidung auf: Nach dem ersten Ende kann man dorthin zurückspulen
 *  - schreibt mit, wo der Spieler geht: Im nächsten Durchgang geht seine erste Aufnahme dieselben Wege und legt ihm Zettel hin
 * Hängt nur an Bus-Ereignissen und Diensten, ändert nichts an Geschichte oder Welt und kostet nie Prozente.
 */
import * as THREE from 'three';
import { defineModule, type GameContext } from '@core';
import { getLang } from '../i18n/lang';
import type { WorldStage } from '../dread';
import { clearLine } from '../dread/sicht';
import { AUFTRITTE, WEICHEN, ZU_ZWEIT, entschieden, type Auftritt } from './defs';
import { Gestalt } from './gestalt';
import { UI, WEICHEN_TEXTE, ZETTEL_TEXTE, wx, type Text, type ZettelId } from './lines';
import { altesStueck, neuesStueck, Schreiber, type Lage, type P } from './spur';
import { WeichenStore, type KV, type Lauf } from './store';
import { ruecklauf, tafel, uebersicht } from './view';

export interface WeichenApi {
  /** Übersicht fürs Hauptmenü. `weiter`: den zurückgespulten Spielstand laden und spielen. */
  build(zurueck: () => void, weiter: () => void): HTMLElement;
  /** Übersicht des Durchgangs nach dem Ende. */
  buildEnde(zurueck: () => void): HTMLElement;
  /** Zusatz am Menüeintrag, null: noch nichts zu zeigen. */
  info(): string | null;
}
declare module '@core/types' { interface Services { weichen: WeichenApi } }

/** Sekunden nach Beginn eines Abschnitts, in denen sich der Spieler erst zurechtfindet. */
const ANLAUF = 5, VERSUCHE = 2;
const SPUR_PHASEN = new Set(AUFTRITTE.flatMap((a) => a.phasen));

let tick: ((dt: number) => void) | null = null;
let ende: (() => void) | null = null;

export default defineModule({
  id: 'weichen',
  priority: 71, // nach den Extras: Ihr Album kommt nach dem Ende zuerst
  init(ctx: GameContext) {
    let kv: KV | null = null;
    try { kv = typeof localStorage !== 'undefined' ? localStorage : null; } catch { /* gesperrt */ }
    const store = new WeichenStore(kv), schreiber = new Schreiber();
    const stage = (): WorldStage | null => ctx.services.tryGet('worldStage');
    const enden = (): number => ctx.services.tryGet('achievements')?.stat('endings') ?? 0;
    const notiz = (t: Text): void => ctx.services.tryGet('ui')?.notice(wx(getLang(), t), 'info');

    const lauf = (): Lauf => {
      const mods = ctx.save.data.modules as { weichen?: Lauf };
      return (mods.weichen ??= { lauf: `${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`, wege: {}, gelesen: [], runde: enden() > 0 ? 1 : 0 });
    };

    // ------------------------------------------------------------ Entscheidungen, Band, Spur
    const offs = [
      ctx.bus.on('game:start', ({ newGame }) => {
        if (newGame) delete (ctx.save.data.modules as { weichen?: Lauf }).weichen;
        const l = lauf();
        versuche.clear();
        schreiber.spur = newGame ? {} : store.ladeSpur('neu', l.lauf);
      }),
      ctx.bus.on('phase:change', ({ from, to }) => {
        const l = lauf(), spielt = to.startsWith('act');
        for (const { weiche, weg } of entschieden(from, to, (k) => ctx.flags.get(k))) {
          store.merke(weiche.id, weg);
          l.wege[weiche.id] = weg;
          if (!weiche.gemeldet) ctx.timers.after(2.5, () => { if (ctx.director.act !== 'boot') notiz(UI.noted); });
        }
        if (from && schreiber.spur[from]) store.schreibSpur('neu', l.lauf, schreiber.spur);
        schreiber.beginne(SPUR_PHASEN.has(to) ? to : null);
        if (spielt && WEICHEN.some((w) => w.phase === to)) store.nimmAuf(ctx.save.slot, l.lauf, to, ctx.save.data);
        abschnitt(to);
      }),
    ];

    const zumEnde = (id: string, holds?: Promise<unknown>[]): void => {
      const l = lauf();
      if (Object.keys(schreiber.spur).length) store.schreibSpur('erste', l.lauf, schreiber.spur);
      if (!holds) return;
      const zweit = id === 'a' && l.gelesen.length >= ZU_ZWEIT;
      // Erst das Album der Extras, dann wir. Danach öffnet die Geschichte ihr Protokoll.
      const vorher = [...holds];
      holds.push(Promise.allSettled(vorher).then(async () => {
        if (zweit) { ctx.services.tryGet('achievements')?.unlock('two_out'); await tafel(wx(getLang(), UI.duoTitle), wx(getLang(), UI.duo), 14); }
        if (Object.keys(l.wege).length) await ctx.services.tryGet('ui')?.openMenu('weichen');
      }));
    };
    offs.push(ctx.bus.on('story:ending', ({ id, holds }) => zumEnde(id, holds)));

    const spule = (phase: string, weiter: () => void): void => {
      const { save } = ctx, d = store.spule(save.slot, lauf().lauf, phase, save.data), w = WEICHEN.find((x) => x.phase === phase);
      if (!d || !w) return;
      save.data = d; save.write(); save.selectSlot(save.slot);
      ctx.services.tryGet('audio')?.play('tape_play', { volume: 0.8 });
      ctx.services.tryGet('achievements')?.unlock('rewound');
      void ruecklauf(getLang(), wx(getLang(), WEICHEN_TEXTE[w.id].titel), ctx.settings.reduceFlashes).then(weiter);
    };
    ctx.services.provide('weichen', {
      build: (zurueck, weiter) => uebersicht({ lang: getLang(), mem: store.mem, enden: Math.min(4, enden()), stellen: enden() > 0 ? store.stellen(ctx.save.slot, lauf().lauf) : new Set(), spule: (p) => spule(p, weiter), zurueck }),
      buildEnde: (zurueck) => uebersicht({ lang: getLang(), mem: store.mem, enden: Math.min(4, enden()), jetzt: lauf().wege, stellen: new Set(), spule: () => {}, zurueck }),
      info: () => (enden() > 0 && store.anzahl() ? `${store.anzahl()}/${WEICHEN.reduce((n, w) => n + WEICHEN_TEXTE[w.id].wege.length, 0)}` : null),
    });

    // ------------------------------------------------------------ Die erste Aufnahme
    let gestalt: Gestalt | null = null, erste = store.ladeSpur('erste');
    const versuche = new Map<ZettelId, number>();
    let dran: Auftritt | null = null, suche = 0.7, seit = 0, warte = 0, still = 0, situation = false, mechanik = 0, redet = 0;
    let zettel: { id: ZettelId; prop: string; ab: () => void } | null = null;
    const horror = (e: { type: string; state?: string }): void => { if (e.type === 'mechanic') mechanik = Math.max(0, mechanik + (e.state === 'started' ? 1 : -1)); };
    offs.push(
      ctx.bus.on('story:cue', ({ id }) => {
        const name = id.split(':')[0]; // die Story hängt den Namen der Szene an ('situation.on:platz')
        if (name === 'situation.on') { situation = true; if (!gestalt?.bleibt) gestalt?.flieh(); }
        else if (name === 'situation.off') situation = false;
        // Ende A zu zweit: Sie geht neben der Kamera hinaus in den Morgen
        else if (id === 'dawn.outside' && ctx.director.current === 'ending.a' && lauf().gelesen.length >= ZU_ZWEIT) neben('vorplatz', [{ x: 0.75, z: 0.7 }, { x: 0.6, z: 3.6 }, { x: 0.2, z: 5.4 }, { x: 0.2, z: 6.8 }, { x: 1.1, z: 9.2 }]);
      }),
      ctx.bus.on('horror:event' as never, horror as never),
      ctx.bus.on('story:line', ({ seconds }) => { redet = Math.max(redet, seconds + 0.5); }),
    );

    const machGestalt = (): Gestalt | null => {
      const s = stage();
      return gestalt ??= s && new Gestalt({
        world: s.world,
        ton: (id, position, volume = 1) => { ctx.services.tryGet('audio')?.play(id, { position, volume }); },
        riss: (stark, sek) => { if (!ctx.settings.reduceFlashes) stage()?.style?.fx?.glitch(ctx.settings.softShocks ? stark * 0.5 : stark, sek); },
      });
    };
    /** Neben der Mitte der Glastür, in Metern relativ zu ihr (x nach rechts beim Hinausgehen, z hinaus). */
    const neben = (raum: string, weg: P[]): void => {
      const tuer = stage()?.world.door('glastuer')?.center;
      if (tuer) machGestalt()?.auf(raum, weg.map((p) => ({ x: tuer.x + p.x, z: tuer.z + p.z })), true);
    };
    const nimmZettel = (): void => { if (!zettel) return; zettel.ab(); stage()?.world.removeProp(zettel.prop); zettel = null; };

    const abschnitt = (to: string): void => {
      situation = false; mechanik = 0; seit = 0; still = 0;
      const a = AUFTRITTE.find((x) => x.phasen.includes(to)) ?? null;
      dran = a; suche = 0.7;
      gestalt?.ab();
      // Ein Abschnitt ohne Auftritt dazwischen lässt den Zettel liegen, erst der nächste Auftritt räumt ihn weg.
      if (zettel && a && a.id !== zettel.id) nimmZettel();
      const l = lauf();
      if (to === 'act1.start') erste = store.ladeSpur('erste');
      if (to === 'act4.door' && l.gelesen.length >= ZU_ZWEIT) {
        neben('empfang', [{ x: -1.5, z: -0.8 }]);
        if (!ctx.flags.get('w_beistand')) { ctx.flags.set('w_beistand', true); ctx.completeness.erase(10); ctx.timers.after(4, () => notiz(UI.beside)); }
      }
    };

    const box = new THREE.Box3(), auge = new THREE.Vector3(), blick = new THREE.Vector3();
    const lage = (raum: string): Lage | null => {
      const w = stage()?.world, r = w?.room(raum)?.def;
      if (!w || !r) return null;
      const y = r.y ?? 0, boxen = [...w.colliders()].filter((b) => b.enabled !== false && b.maxX > r.x - 0.3 && b.minX < r.x + r.w + 0.3 && b.maxZ > r.z - 0.3 && b.minZ < r.z + r.d + 0.3), fest = boxen.filter((b) => b.minY < y + 1.6 && b.maxY > y + 0.1);
      ctx.player.eyePosition(auge); ctx.render.camera.getWorldDirection(blick).setY(0).normalize();
      /** Kosinus des Winkels neben der Bildmitte. */
      const neigung = (x: number, z: number): number => { const dx = x - auge.x, dz = z - auge.z; return (dx * blick.x + dz * blick.z) / (Math.hypot(dx, dz) || 1); };
      return {
        vorn: (x, z) => neigung(x, z) > 0.85,
        spieler: { x: ctx.player.position.x, z: ctx.player.position.z },
        frei: (x, z) => x > r.x + 0.45 && x < r.x + r.w - 0.45 && z > r.z + 0.45 && z < r.z + r.d - 0.45 && !fest.some((b) => x > b.minX - 0.28 && x < b.maxX + 0.28 && z > b.minZ - 0.28 && z < b.maxZ + 0.28),
        sichtbar: (x, z) => {
          if (neigung(x, z) < 0.74) return false;
          box.min.set(x - 0.2, y + 0.3, z - 0.2); box.max.set(x + 0.2, y + 1.7, z + 0.2);
          return w.isOnScreen(box) && clearLine(auge, { x, y: y + 1.2, z }, boxen);
        },
      };
    };
    const ruhig = (): boolean => !situation && !mechanik && redet <= 0 && !ctx.player.movementLocked && !ctx.player.view && !ctx.time.paused && !ctx.services.tryGet('ui')?.isMenuOpen();

    const komm = (a: Auftritt): boolean => {
      const s = stage(), raum = s?.world.currentRoom, r = raum ? s!.world.room(raum)?.def : null;
      if (!raum || !r || r.stairs || r.open || r.w * r.d < 10) return false;
      const t0 = performance.now(), l = lage(raum); if (!l) return false;
      let weg: P[] | null = null;
      for (const p of a.phasen) if ((weg = altesStueck(erste[p], l))) break;
      weg ??= neuesStueck(r, l);
      if (ctx.debug) console.debug(`[weichen] suche ${raum} ${(performance.now() - t0).toFixed(1)} ms`);
      if (!weg || !machGestalt()?.auf(raum, weg)) return false;
      ctx.bus.emit('dread:rest', { seconds: Gestalt.dauer(weg) + 4 });
      if (ctx.debug) console.info(`[weichen] ich_${a.id}`);
      return true;
    };

    const lies = (id: ZettelId): void => {
      const l = lauf(), a = AUFTRITTE.find((x) => x.id === id)!, texte = ZETTEL_TEXTE[id] as Record<string, Text> & { sonst: Text };
      nimmZettel();
      if (!l.gelesen.includes(id)) l.gelesen.push(id);
      const L = getLang();
      ctx.services.tryGet('achievements')?.unlock('old_friend');
      void (ctx.services.tryGet('mappe') as { showDoc(t: string, x: string): Promise<void> } | undefined)?.showDoc(
        wx(L, UI.noteTitle, { n: l.gelesen.length, m: AUFTRITTE.length }), wx(L, texte[store.mem.zuletzt[a.vor]] ?? texte.sonst));
    };
    const leg = (id: ZettelId, raum: string, p: P): void => {
      const w = stage()?.world, r = w?.room(raum)?.def; if (!w || !r) return;
      nimmZettel();
      const prop = 'w_zettel_ich';
      const inst = w.spawnProp(raum, { id: prop, type: 'w_zettel', x: p.x - r.x, z: p.z - r.z });
      if (!inst) return;
      zettel = { id, prop, ab: ctx.interaction.add({ id: prop, object: inst.group, range: 2.6, prompt: () => wx(getLang(), UI.read), onInteract: () => lies(id) }) };
    };

    tick = (dt) => {
      if (ctx.time.paused) return;
      redet = Math.max(0, redet - dt);
      const phase = ctx.director.current, p = ctx.player.position;
      if (phase?.startsWith('act')) schreiber.schreib(dt, p.x, p.z);
      if (gestalt?.da) {
        const raum = gestalt.raum!, was = gestalt.update(dt, p);
        if (was === 'legt' && dran) {
          leg(dran.id, raum, gestalt.hoehe(0));
          if (ctx.debug) console.info(`[weichen] zettel_${dran.id}`);
          if (!ctx.flags.get('w_erste')) { ctx.flags.set('w_erste', true); ctx.timers.after(2.2, () => notiz(UI.first)); }
        }
        return;
      }
      const l = lauf();
      if (!dran || !l.runde || zettel || (versuche.get(dran.id) ?? 0) >= VERSUCHE || l.gelesen.includes(dran.id)) return;
      seit += dt; warte -= dt;
      still = ruhig() ? still + dt : 0;
      if (seit < ANLAUF || still < 1 || warte > 0) return;
      // Findet sich kein Platz, immer seltener suchen
      warte = suche; suche = Math.min(4, suche * 1.5);
      if (komm(dran)) versuche.set(dran.id, (versuche.get(dran.id) ?? 0) + 1);
    };
    ende = () => { gestalt?.ab(); nimmZettel(); for (const off of offs) off(); };

    if (ctx.debug) (globalThis as Record<string, unknown>).__weichen = {
      store, lauf, stand: () => ({ dran: dran?.id, zettel: zettel?.id ?? null, da: gestalt?.da ?? false, ort: gestalt?.da ? gestalt.hoehe(0) : null, ruhig: ruhig(), gelesen: lauf().gelesen }),
      /** Zweiter Durchgang ab hier. */
      runde: (gelesen: ZettelId[] = []) => { Object.assign(lauf(), { runde: 1, gelesen }); },
      komm: () => !!dran && komm(dran), lies,
    };
  },
  update(dt) { tick?.(dt); },
  dispose() { ende?.(); tick = ende = null; },
});
