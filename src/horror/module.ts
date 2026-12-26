/**
 * Brücke zwischen der reinen Horror-Logik (system.ts) und dem Spielkern.
 *
 * - liest ctx.sensors (+ Mikro-Service) und baut daraus jedes Bild einen SensorSnapshot
 * - stellt den Service `horror` bereit (Vertrag HorrorApi in src/core/types.ts, plus Extras)
 * - Vollständigkeit läuft über ctx.completeness (Kern)
 * - alle HorrorEvents gehen als `horror:event` auf den Bus; Ton, UI-Schaden, Untertitel
 *   und Tod werden hier direkt ausgelöst, Welt-Dinge (Rohlinge, Lampen, Türen) holt
 *   sich die Welt vom Bus.
 */
import * as THREE from 'three';
import { defineModule, rulesFor, type GameContext } from '@core';
import { line, SPEAKER_LABEL } from '../story/lines';
import type { AudioApi, BlindFake, SituationResult } from '@core/types';
import { BlindPhase, BlinkRoom, DontLook, EraseTape, ExitDoor, Inventory, Listen, MirrorIntrusion, SmileLock, VoiceLock, type FakeStyle, type Mechanic } from './mechanics';
import type { Act } from './director';
import { stufe } from './bogen';
import { HorrorSystem } from './system';
import type { HorrorEvent, SensorSnapshot } from './types';
import type { CalibrationMode } from './calibration';
import { tuningFor } from './tuning';

declare module '@core/events' {
  interface GameEvents {
    /** Alles, was die Horror-Schicht anstößt. Filter auf `e.type` (siehe src/horror/types.ts). */
    'horror:event': HorrorEvent;
  }
}

declare module '@core/types' {
  interface HorrorApi {
    /** Band löschen in einer sicheren Kabine (15 s Augen zu + Stille, −8 %). Einmal je Besuch. */
    eraseTape?(o?: { id?: string }): Promise<SituationResult>;
    /** Sichere Kabine betreten/verlassen. */
    safeRoom?(inside: boolean): void;
    /** Inventur: zwischen den Schlafenden stehen, Augen zu, still, real nicht bewegen. `lines` mit Sekunden nach dem Schließen. */
    inventory?(o: { id: string; lines: { at: number; id: string }[]; arriveAt: number; duration: number }): Promise<SituationResult & { moved: number }>;
    /** Spiegel/Monitor zeigt die echte Kamera; wer lange hinsieht, hat jemanden hinter sich. */
    mirror?(o?: { id?: string; figure?: string }): Promise<SituationResult>;
    /** Getarnte Kalibrierung im Aufnahmetag (siehe src/horror/calibration.ts). */
    calibrate?(mode: CalibrationMode | null, clip?: string, seconds?: number): void;
    finishCalibration?(): void;
    /** Ein Clip (NAME, S1..S7, FLUESTERN, LAUT, SUMMEN, LACHEN) wurde aufgenommen; Puffer für die Wiedergabe. */
    registerClip?(id: string, buffer?: AudioBuffer | null): void;
    /** Merker aus dem Aufnahmetag (z. B. 'expressionsGiven', 'smile'). */
    remember?(key: string, value: string | number | boolean): void;
    /** Story-Schock (z. B. Kipp-Moment). Ignoriert das Budget. */
    scriptedShock?(id: string, intensity?: number): void;
    /** Schreien kostet gerade nichts (Flucht vor dem Publikum). Endet spätestens mit dem Abschnitt. */
    screamFree?(on: boolean): void;
  }
}

const FAKE_MAP: Record<BlindFake, FakeStyle> = { nohum: 'no_hum', playervoice: 'own_voice', whisper: 'whisper', wronghum: 'wrong_hum', longsilence: 'long_silence' };
const ACT_MAP: Record<string, Act> = { boot: 1, act1: 1, act2: 2, act3: 3, act4: 4, ending: 4 };
const DEG = 180 / Math.PI;

