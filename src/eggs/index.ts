/**
 * Easter Eggs und Minispiele (Tims Wunsch 21.12.: „krasse Sachen“, die man vor allem am Anfang und im
 * Wartezimmer erkunden kann, und kleine Überraschungen überall). Alles freiwillig, nichts davon braucht die Story.
 *
 * - Vorplatz: Fotoautomat (vier Webcam-Bilder, auf dem vierten steht jemand hinter dir), Kaugummiautomat.
 * - Wartezimmer: Telespiel (Tennis gegen Juna, Schläger per Kopf, Summen oder Maus), Radiosender durchschalten,
 *   Porträts „Unsere Stimmen“ mit Texten.
 * - Still und ohne Knopf: secrets.ts.
 * - Überall: sieben Sonni-Figuren (Aufziehfigur aus Junas Kindersendung) versteckt, Tipp-Codes, Winken in die Webcam.
 *
 * Eigene Requisiten (props.ts) werden zur Laufzeit in die Räume gestellt, Raumdaten bleiben unberührt.
 * Texte: lines.ts (Deutsch und Englisch). Doku: docs/eggs.md.
 */
import * as THREE from 'three';
import { defineModule, type GameContext } from '@core';
import type { PropDef } from '../world/core/defs';
import type { World } from '../world/World';
import { grabFrom } from '../extras/keepsake';
import { CodeBuffer, type CodeId } from './codes';
import { et, type EggKey } from './lines';
import { runPong, type PongCtrl } from './pong';
import { runPhotoBooth } from './photobooth';
import './props';
import { createSecrets, type SecretSave } from './secrets';
import { injectEggStyles } from './styles';

declare module '@core/types' {
  interface Services {
    /** Easter Eggs: busy() = gerade läuft ein Minispiel (Story wartet dann mit dem Aufruf). */
    eggs: { busy(): boolean };
  }
}
declare module '@core/events' {
  interface GameEvents {
    /** Ein Easter Egg wurde gefunden oder benutzt (für Erfolge und Statistik). */
    'egg:found': { id: string; n?: number };
  }
}

type PropApi = Record<string, ((...a: unknown[]) => unknown) | undefined>;
type Audio = { play(id: string, o?: { position?: THREE.Vector3; volume?: number }): unknown; voiceBusy?(): boolean; context: AudioContext | null };

/** Verstecke der Sonni-Figuren: Raum, Raumkoordinaten, Höhe, Blickrichtung. Reihenfolge = ungefähr Spielweg. */
export const SONNI_SPOTS: { id: string; room: string; x: number; z: number; y: number; rot: number }[] = [
  { id: 'egg_sonni_1', room: 'empfang', x: 0.45, z: 0.95, y: 0, rot: 90 }, // hinter dem Tresen auf dem Boden
  { id: 'egg_sonni_2', room: 'wartezimmer', x: 3.62, z: 2.85, y: 0.46, rot: 77 }, // sitzt auf dem runden Sofa, vom Eingang aus hinter dem Aquarium
  { id: 'egg_sonni_3', room: 'sonnengang', x: 2.6, z: 1.05, y: 0, rot: -90 }, // neben der Palme am Gangende
  { id: 'egg_sonni_4', room: 'teekueche', x: 4.15, z: 0.3, y: 1.21, rot: 0 }, // oben auf dem Schrank
  { id: 'egg_sonni_5', room: 'lichtstudio', x: 0.4, z: 5.85, y: 0, rot: 135 }, // neben der Musterfigur
  { id: 'egg_sonni_6', room: 'regie', x: 4.6, z: 2.3, y: 0, rot: -90 }, // in der Ecke unter dem Stimmschloss
  { id: 'egg_sonni_7', room: 'junas_zimmer', x: 0.6, z: 1.6, y: 0.6, rot: 90 }, // auf Junas Bett
];

/** Die festen Requisiten der Minispiele. */
export const EGG_PROPS: { room: string; def: PropDef & { id: string } }[] = [
  // Vorplatz: an der Fassade zwischen den Fenstern von Empfang und Wartezimmer
  { room: 'vorplatz', def: { id: 'egg_fotoautomat', type: 'egg_fotoautomat', x: 9.25, z: 0.55, rot: 0 } },
  { room: 'vorplatz', def: { id: 'egg_kaugummi', type: 'egg_kaugummi', x: 10.05, z: 0.3, rot: 0 } },
  // Wartezimmer: Fernsehwagen an der Westwand, südlich vom Durchgang
  { room: 'wartezimmer', def: { id: 'egg_telespiel', type: 'egg_telespiel', x: 0.35, z: 4.75, rot: 90 } },
];

