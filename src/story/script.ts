/**
 * Phase scripting. Each story phase is an async function that runs while the phase is active:
 *
 *   scene('act1.reception', 'act1', { spawn: 'reception', next: 'act1.waiting' }, async (s) => {
 *     await s.say('A1_EMP_01');
 *     await s.interact('reception.badge', 'Namensschild nehmen');
 *     s.next();
 *   });
 *
 * When the phase is left (death, respawn, debug jump), every helper throws `Abort` at its next await,
 * so scripts never keep running in the wrong phase.
 *
 * World contract: objects/zones are looked up by name via world.getObject(name). Missing ones are
 * skipped after a short wait so the story stays playable before the world exists (see docs/story-impl.md).
 */
import * as THREE from 'three';
import type { GameContext, PhaseDef, ActId, Near } from '@core';
import { tr } from '../i18n/lang';
import { fill, line, speakSeconds, SPEAKER_LABEL, type Line } from './lines';
import { SUMMT_IMMER, Vorsummen, hum, type HumKind } from './hum';
import type { RuleId } from '../guide/rules';
import { SpeechMeter } from '../sensor/mic/speechMeter';

export class Abort extends Error { constructor() { super('phase left'); this.name = 'Abort'; } }

declare module '@core/events' {
  interface GameEvents {
    /** A story line starts. Audio plays `voice.<id>` if it has it; UI shows the subtitle (story does it already). */
    'story:line': { id: string; speaker: string; text: string; seconds: number };
    /** A sign/label text for the world to show (SCHILD lines). */
    'story:sign': { id: string; text: string };
    /** Named cue for world/audio/horror ('door.open:reception', 'sfx:glass_crack', 'lamp.on:hall', ...). */
    'story:cue': { id: string; data?: unknown };
    /** Juna (or a fake) hums. */
    'story:hum': { kind: HumKind; fake: boolean };
    /** Achievement unlocked (ERF_xx line id). */
    'story:achievement': { id: string };
    /** An ending was reached. */
    /** `holds`: listeners may push a promise; the credits open once all are settled (e.g. the keepsake album). */
    'story:ending': { id: 'a' | 'b' | 'c' | 'd'; holds?: Promise<unknown>[] };
    /** What the player should do now (src/guide shows it). clear: goal `id` is done. */
    'story:goal': StoryGoal;
    /** Explain a situation before its goal starts (rule card in the goal box). */
    'guide:brief': { rule: RuleId };
    /** Progress within the current goal. */
    'guide:count': { text: string };
  }
}

/** Sensor action of a goal: lets the guide add the keyboard key in dry-run mode. */
export type GoalSense = 'face' | 'speak' | 'whisper' | 'shout' | 'hum' | 'silent' | 'smile' | 'stopSmile' | 'eyes' | 'blink' | 'noBlink' | 'head' | 'grimace' | 'cover';

export interface StoryGoal {
  id: number;
  /** Short instruction. Omitted: the guide builds it from target/kind. */
  text?: string;
  /** Goal `id` is done (nothing else set). */
  clear?: boolean;
  /** Mit `clear`: Es hat geklappt. Der Coach zeigt es kurz, statt einfach zu verschwinden. */
  done?: DoneSign;
  /** Kein Zeichen am Ende: Mitmachen kostet hier etwas, ein Schreck folgt sofort, oder die Szene bestätigt selbst. */
  noSign?: boolean;
  /** 'go' = reach a zone/object, 'use' = press E on an object, 'do' = sensor action / anything else. */
  kind?: 'go' | 'use' | 'do';
  /** World object/zone name (world.getObject) the guide points at. */
  target?: string;
  sense?: GoalSense;
  /** Shown after the player has been stuck on the goal for a while. */
  hint?: string;
  /** Show the way marker only after the player was stuck (puzzles where the way is the riddle). */
  hiddenWay?: boolean;
  /** Enter skips the task (friendly recording day only). The coach offers it once the player struggles. */
  skip?: boolean;
  /** Interaction prompt (kind 'use'). */
  prompt?: string;
  /** Rule card of the situation (src/guide/rules.ts). */
  rule?: RuleId;
}

/** Was am Ende einer Sensor-Aufgabe erkannt wurde. */
export type DoneSign = 'ok' | 'nod' | 'shake';

