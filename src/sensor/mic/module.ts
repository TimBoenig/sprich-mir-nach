import { defineModule } from '@core';
import type { CalibrationData, MicFailure, MicSource as CoreMicSource, MicState } from '@core/types';
import { MicSystem } from './system';
import { micFailure, WebMicSource } from './sources';
import { DEFAULT_PROFILE, MicProfile, MicSignals } from './types';
import { VoiceClip } from './recorder';
import { HighPass, levelStats, toDb } from './dsp';

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** Brücke zwischen MicSystem und der Kern-Schnittstelle `MicSource` (src/core/types.ts). */
export class LiveMic implements CoreMicSource {
  readonly kind = 'mic' as const;
  readonly state: MicState = { status: 'off', level: 0, db: -100, peak: 0, silent: true, speaking: false, muted: false, pitchHz: null,
    voiceClass: 'silent', humming: false, semitone: null, quietFor: 0, screaming: false };
  readonly sys: MicSystem;
  private web: WebMicSource;
  private started = false;
  failure: MicFailure | null = null;
  /** Wann der nächste Versuch dran ist, ein abgebrochenes Mikro neu zu holen. */
  private retryIn = 0;
  /** Letzte gespielte Peak-Hüllkurve (fällt schnell ab). */
  private peak = 0;

  constructor(profile?: MicProfile, deviceId = '') {
    this.web = new WebMicSource(1024, deviceId || undefined);
    this.sys = new MicSystem(this.web, { profile });
  }

  async start(): Promise<boolean> {
    await this.switching;
    return this.open();
  }
  private async open(): Promise<boolean> {
    this.sys.recorder.setConsent(true); // Opt-in ist beim Aufruf von start() bereits erfolgt (boot.ts)
    if (this.started) {
      // Titel → Weiterspielen ruft start() erneut: Ein zweiter Mikro-Strom würde neben dem ersten weiterlaufen.
      if (this.web.alive) return true;
      this.sys.stop();
      this.started = false;
    }
    this.state.status = 'requesting';
    this.failure = null;
    try {
      await this.sys.start();
      this.started = true;
      this.state.status = 'live';
      // Anderes Gerät (gewählt oder nach dem Abziehen eingesprungen): Dessen Raum und Lautstärke sind ganz andere.
      const device = this.device;
      if (this.heardOn !== null && this.heardOn !== device) this.sys.analyzer.newDevice();
      this.heardOn = device;
      this.onDevice?.();
      return true;
    }
    catch (e) {
      this.web.stop(); // halb geöffnet (Gerät da, Ton nicht): nicht liegen lassen
      this.failure = micFailure(e);
      console.warn(`[mic] Start fehlgeschlagen: ${this.failure}`, e);
      this.state.status = this.failure === 'denied' || this.failure === 'system' ? 'denied' : 'error';
      return false;
    }
  }
  /** Anderes Mikrofon ('' = Standard). Aufgenommene Stimmschnipsel bleiben dabei erhalten. */
  setDevice(id: string): Promise<void> {
    if ((this.web.deviceId ?? '') === id) return this.switching;
    this.web.deviceId = id || undefined;
    return this.reopen();
  }
  private switching: Promise<void> = Promise.resolve();
  stop() { if (this.started) this.sys.stop(); this.started = false; this.sys.recorder.wipe(); this.state.status = 'off'; }

  private heardOn: number | null = null;
  /** Kennzahl des laufenden Geräts, um es wiederzuerkennen, ohne seinen Namen zu speichern (darin stehen oft echte Namen). */
  get device(): number { let h = 7; for (const c of this.web.label) h = (h * 31 + c.charCodeAt(0)) | 0; return h; }
  onDevice: (() => void) | null = null;

  /** Name des laufenden Mikrofons ('' = unbekannt). */
  get label(): string { return this.web.label; }