/** Klang-IDs der Horror-Schicht -> vorhandene Klänge des Audio-Bereichs (src/audio/sfx.ts). */
const SFX: Record<string, string> = {
  blank_step: 'creak', blank_breath: 'breath', startle_bang: 'door_slam', sudden_bang: 'door_slam',
  record_lamp_on: 'rec_start', record_lamp_off: 'switch', record_lamp_click: 'switch', lamp_buzz: 'flicker',
  lights_out: 'power_down', eye_creak: 'door_creak', door_lock_click: 'keys', voice_lock_open: 'door_open',
  lock_release: 'door_open', barefoot_steps: 'footstep', passage_start: 'breath', blind_approach: 'footstep',
  blank_turns_to_you: 'breath', fake_whisper_ear: 'whisper', nachhall_snippets: 'whisper', room_tone_drop: 'sub_boom',
  tape_erase: 'static_burst', tape_erasing_stop: 'tape_stop', sting_small: 'glitch', answer_accepted: 'gesture_ok', juna_laugh_too_long: 'child_laugh',
};

/**
 * Sätze der Blind-Phasen, die gesprochen werden müssen: Mit geschlossenen Augen liest niemand Untertitel.
 * Links die ID der Mechanik, rechts die vertonte Zeile aus dem Skript.
 */
type Spoken = { id: string; speaker: 'JUNA' | 'FALSCHE_JUNA' | 'HAUS' | 'ANDENKEN' };
const SPOKEN: Record<string, Spoken> = {
  'blind.close2': { id: 'A1_ABG_10', speaker: 'JUNA' },
  'blind.now': { id: 'A4_RUE_02', speaker: 'JUNA' },
  'blind.keepClosed': { id: 'A2_BLI_01', speaker: 'JUNA' },
  'smile.eyes': { id: 'A3_LAE_08', speaker: 'HAUS' },
  'smile.restart': { id: 'A3_LAE_09', speaker: 'HAUS' },
  'door.copied': { id: 'A4_TUE_16', speaker: 'ANDENKEN' },
  'blind.fakeNow': { id: 'A3_ENT_02', speaker: 'FALSCHE_JUNA' },
};
const WRONG_NOW: Spoken = { id: 'A4_RUE_01', speaker: 'FALSCHE_JUNA' };
const WRONG_HUM_S = 3.1;

function speakLine(ctx: GameContext, l: Spoken) {
  const text = line(l.id).text;
  ctx.bus.emit('story:line', { id: l.id, speaker: l.speaker, text, seconds: 1.6 });
  if (ctx.settings.dialogSubtitles !== false) ctx.services.tryGet('ui')?.subtitle(text, { speaker: SPEAKER_LABEL[l.speaker] });
}

/** Weltpunkt um den Spieler herum: `angle` 0 vorn, 90 rechts, 180 hinten. */
function around(ctx: GameContext, angle: number, distance: number, height: number): THREE.Vector3 {
  const a = ctx.player.yaw - (angle * Math.PI) / 180, p = ctx.player.position;
  return new THREE.Vector3(p.x - Math.sin(a) * distance, p.y + height, p.z - Math.cos(a) * distance);
}

let tick: (() => void) | null = null;

