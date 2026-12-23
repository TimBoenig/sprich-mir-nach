/**
 * Texte der Easter Eggs und Minispiele (src/eggs), Deutsch und Englisch.
 * Eigene Tabelle wie src/extras/lines.ts, damit das Story-Skript und src/i18n/en.ts unberührt bleiben.
 * tests/eggs.test.ts prüft, dass jede Zeile beide Sprachen mit denselben Platzhaltern hat.
 */
import { codeLabel } from '@core/input';
import { getLang } from '../i18n/lang';

const DE = {
  // Bedienung
  'prompt.pong': 'Telespiel spielen',
  'prompt.photo': 'Fotoautomat (4 Bilder)',
  'prompt.gum': 'Kaugummi ziehen (10 Pf)',
  'prompt.radio': 'Sender wechseln',
  'prompt.portrait': 'Porträt ansehen',
  'prompt.sonni': 'Sonni aufheben',
  'speaker.radio': 'Radio',
  'speaker.sonni': 'Sonni',
  'speaker.tv': 'Telespiel',
  'speaker.unknown': '???',

  // Telespiel
  'pong.title': 'TELESPIEL',
  'pong.vs': 'DU  gegen  {who}',
  'pong.juna': 'JUNA',
  'pong.echo': '0417',
  'pong.ctrl.mouse': 'Steuerung: Maus oder W/S',
  'pong.ctrl.head': 'Steuerung: Kopf heben und senken (Webcam)',
  'pong.ctrl.voice': 'Steuerung: summen, hoch = oben, tief = unten',
  'pong.keys': '[1] Maus   [2] Kopf   [3] Stimme   [E] aufhören',
  'pong.start': 'Leertaste: Anstoß',
  'pong.win': 'GEWONNEN! Juna will Revanche.',
  'pong.lose': 'Juna gewinnt. Sie lacht.',
  'pong.echo.end': 'DANKE FÜRS SPIELEN. JETZT HABE ICH AUCH DEINE HÄNDE.',
  'pong.nocam': 'Keine Kamera. Maus oder W/S.',
  'pong.after.win': 'Du hast gegen Juna gewonnen. Das hat noch keiner geschafft. Fast keiner.',
  'pong.after.lose': 'Juna gewinnt immer. Sie hatte sehr viel Zeit zum Üben.',

  // Fotoautomat
  'photo.title': 'FOTOAUTOMAT',
  'photo.ready': 'Bitte recht freundlich!',
  'photo.n': 'Bild {n} von 4',
  'photo.done': 'Bitte warten, Ihre Bilder werden entwickelt …',
  'photo.cap': 'STUDIO MORGENROT · {date}',
  'photo.close': '[E] Streifen einstecken',
  'photo.nocam': 'KEIN BILD',
  'photo.after': 'Auf dem vierten Bild steht jemand hinter dir.',
  'photo.after2': 'Auf dem vierten Bild bist du nicht allein. Schon wieder.',

  // Kaugummiautomat
  'gum.1': 'Eine rote Kugel. Schmeckt nach Erdbeere.',
  'gum.2': 'Eine gelbe Kugel. Schmeckt nach Sonne, sagt das Etikett.',
  'gum.3': 'Eine grüne Kugel. Schmeckt nach gar nichts.',
  'gum.4': 'Ein kleiner Ring aus Plastik. Darauf steht 0417.',
  'gum.5': 'Eine weiße Kugel. Moment. Das ist ein Milchzahn.',
  'gum.6': 'Nichts kommt heraus. Drinnen klopft etwas zurück.',
  'gum.eye': 'Eine Kugel, blau, warm. Sie dreht sich in deiner Hand und sieht dich an.',
  'gum.empty': 'Der Automat ist leer. Nur ganz unten liegt noch etwas und blinzelt.',

  // Radio (Akt 1)
  'radio.1': '… und nun das Wetter: Morgen früh Sonne. Den ganzen Tag. Morgen früh Sonne. Den ganzen Tag. Morgen früh …',
  'radio.2': 'Verkehrsfunk: Auf der Landstraße zum Studio Morgenrot kommt Ihnen niemand entgegen. Niemand fährt zurück.',
  'radio.3': 'Null. Vier. Eins. Sieben. Null. Vier. Eins. Sieben. Null. Vier …',
  'radio.4': '♪ Mor – gen – rot ♪ „Guten Morgen mit Juna“, heute als Wiederholung. Wie jeden Tag.',
  'radio.5': 'Ein Hörerwunsch aus Kabine 2: Margit wünscht sich, dass endlich jemand nach ihr sucht.',
  'radio.6': 'Und ein Gruß geht raus an {name} im Wartezimmer. Bleib genau da sitzen. Wir sehen dich.',
  'radio.6.noname': 'Und ein Gruß geht raus an die Nummer 0417 im Wartezimmer. Bleib genau da sitzen. Wir sehen dich.',
  'radio.static': '[Rauschen]',
  'radio.late': '[Rauschen. Darunter, ganz leise: „Sprich mir nach.“]',

  // Porträts „Unsere Stimmen“
  'p.0408': 'Nr. 0408 · Herr Albrecht, Busfahrer. „Bitte zurücktreten.“ Sagt er bis heute, an jeder Haltestelle.',
  'p.0409': 'Nr. 0409 · Frau Kessler, Lehrerin. Sie spricht jetzt die Pausenansage. Auch sonntags.',
  'p.0410': 'Nr. 0410 · Tobias, 9 Jahre. Lieblingswort: „Nochmal!“',
  'p.0411': 'Nr. 0411 · Herr und Frau Brandt. Wollten zusammen aufgenommen werden. Klingen jetzt gleich.',
  'p.0412': 'Nr. 0412 · Pfarrer Wendt. Sein Segen läuft auf Band 3, Spur 2, in Schleife.',
  'p.0413': 'Nr. 0413 · Ingrid Hollerbach, Sängerin. Hat das Morgenlied als Erste nachgesungen.',
  'p.0414': 'Nr. 0414 · Name unbekannt. Das Lächeln wurde nachträglich eingesetzt.',
  'p.0415': 'Nr. 0415 · Der Hausmeister. Hat den Schlüssel zum Archiv nie zurückgegeben.',
  'p.0416': 'Nr. 0416 · Margit Sander. Aufgenommen gestern. Vermerk: noch nicht vollständig.',
  'p.0417': 'Nr. 0417 · Dieser Rahmen ist für Sie reserviert. Bitte lächeln.',
  'p.dark': 'Nr. {nr} · Kein Gesicht mehr. Nur noch die Stimme.',
  'p.dark.0417': 'Nr. 0417 · Das bist du. Du schläfst so friedlich.',
  'p.all': 'Du kennst jetzt alle Stimmen an der Wand. Und sie kennen dich.',

  // Sonni (Aufziehfigur aus „Guten Morgen mit Juna“)
  'sonni.1': 'Guten Morgen! Ich bin Sonni!',
  'sonni.2': 'Sonni hat dich lieb! Sonni hat dich lieb!',
  'sonni.3': 'Wo ist Juna? Juna ist im Radio!',
  'sonni.4': 'Sprich mir nach: Gu-ten Mor-gen!',
  'sonni.5': 'Sonni kann nicht schlafen. Hier schläft keiner.',
  'sonni.6': 'Juna ist ganz leise geworden. Hörst du sie?',
  'sonni.7': 'Jetzt sind wir alle da. Jetzt kann die Sendung anfangen!',
  'sonni.count': 'Sonni-Figur {n} von {max} gefunden',
  'sonni.all': 'Alle sieben Sonnis gefunden. Irgendwo im Haus summt jemand mit.',

  // Tippen auf der Tastatur
  'code.0417': 'Ja? Hier bin ich.',
  'code.juna': '[jemand summt drei Töne, ganz nah]',
  'code.sonni': 'Sonni hat dich lieb!',
  'code.help': 'Hier hört dich keiner. Nur ich.',
  'code.morgenrot': 'Guten Morgen, Studio Morgenrot!',
  'code.schuppe': 'Herr Schuppe blinzelt nie. Auch nicht, wenn du seinen Namen tippst.',
  'code.hallo': 'Hallo zurück.',

  // Winken in die Webcam
  'wave.1': 'Ich seh dich winken! Hallo!',
  'wave.late': 'Nicht winken. Sonst winken sie zurück.',

  // Stille Verstecke (secrets.ts)
  'secret.today': '0417, heute',
  'secret.tb': 'T. B. war hier',
  'secret.glow.court': 'Ich seh dich\nauch so.',
  'secret.glow.stairs': 'Zwölf Stufen.\nZähl nach.',
} as const;

