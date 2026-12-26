/**
 * Namen, unter denen Story und Horror die Welt ansprechen (Vertrag: docs/story-impl.md, docs/horror.md).
 * Links der Name von außen, rechts was in der Welt gemeint ist. Alles Weitere steht in docs/world.md.
 */

/** world.getObject(name): Requisite ('prop:'), Tür ('door:') oder fester Punkt ('point:raum,x,y,z'). */
export const OBJECTS: Record<string, string> = {
  'reception.badge': 'prop:empfang_drucker',
  'reception.phone': 'prop:empfang_telefon',
  'reception.mic': 'prop:empfang_mikro',
  'waiting.aquarium': 'prop:aquarium',
  'booth1.headphones': 'prop:kabine1_kopfhoerer',
  'booth1.tape2': 'prop:diktat_2',
  'erase.1': 'prop:studio_band_1',
  'erase.2': 'prop:studio_band_2',
  'erase.3': 'prop:studio_band_3',
  'light.stool': 'prop:studio_hocker',
  'light.camera': 'prop:studio_kamera',
  'light.stool2': 'prop:studio_hocker',
  'kitchen.cup': 'prop:tee_tasse',
  'kitchen.cup0416': 'prop:tee_tasse_0416',
  'kitchen.calendar': 'prop:tee_kalender',
  'kitchen.window': 'prop:tee_zettel',
  'kitchen.tape1': 'prop:diktat_1',
  'mirror.chair': 'prop:abgleich_stuhl',
  'mirror.glass': 'point:abgleich,2.5,1.3,-0.1',
  'backhouse.shoes': 'prop:hinterhaus_schuhe',
  'control.reel': 'prop:regie_band_0417',
  'control.plan': 'prop:regie_plan',
  'control.fader': 'prop:regie_stimmregler',
  'kitchen.phone': 'prop:tee_telefon',
  'fund.plan1': 'prop:fund_plan_1',
  'cutting.chair': 'prop:schnitt_stuhl',
  'cutting.tape3': 'prop:diktat_3',
  'fakejuna.lock': 'prop:hinterhaus_stimmschloss',
  'lure.door1': 'door:tuer_lager',
  'lure.door2': 'door:tuer_lichtstudio',
  'archive.chair': 'prop:morgenroth_sessel',
  'archive.seat': 'prop:archiv_sessel_frei',
  'archive.card': 'prop:archiv_kartei',
  'archive.tape4': 'prop:diktat_4',
  'juna.record': 'prop:juna_plattenspieler',
  'juna.poster': 'prop:juna_poster',
  'juna.mic': 'prop:juna_mikro',
  // Fassung 2 (docs/story.md, Abschnitt 19): Fundstücke, Fernseher, Ziele der Blindgänge
  'waiting.tv': 'point:wartezimmer,4.42,1.2,1.05',
  'fund.einladung': 'prop:fund_einladung',
  'fund.zeitschrift': 'prop:warte_heft',
  'fund.foto': 'prop:fund_foto_juna',
  'fund.zeitung': 'prop:fund_zeitung',
  'fund.hausordnung': 'prop:fund_hausordnung',
  'fund.akte0416': 'prop:fund_akte_0416',
  'fund.schnittplan': 'prop:fund_schnittplan',
  'fund.kontaktbogen': 'prop:fund_kontaktbogen',
  'fund.tagebuch': 'prop:fund_tagebuch',
  'fund.m1': 'prop:fund_m1',
  'fund.m2': 'prop:fund_m2',
  'fund.m3': 'prop:fund_m3',
  'fund.m4': 'prop:fund_m4',
  'fund.m5': 'prop:fund_m5',
  'fund.m6': 'prop:fund_m6',
  'kitchen.margit': 'prop:margit',
  'kitchen.door': 'point:teekueche,0.3,1.2,2.0',
  'blanks.fuse': 'point:rohlingslager,4.5,1.4,7.0',
  'blind.hall.target': 'point:sonnengang,1.5,1.3,11.2',
  'shelves.wheel': 'prop:archiv_rad_1',
  'shelves.wheel2': 'prop:archiv_rad_2',
  'shelves.racks': 'prop:archiv_rollregale',
  'shelves.east': 'point:archiv,13.4,1.2,3.6',
  'shelves.west': 'point:archiv,6.8,1.3,1.7',
  // Westflügel und Untergeschoss (src/world/levels/neueRaeume.ts)
  'foley.script': 'prop:geraeusch_skript',
  'foley.door': 'prop:geraeusch_tuer',
  'foley.gravel': 'prop:geraeusch_kies',
  'foley.stairs': 'prop:geraeusch_treppe',
  'foley.keys': 'prop:geraeusch_schluessel',
  'foley.thunder': 'prop:geraeusch_donner',
  'foley.mic': 'prop:geraeusch_mikro',
  'foley.mark': 'point:geraeuschkammer,2.5,1.2,2.1',
  'foley.screen': 'prop:geraeusch_leinwand',
  'mask.0388': 'prop:maske_0388',
  'mask.0402': 'prop:maske_0402',
  'mask.0411': 'prop:maske_0411',
  'mask.0415': 'prop:maske_0415',
  'mask.0416': 'prop:maske_0416',
  'mask.0417': 'prop:maske_0417',
  'mask.book': 'prop:maske_buch',
  'show.mic': 'prop:saal_mikro',
  'show.board': 'prop:saal_tafel',
  'show.program': 'prop:saal_programm',
  // Fassung 5: Lichtbildvortrag und Hallraum
  'slides.seat': 'prop:saal_platz',
  'slides.screen': 'point:sendesaal,3.8,2.5,4.5',
  'hall.curtain1': 'prop:hall_vorhang_1',
  'hall.curtain2': 'prop:hall_vorhang_2',
  'hall.curtain3': 'prop:hall_vorhang_3',
  'hall.machine': 'prop:hall_anlage',
  'boiler.valve1': 'prop:heizung_ventil1',
  'boiler.valve2': 'prop:heizung_ventil2',
  'boiler.valve3': 'prop:heizung_ventil3',
  'boiler.gauge': 'prop:heizung_druck',
  'boiler.furnace': 'prop:heizung_ofen',
  'boiler.horns': 'prop:heizung_hoerrohre',
  'boiler.rack': 'prop:heizung_schrank',
  'boiler.locker': 'prop:heizung_spind',
  'boiler.tape6': 'prop:diktat_6',
  'boiler.reel1': 'prop:heizung_spule1',
  'boiler.reel2': 'prop:heizung_spule2',
  'boiler.reel3': 'prop:heizung_spule3',
  'dorm.bed0416': 'prop:schlaf_bett_0416',
  'dorm.bed0417': 'prop:schlaf_bett_0417',
  'dorm.file': 'prop:schlaf_akte',
  'dorm.saal': 'prop:schlaf_saal',
  'dorm.chair': 'prop:schlaf_stuhl',
  // Fassung 4: Kulisse 0417 (src/world/levels/deinPlatz.ts), Einladung am Empfang
  'place.desk': 'prop:platz_tisch',
  'place.screen': 'prop:platz_bildschirm',
  'place.monitor': 'prop:platz_monitor',
  'reception.printer': 'prop:empfang_drucker',
  // Dunkelkammer (src/world/levels/dunkelkammer.ts, act2.darkroom)
  'dark.camera': 'prop:foyer_sofortbild',
  'dark.note': 'prop:dunkel_zettel',
  'dark.lock': 'prop:dunkel_schloss',
  'dark.door': 'door:tuer_dunkel',
  'dark.tray': 'prop:dunkel_bank',
  'dark.photo_juna': 'prop:dunkel_foto_juna',
  'dark.photo_margit': 'prop:dunkel_foto_margit',
  'dark.photo_du': 'prop:dunkel_foto_du',
};

