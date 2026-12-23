/**
 * Alle Erfolge des Spiels (DE + EN). Die Id ist stabil und wird nie umbenannt:
 * Daraus entsteht der Steam-Name `ACH_<ID in Großbuchstaben>` (siehe docs/achievements.md).
 *
 * Auslöser:
 *  - `story`: die Story meldet `story:achievement { id: 'ERF_xx' }` (src/story/phases/*).
 *  - `event`: der Erfolgs-Bereich erkennt es selbst aus Kern-Ereignissen (system.ts).
 */
export type Lang = 'de' | 'en';
export type Text = Record<Lang, string>;

export interface AchievementDef {
  id: string;
  /** Id der Story-Zeile (ERF_xx), wenn die Story den Erfolg meldet. */
  story?: string;
  title: Text;
  text: Text;
  /** Versteckt: Titel und Text erscheinen erst nach dem Freischalten. */
  hidden?: boolean;
  /** Fortschrittsanzeige aus einer Zählung (stats). */
  progress?: { stat: string; goal: number };
}

const a = (id: string, de: [string, string], en: [string, string], extra: Partial<AchievementDef> = {}): AchievementDef =>
  ({ id, title: { de: de[0], en: en[0] }, text: { de: de[1], en: en[1] }, ...extra });

export const ACHIEVEMENTS: AchievementDef[] = [
  // ---- Akt 1: Empfang und Wartebereich
  a('smile_photo', ['Bitte lächeln', 'Das Lächelfoto gemacht.'], ['Say Cheese', 'Took the smile photo.'], { story: 'ERF_01' }),
  a('fish_lost', ['Eins zu null für Herrn Schuppe', 'Gegen den Fisch verloren.'], ['One-Nil to Mr. Scales', 'Lost the staring contest to the fish.'], { story: 'ERF_02' }),
  a('fish_impressed', ['Herr Schuppe ist beeindruckt', '30 Sekunden nicht geblinzelt.'], ['Mr. Scales Is Impressed', 'Didn\'t blink for 30 seconds.'], { story: 'ERF_03' }),
  a('no_squint', ['Nicht gelinst', 'Das Schlafbild beim ersten Mal geschafft.'], ['No Peeking', 'Passed the sleep picture on the first try.'], { story: 'ERF_04' }),
  a('fine_print', ['Das Kleingedruckte', 'Das dritte Kästchen länger als fünf Sekunden angesehen.'], ['The Fine Print', 'Looked at the third box for more than five seconds.'], { story: 'ERF_05' }),
  // ---- Akt 2
  a('really_admitted', ['Wirklich zugelassen', 'Die erste Blind-Phase bestanden.'], ['Kept Them Closed', 'Made it through the first blind phase.'], { story: 'ERF_06' }),
  a('no_blink_stock', ['Kein Wimpernschlag', 'Das Rohlingslager ohne einen Blinzler durchquert.'], ['Not a Blink', 'Crossed the storeroom without blinking once.'], { story: 'ERF_07' }),
  a('mute_as_fish', ['Stumm wie ein Fisch', 'Akt 2 ohne ein Geräusch bei roter Lampe.'], ['Quiet as a Fish', 'Made it through act 2 without a sound under the red lamp.'], { story: 'ERF_08' }),
  a('wrong_number', ['Falsch verbunden', 'Das Telefon nicht abgenommen.'], ['Wrong Number', 'Didn\'t pick up the phone.'], { story: 'ERF_09' }),
  // ---- Akt 3
  a('she_always_hums', ['Sie summt immer', 'Der falschen Juna nicht geantwortet.'], ['She Always Hums', 'Didn\'t answer the false Juna.'], { story: 'ERF_10' }),
  a('not_even_me', ['Nicht mal auf mich', 'Der eigenen Stimme nicht geglaubt.'], ['Not Even Me', 'Didn\'t believe your own voice.'], { story: 'ERF_11' }),
  a('happy_guest', ['Zufriedener Gast', 'Die Lächel-Schleuse beim ersten Mal.'], ['Satisfied Guest', 'Passed the smile airlock on the first try.'], { story: 'ERF_12' }),
  // ---- Quer durchs Spiel
  a('archived', ['Archiviert', 'Zum ersten Mal geschrien.'], ['Archived', 'Screamed for the first time.'], { story: 'ERF_13' }),
  a('collectible', ['Sammlerstück', 'Fünfmal geschrien.'], ['Collector\'s Item', 'Screamed five times.'], { story: 'ERF_14' }),
  a('boss_dictates', ['Der Chef diktiert', 'Alle fünf Bänder gehört.'], ['The Boss Dictates', 'Heard all five tapes.'], { story: 'ERF_15' }),
  a('never_room', ['Dafür war hier nie Platz', 'An der Tür mit der ersten Grimasse gewonnen.'], ['There Was Never Room for This', 'Won at the door with your first funny face.'], { story: 'ERF_16' }),
  a('hum_fifth', ['Bis gleich', 'Den dritten Ton gesummt.'], ['See You in a Bit', 'Hummed the third note.'], { story: 'ERF_21', hidden: true }),
  // ---- Enden
  a('end_a_cold', ['Fast nichts gegeben', 'Ende A, und es hat nicht gelächelt.'], ['Next to Nothing', 'Ending A, and it didn\'t smile.'], { story: 'ERF_17', hidden: true }),
  a('end_b', ['Vollständig', 'Ende B.'], ['Complete', 'Ending B.'], { story: 'ERF_18', hidden: true }),
  a('end_c', ['Auf Wiedersehen', 'Ende C.'], ['Goodbye', 'Ending C.'], { story: 'ERF_19', hidden: true }),
  a('end_d', ['Platz frei', 'Ende D.'], ['Seat Available', 'Ending D.'], { story: 'ERF_20', hidden: true }),
  a('prime', ['Kein Prozent zu viel', 'Mit der kleinsten Zahl aus dem Haus, die es zulässt.'], ['Not One Percent More', 'Left the house with the lowest number it allows.'], { story: 'ERF_22', hidden: true }),
  a('undeliverable', ['Unzustellbar', 'Die Einladung 0418 ist nie angekommen.'], ['Undeliverable', 'Invitation 0418 never arrived.'], { story: 'ERF_23', hidden: true }),
  a('dark_side', ['Schattenseite', 'Alle sechs Schattenbilder fotografiert.'], ['Dark Side', 'Photographed all six shadow pictures.'], { story: 'ERF_24' }),
  // ---- Vom Spiel selbst erkannt
  a('hands_over_eyes', ['Hände vor die Augen', 'Die Kamera abgedeckt. Das hilft nichts.'], ['Hands Over Your Eyes', 'Covered the camera. It doesn\'t help.']),
  a('we_hear_anyway', ['Wir hören trotzdem', 'Das Mikrofon stummgeschaltet.'], ['We Hear You Anyway', 'Muted the microphone.']),
  a('half_there', ['Halb da', 'Die Vollständigkeit hat 50 % erreicht.'], ['Halfway There', 'Your keepsake reached 50%.']),
  a('almost_whole', ['Fast vollständig', 'Die Vollständigkeit hat 75 % erreicht.'], ['Almost Whole', 'Your keepsake reached 75%.']),
  a('nearly_nobody', ['Kaum noch jemand da', 'Die Vollständigkeit hat 90 % erreicht.'], ['Hardly Anyone Left', 'Your keepsake reached 90%.'], { hidden: true }),
  a('first_fail', ['Abgleich', 'Zum ersten Mal gescheitert.'], ['Matching', 'Failed for the first time.']),
  a('fails_5', ['Übung macht den Spender', 'Fünfmal gescheitert.'], ['Practice Makes the Donor', 'Failed five times.'], { progress: { stat: 'fails', goal: 5 } }),
  a('blinks_500', ['Wimpernschläger', '500 Mal geblinzelt, alle Spiele zusammen.'], ['Blink and You\'ll Miss It', 'Blinked 500 times, all playthroughs combined.'], { progress: { stat: 'blinks', goal: 500 } }),
  a('tea_break', ['Kleine Teepause', 'Das Spiel zehnmal angehalten.'], ['Little Tea Break', 'Paused the game ten times.'], { progress: { stat: 'pauses', goal: 10 } }),
  a('second_round', ['Zweiter Aufnahmetag', 'Ein neues Spiel gestartet.'], ['Second Recording Day', 'Started a new game after the first.'], { progress: { stat: 'starts', goal: 2 } }),
  a('late_shift', ['Es ist spät', 'Nachts zwischen 0 und 4 Uhr gespielt. Die Uhr weiß es.'], ['It Is Late', 'Played between midnight and 4 a.m. The clock knows.'], { hidden: true }),
  a('rewound', ['Noch mal auf Anfang', 'An eine Entscheidung zurückgespult.'], ['Take It From the Top', 'Rewound to a choice.']),
  a('old_friend', ['Handschrift erkannt', 'Einen Zettel von dir selbst gelesen.'], ['I Know That Handwriting', 'Read a note from yourself.'], { hidden: true }),
  a('two_out', ['Zu zweit', 'Mit deiner ersten Aufnahme aus dem Haus gegangen.'], ['The Two of You', 'Left the house together with your first recording.'], { hidden: true }),
  a('all_endings', ['Alle Kassetten', 'Alle vier Enden gesehen.'], ['All the Tapes', 'Saw all four endings.'], { progress: { stat: 'endings', goal: 4 } }),
  a('everything', ['Sammlung komplett', 'Alle anderen Erfolge freigeschaltet.'], ['Collection Complete', 'Unlocked every other achievement.'], { hidden: true }),
];

export const BY_ID = new Map(ACHIEVEMENTS.map((d) => [d.id, d]));
export const BY_STORY = new Map(ACHIEVEMENTS.filter((d) => d.story).map((d) => [d.story!, d]));
/** Steam-API-Name eines Erfolgs. Nie ändern, sobald er auf Steam eingetragen ist. */
export const steamName = (id: string): string => `ACH_${id.toUpperCase()}`;
