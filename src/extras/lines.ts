/**
 * Texte der Extras (Das Spiel kennt dich, Andenken-Album, Titel-Erinnerungen), Deutsch und Englisch.
 * Eigene Tabelle, damit das Story-Skript (docs/story-lines.json) unberührt bleibt.
 * Der Nachhall spricht Aufnahmen (public/voice/<sprache>/extra.<id>.mp3). Was sich ändert, steht deshalb in [Klammern]:
 * Man liest es im Untertitel, gesprochen wird es nicht. Wer einen Satz ändert, braucht eine neue Aufnahme.
 */
export type Lang = 'de' | 'en';

const DE = {
  // Das Spiel kennt dich (Nachhall)
  'ng.again': 'Wieder da. Ich hab dich vermisst.',
  'ng.a': 'Letztes Mal bist du gegangen. Diesmal bleibst du.',
  'ng.b': 'Letztes Mal hat alles gepasst. Ich will es noch mal.',
  'ng.c': 'Er hat dich gehen lassen. Ich nicht.',
  'ng.d': 'Dein Platz ist noch warm.',
  'time.night': 'Es ist spät. Alle anderen schlafen schon. Nur wir zwei nicht. [{time}]',
  'time.morning': 'Es ist schon Morgen. Hast du die ganze Nacht hier gesessen? [{time}]',
  'time.day': 'Draußen geht der Tag weiter. Hier drin nicht. [{time}]',
  'away.1': 'Du warst weg. Ich hab gewartet. [{n} Sekunden]',
  'away.2': 'Wo warst du? Ich hab so lange auf deinem Platz gesessen.',
  'away.3': 'Nicht schon wieder weggehen.',
  'back': 'Du bist einfach gegangen. Mitten im Satz. So lange war es hier dunkel. [{dur}]',
  // Woher weiß er das?
  'fact.offline': 'Kein Internet. Niemand weiß, dass du hier bist.',
  'fact.headphones.brand': 'Du trägst Kopfhörer. Gut. Dann bin ich ganz nah an deinem Ohr. [{name}]',
  'fact.headphones': 'Du trägst Kopfhörer. Gut. Dann bin ich ganz nah an deinem Ohr.',
  'fact.smiles': 'Am Anfang hast du noch gelächelt. Seitdem kein einziges Mal. [{n} Mal]',
  'fact.battery.low': 'Dein Akku ist fast leer. Ich brauche keinen Strom. [{n} %]',
  'fact.battery.charging': 'Gut, dass du am Strom hängst. Das hier dauert noch.',
  'fact.screens': 'Du hast noch einen zweiten Bildschirm. Was läuft da? Ich sehe es nicht. Noch nicht.',
  'fact.lastvisit': 'Du warst schon einmal hier. Ich weiß das noch. [{when}, {time}]',
  'fact.eyesclosed': 'Du hattest die Augen zu. So lange war ich mit dir allein. [zusammen {n} Sekunden]',
  'fact.blinks': 'Du hast geblinzelt. Ich habe jedes Mal mitgezählt. [{n} Mal seit heute Morgen]',
  'fact.lookaway': 'Du hast weggeschaut. Ist okay. Ich schaue für dich hin. [{n} Mal seit heute Morgen]',
  'fact.session': 'Du sitzt schon so lange hier. Du bist kein einziges Mal aufgestanden. [{n} Minuten]',
  'fact.weekday': 'Heute ist ein ganz normaler Tag. Bis jetzt. [{day}]',
  // Dauer
  'dur.min': '{n} Minuten',
  'dur.hour': '{n} Stunden',
  'dur.day': '{n} Tage',
  'dur.one.min': 'Eine Minute',
  'dur.one.hour': 'Eine Stunde',
  'dur.one.day': 'Einen Tag',
  // Album
  'album.title': 'ANDENKEN 0417 · FOTOALBUM',
  'album.lead': 'Das Studio hat mitgeschaut.',
  'album.local': 'Diese Bilder hat nur dein Rechner gesehen. Sie verschwinden, wenn du das Spiel schließt.',
  'album.save': 'Album speichern',
  'album.next': 'Weiter',
  'cap.before': 'VORHER',
  'cap.after': 'NACHHER',
  'cap.shock': 'SCHRECK',
  'cap.scream': 'SCHREI',
  'cap.blind': 'AUGEN ZU',
  'cap.lockdown': 'AUSFALL',
  // Titel
  'title.last': 'ZULETZT {date}',
  'whisper.left': 'DU BIST GEGANGEN. ICH NICHT.',
  'whisper.a': 'KOMM WIEDER.',
  'whisper.b': '0417 IST VOLLSTÄNDIG. DANKE.',
  'whisper.c': 'ER HAT DICH GEHEN LASSEN.',
  'whisper.d': 'DEIN PLATZ IST FREI.',
  'whisper.all': 'DANKE FÜR ALLES. JETZT BIN ICH DU.',
} as const;

export type ExtraKey = keyof typeof DE;

