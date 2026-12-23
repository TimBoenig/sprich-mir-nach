/**
 * Musikregie: welches Thema in welchem Abschnitt läuft, wie heiß es dort zugeht und wann die Musik schweigt.
 * Reine Daten und Rechnung, geprüft in tests/audio.score.test.ts. Komponiert in tools/sound/musik.py.
 */
export type Theme = 'mus_morgen' | 'mus_gang' | 'mus_keller' | 'mus_show' | 'mus_erinnerung' | 'mus_finale' | 'mus_sog' | 'mus_fremd';

export interface Cue {
  theme: Theme | null;
  /** Pegel des Themas. */
  level: number;
  /** Bühnenwert 0..1: Wie weit ist die Geschichte hier? Mischt sich in der Musik mit der Spannung der Horror-Schicht. */
  heat: number;
  /** Sekunden, in denen nach dem Abschnittswechsel nur das Haus zu hören ist. */
  wait: number;
  /** Sekunden Musik und Sekunden Pause im Wechsel. `rest` 0: spielt durch. */
  play: number;
  rest: number;
  /** Wie gern sich hier der Hausfunk meldet (0 nie, 1 normal). */
  radio: number;
}

const C = (theme: Theme | null, level: number, heat: number, o: Partial<Cue> = {}): Cue => ({ theme, level, heat, wait: 6, play: 75, rest: 50, radio: 0, ...o });
const HELL = { wait: 0, play: 1, rest: 0 };

/** Fehlt ein Abschnitt, gilt sein Akt. */
export const ACT_CUES: Record<string, Cue> = {
  boot: C('mus_morgen', 0.55, 0, HELL),
  act1: C('mus_morgen', 0.6, 0, HELL),
  act2: C('mus_gang', 0.8, 0.4, { radio: 1 }),
  act3: C('mus_sog', 0.7, 0.6, { radio: 1 }),
  act4: C('mus_erinnerung', 0.75, 0.6, { rest: 35 }),
  ending: C(null, 0, 0.1, HELL),
};

/**
 * Wo das Haus nach einem Satz schweigt: Zeilen-ID und Sekunden ohne Raumton und Musik (engine.still). Sparsam bleiben,
 * sonst nutzt es sich ab. IDs, die es nicht mehr gibt, schaden nicht.
 */
export const STILL_AFTER: Record<string, number> = {
  A3_ANR_07: 6, // Das war ein echter Mensch, und jetzt ist die Leitung tot.
  A3_FAL_07: 5, // Hast du nicht zugehört?
  A3_DIA_09: 7, // Für wen ist da gedeckt?
  A3_SCL_Q4N: 6, // Auf einmal stand ich vor der Tür
  A3_SCL_13: 7, // Was davor war, habe ich nicht gesehen.
  A3_UMK_12: 6, // Da sitzt niemand. Auch du nicht.
  A4_KOP_02: 4, A4_KOP_03: 8, // Keiner ist angekommen.
  A4_JUN_02: 7, // Ich bin nicht angekommen.
  A4_JUN_C2: 6, // … in keiner einzigen verabschiede ich mich.
  A4_LIED_09: 13, // Bis gleich. Wer jetzt noch still ist, hat es geschafft.
  A4_HAL_07: 5, // Bis gleich, Papa.
  A4_HAL_11: 9, // Still ist es. Es fällt mir nicht mehr ein.
};

/**
 * Totenstille VOR den großen Schlägen (`SCHLAEGE` in src/horror/bogen.ts): Raumton, Musik, Regen, Zufall und Herzschlag sind weg,
 * sobald die Zeile oder der Cue `ab` kommt, und bleiben es bis zum Schlag. Danach kriecht der Raum erst langsam zurück.
 * `max`: So lange (Sekunden) höchstens, falls der Schlag ausbleibt. Der falsche Morgen macht es selbst mit dem Cue `stille:<sekunden>`,
 * den jede Szene benutzen darf.
 */
export const VOR_DEM_SCHLAG: Record<string, { phase: string; ab: string; max: number }> = {
  kipp_moment: { phase: 'act1.mirror', ab: 'mirror.copy:fadeOut', max: 24 }, // Mit den Lichtern im Spiegel geht der Raum aus
  kueche_margit: { phase: 'act2.kitchen', ab: 'A2_KUE_04', max: 20 }, // „Sie steht hinter dir.“
  dia_nachbar: { phase: 'act3.slides', ab: 'A3_DIA_12', max: 26 }, // „Wer sitzt da neben dir?“
  gruppe_linse: { phase: 'act3.light', ab: 'sfx:breath_headphones', max: 14 }, // Nach dem Atem neben dem Ohr
  spiegel_glas: { phase: 'act3.reverse', ab: 'actor.place:spiegel_nah', max: 34 }, // Augen zu: nur noch die Schritte hinter dem Glas
  platz_dreht: { phase: 'act4.place', ab: 'A4_PLA_09', max: 16 }, // „Dann drehe ich mich um.“
};