export default defineModule({
  id: 'horror',
  priority: 50,
  init(ctx: GameContext) {
    const clipBuffers = new Map<string, AudioBuffer>();
    const sys = new HorrorSystem({
      emit: e => dispatch(ctx, e, clipBuffers),
      completeness: ctx.completeness,
      seed: (Date.now() & 0xffff) || 1,
    });
    seedFromCalibration(ctx, sys);

    const polls = new Set<() => void>();
    const situation = (m: Mechanic, opts: { goal?: () => boolean; extra?: Mechanic[] } = {}): Promise<SituationResult> => {
      const before = ctx.completeness.value;
      const poll = () => { if (opts.goal?.()) { (m as { complete?: () => void }).complete?.(); for (const x of opts.extra ?? []) (x as { complete?: () => void }).complete?.(); } };
      if (opts.goal) polls.add(poll);
      for (const x of opts.extra ?? []) void sys.run(x);
      return sys.run(m).then(r => {
        polls.delete(poll);
        for (const x of opts.extra ?? []) sys.abort(x);
        return { ok: r === 'passed', gave: Math.max(0, ctx.completeness.value - before) };
      });
    };

    const tune = () => tuningFor(ctx.director.act, ctx.settings.difficulty);
    ctx.services.provide('horror', {
      blindPhase: o => situation(new BlindPhase({ entityId: o.id, passage: o.duration, fakes: (o.fakes ?? []).map(f => FAKE_MAP[f]), lines: o.lines ?? [], quietMarginDb: tune().marginDb, mercy: rulesFor(ctx.settings.difficulty).mercy, ...(o.closeWithin ? { closeWithinS: o.closeWithin } : {}) })),
      listen: o => situation(new Listen({ duration: o.until ? 0 : o.duration, provocations: o.provocations ?? ['question', 'bang'], lamps: o.lamps ?? ['record'], marginDb: tune().marginDb }), {
        // `until` beendet früher; ohne `until` läuft die Dauer ab.
        goal: o.until ? (() => { const t0 = ctx.time.now; return () => o.until!() || ctx.time.now - t0 >= o.duration; })() : undefined,
      }),
      blinkRoom: o => situation(new BlinkRoom({ blanks: o.blanks, humFreezes: o.humAllowed !== false, blinkAllowance: tune().blinkAllowance * (1 + 0.12 * Math.min(3, sys.director.caught)) }), {
        goal: o.goal, extra: o.listen ? [new Listen({ duration: 0, waves: [6, 4], provocations: ['bang'], marginDb: tune().marginDb })] : [],
      }),
      voiceLock: o => situation(new VoiceLock({ doorId: o.door, needS: o.seconds, waves: o.listen ? [4, 5] : null, marginDb: tune().marginDb })),
      dontLook: o => situation(new DontLook({ graceS: tune().lookGraceS }), { goal: o.goal }),
      smileGate: o => situation(new SmileLock({ duration: o.duration, eyesClosedLastS: o.eyesClosedLast ?? 5, distractions: o.distractions ?? true, graceS: tune().smileGraceS })),
      exitDoor: o => situation(new ExitDoor({ timeoutS: tune().exitS, camera: () => ctx.sensors.cameraLive, ...(o.need ? { need: o.need } : {}) })).then(r => (r.ok ? 'passed' : 'failed')),
      blankReached: () => sys.director.reached(),
      abortAll: () => sys.abortAll(),
      eraseTape: () => {
        if (!sys.canErase) return Promise.resolve({ ok: false, gave: 0 });
        return situation(new EraseTape()).then(r => { if (r.ok) sys.markErased(); return r; });
      },
      safeRoom: inside => (inside ? sys.enterSafeRoom() : sys.leaveSafeRoom()),
      mirror: o => situation(new MirrorIntrusion({ figure: o?.figure ?? 'copy' })),
      inventory: async o => {
        const m = new Inventory({ entityId: o.id, lines: o.lines, arriveAt: o.arriveAt, duration: o.duration, quietMarginDb: tune().marginDb, mercy: rulesFor(ctx.settings.difficulty).mercy });
        return { ...(await situation(m)), moved: m.moved };
      },
      calibrate: (mode, clip, seconds) => sys.calibrate(mode, clip, seconds),
      finishCalibration: () => { sys.finishCalibration(); },
      registerClip: (id, buffer) => {
        if (buffer === null) { clipBuffers.delete(id); sys.dropClip(id); return; }
        sys.hasClip(id);
        if (buffer) clipBuffers.set(id, buffer);
      },
      remember: (k, v) => sys.remember(k, v),
      scriptedShock: (id, intensity) => sys.scriptedShock(id, intensity),
      screamFree: (on) => { sys.senses.screamFree = on; },
    });

    ctx.bus.on('act:change', ({ to }) => sys.setAct(ACT_MAP[to] ?? 1));
    ctx.bus.on('phase:change', ({ from, to }) => { sys.director.stufe = stufe(to); sys.senses.screamFree = false; if (from !== to) sys.director.caught = 0; });
    sys.director.stufe = stufe(ctx.director.current);
    ctx.bus.on('player:respawn', () => sys.abortAll());
    ctx.bus.on('game:start', () => sys.abortAll());
    ctx.bus.on('settings:change', ({ settings }) => { sys.director.intensityScale = (settings as { dreadScale?: number }).dreadScale ?? 1; });
    ctx.bus.on('completeness:change', ({ to }) => ctx.services.tryGet('ui')?.setHud?.({ completeness: to }));
    sys.setAct(ACT_MAP[ctx.director.act] ?? 1);

    tick = () => {
      sys.senses.cameraFree = ctx.flags.get('camera_free') === true;
      sys.senses.screamTaken = ctx.flags.get('scream_free') === true;
      sys.update(snapshot(ctx));
      for (const p of polls) p();
    };
    if (ctx.debug) (globalThis as { __horror?: HorrorSystem }).__horror = sys;
  },
  update(_dt: number, _ctx: GameContext) { tick?.(); },
  dispose() { tick = null; },
});