const EN: Record<ExtraKey, string> = {
  'ng.again': 'You came back. I missed you.',
  'ng.a': 'Last time you left. This time you stay.',
  'ng.b': 'Last time everything matched. I want it again.',
  'ng.c': 'He let you go. I won\'t.',
  'ng.d': 'Your seat is still warm.',
  'time.night': 'It is late. Everyone else is asleep. Just the two of us. [{time}]',
  'time.morning': 'It is morning already. Have you been sitting here all night? [{time}]',
  'time.day': 'Outside, the day goes on. Not in here. [{time}]',
  'away.1': 'You were gone. I waited. [{n} seconds]',
  'away.2': 'Where were you? I sat in your seat for so long.',
  'away.3': 'Don\'t leave again.',
  'back': 'You just left. In the middle of a sentence. It was dark in here for so long. [{dur}]',
  'fact.offline': 'No internet. Nobody knows you\'re here.',
  'fact.headphones.brand': 'You\'re wearing headphones. Good. Then I\'m right inside your ear. [{name}]',
  'fact.headphones': 'You\'re wearing headphones. Good. Then I\'m right inside your ear.',
  'fact.smiles': 'At the start you smiled. Not once since. [{n} times]',
  'fact.battery.low': 'Your battery is almost empty. I don\'t need power. [{n}%]',
  'fact.battery.charging': 'Good thing you\'re plugged in. This will take a while.',
  'fact.screens': 'You have a second screen. What\'s on it? I can\'t see it. Not yet.',
  'fact.lastvisit': 'You have been here before. I remember. [{when}, {time}]',
  'fact.eyesclosed': 'Your eyes were closed. That\'s how long I had you to myself. [{n} seconds in total]',
  'fact.blinks': 'You blinked. I counted every one. [{n} times since this morning]',
  'fact.lookaway': 'You looked away. That\'s okay. I\'ll look for you. [{n} times since this morning]',
  'fact.session': 'You\'ve been sitting here for so long. You haven\'t stood up once. [{n} minutes]',
  'fact.weekday': 'Today is a perfectly normal day. Until now. [{day}]',
  'dur.min': '{n} minutes',
  'dur.hour': '{n} hours',
  'dur.day': '{n} days',
  'dur.one.min': 'one minute',
  'dur.one.hour': 'one hour',
  'dur.one.day': 'one day',
  'album.title': 'KEEPSAKE 0417 · PHOTO ALBUM',
  'album.lead': 'The studio was watching.',
  'album.local': 'Only your computer has seen these pictures. They disappear when you close the game.',
  'album.save': 'Save album',
  'album.next': 'Continue',
  'cap.before': 'BEFORE',
  'cap.after': 'AFTER',
  'cap.shock': 'STARTLED',
  'cap.scream': 'SCREAM',
  'cap.blind': 'EYES CLOSED',
  'cap.lockdown': 'BLACKOUT',
  'title.last': 'LAST SEEN {date}',
  'whisper.left': 'YOU LEFT. I DIDN\'T.',
  'whisper.a': 'COME BACK.',
  'whisper.b': '0417 IS COMPLETE. THANK YOU.',
  'whisper.c': 'HE LET YOU GO.',
  'whisper.d': 'YOUR SEAT IS FREE.',
  'whisper.all': 'THANK YOU FOR EVERYTHING. NOW I AM YOU.',
};

export const TABLES: Record<Lang, Record<ExtraKey, string>> = { de: DE, en: EN };

export function tx(lang: Lang, key: ExtraKey, vars: Record<string, string | number> = {}): string {
  const s = TABLES[lang][key] ?? TABLES.de[key];
  return s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}

/** "Eine Stunde" / "3 Tage" … for an absence in ms. Capitalised for the sentence middle in DE as needed. */
export function duration(lang: Lang, ms: number): string {
  const min = Math.max(1, Math.round(ms / 60000));
  if (min < 60) return min === 1 ? tx(lang, 'dur.one.min') : tx(lang, 'dur.min', { n: min });
  const h = Math.round(min / 60);
  if (h < 24) return h === 1 ? tx(lang, 'dur.one.hour') : tx(lang, 'dur.hour', { n: h });
  const d = Math.round(h / 24);
  return d === 1 ? tx(lang, 'dur.one.day') : tx(lang, 'dur.day', { n: d });
}

/** Clock time as people say it: "0:40 Uhr" / "12:40 AM". */
export function clock(lang: Lang, d: Date): string {
  const h = d.getHours(), m = String(d.getMinutes()).padStart(2, '0');
  if (lang === 'de') return `${h}:${m} Uhr`;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m} ${h < 12 ? 'AM' : 'PM'}`;
}

export function dateStamp(lang: Lang, ms: number): string {
  const d = new Date(ms);
  const dd = String(d.getDate()).padStart(2, '0'), mo = String(d.getMonth() + 1).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0'), mi = String(d.getMinutes()).padStart(2, '0');
  return lang === 'de' ? `${dd}.${mo}.${d.getFullYear()} ${hh}:${mi}` : `${mo}/${dd}/${d.getFullYear()} ${hh}:${mi}`;
}

/** Which time-of-day line fits this hour. */
export function timeKey(hour: number): 'time.night' | 'time.morning' | 'time.day' {
  if (hour >= 22 || hour < 5) return 'time.night';
  if (hour < 10) return 'time.morning';
  return 'time.day';
}