/** Ergebnis einer Aufgabe als Zeichen: true, { ok: true }, 'passed' oder die erkannte Kopfbewegung. Alles andere ist kein Erfolg. */
export function doneSign(r: unknown): DoneSign | undefined {
  if (r === true || r === 'passed') return 'ok';
  if (r === 'nod' || r === 'shake') return r;
  return typeof r === 'object' && r !== null && (r as { ok?: unknown }).ok === true ? 'ok' : undefined;
}

let goalSeq = 0;
let goalNow = 0;
/** Current goal may be skipped with Enter / when it was set (game time). */
let goalSkip = false;
let goalAt = 0;

export interface SceneOpts { spawn?: string; next?: string; checkpoint?: boolean; decay?: number }

const vorsummen = new Vorsummen();

let generation = 0;
export function bumpGeneration(): void { generation++; }

export class Script {
  private gen = generation;
  constructor(readonly ctx: GameContext, readonly phaseId: string) {}

  get alive(): boolean { return this.ctx.director.current === this.phaseId && this.gen === generation; }
  check(): void { if (!this.alive) throw new Abort(); }

  // ------------------------------------------------------------------ time
  async wait(seconds: number): Promise<void> {
    this.check(); // sonst wartet ein abgebrochener Ablauf im neuen Abschnitt weiter und räumt mitten darin auf
    if (seconds > 0) await this.ctx.timers.wait(seconds, this.phaseId);
    this.check();
  }

  /** true when pred() became true, false on timeout. */
  async until(pred: () => boolean, timeout: number | null = null): Promise<boolean> {
    this.check();
    const ok = await this.ctx.timers.waitFor(pred, timeout, this.phaseId);
    this.check();
    return ok;
  }

  /** Run `fn` every frame (game time) until the phase ends or the returned stop() is called. */
  every(fn: (dt: number) => void): () => void {
    let stopped = false;
    let last = this.ctx.time.now;
    const h = this.ctx.timers.every(0.05, () => {
      if (stopped || !this.alive) return;
      const now = this.ctx.time.now;
      fn(now - last);
      last = now;
    }, this.phaseId);
    return () => { stopped = true; h.cancel(); };
  }

  // ------------------------------------------------------------------ speech
  /** Speak a line: hum first if the line says so and Juna is just starting to talk, subtitle, wait for its length. */
  async say(id: string, o: { vars?: Record<string, string | number>; wait?: boolean; hum?: HumKind | false; extraWait?: number; /** Anderer Name im Untertitel (z. B. Stimme am Telefon). */ label?: string } = {}): Promise<void> {
    this.check();
    const l = line(id);
    if (l.streamOnly && !this.ctx.settings.streamerMode) return;
    if (l.speaker === 'SCHILD') { this.sign(id, o.vars); return; }
    if (l.speaker === 'UI') { this.ui(id, o.vars); if (o.wait !== false) await this.wait(Math.min(3, speakSeconds(l))); return; }
    if (l.clip) { await this.clipLine(l); return; }
    let humKind = o.hum !== undefined ? o.hum : l.hum ? defaultHum(l) : false;
    // Zwei Töne sind ihr Erkennungszeichen beim Anfangen, nicht vor jedem Satz (hum.ts)
    if (o.hum === undefined && humKind === 'two' && !vorsummen.noetig(this.phaseId, this.ctx.time.now)) humKind = false;
    if (humKind) await this.hum(humKind, l.speaker === 'FALSCHE_JUNA' || l.speaker === 'NACHHALL');
    else if (l.speaker === 'FALSCHE_JUNA' && /summt/.test(l.direction ?? '')) await this.hum('wrong', true);
    const text = fill(l.text, { prozent: Math.round(this.ctx.completeness.value), ...o.vars });
    const secs = speakSeconds(l);
    // „Lesezeit“ (settings): extra time to finish reading before the story moves on.
    const slow = Math.max(0, (this.ctx.settings.subtitlePace ?? 1) - 1) * secs;
    vorsummen.gesprochen(l.speaker, this.phaseId, this.ctx.time.now + secs);
    this.ctx.bus.emit('story:line', { id, speaker: l.speaker, text, seconds: secs });
    // Spricht die Figur mit echter Stimme (Aufnahme), richtet sich alles nach ihrer Länge.
    const audio = this.ctx.services.get('audio');
    const voiced = audio.voiceBusy?.() === true;
    const voiceSecs = voiced ? audio.voiceEstimate?.({ id, text, speaker: l.speaker, lang: this.ctx.settings.language }) ?? secs : secs;
    if (this.ctx.settings.dialogSubtitles !== false) {
      this.ctx.services.get('ui').subtitle(text, { speaker: o.label ?? SPEAKER_LABEL[l.speaker], duration: Math.max(secs, voiceSecs) + 0.8 });
    }
    if (o.wait !== false) {
      if (voiced) {
        await this.wait(0.3);
        await this.until(() => audio.voiceBusy?.() !== true, voiceSecs * 2.5 + 6);
        await this.wait((o.extraWait ?? 0.35) + slow * 0.6);
      } else await this.wait(secs + slow + (o.extraWait ?? 0.35));
    }
  }

