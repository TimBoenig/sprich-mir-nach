import { MicSignals, VoiceClass } from './types';

export interface VoiceClip { id: number; t: number; durationS: number; sampleRate: number; peakDb: number; cls: VoiceClass; data: Float32Array; }
const RANK: Record<string, number> = { whisper: 1, speech: 2, shout: 3 };

/**
 * Hält kurze Stimmschnipsel NUR im Arbeitsspeicher (kein Upload, keine Datei).
 * Nimmt erst nach `setConsent(true)` (Opt-in in der UI) auf.
 */
export class VoiceRecorder {
  consent = false;
  clips: VoiceClip[] = [];
  private pre: Float32Array[] = []; private preS = 0; private cur: Float32Array[] = []; private curS = 0;
  private recording = false; private hang = 0; private peakDb = -100; private peakCls: VoiceClass = 'silent'; private startT = 0; private nextId = 1;
  constructor(public o: { maxClips?: number; minS?: number; maxS?: number; preRollS?: number; hangoverS?: number } = {}) {
    this.o = { maxClips: 16, minS: 0.35, maxS: 8, preRollS: 0.25, hangoverS: 0.3, ...o };
  }
  setConsent(v: boolean) { this.consent = v; if (!v) { this.wipe(); } }
  get isRecording() { return this.recording; }

  feed(samples: Float32Array, sr: number, s: MicSignals) {
    if (!this.consent || s.sensor !== 'ok') { if (this.recording) this.finish(sr); return; }
    const copy = Float32Array.from(samples);
    if (s.vocal) {
      if (!this.recording) { this.recording = true; this.startT = s.t; this.cur = [...this.pre]; this.curS = this.preS; this.peakDb = -100; this.peakCls = 'silent'; }
      this.hang = 0;
    }
    if (this.recording) {
      this.cur.push(copy); this.curS += samples.length / sr;
      this.peakDb = Math.max(this.peakDb, s.rawDb);
      if ((RANK[s.cls] ?? 0) > (RANK[this.peakCls] ?? 0)) this.peakCls = s.cls;
      if (!s.vocal) this.hang += s.dt;
      if (this.hang >= this.o.hangoverS! || this.curS >= this.o.maxS!) this.finish(sr);
    } else {
      this.pre.push(copy); this.preS += samples.length / sr;
      while (this.preS > this.o.preRollS! && this.pre.length > 1) this.preS -= this.pre.shift()!.length / sr;
    }
  }

  private finish(sr: number) {
    this.recording = false;
    const len = this.cur.reduce((a, b) => a + b.length, 0), data = new Float32Array(len);
    let o = 0; for (const c of this.cur) { data.set(c, o); o += c.length; }
    const dur = len / sr;
    this.cur = []; this.curS = 0; this.pre = []; this.preS = 0;
    if (dur < this.o.minS!) return;
    this.clips.push({ id: this.nextId++, t: this.startT, durationS: dur, sampleRate: sr, peakDb: this.peakDb, cls: this.peakCls, data });
    if (this.clips.length > this.o.maxClips!) { // schwächsten/ältesten (kürzester Pegel) verwerfen
      let w = 0; for (let i = 1; i < this.clips.length; i++) if (this.clips[i].peakDb < this.clips[w].peakDb) w = i;
      this.clips.splice(w, 1);
    }
  }

  /** Zufälligen passenden Schnipsel holen (z. B. Flüstern für „etwas wispert dich nach“). */
  pick(f: { cls?: VoiceClass; minS?: number; maxS?: number; rand?: () => number } = {}): VoiceClip | null {
    const c = this.clips.filter((x) => (!f.cls || x.cls === f.cls) && x.durationS >= (f.minS ?? 0) && x.durationS <= (f.maxS ?? 99));
    return c.length ? c[Math.floor((f.rand ?? Math.random)() * c.length)] : null;
  }
  /** Alles löschen (Neustart / Opt-out / Spielende). */
  wipe() { this.clips = []; this.pre = []; this.cur = []; this.preS = this.curS = 0; this.recording = false; }
}