  /** Gerät abgezogen oder vom Browser beendet: von selbst neu holen, notfalls das Standard-Mikrofon. */
  private keepAlive(realDt: number) {
    if (this.web.alive || (this.retryIn -= realDt) > 0) return;
    this.retryIn = 1.5;
    if (this.web.trackAlive) { this.web.wake(); return; }
    this.switching = this.switching.then(async () => {
      if (!this.started || this.web.trackAlive) return;
      if (await this.open()) console.info('[mic] Mikrofon nach Abbruch wieder da');
    });
  }

  get runningId(): string { return this.web.runningId; }
  /** Gewünschtes Gerät ('' = Standard), auch wenn gerade ein anderes einspringt. */
  private get wished(): string { return this.web.deviceId ?? ''; }
  private usual = '';
  private lookAgainIn = 0;
  /**
   * Etwas wurde ein- oder ausgesteckt. Folgt dem Standardgerät des Systems (das Headset, das man gerade angesteckt hat) und
   * holt das gewählte Mikrofon zurück, sobald es wieder da ist. Ein laufendes, das passt, bleibt unberührt.
   */
  async devicesChanged(list: { deviceId: string; groupId: string; label: string }[]): Promise<void> {
    const standard = list.find((d) => d.deviceId === 'default');
    const mark = standard ? `${standard.groupId}|${standard.label}` : '';
    const moved = this.usual !== '' && mark !== '' && mark !== this.usual;
    if (mark) this.usual = mark;
    if (!this.started) return;
    this.lookAgainIn = 4;
    const back = this.wished !== '' && this.web.runningId !== this.wished && list.some((d) => d.deviceId === this.wished);
    if (back || (moved && this.wished === '')) await this.reopen();
  }
  private reopen(): Promise<void> {
    this.switching = this.switching.then(async () => { if (this.started) { this.sys.stop(); this.started = false; await this.open(); } });
    return this.switching;
  }

  /** Pegel, den das Spiel gerade ausgibt (dBFS). */
  playback: (() => number | undefined) | null = null;

  update(realDt: number) {
    if (!this.started) return;
    const out = this.playback?.();
    if (out !== undefined) this.sys.analyzer.setPlayback(out);
    this.keepAlive(realDt);
    const s: MicSignals | null = this.sys.analyzer.tick(performance.now() / 1000) ?? this.sys.signals;
    const st = this.state;
    if (!s) return;
    // Nach dem Umstecken kommt aus dem alten Eingang manchmal nur noch digitale Stille: einmal neu öffnen, das nimmt den heutigen Standard.
    if (this.lookAgainIn > 0 && (this.lookAgainIn -= realDt) <= 0 && s.mutedFor > 2) void this.reopen();
    st.status = s.sensor === 'denied' ? 'denied' : s.sensor === 'lost' ? 'error' : 'live';
    st.muted = s.sensor === 'muted';
    st.db = Math.max(-100, s.levelDb);
    st.level = st.muted ? 0 : clamp01((s.levelDb + 60) / 60);
    this.peak = Math.max(clamp01((s.peakDb + 60) / 60), this.peak - realDt * 2);
    st.peak = st.muted ? 0 : this.peak;
    st.silent = st.muted || s.quietFor > 0 || s.overRoom < this.sys.analyzer.th.quietRel;
    st.speaking = s.vocal && s.sensor === 'ok';
    st.voiceClass = st.muted ? 'silent' : s.cls;
    st.humming = !st.muted && s.humming;
    st.semitone = st.muted ? null : s.semitone;
    st.quietFor = s.quietFor;
    st.screaming = !st.muted && s.cls === 'shout';
    st.pitchHz = s.f0 && s.voicing >= 0.5 && st.speaking ? s.f0 : null;
  }

  getAnalyser() { return this.web.analyser; }