  /** Say several lines in a row. */
  async sayAll(...ids: string[]): Promise<void> { for (const id of ids) await this.say(id); }

  async hum(kind: HumKind, fake = false): Promise<void> {
    this.check();
    // Der Nachhall trifft den letzten Ton nie: So klingt es, und so steht es im Untertitel.
    if (fake && kind === 'full') kind = 'wrong';
    this.ctx.bus.emit('story:hum', { kind, fake });
    // Zwei Töne stehen nur dort im Bild, wo es darauf ankommt, wer summt. Ihr Lautsprecher leuchtet immer mit.
    if (this.ctx.settings.subtitles && (kind !== 'two' || SUMMT_IMMER.has(this.phaseId) || this.phaseId.startsWith('act1.'))) {
      const sub = kind === 'wrong' ? 'SUB_02' : kind === 'full' ? 'SUB_01' : 'SUB_03';
      this.ctx.services.get('ui').subtitle(line(sub).text, { duration: 2 });
    }
    await hum(this.ctx, kind, { tag: this.phaseId });
    this.check();
  }

  /** UI instruction line. */
  ui(id: string, vars?: Record<string, string | number>): void {
    this.ctx.services.get('ui').notice(fill(line(id).text, { prozent: Math.round(this.ctx.completeness.value), ...vars }), 'system');
  }

  sign(id: string, vars?: Record<string, string | number>): void {
    const text = fill(line(id).text, { prozent: Math.round(this.ctx.completeness.value), ...vars });
    this.ctx.bus.emit('story:sign', { id, text });
    if (this.ctx.services.isStub('world')) this.ctx.services.get('ui').notice(text, 'info');
  }

  /** Subtitle for a sound (SUB_xx), only if subtitles on. */
  sub(id: string): void {
    if (this.ctx.settings.subtitles) this.ctx.services.get('ui').subtitle(line(id).text, { duration: 2.5 });
  }

  private async clipLine(l: Line): Promise<void> {
    const name = l.clip === 'SCHREI_n' ? `SCHREI_${Math.max(1, this.ctx.services.get('clips').screams())}` : l.clip!;
    await this.clip(name, l.text, l.id);
  }

  /** Play a recorded player clip, or another one if it is missing. Without any recording only a line with `text` is shown: never "[deine Stimme]" with nothing to hear. */
  async clip(name: string, text?: string, lineId?: string, effect = 'tape', position?: THREE.Vector3): Promise<void> {
    this.check();
    const clips = this.ctx.services.get('clips');
    let fallbackName = name;
    // Wer den siebten Satz verweigert hat, dem fehlt er überall: Das Haus nimmt den dritten.
    if (name === 'S7' && this.ctx.flags.get('no_seventh')) { fallbackName = 'S3'; if (text) text = line('A2_TEL_10').text; }
    if (!clips.hasAudio(name) && name.startsWith('SCHREI_')) fallbackName = 'LAUT';
    // Fehlt genau diese Aufnahme, spricht ein anderer Satz des Spielers. Dann passt der Text nicht mehr dazu. Verbranntes bleibt weg.
    const other = clips.hasAudio(fallbackName) || this.ctx.flags.get('burned') === name ? null : clips.spare();
    if (other) { fallbackName = other; text = undefined; }
    const buf = clips.getAudio(fallbackName);
    if (!buf && !text) return;
    const h = clips.play(fallbackName, { effect, position });
    const secs = buf ? buf.duration : speakSeconds({ text } as Line);
    this.ctx.bus.emit('story:line', { id: lineId ?? `clip:${name}`, speaker: 'DU_CLIP', text: text ?? '', seconds: secs });
    if (this.ctx.settings.subtitles || (!h && this.ctx.settings.dialogSubtitles !== false)) {
      // Wer im Schneideraum so oft „ich“ gesagt hat, bis es nichts mehr hieß, dem gehört die Stimme nicht mehr sicher.
      const sub = h ? line(this.ctx.flags.get('wort') === 'said' ? 'SUB_86' : 'SUB_09').text : '';
      this.ctx.services.get('ui').subtitle(sub && text ? `${sub} ${text}` : sub || text!, { duration: secs + 0.5 });
    }
    await this.wait(secs + 0.3);
  }