/** Requisiten, deren eigene Bedienung im Spiel schweigt, weil die Story sie führt. */
export const STORY_OWNED = new Set(
  Object.values(OBJECTS).filter((v) => v.startsWith('prop:')).map((v) => v.slice(5)).concat(['kabine1_band', 'kabine2_band', 'diktat_5']),
);

/** Zonen: Raum und optional ein Ausschnitt in Raumkoordinaten [x, z, w, d]. */
export type ZoneDef = { room: string; rect?: [number, number, number, number] };
export const ZONES: Record<string, ZoneDef> = {
  'zone.forecourt.door': { room: 'vorplatz', rect: [3.3, 0, 3.4, 2.2] },
  'zone.reception': { room: 'empfang' },
  'zone.reception.door': { room: 'empfang', rect: [2.6, 3.6, 2.8, 2.4] },
  'zone.waiting': { room: 'wartezimmer' },
  'zone.booth1': { room: 'stimmkabine_1' },
  'zone.booth2': { room: 'stimmkabine_2' },
  'zone.light': { room: 'lichtstudio' },
  /** Ganz im Studio, weg von der Tür zum Lager: Erst dann darf sie zufallen (act4.erase). */
  'zone.light.inside': { room: 'lichtstudio', rect: [0, 1.0, 7, 5.2] },
  'zone.kitchen': { room: 'teekueche' },
  'zone.mirror': { room: 'abgleich' },
  'zone.backhouse': { room: 'hinterhaus' },
  'zone.blanks': { room: 'rohlingslager' },
  'zone.blanks.middle': { room: 'rohlingslager', rect: [3, 2.5, 3, 2.4] },
  'zone.blanks.exit': { room: 'rohlingslager', rect: [0, 5.0, 1.8, 2.4] },
  'zone.hall': { room: 'sonnengang' },
  /** Weit genug aus der Tür von Kabine 1, um den ganzen Gang zu sehen (Akt 1, „Hallo?“) */
  'zone.hall.ruf': { room: 'sonnengang', rect: [0.95, 8.6, 2.05, 5] },
  'zone.hall.tiles': { room: 'sonnengang', rect: [0, 2, 1.5, 13] },
  'zone.hall.end': { room: 'sonnengang', rect: [0, 0, 3, 3] },
  // Fassung 3: hinter dem Startpunkt der Morgen-Schleife (umkehren)
  'zone.hall.back': { room: 'sonnengang', rect: [0, 16.7, 3, 1.3] },
  'zone.control': { room: 'regie' },
  'zone.cutting': { room: 'schneideraum' },
  /** Ganz im Raum, weg von der Tür zum Gang: Erst dann darf sie zufallen (act3.blindwalk). */
  'zone.cutting.inside': { room: 'schneideraum', rect: [0.4, 0.4, 3.7, 4.6] },
  'zone.gate': { room: 'schleuse', rect: [0.8, 0.3, 2.6, 1.8] },
  'zone.gate_out': { room: 'treppenhaus', rect: [0, 6.2, 2.6, 2.0] },
  'zone.archive': { room: 'archiv' },
  'zone.juna': { room: 'junas_zimmer' },
  'zone.place': { room: 'kulisse_0417', rect: [0, 0, 4.4, 5.0] },
  'zone.place.desk': { room: 'kulisse_0417', rect: [1.2, 1.9, 2.0, 1.1] },
  'zone.hallraum': { room: 'hallraum' },
  // Fassung 2
  'zone.hall.blind': { room: 'sonnengang', rect: [0, 2.6, 3, 7.4] },
  'zone.hall.blindend': { room: 'sonnengang', rect: [0, 10, 3, 2.6] },
  'zone.blanks.fuse': { room: 'rohlingslager', rect: [3.2, 5.7, 2.6, 1.7] },
  'zone.archive.shelves': { room: 'archiv', rect: [0, 1.7, 14, 5.2] },
  'zone.archive.screen': { room: 'archiv', rect: [8.7, 9.5, 1.7, 1.5] }, // vor dem Bildschirm, nicht dahinter
  // Westflügel und Untergeschoss
  'zone.foyer': { room: 'foyer' },
  'zone.dunkelkammer': { room: 'dunkelkammer' },
  'zone.geraeuschkammer': { room: 'geraeuschkammer' },
  'zone.maske': { room: 'maske' },
  'zone.sendesaal': { room: 'sendesaal' },
  // Nur um das Mikrofon herum: Von dort sieht man Publikum, Tafel und beide Seitenwände.
  'zone.sendesaal.stage': { room: 'sendesaal', rect: [2.3, 3.4, 0.95, 2.4] },
  'zone.kellertreppe': { room: 'kellertreppe' },
  'zone.heizungskeller': { room: 'heizungskeller' },
  'zone.schlafsaal': { room: 'schlafsaal' },
  'zone.hoftreppe': { room: 'hoftreppe' },
  'zone.innenhof': { room: 'innenhof' },
};