/** Baut aus dem Kern-Zustand einen SensorSnapshot. */
export function snapshot(ctx: GameContext): SensorSnapshot {
  const cam = ctx.sensors.camera, mic = ctx.sensors.mic;
  const mock = ctx.sensors.mode === 'mock';
  const noCam = !ctx.sensors.cameraLive; // Tasten statt Kamera
  const sig = ctx.services.tryGet('mic' as never) as { signals?: () => { relDb: number; overRoom?: number; spike: boolean } | null } | null;
  const ms = mock ? null : sig?.signals?.() ?? null;
  const on = (st: string) => st === 'live' || st === 'mock';
  return {
    t: ctx.time.now,
    simulated: mock,
    camera: {
      available: on(cam.status) || noCam,
      covered: cam.covered || ctx.sensors.isLost('camera'),
      faceVisible: cam.faceVisible,
      blind: !cam.faceVisible && (cam.blind ?? false),
      present: !cam.faceVisible && ctx.sensors.cameraLive && ctx.sensors.playerActive,
      faceCount: cam.faceCount ?? (cam.faceVisible ? 1 : 0),
      // Ob die Augen zu sind, entscheidet allein die Kamera-Auswertung (sie kennt Kopfneigung und Ruhewerte).
      // Halb zu, z. B. beim Blick nach unten, darf hier nicht ein zweites Mal an einer anderen Schwelle als zu gelten.
      eyesClosed: cam.eyesClosed ? Math.max(0.95, 1 - cam.eyeOpenness) : Math.min(0.35, 1 - cam.eyeOpenness),
      blinkCount: cam.blinkCount ?? 0,
      lookingAway: cam.lookingAway ?? false,
      headYaw: cam.head.yaw * DEG,
      headPitch: cam.head.pitch * DEG,
      handRaised: cam.handRaised,
      smiling: cam.smiling ?? false,
      motion: cam.motion ?? 0,
      expression: cam.grimace ?? null,
      brightness: cam.brightness,
      confidence: noCam ? (cam.faceVisible ? 1 : 0) : cam.confidence,
    },
    mic: {
      available: on(mic.status) || mock,
      muted: mic.muted || ctx.sensors.isLost('mic'),
      levelDb: mic.db,
      // Wer an der Straße wohnt oder nicht allein ist, soll fürs Stillsein nicht mehr zahlen als andere.
      relDb: ms ? ms.overRoom ?? ms.relDb : null,
      voice: mic.speaking,
      whisper: mic.voiceClass === 'whisper',
      shout: mic.screaming ?? false,
      humming: mic.humming ?? false,
      transient: ms ? ms.spike : mic.peak - mic.level > 0.3,
    },
  };
}

function seedFromCalibration(ctx: GameContext, sys: HorrorSystem) {
  const c = ctx.save.data.calibration;
  if (c.micNoiseFloorDb != null) sys.profile.noiseFloorDb = c.micNoiseFloorDb;
  if (c.micVoiceDb != null) sys.profile.voiceDb = c.micVoiceDb;
  if (c.camEyeOpenBaseline != null) sys.profile.eyesOpenBaseline = Math.max(0, 1 - c.camEyeOpenBaseline);
  if (c.camHeadNeutral) { sys.profile.neutralYaw = c.camHeadNeutral.yaw * DEG; sys.profile.neutralPitch = c.camHeadNeutral.pitch * DEG; }
}