  // ------------------------------------------------------------------ goals (src/guide shows them)
  /** Tell the player what to do now. Returns the goal id (for clearGoal). Stays until replaced or cleared. */
  goal(text: string | null, o: Omit<StoryGoal, 'id' | 'text' | 'clear'> = {}): number {
    if (!this.alive) return 0;
    if (text === null && !o.target) { this.clearGoal(); return 0; }
    const id = ++goalSeq;
    goalNow = id;
    goalSkip = o.skip === true;
    goalAt = this.ctx.time.now;
    this.ctx.bus.emit('story:goal', { id, ...(text !== null ? { text } : {}), ...o });
    return id;
  }

  /** Clear the current goal (or only goal `id`, if it is still the current one). */
  clearGoal(id?: number, done?: DoneSign): void {
    if (!goalNow || (id !== undefined && id !== goalNow)) return;
    const cur = goalNow;
    goalNow = 0;
    goalSkip = false;
    this.ctx.bus.emit('story:goal', { id: cur, clear: true, ...(done ? { done } : {}) });
  }

  /** Show the rule card while someone still explains the situation, so it can be read before it counts. */
  brief(rule: RuleId): void { if (this.alive) this.ctx.bus.emit('guide:brief', { rule }); }

  /** Progress of the current goal ("2 von 3"), without restarting it. */
  count(n: number, max: number, text = tr('{n} von {max}', { n, max })): void { if (this.alive) this.ctx.bus.emit('guide:count', { text }); }

  /** Run `fn` with goal `text` shown, clear it afterwards. Sensor-Aufgaben zeigen den Erfolg (doneSign), außer mit `noSign` oder nach Enter. */
  async task<T>(text: string, fn: () => Promise<T>, o: Omit<StoryGoal, 'id' | 'text' | 'clear'> = {}): Promise<T> {
    const id = this.goal(text, o);
    let done: DoneSign | undefined;
    try {
      const r = await fn();
      // „Nicht blinzeln“ endet mit dem Blinzeln: true heißt dort verloren.
      if (o.sense && o.sense !== 'noBlink' && !o.noSign && !this.skipped()) done = doneSign(r);
      return r;
    } finally { this.clearGoal(id, done); }
  }

  // ------------------------------------------------------------------ world
  cue(id: string, data?: unknown): void { this.ctx.bus.emit('story:cue', { id, data }); }

  decay(value: number, instant = false): void {
    this.ctx.flags.set('decay', value);
    this.ctx.bus.emit('decay:set', { value, instant });
  }

  obj(name: string): THREE.Object3D | null {
    return this.ctx.services.get('world').getObject?.(name) ?? null;
  }

  /**
   * Wait until the player uses world object `name`. Missing object: continue after `fallbackWait` s
   * (story stays playable without the world). Returns false on timeout.
   */
  async interact(name: string, prompt: string, o: { timeout?: number; fallbackWait?: number; range?: number; near?: Near; goal?: string | false; hint?: string; rule?: RuleId } = {}): Promise<boolean> {
    this.check();
    const obj = this.obj(name);
    if (!obj) { await this.wait(o.fallbackWait ?? 2); return true; }
    let used = false;
    const id = `${this.phaseId}:${name}`;
    // Immer der jetzige Gegenstand: Baut die Welt ihn zwischendurch neu (Raumvariante), wäre der alte nie mehr zu treffen und das Spiel hinge hier fest.
    const now = (): THREE.Object3D => this.obj(name) ?? obj;
    const off = this.ctx.interaction.add({ id, get object() { return now(); }, prompt, range: o.range, near: o.near, onInteract: () => { used = true; } });
    const g = o.goal === false ? 0 : this.goal(o.goal ?? null, { kind: 'use', target: name, prompt, hint: o.hint, rule: o.rule });
    const help = this.graspAnyway(name, () => { used = true; });
    try {
      return await this.until(() => used, o.timeout ?? null);
    } finally { help(); off(); this.clearGoal(g); }
  }