/** Türnamen aus 'story:cue' (door.open:<name>) und 'horror:event' (door). */
export const DOORS: Record<string, string[]> = {
  forecourt: ['glastuer'],
  reception: ['tuer_empfang'],
  exit: ['glastuer'],
  staff: ['tuer_personal'],
  hall: ['tuer_schnitt'],
  control: ['tuer_regie'],
  control_hatch: ['tuer_regie'],
  gate: ['schleuse_aus'],
  smile_lock: ['schleuse_aus'],
  'fakejuna.lock': ['tuer_kabine_2'],
  fakejuna: ['tuer_kabine_2'],
  'lure.door1': ['tuer_lager'],
  'lure.door2': ['tuer_lichtstudio'],
};

/** AUFNAHME-Lampen pro Story-Ort. */
export const RECORD_LAMPS: Record<string, string[]> = {
  booth1: ['kabine1_aufnahme'],
  reception: ['empfang_aufnahme'],
  hall: ['gang_aufnahme_1', 'gang_aufnahme_2', 'gang_aufnahme_3', 'gang_aufnahme_4'],
  geraeuschkammer: ['geraeusch_aufnahme'],
  maske: ['maske_aufnahme'],
  sendesaal: ['saal_aufnahme'],
  heizungskeller: ['heizung_aufnahme'],
  schlafsaal: ['schlaf_aufnahme'],
  all: [
    'empfang_aufnahme', 'gang_aufnahme_1', 'gang_aufnahme_2', 'gang_aufnahme_3', 'gang_aufnahme_4', 'regie_aufnahme', 'kabine1_aufnahme',
    'studio_aufnahme', 'abgleich_aufnahme', 'hinterhaus_aufnahme', 'lager_aufnahme', 'schnitt_aufnahme', 'schleuse_aufnahme', 'archiv_aufnahme',
    'foyer_aufnahme', 'geraeusch_aufnahme', 'saal_aufnahme', 'maske_aufnahme', 'heizung_aufnahme', 'schlaf_aufnahme',
  ],
};

