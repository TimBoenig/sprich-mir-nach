import { MicAnalyzer } from './analyzer';
import { SpeechMeter } from './speechMeter';
import { WebMicSource } from './sources';
import type { MicSource } from './types';

/** So viel Stimme reicht, um ein Mikrofon zu erkennen, in das gerade gesprochen wird. */
const HEAR_S = 0.3;
/** Danach noch so lange vergleichen: Oft hören Webcam und Headset beide, gewinnen soll das deutlichere. */
const COMPARE_S = 0.5;
/** Mehr Geräte auf einmal hat kaum jemand, und jedes offene kostet Rechenzeit. */
const MAX = 5;
/** Das sind keine Mikrofone, sondern der Ton des Rechners selbst: Dort „spricht“ nur das Spiel. */
const LOOPBACK = /stereo ?mix|monitor of|loopback|what u hear|wave out|cable output/i;

/** Welche Geräte zum Mithören infrage kommen. */
export function candidates(devs: { deviceId: string; label: string }[], current: string): string[] {
  return devs.filter((d) => d.deviceId && !['default', 'communications', current].includes(d.deviceId) && !LOOPBACK.test(d.label)).slice(0, MAX).map((d) => d.deviceId);
}

interface Ear { id: string; src: MicSource; an: MicAnalyzer; meter: SpeechMeter; t: number }

/**
 * Hört allen anderen Mikrofonen gleichzeitig zu und meldet das, in das der Spieler wirklich spricht. Der häufigste Grund
 * für „das Mikrofon geht nicht“ ist ein falsches Standardgerät: Webcam statt Headset, ein virtuelles Gerät, ein leerer Eingang.
 */
export class MicFinder {
  private ears: Ear[] = [];
  private stopped = false;
  private first = 0;

  constructor(private onFound: (id: string) => void, private open: (id: string) => MicSource = (id) => new WebMicSource(1024, id)) {}

  async start(ids: string[]): Promise<void> {
    await Promise.all(ids.map(async (id) => {
      const ear: Ear = { id, src: this.open(id), an: new MicAnalyzer(), meter: new SpeechMeter(), t: 0 };
      this.ears.push(ear);
      try { await ear.src.start((x, sr) => this.hear(ear, x, sr), () => {}); } catch { this.ears = this.ears.filter((e) => e !== ear); }
      if (this.stopped) ear.src.stop();
    }));
  }

  private hear(e: Ear, x: Float32Array, sr: number): void {
    if (this.stopped) return;
    const dt = x.length / sr;
    e.meter.push(e.an.push(x, sr, (e.t += dt)), dt);
    if (e.meter.heard >= HEAR_S && !this.first) this.first = e.t;
    if (!this.first || e.t < this.first + COMPARE_S) return;
    const best = this.ears.filter((o) => o.meter.heard >= HEAR_S / 2).sort((a, b) => clarity(b) - clarity(a))[0];
    this.stop();
    if (best) this.onFound(best.id);
  }

  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    for (const e of this.ears) e.src.stop();
  }
}

/** Abstand der Stimme zum Raum: Das nahe Mikrofon gewinnt, nicht das am lautesten eingestellte. */
const clarity = (e: Ear): number => (e.an.voiceLevel ?? e.an.signals?.levelDb ?? -100) - e.an.floor;