  /**
   * Fangnetz gegen Festhängen: Wer viermal kurz nacheinander die Taste drückt, direkt vor dem Ziel im selben Raum steht und hinsieht,
   * ohne dass etwas im Fadenkreuz liegt, bekommt es trotzdem. Kommt es vor, steht es im Technik-Bericht.
   */
  private graspAnyway(name: string, use: () => void): () => void {
    const { ctx } = this, tries: number[] = [];
    const off = ctx.bus.on('interact:miss', () => {
      const obj = this.obj(name), at = ctx.player.position;
      if (!obj || !this.alive || !this.near(name, 1.9)) return;
      const to = obj.getWorldPosition(new THREE.Vector3()).sub(at).setY(0).normalize();
      if (to.x * -Math.sin(ctx.player.yaw) + to.z * -Math.cos(ctx.player.yaw) < 0.5) return;
      if (ctx.services.get('world').waypoint?.(name)?.final === false) return; // hinter einer Wand oder Tür
      const t = ctx.time.now;
      tries.push(t);
      while (tries[0] < t - 8) tries.shift();
      if (tries.length < 4) return;
      off();
      ctx.bus.emit('report:note', { text: `Fangnetz: ${this.phaseId} ${name} ließ sich nicht anvisieren` });
      use();
    });
    return off;
  }

  /** Register a looping optional interaction for the phase (tapes, calendar...). */
  offer(name: string, prompt: string, fn: () => void, once = true, near?: Near): void {
    const obj = this.obj(name);
    if (!obj) return;
    const id = `${this.phaseId}:${name}`;
    const now = (): THREE.Object3D => this.obj(name) ?? obj;
    const off = this.ctx.interaction.add({ id, get object() { return now(); }, prompt, near, onInteract: () => { if (once) off(); fn(); } });
    this.ctx.bus.once('phase:change', () => off());
  }

  /** Player within `radius` m of object `name` (or inside its bounding box for zones named 'zone.*'). */
  near(name: string, radius = 1.6): boolean {
    const o = this.obj(name);
    if (!o) return false;
    const p = this.ctx.player.position;
    if (name.startsWith('zone.')) {
      const b = new THREE.Box3().setFromObject(o);
      return b.containsPoint(new THREE.Vector3(p.x, b.min.y + 0.01, p.z));
    }
    const w = o.getWorldPosition(new THREE.Vector3());
    return Math.hypot(w.x - p.x, w.z - p.z) <= radius;
  }

  /** Wait until the player reaches a zone/object. Missing in the world: continue after fallbackWait. */
  async reach(name: string, o: { radius?: number; timeout?: number; fallbackWait?: number; goal?: string | false; hint?: string; hiddenWay?: boolean; rule?: RuleId } = {}): Promise<boolean> {
    this.check();
    if (!this.obj(name)) { await this.wait(o.fallbackWait ?? 2); return true; }
    if (this.near(name, o.radius)) return true;
    const g = o.goal === false ? 0 : this.goal(o.goal ?? null, { kind: 'go', target: name, hint: o.hint, hiddenWay: o.hiddenWay, rule: o.rule });
    try {
      return await this.until(() => this.near(name, o.radius), o.timeout ?? null);
    } finally { this.clearGoal(g); }
  }