/** Führt ein HorrorEvent im Spiel aus und legt es auf den Bus. */
function dispatch(ctx: GameContext, e: HorrorEvent, clips: Map<string, AudioBuffer>) {
  // In den Enden und in Kamerafahrten bestimmt die Story den Verfall. Sonst kippte auch das gute Ende langsam zurück ins Dunkle.
  if (e.type === 'decay' && (ctx.director?.act === 'ending' || ctx.services.tryGet?.('kino')?.playing)) return;
  // Der falsche Morgen liegt in Akt 4 und ist hell. Die Regie zöge ihn nach ein paar Sekunden ins Dunkle, und die Taschenlampe ist dort aus.
  if (e.type === 'decay' && ctx.director?.current === 'act4.morning') return;
  ctx.bus.emit('horror:event', e);
  const audio = ctx.services.tryGet('audio') as (AudioApi & {
    setTension?(v: number, r?: number): void; scare?(intensity: number): Promise<void>;
    silence?(s: number): Promise<void>; setEyesClosed?(c: boolean): void;
    engine?: { sfx?: { play(n: string, o?: { variant?: string; gain?: number }): number } } | null;
  }) | null;
  const ui = ctx.services.tryGet('ui');
  switch (e.type) {
    case 'tension': audio?.setTension?.(e.value, 2); break;
    case 'shock':
      // Loch: kein Schlag, der Raum hört nur auf zu klingen.
      if (e.art === 'loch') { audio?.duck?.(0.85, 2); audio?.play('sub_boom', { volume: 0.3 }); break; }
      ctx.bus.emit('horror:scare', { id: e.id, intensity: e.intensity });
      void audio?.scare?.(e.intensity);
      break;
    case 'silence': void audio?.silence?.(e.duration); break;
    case 'eyelid': audio?.setEyesClosed?.(e.amount > 0.4); break;
    case 'damage': ui?.applyDamage?.(e.kind, e.intensity); break;
    case 'decay': ui?.setHud?.({ decay: e.target }); break;
    case 'line': if (SPOKEN[e.id]) speakLine(ctx, SPOKEN[e.id]); else if (e.text) ui?.subtitle(e.text, { speaker: e.speaker }); break;
    case 'sound': {
      if (e.cue === 'juna_hum_true') { audio?.engine?.sfx?.play('morgenlied', { variant: 'real' }); break; }
      if (e.cue === 'tape_erasing_step') { audio?.engine?.sfx?.play('band_lauf', { variant: String(e.step ?? 0) }); break; }
      if (e.cue.startsWith('morgenlied_wrong')) {
        // Von fern (ambient.ts) kommt es leise aus einer Richtung, sonst direkt am Ohr.
        audio?.play('hum.wrong', e.distance ? { volume: 0.5, position: around(ctx, e.angle ?? 160, e.distance, 1.5) } : undefined);
        // Nach dem schiefen Summen sagt es „Jetzt.“ Nur wer den letzten Ton gehört hat, bleibt zu.
        if (e.cue === 'morgenlied_wrong_then_now') ctx.timers.after(WRONG_HUM_S, () => speakLine(ctx, WRONG_NOW), ctx.director.current); // endet mit dem Abschnitt
        break;
      }
      const id = SFX[e.cue];
      const placed = e.angle !== undefined || e.pan !== undefined || e.distance !== undefined;
      const low = id === 'footstep' || id === 'creak';
      if (id) audio?.play(id, { volume: e.gain, position: placed ? around(ctx, e.angle ?? (e.pan ?? 0) * 90, e.distance ?? 2, low ? 0.1 : 1.5) : undefined });
      break;
    }
    case 'voice_echo': {
      const buf = clips.get(e.clip) ?? pickMicClip(ctx, e.clip);
      if (buf) audio?.playBuffer?.(buf, { effect: e.transform === 'none' ? 'mimic' : e.transform });
      break;
    }
    case 'death':
      if (e.cause === 'reached') ctx.killPlayer(e.card.causeKey, `${e.card.reason} ${e.card.hint}`);
      break;
  }
}

/** Ohne registrierten Puffer: passenden Schnipsel aus dem Mikro-Rekorder nehmen. */
function pickMicClip(ctx: GameContext, id: string): AudioBuffer | null {
  const mic = ctx.services.tryGet('mic' as never) as { pickClip?: (f: { cls?: string }) => { data: Float32Array; sampleRate: number } | null } | null;
  const cls = id.startsWith('SCHREI') ? 'shout' : id === 'FLUESTERN' ? 'whisper' : 'speech';
  const clip = mic?.pickClip?.({ cls });
  if (!clip || typeof AudioBuffer === 'undefined') return null;
  const buf = new AudioBuffer({ length: clip.data.length, sampleRate: clip.sampleRate, numberOfChannels: 1 });
  buf.copyToChannel(clip.data as Float32Array<ArrayBuffer>, 0);
  return buf;
}