/** Stühle, auf die sich der Spieler setzt, sobald die Story sie benutzen lässt. yaw in Grad, 0 = Norden, 90 = Westen. */
export const SEATS: Record<string, { prop: string; yaw: number; eye: number; back?: number; /** Im Sitzen zieht sich das Blickfeld langsam auf diesen Anteil zusammen. */ zoom?: number }> = {
  'light.stool': { prop: 'studio_hocker', yaw: 90, eye: 1.2 },
  'mirror.chair': { prop: 'abgleich_stuhl', yaw: 0, eye: 1.2, zoom: 0.8 },
  'cutting.chair': { prop: 'schnitt_stuhl', yaw: 90, eye: 1.18 },
  'archive.seat': { prop: 'archiv_sessel_frei', yaw: 15, eye: 1.05 },
  // Letzte Reihe im Sendesaal, Blick zur Leinwand
  'slides.seat': { prop: 'saal_platz', yaw: 90, eye: 1.2 },
  // Blick nach Westen auf Bett 0417
  'dorm.chair': { prop: 'schlaf_stuhl', yaw: 90, eye: 1.18 },
};

/**
 * Zustand der Welt je Story-Abschnitt. Wird der Reihe nach bis zum aktuellen Abschnitt angewendet,
 * damit Speicherpunkte und Sprünge (Entwicklertasten) dieselbe Welt ergeben wie ein Durchlauf.
 */
export interface PhaseStep {
  phase: string;
  /** Die Reihe im Spiegel zeigt dem Spieler das Gesicht, statt abwechselnd den Rücken (game/spiegelreihe.ts). */
  reihe?: 'gesicht';
  unlock?: string[];
  open?: string[];
  lock?: string[];
  variants?: Record<string, string | null>;
  /** Zonen, die ab hier woanders liegen (gilt bis zum nächsten Abschnitt, der sie wieder ändert). */
  zones?: Record<string, ZoneDef>;
  /** Raumlicht aus bzw. an. '*' meint alle Räume. */
  lightsOff?: string[];
  lightsOn?: string[];
  /** Durchgänge zumauern (false) oder erscheinen lassen (true), z. B. die Tür zum Innenhof. */
  connections?: Record<string, boolean>;
  monitors?: boolean;
  /** Draußen und drinnen Tag, obwohl der Abschnitt nach Einbruch der Nacht liegt. */
  day?: boolean;
  eye?: boolean;
}