  /**
   * Im Gehen zuhören: Das Ziel steht schon da, während `talk` noch läuft, damit niemand vor einem leeren Kasten wartet.
   * Kommt erst zurück, wenn beides erledigt ist. `kind: 'use'` oder `soft`: nur ankündigen, das Ankommen gehört dem nächsten Schritt.
   * Nur nehmen, wenn der Weg während des Redens schon offen ist und am Ziel nichts beginnt, was den Text braucht.
   */
  async lead(name: string, goal: string, talk: () => Promise<unknown>, o: { kind?: 'go' | 'use'; soft?: boolean; prompt?: string; hint?: string; radius?: number } = {}): Promise<void> {
    this.check();
    const known = !!this.obj(name), kind = o.kind ?? 'go', soft = o.soft === true || kind === 'use';
    const there = (): boolean => this.near(name, o.radius);
    let g = known && (kind === 'use' || !there()) ? this.goal(goal, { kind, target: name, prompt: o.prompt, hint: o.hint }) : 0;
    const stop = this.every(() => { if (g && kind === 'go' && there()) { this.clearGoal(g); g = 0; } });
    try {
      await talk();
      if (soft || !known) return;
      if (g) await this.until(there);
      else await this.reach(name, { goal, hint: o.hint, radius: o.radius });
    } finally { stop(); if (g) this.clearGoal(g); }
  }

  /** Player is looking at object `name` (within `deg` degrees). */
  lookingAt(name: string, deg = 14): boolean {
    const o = this.obj(name);
    if (!o) return false;
    const eye = this.ctx.player.eyePosition();
    const to = o.getWorldPosition(new THREE.Vector3()).sub(eye);
    if (to.length() > 6) return false;
    const fwd = this.ctx.player.forward();
    return fwd.angleTo(to.normalize()) < THREE.MathUtils.degToRad(deg);
  }

  // ------------------------------------------------------------------ player input via sensors
  /** Player pressed Enter on a goal that may be skipped (`skip: true`). */
  skipped(): boolean { return goalSkip && (this.ctx.input.wasKeyPressed('Enter') || this.ctx.input.wasPressed('skip')); }

  /** Seconds since the current goal was set. */
  private get goalAge(): number { return goalNow ? this.ctx.time.now - goalAt : 0; }

  /**
   * Smile check for the recording day: the normal threshold, and after 7 s on the same goal a weaker
   * smile counts too. Situations with a price (smile gate) keep the strict `cam.smiling`.
   */
  smiles(): boolean {
    const cam = this.ctx.sensors.camera;
    if (cam.smiling) return true;
    if (this.goalAge < 7 || !cam.faceVisible || !this.ctx.sensors.cameraLive) return false;
    const thr = this.ctx.services.tryGet('camera')?.signals.expression.smileThreshold;
    return typeof thr === 'number' && cam.smile > thr * 0.7;
  }

  /**
   * Accumulate `seconds` of voice. "Nachsprechen" without speech recognition: any voice counts
   * (whisper, speech, shout), the level is learned from the room. After a few seconds without success
   * quieter voices count as well (SpeechMeter: soft speakers, distant mics). Enter skips. Once enough was heard, waits until
   * the player has finished the sentence (short pause, max 3 s) so nobody is talked over.
   */
  async speech(seconds: number, timeout: number | null = null, accept: (c: string) => boolean = (c) => c === 'whisper' || c === 'speech' || c === 'shout', goal?: string | false, sense: 'speak' | 'whisper' = 'speak', o: { noSign?: boolean } = {}): Promise<boolean> {
    let skipped = false, done: DoneSign | undefined;
    const meter = new SpeechMeter(sense === 'whisper');
    let quiet = 0;
    const g = goal === false ? 0 : this.goal(goal ?? tr('Sprich laut ins Mikrofon'), { kind: 'do', sense, skip: this.phaseId.startsWith('act1.') });
    const stop = this.every((dt) => {
      const live = this.ctx.sensors.mode === 'live' ? this.ctx.services.tryGet('mic')?.signals() ?? null : null;
      const voiced = meter.push(live, dt, this.heardVoice(accept));
      // Mit echtem Mikro zählt die wirkliche Pause: Der Satz ist gleich nach dem letzten Wort zu Ende.
      const pause = live?.pauseFor;
      quiet = pause !== undefined ? pause - 0.15 : voiced ? 0 : quiet + dt;
      this.ctx.bus.emit('coach:progress', { value: Math.min(1, meter.heard / seconds) });
    });
    try {
      const ok = await this.until(() => meter.heard >= seconds || (skipped ||= this.skipped()), timeout);
      if (ok && !skipped) { const a0 = meter.heard; await this.until(() => quiet >= 0.4 || meter.heard - a0 > 3, 4); }
      if (ok && !skipped && !o.noSign) done = 'ok';
      return ok;
    } finally { stop(); this.ctx.bus.emit('coach:progress', { value: null }); if (g) this.clearGoal(g, done); }
  }