  /**
   * Start a take that runs until `stop()` (or `maxS`). `stop()` resolves to the take trimmed to the
   * part where the player actually spoke (0,2 s before, 0,35 s after), so a late start or a pause
   * before speaking never cuts the sentence off. null without a live mic or if nothing was said.
   */
  startTake(maxS = 12): { stop(): Promise<AudioBuffer | null> } {
    const ctx = this.web.ctx;
    if (!ctx || !this.started) return { stop: async () => null };
    const chunks: Float32Array[] = []; let n = 0; const max = Math.floor(maxS * ctx.sampleRate);
    const off = this.sys.onRaw((x) => { if (n < max) { chunks.push(Float32Array.from(x)); n += x.length; } });
    // Der gelernte Raum steigt, während jemand spricht: Es gilt der leiseste Stand der Aufnahme.
    let floor = this.sys.analyzer.floor, voice = false;
    const offSignals = this.sys.onSignals((s) => { floor = Math.min(floor, this.sys.analyzer.floor); voice ||= s.vocal || s.buried || s.buriedHint; });
    return {
      stop: async () => {
        off(); offSignals();
        return trimTake(ctx, chunks, floor, voice);
      },
    };
  }

  async recordClip(seconds: number): Promise<AudioBuffer | null> {
    const ctx = this.web.ctx; if (!ctx || !this.started) return null;
    const chunks: Float32Array[] = []; let n = 0; const need = Math.floor(seconds * ctx.sampleRate);
    await new Promise<void>((res) => { const off = this.sys.onRaw((x) => { chunks.push(Float32Array.from(x)); n += x.length; if (n >= need) { off(); res(); } }); });
    const buf = ctx.createBuffer(1, n, ctx.sampleRate), ch = buf.getChannelData(0); let o = 0;
    for (const c of chunks) { ch.set(c, o); o += c.length; }
    return buf;
  }

  /** Kalibrierung (Raum + Sprache + Flüstern). `seconds` = Dauer des Raumtons; liefert Baselines für save.calibration. */
  async calibrate(seconds: number): Promise<Partial<CalibrationData>> {
    const cal = this.sys.startCalibration({ roomS: seconds });
    await new Promise<void>((res) => { const off = this.sys.onSignals(() => { if (cal.profile) { off(); res(); } }); });
    const p = cal.profile!;
    return { micNoiseFloorDb: p.floorDb, micVoiceDb: p.speechDb };
  }

  /** Aus gespeicherten Baselines ein Profil bauen (Rest aus Defaults). */
  static profileFrom(c: Partial<CalibrationData>): MicProfile | undefined {
    if (c.micNoiseFloorDb == null) return undefined;
    const floorDb = c.micNoiseFloorDb, speechDb = c.micVoiceDb ?? floorDb + 26;
    return { ...DEFAULT_PROFILE, floorDb, speechDb, whisperDb: Math.min(speechDb - 12, floorDb + 14), shoutDb: speechDb + 14, confidence: 0.5, measured: { room: true, speech: c.micVoiceDb != null, whisper: false } };
  }
}

export interface MicService {
  live: LiveMic;
  /** Stimmschnipsel (nur Speicher), Verfremdung, Melodie, volle Signale. */
  signals(): MicSignals | null;
  pickClip(f?: { cls?: 'whisper' | 'speech' | 'shout'; minS?: number; maxS?: number }): VoiceClip | null;
}

declare module '@core/types' { interface Services { mic: MicService } }
declare module '@core/events' {
  interface GameEvents {
    'mic:spike': { relDb: number };
    'mic:shout': { relDb: number };
    'mic:vocal': { active: boolean; cls: string };
    'mic:hum-note': { semitone: number };
  }
}