export const PHASE_CUES: Record<string, Cue> = {
  // Akt 1: gute Laune. Allein im Lichtstudio ist sie zum ersten Mal kurz weg, vor dem Spiegel ganz.
  'act1.booth': C('mus_morgen', 0.35, 0, HELL),
  'act1.light': C('mus_morgen', 0.5, 0.06, { wait: 0, play: 50, rest: 14 }),
  'act1.tea': C('mus_morgen', 0.45, 0.1, { wait: 4, play: 45, rest: 18 }),
  'act1.mirror': C('mus_morgen', 0.3, 0.18, { wait: 12, play: 25, rest: 25 }),

  // Akt 2: Nach dem Ausfall lange nichts. Die Musik traut sich erst im Lager zurück.
  'act2.blind1': C(null, 0, 0.45),
  'act2.backhouse': C(null, 0, 0.35),
  'act2.blanks': C('mus_keller', 0.6, 0.5, { wait: 14 }),
  'act2.listen1': C(null, 0, 0.45),
  'act2.booth1': C(null, 0, 0.35),
  'act2.control': C('mus_gang', 0.7, 0.4, { wait: 10, radio: 1 }),
  'act2.kitchen': C('mus_gang', 0.7, 0.4, { wait: 20, rest: 60, radio: 1.5 }),
  'act2.darkroom': C('mus_keller', 0.45, 0.45, { wait: 15, rest: 60 }),
  'act2.phone': C(null, 0, 0.55),

  // Akt 3: Der Boden gibt nach (mus_sog). Suchen, dann die Sendung, dann hinunter.
  'act3.calls': C('mus_gang', 0.7, 0.55, { wait: 14, rest: 60, radio: 1 }),
  'act3.tv': C(null, 0, 0.55, { radio: 1 }),
  'act3.lures': C(null, 0, 0.6),
  'act3.cutting': C(null, 0, 0.5),
  'act3.mask': C('mus_show', 0.28, 0.55, { wait: 18, play: 40, rest: 45 }),
  'act3.fakejuna': C(null, 0, 0.7),
  'act3.booth2': C(null, 0, 0.45),
  'act3.slides': C('mus_show', 0.22, 0.55, { wait: 25, play: 35, rest: 70 }),
  'act3.show': C('mus_show', 0.7, 0.6, { wait: 1, play: 80, rest: 12 }),
  'act3.regler': C(null, 0, 0.55),
  'act3.blackout': C('mus_keller', 0.65, 0.7, { wait: 16 }),
  'act3.boiler': C('mus_keller', 0.8, 0.75, { wait: 5, play: 100, rest: 25 }),
  'act3.light': C('mus_fremd', 0.35, 0.55, { wait: 16, play: 50, rest: 60 }),
  'act3.decoy': C('mus_fremd', 0.6, 0.6, { wait: 8 }),
  // Hier atmet der ganze Saal, das ist Musik genug.
  'act3.dorm': C(null, 0, 0.6),
  'act3.home': C('mus_fremd', 0.7, 0.45, { wait: 6, rest: 40 }),
  'act3.dontlook': C('mus_sog', 0.75, 0.8, { wait: 3 }),
  'act3.reverse': C('mus_sog', 0.9, 0.75, { wait: 2, play: 100, rest: 25 }),
  'act3.meet': C('mus_erinnerung', 0.6, 0.45, { wait: 10 }),

  // Akt 4: Trauer, dann der Weg hinaus.
  'act4.stairs': C(null, 0, 0.6),
  'act4.song': C(null, 0, 0.3),
  'act4.place': C('mus_fremd', 0.7, 0.65, { wait: 12 }),
  'act4.echo': C(null, 0, 0.7),
  'act4.return': C('mus_finale', 0.55, 0.8, { wait: 8, play: 90, rest: 20 }),
  'act4.erase': C(null, 0, 0.75),
  'act4.corridor': C('mus_finale', 0.95, 0.95, { wait: 0, play: 1, rest: 0 }),
  'act4.morning': C('mus_morgen', 0.6, 0, HELL),
  'act4.margit': C(null, 0, 0.85),
  'act4.door': C('mus_finale', 0.7, 0.9, { wait: 10, play: 90, rest: 15 }),
};

export function cueFor(phase: string | null): Cue {
  return (phase && PHASE_CUES[phase]) || ACT_CUES[phase?.split('.')[0] ?? 'boot'] || ACT_CUES.act2;
}

/** Spannung, wie die Musik sie hört: halb Horror-Schicht, halb Dramaturgie. Echte Gefahr geht immer durch. */
export const musicTension = (tension: number, heat: number): number => Math.max(0.55 * tension + 0.45 * heat, tension > 0.85 ? tension : 0);

/** Ein- und Aussetzen der Musik. `level` ist 0 oder 1, weich blendet erst music.ts. */
export class Presence {
  level = 0;
  private left = 0;
  private cue: Cue = ACT_CUES.boot;

  enter(cue: Cue): void {
    this.cue = cue;
    this.level = cue.wait > 0 ? 0 : 1;
    this.left = cue.wait > 0 ? cue.wait : cue.play;
  }

  /** `force`: Treibende Situation, die Musik ist sofort da. */
  update(dt: number, force: boolean): number {
    if (force) { this.level = 1; this.left = Math.max(this.left, 15); return 1; }
    if (this.level === 1 && this.cue.rest <= 0) return 1;
    this.left -= dt;
    if (this.left <= 0) {
      this.level = this.level ? 0 : 1;
      this.left = this.level ? this.cue.play : this.cue.rest;
    }
    return this.level;
  }
}