export const PHASES: PhaseStep[] = [
  { phase: 'act1.start' },
  { phase: 'act1.reception', unlock: ['glastuer'] },
  // Die Stationen öffnen der Reihe nach, damit man nicht in Räume läuft, in denen noch nichts passiert.
  { phase: 'act1.waiting', unlock: ['tuer_kabine_1'] },
  { phase: 'act1.booth', unlock: ['tuer_lichtstudio'] },
  { phase: 'act1.light', unlock: ['tuer_tee'] },
  { phase: 'act1.tea', unlock: ['tuer_abgleich'] },
  { phase: 'act1.mirror' },
  {
    phase: 'act2.blind1', lightsOff: ['*'], lightsOn: ['abgleich', 'stimmkabine_1', 'stimmkabine_2', 'junas_zimmer'], lock: ['glastuer'],
    variants: { abgleich_spiegel: 'leer', wartezimmer: 'nachhall', teekueche: 'nachhall', innenhof: 'nachhall', lichtstudio: 'nachhall', sonnengang: 'nachhall' },
    monitors: true,
  },
  { phase: 'act2.backhouse', unlock: ['tuer_personal'], open: ['tuer_personal'] },
  { phase: 'act2.blanks', unlock: ['tuer_lager'] },
  { phase: 'act2.listen1' },
  { phase: 'act2.booth1', unlock: ['tuer_kabine_regie'] },
  { phase: 'act2.control' },
  { phase: 'act2.kitchen', unlock: ['tuer_regie'] },
  { phase: 'act2.foley', unlock: ['tuer_foyer', 'tuer_geraeusch'] },
  // Die Tür zur Dunkelkammer öffnet erst das Zahlenschloss, danach bleibt sie offen.
  { phase: 'act2.darkroom' },
  { phase: 'act2.phone', unlock: ['tuer_regie', 'tuer_dunkel'], variants: { empfang: 'nachhall', dunkelkammer: 'leer' } },
  { phase: 'act3.calls' },
  { phase: 'act3.tv' },
  { phase: 'act3.lures', unlock: ['tuer_schnitt'] },
  { phase: 'act3.cutting' },
  { phase: 'act3.mask', unlock: ['tuer_maske'] },
  { phase: 'act3.fakejuna' },
  { phase: 'act3.booth2', unlock: ['tuer_kabine_2'] },
  // Der Weg nach vorn ist zu: durch die Maske auf die Bühne, dann durchs Foyer hinaus.
  { phase: 'act3.slides', unlock: ['tuer_lager', 'tuer_schnitt', 'tuer_maske', 'tuer_buehne', 'tuer_saal', 'tuer_foyer'], lock: ['tuer_personal', 'tuer_empfang'], variants: { foyer: 'nachhall' } },
  { phase: 'act3.show' },
  { phase: 'act3.blindwalk', unlock: ['tuer_schnitt', 'tuer_personal', 'tuer_empfang'], variants: { foyer: 'nachhall' } },
  // Nach dem Versteckspiel (story/extras/zahlen.ts) ist es im Gang wieder dunkel.
  { phase: 'act3.light', lightsOff: ['sonnengang'] },
  { phase: 'act3.decoy', unlock: ['tuer_regie', 'tuer_kabine_1', 'tuer_kabine_regie'] },
  { phase: 'act3.plan' },
  { phase: 'act3.regler' },
  { phase: 'act3.blackout', unlock: ['tuer_lager'] },
  { phase: 'act3.boiler', unlock: ['tuer_keller', 'tuer_heizung'] },
  { phase: 'act3.dorm', unlock: ['tuer_schlafsaal', 'tuer_hoftreppe', 'tuer_hof', 'tuer_hof_tee', 'tuer_tee'], connections: { tuer_hof_tee: true } },
  { phase: 'act3.home' },
  { phase: 'act3.dontlook', variants: { sonnengang: 'geteilt' }, eye: true },
  // Der Rohling sitzt noch einmal im Spiegel, danach ist der Stuhl endgültig leer.
  { phase: 'act3.reverse', unlock: ['tuer_abgleich'], variants: { abgleich_spiegel: null }, reihe: 'gesicht' },
  { phase: 'act3.smilegate', unlock: ['schleuse_ein'], open: ['schleuse_ein'], variants: { abgleich_spiegel: 'verlassen' } },
  { phase: 'act3.meet', unlock: ['schleuse_aus'] },
  { phase: 'act4.stairs' },
  { phase: 'act4.memory' },
  { phase: 'act4.archive' },
  { phase: 'act4.room', lightsOff: ['archiv'] },
  { phase: 'act4.song' },
  { phase: 'act4.place', unlock: ['tuer_platz'], lightsOn: ['kulisse_0417'] },
  { phase: 'act4.echo', unlock: ['tuer_hall'] },
  {
    // Rückweg: Der Gang ist nach Süden versperrt. Durchs Lager (Ausgang jetzt die Tür ins Lichtstudio), dann den Gang hinunter zum Empfang.
    phase: 'act4.return', unlock: ['tuer_lager_studio', 'tuer_lager', 'schleuse_ein', 'schleuse_aus'], lock: ['tuer_empfang'], variants: { sonnengang: 'rueckweg' },
    zones: {
      'zone.blanks.exit': { room: 'rohlingslager', rect: [5.3, 6.1, 2.0, 1.3] },
      'zone.hall.end': { room: 'sonnengang', rect: [0, 15, 3, 3] },
    },
  },
  // Im Lichtstudio stehen die drei Löschgeräte; hinaus geht es erst danach.
  { phase: 'act4.erase', lock: ['tuer_lichtstudio', 'tuer_lager_studio'] },
  { phase: 'act4.corridor', unlock: ['tuer_lichtstudio', 'tuer_schnitt', 'tuer_maske', 'tuer_buehne', 'tuer_saal', 'tuer_foyer'], lock: ['tuer_kabine_1'], variants: { sonnengang: 'flucht' } },
  {
    // Falscher Morgen: alles hell wie in Akt 1, jede Tür des Gangs zu.
    phase: 'act4.morning', day: true, lightsOn: ['*'], variants: { empfang: 'falsch', sonnengang: null, wartezimmer: null },
    lock: ['tuer_empfang', 'tuer_regie', 'tuer_tee', 'tuer_kabine_1', 'tuer_lichtstudio', 'tuer_schnitt', 'tuer_lager', 'schleuse_ein', 'tuer_abgleich'],
    zones: { 'zone.hall.end': { room: 'sonnengang', rect: [0, 0, 3, 2.4] } },
  },
  { phase: 'act4.margit', lightsOff: ['*'], unlock: ['tuer_empfang'], open: ['tuer_empfang'], lock: ['glastuer'], variants: { empfang: 'finale', sonnengang: 'nachhall' } },
  { phase: 'act4.door', unlock: ['tuer_empfang'], open: ['tuer_empfang'], variants: { empfang: 'finale' } },
];