export default defineModule({
  id: 'sensor.mic',
  priority: 10,
  init(ctx) {
    const live = new LiveMic(LiveMic.profileFrom(ctx.save.data.calibration), ctx.settings.micId);
    ctx.bus.on('settings:change', ({ settings }) => { void live.setDevice(settings.micId ?? ''); });
    if (typeof window !== 'undefined') {
      const tap = () => live.sys.analyzer.tap();
      for (const e of ['keydown', 'keyup', 'mousedown', 'mouseup']) window.addEventListener(e, (ev) => { if (!(ev as KeyboardEvent).repeat) tap(); }, { capture: true, passive: true });
    }
    const media = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
    const look = () => void media?.enumerateDevices?.().then((l) => live.devicesChanged(l.filter((d) => d.kind === 'audioinput'))).catch(() => {});
    media?.addEventListener?.('devicechange', look);
    ctx.bus.on('sensor:status', ({ kind, status }) => { if (kind === 'mic' && status === 'live') look(); }); // erst jetzt nennt der Browser die Geräte
    live.playback = () => ctx.services.tryGet('audio')?.outputDb?.();
    ctx.sensors.setMicSource(live);
    ctx.services.provide('mic', {
      live, signals: () => live.sys.signals,
      pickClip: (f) => live.sys.recorder.pick(f),
    });
    // Regler „Mikrofon-Empfindlichkeit“ (0..1, Mitte = unverändert): bis zu 8 dB leiser oder lauter.
    const sensitivity = () => {
      const v = (ctx.save.data.modules.ui as { micSensitivity?: number } | undefined)?.micSensitivity;
      live.sys.analyzer.setSensitivity(typeof v === 'number' ? (v - 0.5) * 16 : 0);
    };
    sensitivity();
    ctx.bus.on('settings:change', sensitivity);
    // Wie laut der Spieler spricht, überlebt den Neustart (zwei Zahlen, kein Ton). Sonst zählte nach dem Laden der erste Schrei nicht.
    const KEY = 'sensor.mic';
    live.onDevice = () => {
      const old = ctx.save.data.modules[KEY] as { voiceDb?: number; device?: number } | undefined;
      if (typeof old?.voiceDb === 'number' && old.device === live.device) live.sys.analyzer.seedVoice(old.voiceDb);
    };
    ctx.bus.on('phase:change', () => {
      const v = live.sys.analyzer.voiceLevel;
      if (v !== null && ctx.sensors.mode === 'live') ctx.save.data.modules[KEY] = { voiceDb: Math.round(v), device: live.device };
    });
    live.sys.on('spike', (e) => ctx.bus.emit('mic:spike', { relDb: e.relDb }));
    live.sys.on('shout', (e) => ctx.bus.emit('mic:shout', { relDb: e.relDb }));
    live.sys.on('vocal-start', (e) => ctx.bus.emit('mic:vocal', { active: true, cls: e.cls }));
    live.sys.on('vocal-end', (e) => ctx.bus.emit('mic:vocal', { active: false, cls: e.peakCls }));
  },
});

/**
 * Cut a take to its voiced part. `voice`: the analyzer heard a voice in it, although it may barely rise above the room (fan,
 * weak microphone). Such a take must never come back empty, or the house later plays silence. Exported for tests.
 */
export function trimTake(ac: BaseAudioContext, chunks: Float32Array[], floorDb: number, voice = false): AudioBuffer | null {
  if (!chunks.length) return null;
  const sr = ac.sampleRate;
  const level = new HighPass(); // wie bei der Messung des Raums, sonst gilt Netzbrummen als Sprechen
  const db = chunks.map((c) => toDb(levelStats(level.run(c, sr)).rms));
  let loud = db.map((x) => x > floorDb + 9);
  if (voice && !loud.includes(true)) { const near = Math.max(...db) - 4; loud = db.map((x) => x >= near); }
  const first = loud.indexOf(true), last = loud.lastIndexOf(true);
  if (first < 0) return null;
  const offs: number[] = []; let o = 0; for (const c of chunks) { offs.push(o); o += c.length; }
  const a = Math.max(0, offs[first] - Math.round(0.2 * sr));
  const b = Math.min(o, offs[last] + chunks[last].length + Math.round(0.35 * sr));
  const buf = ac.createBuffer(1, Math.max(1, b - a), sr), ch = buf.getChannelData(0);
  for (let i = 0; i < chunks.length; i++) {
    const c = chunks[i], s0 = offs[i];
    if (s0 + c.length <= a || s0 >= b) continue;
    const from = Math.max(0, a - s0), to = Math.min(c.length, b - s0);
    ch.set(c.subarray(from, to), s0 + from - a);
  }
  return buf;
}