export type EggKey = keyof typeof DE;

const EN: Record<EggKey, string> = {
  'prompt.pong': 'Play the TV game',
  'prompt.photo': 'Photo booth (4 pictures)',
  'prompt.gum': 'Get a gumball (10 pf)',
  'prompt.radio': 'Change station',
  'prompt.portrait': 'Look at the portrait',
  'prompt.sonni': 'Pick up Sonni',
  'speaker.radio': 'Radio',
  'speaker.sonni': 'Sonni',
  'speaker.tv': 'TV game',
  'speaker.unknown': '???',

  'pong.title': 'TV GAME',
  'pong.vs': 'YOU  vs  {who}',
  'pong.juna': 'JUNA',
  'pong.echo': '0417',
  'pong.ctrl.mouse': 'Controls: mouse or W/S',
  'pong.ctrl.head': 'Controls: raise and lower your head (webcam)',
  'pong.ctrl.voice': 'Controls: hum, high = up, low = down',
  'pong.keys': '[1] Mouse   [2] Head   [3] Voice   [E] stop',
  'pong.start': 'Space: serve',
  'pong.win': 'YOU WIN! Juna wants a rematch.',
  'pong.lose': 'Juna wins. She laughs.',
  'pong.echo.end': 'THANK YOU FOR PLAYING. NOW I HAVE YOUR HANDS TOO.',
  'pong.nocam': 'No camera. Mouse or W/S.',
  'pong.after.win': 'You beat Juna. Nobody has ever done that. Almost nobody.',
  'pong.after.lose': 'Juna always wins. She has had a lot of time to practice.',

  'photo.title': 'PHOTO BOOTH',
  'photo.ready': 'Say cheese!',
  'photo.n': 'Picture {n} of 4',
  'photo.done': 'Please wait, your pictures are being developed …',
  'photo.cap': 'STUDIO MORGENROT · {date}',
  'photo.close': '[E] Pocket the strip',
  'photo.nocam': 'NO SIGNAL',
  'photo.after': 'In the fourth picture someone is standing behind you.',
  'photo.after2': 'In the fourth picture you are not alone. Again.',

  'gum.1': 'A red one. Tastes of strawberry.',
  'gum.2': 'A yellow one. Tastes of sunshine, says the label.',
  'gum.3': 'A green one. Tastes of nothing at all.',
  'gum.4': 'A little plastic ring. It says 0417.',
  'gum.5': 'A white one. Wait. That is a milk tooth.',
  'gum.6': 'Nothing comes out. Something inside knocks back.',
  'gum.eye': 'A ball, blue, warm. It turns in your hand and looks at you.',
  'gum.empty': 'The machine is empty. There is just one thing left at the very bottom, and it is blinking.',

  'radio.1': '… and now the weather: sunshine tomorrow morning. All day long. Sunshine tomorrow morning. All day long. Sunshine tomorrow …',
  'radio.2': 'Traffic news: on the country road to Studio Morgenrot nobody is coming the other way. Nobody drives back.',
  'radio.3': 'Zero. Four. One. Seven. Zero. Four. One. Seven. Zero. Four …',
  'radio.4': '♪ Mor – gen – rot ♪ "Good Morning with Juna", a repeat today. Like every day.',
  'radio.5': 'A listener\'s request from booth 2: Margit wishes someone would finally come looking for her.',
  'radio.6': 'And a big hello to {name} in the waiting room. Stay right where you are. We can see you.',
  'radio.6.noname': 'And a big hello to number 0417 in the waiting room. Stay right where you are. We can see you.',
  'radio.static': '[static]',
  'radio.late': '[static. Underneath, very quietly: "Repeat after me."]',

  'p.0408': 'No. 0408 · Mr. Albrecht, bus driver. "Please stand back." He still says it, at every stop.',
  'p.0409': 'No. 0409 · Mrs. Kessler, teacher. She does the school bell announcement now. Sundays too.',
  'p.0410': 'No. 0410 · Tobias, age 9. Favorite word: "Again!"',
  'p.0411': 'No. 0411 · Mr. and Mrs. Brandt. Wanted to be recorded together. Now they sound the same.',
  'p.0412': 'No. 0412 · Father Wendt. His blessing plays on tape 3, track 2, on a loop.',
  'p.0413': 'No. 0413 · Ingrid Hollerbach, singer. The first one to sing the Morning Song back.',
  'p.0414': 'No. 0414 · Name unknown. The smile was added afterwards.',
  'p.0415': 'No. 0415 · The caretaker. Never gave back the key to the archive.',
  'p.0416': 'No. 0416 · Margit Sander. Recorded yesterday. Note: not yet complete.',
  'p.0417': 'No. 0417 · This frame is reserved for you. Please smile.',
  'p.dark': 'No. {nr} · No face anymore. Only the voice.',
  'p.dark.0417': 'No. 0417 · That is you. You sleep so peacefully.',
  'p.all': 'Now you know every voice on the wall. And they know you.',

  'sonni.1': 'Good morning! I\'m Sonni!',
  'sonni.2': 'Sonni loves you! Sonni loves you!',
  'sonni.3': 'Where is Juna? Juna is on the radio!',
  'sonni.4': 'Repeat after me: Good mor-ning!',
  'sonni.5': 'Sonni can\'t sleep. Nobody sleeps here.',
  'sonni.6': 'Juna has gone very quiet. Can you hear her?',
  'sonni.7': 'Now we\'re all here. Now the show can begin!',
  'sonni.count': 'Found Sonni figure {n} of {max}',
  'sonni.all': 'All seven Sonnis found. Somewhere in the house someone hums along.',

  'code.0417': 'Yes? I\'m here.',
  'code.juna': '[someone hums three notes, very close]',
  'code.sonni': 'Sonni loves you!',
  'code.help': 'Nobody can hear you here. Only me.',
  'code.morgenrot': 'Good morning, Studio Morgenrot!',
  'code.schuppe': 'Mr. Scales never blinks. Not even when you type his name.',
  'code.hallo': 'Hello back.',

  'wave.1': 'I can see you waving! Hello!',
  'wave.late': 'Don\'t wave. Or they will wave back.',

  'secret.today': '0417, today',
  'secret.tb': 'T. B. was here',
  'secret.glow.court': 'I can see you\nwithout it.',
  'secret.glow.stairs': 'Twelve steps.\nCount again.',
};

export const EGG_LINES = { de: DE as Record<EggKey, string>, en: EN };

/** Text in der Spielsprache, {platzhalter} ersetzt. */
export function et(key: EggKey, vars?: Record<string, string | number>, lang = getLang()): string {
  let s = (lang === 'en' ? EN : DE)[key] ?? DE[key];
  // Mit Gamepad (body.pad, gesetzt vom Kern) heißen die Knöpfe anders; core/gamepad.ts übersetzt sie in diese Tasten.
  if ((key.startsWith('pong.') || key === 'photo.close') && typeof document !== 'undefined' && document.body.classList.contains('pad')) {
    const b = (i: number): string => codeLabel(`Pad${i}`);
    s = s.replace('[1]', `[${b(2)}]`).replace('[2]', `[${b(3)}]`).replace('[3]', `[${b(7)}]`).replace('[E]', `[${b(1)}]`)
      .replace(/^(Leertaste|Space):/, `${b(0)}:`).replace(/\b(Maus|mouse|Mouse)( oder W\/S| or W\/S)?/g, 'Stick');
  }
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s;
}
