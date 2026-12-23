import type { RoomPreset } from './engine';
import type { Surface } from './sfx';

/** Womit ein Raum von selbst Geräusche macht. Bestimmt, was der Zufall auswählen darf (ambience.ts). */
export type Trait = 'draussen' | 'drinnen' | 'keller' | 'wasser' | 'rohre' | 'technik' | 'holz' | 'betten' | 'oben';

/** Alles, was den Klang eines Raums ausmacht. Reine Daten, Namen wie in src/world/levels. */
export interface RoomSound {
  /** Raumton aus public/sound (bed_*), solange alles gut ist. */
  bed: string;
  /** Raumton, sobald es kippt. Ohne Angabe bleibt es bei `bed`. */
  dark?: string;
  /** Pegel des Raumtons. */
  level: number;
  reverb: RoomPreset;
  traits: readonly Trait[];
  /** Schallschluckender Raum: Außenwelt fast weg, keine Zufallsgeräusche. */
  dead?: boolean;
  /** Fenster nach draußen: Der Regen ist an der Scheibe zu hören. */
  window?: boolean;
  /** Der eigene Klang des Raums. Kommt von der Requisite `prop`, sonst aus der Mitte. Nur nötig, wo kein klingendes Ding (PROP_SOUNDS) ihn schon hat. */
  own?: PropSound & { prop?: string };
}

const R = (bed: string, level: number, reverb: RoomPreset, traits: Trait[], o: Partial<RoomSound> = {}): RoomSound => ({ bed, level, reverb, traits, ...o });

export const ROOM_SOUNDS: Record<string, RoomSound> = {
  vorplatz: R('bed_morning', 0.5, 'outside', ['draussen'], { dark: 'bed_night', own: { loop: 'src_dachschrift', level: 0.4, ref: 5, prop: 'dachschrift' } }),
  innenhof: R('bed_morning', 0.45, 'outside', ['draussen'], { dark: 'bed_night', own: { loop: 'src_hof', level: 0.45, ref: 2 } }),
  empfang: R('bed_office', 0.4, 'room', ['drinnen', 'holz', 'oben'], { window: true }),
  wartezimmer: R('bed_office', 0.4, 'room', ['drinnen', 'holz', 'oben'], { window: true }),
  foyer: R('bed_office', 0.45, 'corridor', ['drinnen', 'holz', 'oben'], { dark: 'bed_corridor', own: { loop: 'src_foyer', level: 0.5, ref: 2, sag: 0.25, prop: 'samtvorhang' } }),
  teekueche: R('bed_office', 0.3, 'tiled', ['drinnen', 'wasser', 'rohre'], { window: true, own: { loop: 'src_spuele', level: 0.45, ref: 1.4, prop: 'kuechenzeile' } }),
  regie: R('bed_office', 0.45, 'closet', ['drinnen', 'technik'], { own: { loop: 'src_regie', level: 0.42, ref: 1.6, prop: 'mischpult' } }),
  lichtstudio: R('bed_office', 0.45, 'studio', ['drinnen', 'technik', 'holz', 'oben'], { dark: 'bed_corridor' }),
  geraeuschkammer: R('bed_office', 0.25, 'closet', ['holz', 'technik'], { own: { loop: 'src_windmaschine', level: 0.42, ref: 1.8, prop: 'windmaschine' } }),
  dunkelkammer: R('bed_corridor', 0.3, 'tiled', ['wasser', 'rohre', 'oben']),
  sendesaal: R('bed_hall', 0.6, 'studio', ['drinnen', 'holz', 'oben', 'technik']),
  maske: R('bed_office', 0.35, 'room', ['drinnen', 'rohre'], { own: { loop: 'src_haube', level: 0.42, ref: 1.6, sag: 0.3, prop: 'frisierstuhl' } }),
  sonnengang: R('bed_corridor', 0.45, 'corridor', ['drinnen', 'holz', 'oben']),
  schneideraum: R('bed_corridor', 0.4, 'room', ['drinnen', 'technik', 'oben']),
  schleuse: R('bed_corridor', 0.35, 'closet', ['drinnen'], { own: { loop: 'src_schleuse', level: 0.4, ref: 1.6, sag: 0.4, prop: 'laechelskala' } }),
  abgleich: R('bed_corridor', 0.4, 'room', ['drinnen', 'technik']),
  abgleich_spiegel: R('bed_corridor', 0.4, 'room', ['drinnen']),
  hinterhaus: R('bed_cellar', 0.45, 'concrete', ['keller', 'wasser', 'oben'], { own: { loop: 'src_lueftung', level: 0.5, ref: 2.4, prop: 'lueftung' } }),
  rohlingslager: R('bed_archive', 0.4, 'concrete', ['keller', 'oben']),
  treppenhaus: R('bed_corridor', 0.5, 'concrete', ['keller', 'oben']),
  hoftreppe: R('bed_cellar', 0.4, 'concrete', ['keller', 'wasser'], { own: { loop: 'src_handlauf', level: 0.5, ref: 3, prop: 'handlauf' } }),
  kellertreppe: R('bed_boiler', 0.25, 'concrete', ['keller', 'rohre']),
  heizungskeller: R('bed_boiler', 0.55, 'basement', ['keller', 'rohre', 'wasser'], { own: { loop: 'src_hoerrohre', level: 0.45, ref: 1.8, prop: 'hoerrohre' } }),
  schlafsaal: R('bed_dorm', 0.6, 'studio', ['betten', 'rohre', 'oben']),
  archiv: R('bed_archive', 0.6, 'basement', ['keller', 'technik']),
  tiefenarchiv: R('bed_archive', 0.6, 'hall', ['keller', 'technik']),
  hallraum: R('bed_hall', 0.35, 'hall', ['keller', 'oben']),
  kulisse_0417: R('bed_hall', 0.35, 'studio', ['holz'], { own: { loop: 'src_kulisse', level: 0.5, ref: 2.4 } }),
  junas_zimmer: R('bed_office', 0.18, 'closet', ['drinnen'], { dead: true, own: { loop: 'src_rille', level: 0.3, ref: 1.6, prop: 'plattenspieler' } }),
  stimmkabine_1: R('bed_office', 0.08, 'booth', [], { dead: true, own: { loop: 'src_blut', level: 0.16, ref: 4 } }),
  stimmkabine_2: R('bed_office', 0.08, 'booth', [], { dead: true, own: { loop: 'src_vorecho', level: 0.2, ref: 2, prop: 'tonband' } }),
};