  /** Ob es wirklich eine Stimme ist und kein Geräusch, entscheidet das Mikro-Modul am Klang (src/sensor/mic/evidence.ts). */
  private heardVoice(accept: (c: string) => boolean): boolean {
    const m = this.ctx.sensors.mic;
    return accept(m.voiceClass) || m.speaking;
  }

  /**
   * Record the player's voice into clip `name` while `attempt` listens. The take keeps only the part
   * where the player spoke, so a late start is never cut off. If the first attempt hears nothing,
   * Juna says `retryLine` (outside the take) and the player gets a second try with a fresh take.
   */
  async takeVoice(name: string, attempt: (retry: boolean) => Promise<boolean>, retryLine?: string): Promise<boolean> {
    const clips = this.ctx.services.get('clips');
    let take = clips.take(name, 14);
    let ok = await attempt(false);
    if (!ok && retryLine) {
      await take.stop();
      await this.say(retryLine, { hum: false });
      take = clips.take(name, 16);
      ok = await attempt(true);
    }
    await take.stop();
    this.check();
    return ok;
  }

  /**
   * Hold a condition for `seconds`. Short dropouts (< `graceS`, default 0,3 s) do not reset the
   * timer: sensors flicker, players should not. onBreak is called when it really breaks.
   * Progress is shown by the sensor coach while a sensor goal is active.
   */
  async hold(pred: () => boolean, seconds: number, timeout: number | null = null, onBreak?: () => void, graceS = 0.3): Promise<boolean> {
    let held = 0;
    let was = false;
    let off = 0;
    const stop = this.every((dt) => {
      if (pred()) { held += dt; was = true; off = 0; }
      else if (was && (off += dt) < graceS) { /* tolerated dropout */ }
      else { if (was && held < seconds) onBreak?.(); held = 0; was = false; off = 0; }
      this.ctx.bus.emit('coach:progress', { value: Math.min(1, held / seconds) });
    });
    try { return await this.until(() => held >= seconds || this.skipped(), timeout); } finally { stop(); this.ctx.bus.emit('coach:progress', { value: null }); }
  }

  /** Keep the sentence to repeat on screen while the player speaks ("Your turn · 3/7"). */
  prompter(text: string, count?: string): () => void {
    const ui = this.ctx.services.get('ui');
    ui.subtitle(count ? `${text}  (${count})` : text, { speaker: tr('Du bist dran'), duration: 60 });
    let on = true;
    return () => { if (on) { on = false; ui.subtitle('', { duration: 0 }); } };
  }

  next(): void {
    if (!this.alive) return;
    const def = this.ctx.director.currentDef;
    if (def?.next) this.ctx.director.goto(def.next);
  }

  goto(id: string): void { if (this.alive) this.ctx.director.goto(id); }
}

function defaultHum(l: Line): HumKind {
  const d = l.direction ?? '';
  if (/ganze Lied|ganze Morgenlied|deutlich/.test(d)) return 'full';
  if (/letzte Ton .*(tief|zu tief)/.test(d)) return 'wrong';
  return 'two';
}

/** Build a PhaseDef from a script body. */
export function scene(id: string, act: ActId, o: SceneOpts, body: (s: Script) => Promise<void>): PhaseDef {
  return {
    id, act, spawn: o.spawn, next: o.next, checkpoint: o.checkpoint,
    enter(ctx) {
      if (o.decay !== undefined) { ctx.flags.set('decay', o.decay); ctx.bus.emit('decay:set', { value: o.decay }); }
      bumpGeneration(); // auch beim erneuten Betreten desselben Abschnitts läuft nur ein Ablauf
      const s = new Script(ctx, id);
      // Erst im nächsten Bild beginnen: Der abgebrochene Abschnitt räumt bis dahin in seinen `finally` auf (Sperren, Licht,
      // Blende). Liefe er danach, nähme er dem neuen Abschnitt die Sperre wieder weg.
      ctx.timers.after(0, () => {
        if (!s.alive) return;
        body(s).catch((e) => {
          if (e instanceof Abort) return;
          console.error(`[story] ${id}`, e);
          ctx.bus.emit('game:stuck', { phase: id, error: e });
        });
      }, id);
    },
  };
}