/**
 * Leitsystem: Fahnenschilder über den Türen. Gilt ein Ziel der Geschichte (story:goal) in einem dieser Räume,
 * leuchtet das Schild, sofern seine Tür offen oder aufgeschlossen ist.
 */
export const GUIDE: Record<string, { sign: string; door: string | null }[]> = {
  wartezimmer: [{ sign: 'empfang_schild_warten', door: null }],
  empfang: [{ sign: 'gang_schild_empfang', door: 'tuer_empfang' }],
  regie: [{ sign: 'gang_schild_regie', door: 'tuer_regie' }],
  teekueche: [{ sign: 'gang_schild_tee', door: 'tuer_tee' }],
  stimmkabine_1: [{ sign: 'gang_schild_kabine1', door: 'tuer_kabine_1' }],
  lichtstudio: [{ sign: 'gang_schild_licht', door: 'tuer_lichtstudio' }],
  schneideraum: [{ sign: 'gang_schild_schnitt', door: 'tuer_schnitt' }],
  rohlingslager: [{ sign: 'gang_schild_lager', door: 'tuer_lager' }, { sign: 'hinterhaus_schild_lager', door: 'tuer_hinterhaus_lager' }],
  schleuse: [{ sign: 'gang_schild_archiv', door: 'schleuse_ein' }],
  abgleich: [{ sign: 'gang_schild_abgleich', door: 'tuer_abgleich' }],
  stimmkabine_2: [{ sign: 'hinterhaus_schild_kabine2', door: 'tuer_kabine_2' }],
  foyer: [{ sign: 'empfang_schild_foyer', door: 'tuer_foyer' }],
  dunkelkammer: [{ sign: 'foyer_schild_dunkel', door: 'tuer_dunkel' }],
  geraeuschkammer: [{ sign: 'foyer_schild_geraeusch', door: 'tuer_geraeusch' }],
  sendesaal: [{ sign: 'foyer_schild_saal', door: 'tuer_saal' }, { sign: 'maske_schild_buehne', door: 'tuer_buehne' }],
  maske: [{ sign: 'schnitt_schild_maske', door: 'tuer_maske' }],
  heizungskeller: [{ sign: 'lager_schild_keller', door: 'tuer_keller' }],
  schlafsaal: [{ sign: 'heizung_schild_schlaf', door: 'tuer_schlafsaal' }],
};