const PORTRAITS = Array.from({ length: 10 }, (_, i) => String(408 + i).padStart(4, '0'));
const RADIO: EggKey[] = ['radio.1', 'radio.2', 'radio.3', 'radio.4', 'radio.5', 'radio.6'];
const GUM: Record<number, EggKey> = { 4: 'gum.4', 7: 'gum.5', 11: 'gum.6', 17: 'gum.eye' };

interface EggSave { sonni: string[]; gum: number; portraits: string[]; pong: number; photos: number; waved: string[]; secrets: SecretSave }

const ACTS = ['act1', 'act2', 'act3', 'act4'];

/** Gum-Nachricht für den n-ten Zug (1-basiert). */
export function gumLine(n: number): EggKey {
  if (n > 17) return 'gum.empty';
  return GUM[n] ?? (['gum.1', 'gum.2', 'gum.3'] as EggKey[])[(n - 1) % 3];
}

let cleanup: (() => void) | null = null;

export default defineModule({
  id: 'eggs',
  priority: 58,
  init(ctx: GameContext) {
    const hasDom = typeof document !== 'undefined';
    if (hasDom) injectEggStyles();
    const offs: (() => void)[] = [];
    let busy = false;
    ctx.services.provide('eggs', { busy: () => busy });

    const stage = (): World | null => (ctx.services.tryGet('worldStage') as { world?: World } | null)?.world ?? null;
    const audio = (): Audio | null => ctx.services.tryGet('audio') as unknown as Audio | null;
    const ui = () => ctx.services.get('ui');
    const inGame = (): boolean => ACTS.includes(ctx.director.act);
    const act = (): number => ACTS.indexOf(ctx.director.act) + 1;
    const late = (): boolean => act() >= 2;
    const data = (): EggSave => {
      const m = ctx.save.data.modules as Record<string, unknown>;
      const d = (m.eggs ??= {}) as Partial<EggSave>;
      d.sonni ??= []; d.gum ??= 0; d.portraits ??= []; d.pong ??= 0; d.photos ??= 0; d.waved ??= []; d.secrets ??= { small: [], found: [] };
      return d as EggSave;
    };
    const api = (id: string): PropApi => (stage()?.prop(id)?.api ?? {}) as unknown as PropApi;
    const posOf = (id: string): THREE.Vector3 | undefined => stage()?.prop(id)?.group.getWorldPosition(new THREE.Vector3());
    const sfx = (id: string, at?: string, volume?: number) => audio()?.play(id, { position: at ? posOf(at) : undefined, volume });
    const say = (text: string, speaker?: string, duration?: number) =>
      ui().subtitle(text, { speaker, duration: duration ?? Math.max(2.6, text.split(/\s+/).length * 0.36 + 1) });
    const voiceBusy = (): boolean => audio()?.voiceBusy?.() === true;

    /** Eine Interaktion an einer eigenen oder vorhandenen Requisite, nur im selben Raum und im Spiel. */
    const offer = (propId: string, prompt: () => string | null, use: () => void, range = 2.2): void => {
      const inst = stage()?.prop(propId);
      if (!inst) return;
      const room = inst.roomId;
      offs.push(ctx.interaction.add({
        id: `egg:${propId}`, range, prompt,
        // Raumvarianten bauen Requisiten neu: immer die aktuelle Gruppe nehmen.
        get object() { return stage()?.prop(propId)?.group ?? inst.group; },
        enabled: () => inGame() && !busy && !ctx.player.movementLocked && stage()?.currentRoom === room && !!stage()?.prop(propId),
        onInteract: () => use(),
      }));
    };

    /** Vollbild-Minispiel: Spielzeit anhalten, Steuerung aus, danach alles zurück. */
    const overlay = async <T,>(run: () => Promise<T>): Promise<T | null> => {
      if (busy || !hasDom) return null;
      busy = true;
      const inputWas = ctx.input.enabled;
      ctx.input.enabled = false;
      const pausedByUs = !ctx.time.paused;
      if (pausedByUs) ctx.pause('egg');
      try { return await run(); } finally {
        busy = false;
        ctx.input.enabled = inputWas;
        if (pausedByUs) ctx.resume();
        if (!ui().isMenuOpen()) ctx.lockPointer();
      }
    };

    const secrets = createSecrets({
      ctx, stage, act, save: () => data().secrets,
      sfx: (id, position, volume) => { audio()?.play(id, { position, volume }); },
    });

    // ---------------------------------------------------------------- Requisiten aufstellen
    const place = (): void => {
      const w = stage();
      if (!w) return;
      for (const p of EGG_PROPS) if (!w.prop(p.def.id)) w.spawnProp(p.room, p.def);
      const found = new Set(data().sonni);
      for (const s of SONNI_SPOTS) {
        const has = !!w.prop(s.id);
        if (found.has(s.id) && has) w.removeProp(s.id);
        else if (!found.has(s.id) && !has) w.spawnProp(s.room, { id: s.id, type: 'egg_sonni', x: s.x, z: s.z, rot: s.rot, params: { sit: s.y } });
      }
      api('egg_kaugummi').setFill?.(Math.max(1, 24 - data().gum));
      secrets.place();
      wire();
    };

    // ---------------------------------------------------------------- Interaktionen
    const wire = (): void => {
      while (offs.length) offs.pop()!();

      // Fotoautomat
      offer('egg_fotoautomat', () => et('prompt.photo'), () => void overlay(async () => {
        const live = await runPhotoBooth({
          grab: () => (ctx.settings.streamerMode ? null : grabFrom(ctx.sensors.cameraSource?.getVideo?.())),
          flash: () => sfx('camera_flash'),
          tick: () => sfx('clock_tick', undefined, 0.6),
          softFlash: ctx.settings.reduceFlashes,
        });
        const n = ++data().photos;
        ctx.bus.emit('egg:found', { id: 'photo', n });
        setTimeout(() => say(et(n > 1 ? 'photo.after2' : 'photo.after')), 600);
        void live;
      }), 2.4);

      // Kaugummiautomat
      offer('egg_kaugummi', () => et('prompt.gum'), () => {
        const n = ++data().gum;
        api('egg_kaugummi').turn?.();
        api('egg_kaugummi').setFill?.(Math.max(1, 24 - n));
        sfx('drawer', 'egg_kaugummi');
        const key = gumLine(n);
        if (key === 'gum.6') sfx('knock', 'egg_kaugummi');
        if (key === 'gum.eye') { sfx('eyes_open'); ctx.bus.emit('egg:found', { id: 'gum_eye' }); }
        setTimeout(() => say(et(key)), 450);
      });

      // Telespiel
      offer('egg_telespiel', () => et('prompt.pong'), () => void overlay(async () => {
        const cam = ctx.sensors.camera;
        const camOk = () => cam.status === 'live' && cam.faceVisible;
        const ctrl: PongCtrl = camOk() ? 'head' : 'mouse';
        const foe = late() ? 'echo' : 'juna';
        const res = await runPong({
          ctrl, foe,
          head: () => ({ ok: camOk(), pitch: cam.head.pitch }),
          voice: () => { const m = ctx.sensors.mic; return m.humming || m.speaking ? m.semitone : null; },
          beep: (f, len) => beep(f, len),
        });
        data().pong++;
        const winner = res.winner;
        api('egg_telespiel').setText?.(`${res.you} : ${res.foe}\n${et(foe === 'echo' ? 'pong.echo' : 'pong.juna')}`);
        if (winner) {
          ctx.bus.emit('egg:found', { id: winner === 'you' ? 'pong_win' : 'pong_lose' });
          if (foe === 'juna') setTimeout(() => say(et(winner === 'you' ? 'pong.after.win' : 'pong.after.lose'), 'Juna'), 500);
        }
      }));

      // Radio im Wartezimmer: die Welt bietet es schon als „Radio“ an (ohne Wirkung), das übernehmen wir.
      api('radio').setPrompt?.(null);
      let station = 0;
      offer('radio', () => et('prompt.radio'), () => {
        sfx('static_burst', 'radio', 0.6);
        if (voiceBusy()) { say(et('radio.static'), et('speaker.radio'), 1.6); return; }
        if (late()) { sfx('whisper', 'radio', 0.5); say(et('radio.late'), et('speaker.radio')); return; }
        const key = RADIO[station % RADIO.length];
        station++;
        const name = (ctx.save.data.modules['story.name'] as string | undefined)?.trim();
        const text = key === 'radio.6' ? (name && !ctx.settings.hideName && !ctx.settings.streamerMode ? et('radio.6', { name }) : et('radio.6.noname')) : et(key);
        if (key === 'radio.4') sfx('morgenlied', 'radio', 0.7);
        say(text, `${et('speaker.radio')} · ${(88 + station * 3.7).toFixed(1)}`);
        if (station === RADIO.length) ctx.bus.emit('egg:found', { id: 'radio_all' });
      });

      // Porträts „Unsere Stimmen“
      for (const nr of PORTRAITS) {
        offer(`portrait_${nr}`, () => et('prompt.portrait'), () => {
          const text = !late() ? et(`p.${nr}` as EggKey) : nr === '0417' ? et('p.dark.0417') : et('p.dark', { nr });
          say(text);
          const seen = data().portraits;
          if (!seen.includes(nr)) {
            seen.push(nr);
            if (seen.length === PORTRAITS.length) { setTimeout(() => say(et('p.all')), 5000); ctx.bus.emit('egg:found', { id: 'portraits_all' }); }
          }
        }, 2.6);
      }

      // Sonni-Figuren
      for (const s of SONNI_SPOTS) {
        if (data().sonni.includes(s.id)) continue;
        offer(s.id, () => et('prompt.sonni'), () => {
          const list = data().sonni;
          if (list.includes(s.id)) return;
          list.push(s.id);
          const n = list.length;
          sfx('pickup');
          stage()?.removeProp(s.id);
          say(et(`sonni.${Math.min(7, n)}` as EggKey), et('speaker.sonni'), 3.2);
          setTimeout(() => ui().notice(et('sonni.count', { n, max: SONNI_SPOTS.length }), 'info'), 1200);
          ctx.bus.emit('egg:found', { id: 'sonni', n });
          if (n === SONNI_SPOTS.length) {
            sfx('child_laugh');
            setTimeout(() => { sfx('morgenlied', undefined, 0.8); say(et('sonni.all')); }, 3800);
            ctx.bus.emit('egg:found', { id: 'sonni_all' });
          }
        }, 1.8);
      }
    };

    // ---------------------------------------------------------------- Telespiel-Töne (eigener kleiner Rechteckton)
    const beep = (freq: number, len: number): void => {
      const ac = audio()?.context;
      if (!ac || ac.state !== 'running') return;
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'square'; o.frequency.value = freq;
      const v = 0.05 * ctx.settings.masterVolume * ctx.settings.sfxVolume;
      g.gain.setValueAtTime(v, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + len);
      o.connect(g).connect(ac.destination);
      o.start(); o.stop(ac.currentTime + len + 0.02);
    };

    // ---------------------------------------------------------------- Tipp-Codes
    const codes = new CodeBuffer();
    let codeAt = -10;
    const onCode = (id: CodeId): void => {
      if (ctx.time.realNow - codeAt < 3) return;
      codeAt = ctx.time.realNow;
      ctx.bus.emit('egg:found', { id: `code_${id}` });
      const unknown = et('speaker.unknown');
      switch (id) {
        case '0417': sfx('glitch'); say(et('code.0417'), unknown); break;
        case 'juna': sfx('hum', undefined, 0.6); say(et('code.juna')); break;
        case 'sonni': sfx('child_laugh', undefined, 0.5); say(et('code.sonni'), et('speaker.sonni')); break;
        case 'help': sfx('whisper', undefined, 0.6); say(et('code.help'), unknown); break;
        case 'morgenrot': sfx('chime_happy'); say(et('code.morgenrot'), late() ? unknown : 'Juna'); break;
        case 'schuppe': {
          const fish = api('aquarium');
          if (stage()?.currentRoom === 'wartezimmer' && fish.stare) { fish.stare(true); setTimeout(() => fish.stare?.(false), 3500); }
          say(et('code.schuppe'));
          break;
        }
        case 'hallo': if (late()) sfx('whisper', undefined, 0.5); say(et('code.hallo'), late() ? unknown : 'Juna'); break;
      }
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.repeat || busy || !inGame() || ctx.time.paused || ui().isMenuOpen()) return;
      const el = document.activeElement as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      const id = codes.push(e.key, ctx.time.realNow);
      if (id) onCode(id);
    };
    if (hasDom) window.addEventListener('keydown', onKey);

    // ---------------------------------------------------------------- Winken in die Webcam
    let palm = 0;
    const wave = (dt: number): void => {
      const c = ctx.sensors.camera;
      if (c.status !== 'live' || !inGame() || busy) { palm = 0; return; }
      palm = c.gesture === 'open_palm' && c.handRaised ? palm + dt : 0;
      if (palm < 0.7 || voiceBusy()) return;
      palm = -30; // eine halbe Minute Ruhe
      const which = act() >= 3 ? 'late' : act() === 1 ? 'early' : null;
      if (!which || data().waved.includes(which)) return;
      data().waved.push(which);
      ctx.bus.emit('egg:found', { id: `wave_${which}` });
      if (which === 'early') say(et('wave.1'), 'Juna');
      else { sfx('knock'); say(et('wave.late'), et('speaker.unknown')); }
    };

    // ---------------------------------------------------------------- Ablauf
    // Requisiten nach dem ersten Bild aufstellen (die Welt steht dann sicher) und bei jedem Abschnitt prüfen
    // (neues Spiel, Laden, Raumvarianten).
    let started = false;
    const offPhase = ctx.bus.on('phase:change', () => { if (inGame()) place(); });
    frame = (dt) => {
      if (!started && stage()) { started = true; if (inGame()) place(); }
      wave(dt);
      if (inGame() && !busy) secrets.update(dt);
    };
    cleanup = () => {
      while (offs.length) offs.pop()!();
      offPhase();
      secrets.dispose();
      if (hasDom) window.removeEventListener('keydown', onKey);
    };
  },
  update(dt) { frame?.(dt); },
  dispose() { cleanup?.(); cleanup = null; frame = null; },
});

let frame: ((dt: number) => void) | null = null;