export const DEFAULT_ROOM: RoomSound = R('bed_office', 0.35, 'room', ['drinnen', 'holz']);

export interface PropSound {
  loop: string;
  level: number;
  /** Bis zu diesem Abstand (Meter) voll laut. Große Dinge füllen den Raum, Standard sind kleine. */
  ref?: number;
  /** So weit (0 bis 1) sackt die Bandgeschwindigkeit bei voller Spannung ab: Heimeliges kippt mit der Geschichte. */
  sag?: number;
  needsRunning?: boolean;
}

/**
 * Requisiten, die von selbst klingen: Typ aus src/world/props, Schleife, Pegel. Bei mehr als drei in einem Raum zählt die
 * Reihenfolge hier. Die gerechneten Schleifen (src_*) kommen aus tools/sound/raeume.py.
 */
export const PROP_SOUNDS: Record<string, PropSound> = {
  morgensonne: { loop: 'src_sonne', level: 0.4, ref: 1.6, sag: 0.35 },
  aquarium: { loop: 'src_aquarium', level: 0.55, ref: 1.4, sag: 0.3 },
  leuchtwand: { loop: 'src_lampen', level: 0.45, ref: 1.6 },
  pfeifenwerk: { loop: 'src_orgelwind', level: 0.4, ref: 3, sag: 0.25 },
  entwicklerbank: { loop: 'src_entwickler', level: 0.55, ref: 1.2 },
  schirmspiegel: { loop: 'src_bildroehren', level: 0.45, ref: 1.2 },
  gangschlund: { loop: 'src_schlund', level: 0.5, ref: 3 },
  bandharfe: { loop: 'src_bandharfe', level: 0.5, ref: 2.2 },
  gesichterwand: { loop: 'src_gesichter', level: 0.65, ref: 1.8 },
  steigrohre: { loop: 'src_steigrohre', level: 0.6, ref: 1.6 },
  nachtsaal: { loop: 'src_nachtsaal', level: 0.45, ref: 3 },
  bandwerk: { loop: 'src_bandwerk', level: 0.42, ref: 2.6 },
  tiefenregale: { loop: 'src_regale', level: 0.55, ref: 4 },
  schallkammer: { loop: 'src_schallkammer', level: 0.42, ref: 3.5 },
  getraenkeautomat: { loop: 'src_fridge', level: 0.45, sag: 0.2 },
  uhr: { loop: 'src_clock', level: 0.5, needsRunning: true },
  kuechenzeile: { loop: 'src_fridge', level: 0.4 },
  ofen: { loop: 'bed_boiler', level: 0.5 },
  bandschleifen: { loop: 'src_reels', level: 0.4 },
};

const SURFACES: Record<string, Surface> = { teppich: 'carpet', linoleum: 'tile', fliese: 'tile', holz: 'wood', beton: 'concrete', kies: 'gravel' };
export function surfaceOf(name: string): Surface { return SURFACES[name] ?? 'wood'; }

/** Türen, die schwer ins Schloss fallen (Schallschutz). */
export const HEAVY_DOORS: ReadonlySet<string> = new Set(['tuer_kabine_1', 'tuer_kabine_regie', 'tuer_kabine_2', 'tuer_heizung', 'tuer_hall']);

/**
 * In diesen Situationen hört der Spieler auf Einzelheiten oder das Mikro misst ihn (auch über Lautsprecher):
 * Musik zurück, keine Zufallsgeräusche in der Nähe, nichts wird von Wänden verschluckt.
 */
export const LISTENING: ReadonlySet<string> = new Set(['blind_phase', 'listen', 'voice_lock', 'inventory', 'versteck']);
/** Dasselbe gilt für Ziele der Story, bei denen das Mikro zählt (`sense` aus story:goal). */
export const MIC_SENSES: ReadonlySet<string> = new Set(['speak', 'whisper', 'shout', 'hum', 'silent']);
/** Hier darf die Musik treiben: Man sieht hin, das Mikro ist unwichtig. */
export const DRIVING: ReadonlySet<string> = new Set(['dont_look', 'blink_room', 'exit_door', 'flucht']);

/** Wie der Regen im Raum ankommt: Pegel der Aufnahme von draußen (`open`) und der von drinnen (`inside`). rain 0 bis 1. */
export function rainIn(space: RoomSound, rain: number, listening: boolean): { open: number; inside: number } {
  if (space.dead || rain < 0.02) return { open: 0, inside: 0 };
  // Beim Hinhören streuen die Lautsprecher ins Mikro: Der Regen tritt weit zurück
  const k = (0.35 + 0.65 * rain) * (listening ? 0.25 : 1);
  if (space.traits.includes('draussen')) return { open: 0.95 * k, inside: 0 };
  return { open: 0, inside: (space.window ? 0.9 : space.traits.includes('keller') ? 0.12 : 0.4) * k };
}
/** Donner im Raum: Lautstärke, im Keller nur noch ein Grollen. */
export function thunderIn(space: RoomSound, far: number): number {
  const place = space.dead ? 0.15 : space.traits.includes('draussen') ? 1 : space.window ? 0.85 : space.traits.includes('keller') ? 0.35 : 0.6;
  return place * (1 - 0.5 * far);
}

export interface Passage { a: string; b: string; open: boolean }
/**
 * Wie stark schluckt das Haus ein Geräusch auf dem Weg zum Ohr? 0 frei, 1 dumpf.
 * `at`/`here`: Räume von Quelle und Hörer (null: in der Wand oder außerhalb, also anderswo im Haus).
 */
export function occlusion(at: string | null, here: string | null, passages: readonly Passage[]): number {
  if (!here || at === here) return 0;
  if (!at) return 0.75;
  const link = passages.find((p) => (p.a === at && p.b === here) || (p.b === at && p.a === here));
  return link ? (link.open ? 0.35 : 0.8) : 0.9;
}
