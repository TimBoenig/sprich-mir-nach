/**
 * Texte der Entscheidungen und des zweiten Durchgangs, Deutsch und Englisch. Eigene Tabelle wie bei src/extras:
 * Nichts davon wird gesprochen, das Story-Skript bleibt unberührt.
 */
import type { Lang } from '../i18n/lang';

export type { Lang };
export type Text = { de: string; en: string };
const t = (de: string, en: string): Text => ({ de, en });

// ------------------------------------------------------------------ Oberfläche
export const UI = {
  title: t('Entscheidungen', 'Choices'),
  lead: t('Was du tust, hat Folgen. Hier steht, was du schon ausprobiert hast und was noch keiner gesehen hat.', 'What you do has consequences. Here is what you have already tried, and what nobody has seen yet.'),
  count: t('{a} von {b} Möglichkeiten gesehen', '{a} of {b} possibilities seen'),
  endings: t('Enden: {a} von 4', 'Endings: {a} of 4'),
  last: t('zuletzt', 'last time'),
  unseen: t('Noch nicht gesehen', 'Not seen yet'),
  locked: t('Diese Stelle hast du noch nicht erreicht.', 'You have not reached this point yet.'),
  rewind: t('Hierhin zurückspulen', 'Rewind to here'),
  sure: t('Sicher? Alles danach wird überspielt.', 'Sure? Everything after it gets taped over.'),
  back: t('Zurück', 'Back'),
  on: t('Weiter', 'Continue'),
  after: t('Im Hauptmenü unter „Entscheidungen“ kannst du an jede dieser Stellen zurückspulen, ohne von vorn anzufangen.', 'In the main menu, under "Choices", you can rewind to any of these points without starting over.'),
  after2: t('Und wenn du ganz von vorn anfängst, bist du nicht mehr allein: Das Haus hat diesen Durchgang aufgenommen.', 'And if you start from the beginning, you will not be alone: the house has recorded this playthrough.'),
  now: t('Dieser Durchgang', 'This playthrough'),
  noted: t('Das merkt sich das Haus.', 'The house will remember that.'),
  spool: t('◀◀ RÜCKLAUF', '◀◀ REWIND'),
  read: t('Zettel lesen', 'Read the note'),
  noteTitle: t('Zettel in deiner Handschrift, {n} von {m}', 'Note in your handwriting, {n} of {m}'),
  first: t('Das eben warst du. Beim letzten Mal.', 'That was you just now. Last time.'),
  beside: t('Deine erste Aufnahme stellt sich neben dich. Dein Andenken verliert 10 %.', 'Your first recording steps up beside you. Your Keepsake loses 10%.'),
  duoTitle: t('Zu zweit', 'The two of you'),
  duo: t('Draußen geht jemand neben dir. Derselbe Schritt, dieselbe Jacke.\nAn der Ecke bleibt die Aufnahme stehen. Weiter ist sie nie gekommen.\nDu gehst die nächsten Meter allein. Die kennt noch keiner.', 'Outside, someone is walking next to you. The same step, the same jacket.\nAt the corner the recording stops. It never got any further.\nYou walk the next few metres alone. Nobody has heard those yet.'),
} satisfies Record<string, Text>;

// ------------------------------------------------------------------ Entscheidungen
export interface Moeglichkeit {
  id: string;
  /** Was der Spieler getan hat, und was daraus wird. Erst sichtbar, wenn er es selbst getan hat. */
  tat: Text; folge: Text;
  /** Andeutung, solange er es nicht getan hat. */
  wink: Text;
}
const m = (id: string, tat: Text, folge: Text, wink: Text): Moeglichkeit => ({ id, tat, folge, wink });

export const WEICHEN_TEXTE = {
  siebter: { titel: t('Der siebte Satz', 'The seventh sentence'), wege: [
    m('gesagt', t('Du hast ihn nachgesprochen.', 'You repeated it.'), t('Das Haus hat alle sieben Sätze und benutzt sie bis zum Schluss.', 'The house has all seven sentences and uses them to the very end.'), t('Sprich mir nach.', 'Repeat after me.')),
    m('geschwiegen', t('Du hast geschwiegen.', 'You stayed silent.'), t('Im Wartezimmer bleibt dein Film genau dort hängen. Dein Andenken verliert 6 %.', 'In the waiting room your film gets stuck right there. Your Keepsake loses 6%.'), t('Man muss nicht alles nachsprechen.', 'You do not have to repeat everything.')),
  ] },
  bild: { titel: t('Ein Bild bleibt', 'One picture stays'), wege: [
    m('juna', t('Du hast Junas Bild behalten.', 'You kept Juna\'s picture.'), t('Beim letzten Lied hält sie dir einmal die Augen zu.', 'During the last song she covers your eyes, once.'), t('Eine von den dreien hat vergessen, wie sie aussieht.', 'One of the three has forgotten what she looks like.')),
    m('margit', t('Du hast Margits Bild behalten.', 'You kept Margit\'s picture.'), t('Wenn sie an der Tür aufwacht, weiß sie noch, wie sie gucken muss.', 'When she wakes up at the door, she still knows how to look.'), t('Nummer 416 hatte auch einmal ein Gesicht.', 'Number 416 used to have a face, too.')),
    m('du', t('Du hast dein eigenes Bild behalten.', 'You kept your own picture.'), t('Was du behältst, hat das Haus nicht. Dein Andenken verliert 8 %.', 'What you keep, the house does not have. Your Keepsake loses 8%.'), t('Du könntest auch einmal an dich denken.', 'You could also think of yourself for once.')),
  ] },
  telefon: { titel: t('Das Telefon am Empfang', 'The phone at reception'), wege: [
    m('ab', t('Du hast abgenommen.', 'You picked up.'), t('Am anderen Ende warst du. Drei Sätze von heute Morgen.', 'You were on the other end. Three sentences from this morning.'), t('Es klingelt. Wer ruft hier nachts an?', 'It is ringing. Who calls here at night?')),
    m('klingeln', t('Du hast es klingeln lassen.', 'You let it ring.'), t('Falsch verbunden. Es hat aufgegeben.', 'Wrong number. It gave up.'), t('Es gibt auf, wenn man lange genug nichts tut.', 'It gives up if you do nothing for long enough.')),
  ] },
  leitung: { titel: t('Die Leitung nach draußen', 'The line to the outside'), wege: [
    m('beide', t('Du hast beide echten Anrufer erkannt.', 'You recognised both real callers.'), t('An der Tür steht Margits Schwester, und draußen wartet ein Taxi.', 'Margit\'s sister is at the door, and a taxi waits outside.'), t('Zwei von ihnen sind echt. Ein Mensch sagt nie zweimal dasselbe.', 'Two of them are real. A person never says the same thing twice.')),
    m('helga', t('Du hast nur Helga in der Leitung gehalten.', 'You only kept Helga on the line.'), t('Margits Schwester ist gekommen. Das Taxi ist weitergefahren.', 'Margit\'s sister came. The taxi has driven on.'), t('Eine Schwester fragt nach. Ein Taxifahrer auch.', 'A sister is asking. So is a taxi driver.')),
    m('taxi', t('Du hast nur das Taxi in der Leitung gehalten.', 'You only kept the taxi on the line.'), t('Draußen wartet jemand auf dich. Auf Margit wartet niemand.', 'Someone is waiting for you outside. No one is waiting for Margit.'), t('Jemand winkt am Fenster. Einer hat es gesehen.', 'Someone is waving at the window. One man saw it.')),
    m('keiner', t('Du hast bei beiden aufgelegt.', 'You hung up on both of them.'), t('Draußen weiß niemand, dass du hier bist.', 'Nobody outside knows you are here.'), t('Man kann auch jeden für ein Band halten.', 'You can also take everyone for a tape.')),
  ] },
  wort: { titel: t('Ein Wort', 'One word'), wege: [
    m('gesagt', t('Du hast das Wort immer wieder gesagt.', 'You said the word again and again.'), t('Das Haus schneidet daraus eine Stimme, die nur fast deine ist.', 'The house cuts it into a voice that is only almost yours.'), t('Sag es, bis es nicht mehr nach dir klingt.', 'Say it until it no longer sounds like you.')),
    m('geschwiegen', t('Du hast im Schneideraum geschwiegen.', 'You stayed silent in the cutting room.'), t('Es musste einen alten Satz von dir zerschneiden.', 'It had to cut up an old sentence of yours.'), t('Was tut ein Schneideraum, dem man nichts gibt?', 'What does a cutting room do if you give it nothing?')),
  ] },
  gruppe: { titel: t('Das Gruppenbild', 'The group picture'), wege: [
    m('strich', t('Du hast den Kopf geschüttelt, bis das Bild verwischt war.', 'You shook your head until the picture blurred.'), t('Auf dem Abzug bist du nur ein Strich. Dein Andenken verliert 4 %.', 'On the print you are nothing but a streak. Your Keepsake loses 4%.'), t('Wer sich bewegt, ist auf dem Foto nicht zu erkennen.', 'If you move, no one can recognise you in the photo.')),
    m('scharf', t('Du hast stillgehalten.', 'You held still.'), t('Du bist gut getroffen. Du passt dazu.', 'It is a good likeness. You fit right in.'), t('Bitte alle einmal stillhalten.', 'Everybody hold still, please.')),
  ] },
  plan: { titel: t('„Glaubst du mir noch?“', '"Do you still believe me?"'), wege: [
    m('nod', t('Du hast genickt.', 'You nodded.'), t('„Gast nickt. Wie alle.“ Juna hat es nicht vergessen.', '"Guest nods. Like everyone." Juna has not forgotten.'), t('Das tun alle.', 'Everyone does.')),
    m('shake', t('Du hast den Kopf geschüttelt.', 'You shook your head.'), t('„Gast schüttelt den Kopf. Wie die meisten.“', '"Guest shakes their head. Like most."'), t('Das tun die meisten.', 'Most people do.')),
    m('none', t('Du hast nicht geantwortet.', 'You did not answer.'), t('Das stand nicht im Plan. Dein Andenken verliert 4 %.', 'It was not in the plan. Your Keepsake loses 4%.'), t('Eine Antwort steht nicht auf dem Blatt.', 'One answer is not on the sheet.')),
  ] },
  regler: { titel: t('Der Regler', 'The fader'), wege: [
    m('erkannt', t('Du hast deine echte Stimme wiedererkannt.', 'You recognised your real voice.'), t('Noch bist du es. Dein Andenken verliert 4 %.', 'Still you, for now. Your Keepsake loses 4%.'), t('Heute Morgen hattest du keine Angst.', 'This morning you were not afraid.')),
    m('fremd', t('Du hast dich für ängstlicher gehalten, als du warst.', 'You took yourself for more afraid than you were.'), t('Ab da spricht das Haus mit der anderen Stimme.', 'From then on the house speaks with the other voice.'), t('Man kann sich an die falsche Stimme gewöhnen.', 'You can get used to the wrong voice.')),
  ] },
  feuer: { titel: t('Drei Spulen, ein Feuer', 'Three reels, one fire'), wege: [
    m('NAME', t('Du hast deinen Namen verbrannt.', 'You burned your name.'), t('An der Tür weiß dein Andenken nicht mehr, wie es heißt.', 'At the door your Keepsake no longer knows what it is called.'), t('Was, wenn es nicht mehr weiß, wer es ist?', 'What if it no longer knows who it is?')),
    m('LACHEN', t('Du hast dein Lachen verbrannt.', 'You burned your laugh.'), t('An der Tür warten alle, dass es lacht, und es kommt nichts.', 'At the door everyone waits for it to laugh, and nothing comes.'), t('Was, wenn es nicht mehr lachen kann?', 'What if it can no longer laugh?')),
    m('FOTO_SCHLAF', t('Du hast dein Schlafbild verbrannt.', 'You burned your sleep picture.'), t('An der Tür ist es müde und weiß nicht, wie man schläft.', 'At the door it is tired and does not know how to sleep.'), t('Was, wenn es nie mehr schlafen kann?', 'What if it can never sleep again?')),
  ] },
  bett: { titel: t('„Würdest du mich lassen?“', '"Would you let me?"'), wege: [
    m('nod', t('Du hast genickt.', 'You nodded.'), t('Es hat sich das gemerkt und hält es dir an der Tür vor.', 'It remembered, and brings it up at the door.'), t('Nur einer von euch kann gehen. Sei höflich.', 'Only one of you can go. Be polite.')),
    m('shake', t('Du hast den Kopf geschüttelt.', 'You shook your head.'), t('An der Tür schüttelt es ihn auch.', 'At the door it shakes its head as well.'), t('Nur einer von euch kann gehen. Sei ehrlich.', 'Only one of you can go. Be honest.')),
    m('none', t('Du hast nicht geantwortet.', 'You did not answer.'), t('Dazu fällt ihm an der Tür nichts ein.', 'At the door it has nothing to say about it.'), t('Man kann im Schlafsaal auch einfach still sein.', 'In a dormitory you can also just be quiet.')),
  ] },
  zuhause: { titel: t('Der Anruf zu Hause', 'The call home'), wege: [
    m('gewarnt', t('Du hast dazwischengerufen.', 'You shouted into the call.'), t('Zu Hause liegt jetzt die Kette vor der Tür.', 'At home, the chain is on the door now.'), t('Die Leitung hört auch dich, in den Pausen.', 'The line can hear you too, in the gaps.')),
    m('still', t('Du hast es reden lassen.', 'You let it talk.'), t('Zu Hause brennt Licht. Man erwartet jemanden, der klingt wie du.', 'The light is on at home. They are expecting someone who sounds like you.'), t('Hör zu, wie gut es dich kann.', 'Listen to how well it does you.')),
  ] },
  abschied: { titel: t('Junas fehlendes Wort', 'Juna\'s missing word'), wege: [
    m('gesagt', t('Du hast dich für sie verabschiedet.', 'You said goodbye for her.'), t('Sie konnte ihr letztes Lied singen.', 'She was able to sing her last song.'), t('In viertausend Stunden Band fehlt ein Wort. Hör alle fünf Diktatbänder, oder Band 5 und lies ihr Tagebuch.', 'In four thousand hours of tape one word is missing. Hear all five dictation tapes, or tape 5 and read her diary.')),
    m('offen', t('Ihr Wort fehlt weiter.', 'Her word is still missing.'), t('Es bleibt bei „Bis gleich“.', 'It stays at "See you in a bit".'), t('Man kann auch gehen, ohne etwas zu sagen.', 'You can also leave without saying anything.')),
  ] },
  hall: { titel: t('Der Schalter im Hallraum', 'The switch in the echo chamber'), wege: [
    m('aus', t('Du hast das Band angehalten.', 'You stopped the tape.'), t('Zum ersten Mal seit 1979 ist es dort still. Juna fehlt seitdem ein Satz.', 'It is quiet there for the first time since 1979. Juna has been missing a sentence ever since.'), t('Ein Schalter, und das Haus wird schwächer.', 'One switch, and the house grows weaker.')),
    m('an', t('Du hast das Band laufen lassen.', 'You left the tape running.'), t('Unter dem Haus sagt noch immer jemand: Bis gleich, Papa.', 'Under the house someone still says: See you in a bit, Dad.'), t('Juna bittet dich um nichts. Das ist auch eine Bitte.', 'Juna asks you for nothing. That is a request as well.')),
  ] },
  brief: { titel: t('Der Brief im Drucker', 'The letter in the printer'), wege: [
    m('genommen', t('Du hast die Einladung 0418 mitgenommen.', 'You took invitation 0418 with you.'), t('Sie ist nie angekommen.', 'It never arrived.'), t('Während die Tür aufgeht, druckt das Haus noch etwas.', 'While the door opens, the house is printing one more thing.')),
    m('liegen', t('Du hast den Brief liegen lassen.', 'You left the letter there.'), t('Am nächsten Morgen fällt er bei jemandem durch den Schlitz, den du gut kennst.', 'The next morning it drops through the door of someone you know well.'), t('Die Tür ist offen. Wer dreht sich da noch um?', 'The door is open. Who would turn around now?')),
  ] },
} satisfies Record<string, { titel: Text; wege: Moeglichkeit[] }>;

export type WeichenId = keyof typeof WEICHEN_TEXTE;

// ------------------------------------------------------------------ Zettel der ersten Aufnahme
/** Je Zettel ein Text für jede letzte Entscheidung (`<id der Möglichkeit>`), `sonst` gilt ohne Aufzeichnung. */
export const ZETTEL_TEXTE = {
  n1: {
    gesagt: t('Du wirst gleich sieben Sätze sagen sollen.\nIch habe alle sieben gesagt. Den letzten höre ich bis heute.\n\nSag den letzten nicht.', 'You are about to be asked to say seven sentences.\nI said all seven. I can still hear the last one.\n\nDo not say the last one.'),
    geschwiegen: t('Du wirst gleich sieben Sätze sagen sollen.\nIch habe beim letzten geschwiegen. Es war das erste Mal, dass hier jemand gestutzt hat.\n\nIch wüsste gern, was passiert, wenn man ihn sagt. Nein. Lieber nicht.', 'You are about to be asked to say seven sentences.\nI stayed silent on the last one. It was the first time anything here hesitated.\n\nI would like to know what happens if you say it. No. Better not.'),
    sonst: t('Du warst schon einmal hier. Ich bin, was davon übrig ist.\n\nSieben Sätze wollen sie. Sechs reichen.', 'You have been here before. I am what is left of it.\n\nThey want seven sentences. Six will do.'),
  },
  n2: {
    juna: t('Hinter der Tür mit den vier Zahlen hängen drei Bilder. Eins darfst du behalten.\nIch habe Juna genommen. Sie hat sich bedankt, und Margit ist schwarz geworden.\n\nEs gibt keins, das richtig ist. Aber es gibt drei.', 'Behind the door with the four numbers hang three pictures. You may keep one.\nI took Juna. She thanked me, and Margit turned black.\n\nNone of them is right. But there are three.'),
    margit: t('Hinter der Tür mit den vier Zahlen hängen drei Bilder. Eins darfst du behalten.\nIch habe Margit genommen. Juna hat nur „gut“ gesagt. Ich glaube, sie war traurig.\n\nEs gibt keins, das richtig ist. Aber es gibt drei.', 'Behind the door with the four numbers hang three pictures. You may keep one.\nI took Margit. Juna only said "good". I think she was sad.\n\nNone of them is right. But there are three.'),
    du: t('Hinter der Tür mit den vier Zahlen hängen drei Bilder. Eins darfst du behalten.\nIch habe an mich gedacht. Deshalb kann ich noch schreiben.\n\nAber zwei andere sind schwarz geworden. Du kannst es anders machen.', 'Behind the door with the four numbers hang three pictures. You may keep one.\nI thought of myself. That is why I can still write.\n\nBut two others turned black. You can do it differently.'),
    sonst: t('Drei Bilder hängen im Dunkeln. Eins darfst du behalten.\nIch weiß nicht mehr, welches ich genommen habe. Das ist die Strafe, glaube ich.', 'Three pictures hang in the dark. You may keep one.\nI no longer remember which one I took. I think that is the punishment.'),
  },
  n3: {
    gesagt: t('Im Schneideraum sollst du ein Wort sagen, immer dasselbe.\nIch habe es gesagt, bis es nicht mehr meins war. Seitdem spricht hier etwas, das fast so klingt wie wir.\n\nSag nichts. Es kann dann nur Altes zerschneiden.', 'In the cutting room you are supposed to say one word, over and over.\nI said it until it was no longer mine. Ever since, something here speaks that almost sounds like us.\n\nSay nothing. Then all it can do is cut up old things.'),
    geschwiegen: t('Im Schneideraum habe ich den Mund gehalten.\nEs hat sich trotzdem etwas geholt. Etwas Altes.\n\nEs hört nie auf zu wollen. Merk dir das.', 'In the cutting room I kept my mouth shut.\nIt took something anyway. Something old.\n\nIt never stops wanting. Remember that.'),
    sonst: t('Wenn du ein Wort zu oft sagst, gehört es dir nicht mehr.\nIch hatte viele Wörter.', 'If you say a word too often, it stops being yours.\nI used to have many words.'),
  },
  n4: {
    strich: t('Sie wollen gleich ein Gruppenbild.\nIch habe den Kopf geschüttelt und bin nur ein Strich geworden. Deshalb erkennst du mich so schlecht.\n\nMach es genauso.', 'They are about to ask for a group picture.\nI shook my head and became nothing but a streak. That is why I am so hard to make out.\n\nDo the same.'),
    scharf: t('Sie wollen gleich ein Gruppenbild.\nIch habe stillgehalten, weil man das so macht. Ich hänge jetzt dort, zwischen den anderen.\n\nSchüttel den Kopf. Immer weiter. Auch wenn jemand sagt, dass es reicht.', 'They are about to ask for a group picture.\nI held still, because that is what one does. I hang there now, among the others.\n\nShake your head. Keep going. Even when someone says that is enough.'),
    sonst: t('Halt nie still, wenn hier jemand eine Kamera hebt.', 'Never hold still when someone here raises a camera.'),
  },
  n5: {
    nod: t('Juna wird dich fragen, ob du ihr noch glaubst.\nIch habe genickt. Das stand schon auf dem Blatt, bevor ich es tat.\n\nKopfschütteln steht auch darauf. Was steht nicht darauf?', 'Juna will ask whether you still believe her.\nI nodded. It was on the sheet before I did it.\n\nShaking your head is on there, too. What is not?'),
    shake: t('Juna wird dich fragen, ob du ihr noch glaubst.\nIch habe den Kopf geschüttelt und mich mutig gefühlt. Es stand schon auf dem Blatt.\n\nNicken steht auch darauf. Was steht nicht darauf?', 'Juna will ask whether you still believe her.\nI shook my head and felt brave. It was already on the sheet.\n\nNodding is on there, too. What is not?'),
    none: t('Juna wird dich fragen, ob du ihr noch glaubst.\nIch habe nichts gesagt. Der Plan wusste nicht weiter. Sie auch nicht.\n\nIch weiß nicht, ob ich ihr damit wehgetan habe.', 'Juna will ask whether you still believe her.\nI said nothing. The plan did not know what to do. Neither did she.\n\nI do not know if I hurt her by that.'),
    sonst: t('Lies den Plan in der Regie. Und dann tu etwas, das nicht darin steht.', 'Read the plan in the control room. And then do something that is not in it.'),
  },
  n6: {
    gewarnt: t('Nach dem Schlafsaal ruft es bei dir zu Hause an.\nIch habe in jede Pause gerufen, so laut ich konnte. Jemand hat die Kette vorgelegt.\n\nMach das wieder. Bitte. Es ist dieselbe Nummer.', 'After the dormitory it calls your home.\nI shouted into every gap as loudly as I could. Someone put the chain on.\n\nDo it again. Please. It is the same number.'),
    still: t('Nach dem Schlafsaal ruft es bei dir zu Hause an.\nIch habe zugehört. Es war so gut. Ich habe erst danach verstanden, dass man mich gehört hätte.\n\nRuf in die Pausen. Laut. Es ist dieselbe Nummer.', 'After the dormitory it calls your home.\nI listened. It was so good. Only afterwards did I understand that they would have heard me.\n\nShout into the gaps. Loudly. It is the same number.'),
    sonst: t('Es kennt deine Nummer von zu Hause.\nWenn es anruft, sei nicht still.', 'It knows your home number.\nWhen it calls, do not be silent.'),
  },
  n7: {
    gesagt: t('Du weißt, was Juna fehlt. Ich habe es für sie gesagt.\nEs hat mich zehn Prozent gekostet und war das Beste, was ich hier getan habe.', 'You know what Juna is missing. I said it for her.\nIt cost me ten percent and was the best thing I did in here.'),
    offen: t('In Junas Zimmer liegt eine Platte. Es ist Band 5.\nIch bin daran vorbeigegangen. Hör sie dir an. Und wenn du ihr Tagebuch gefunden hast, dann bleib noch einen Moment.\n\nSie will dich um etwas bitten.', 'There is a record in Juna\'s room. It is tape 5.\nI walked past it. Listen to it. And if you have found her diary, stay a moment longer.\n\nShe wants to ask you for something.'),
    sonst: t('Setz dich unten nicht in den Sessel, nur weil du müde bist.\nAusruhen kannst du dich draußen.', 'Do not sit down in the armchair just because you are tired.\nYou can rest outside.'),
  },
  n8: {
    genommen: t('Wenn die Tür aufgeht, druckt es noch einen Brief. Du weißt, für wen.\nIch habe ihn mitgenommen. Nimm ihn wieder mit. Es druckt ihn jedes Mal.\n\nIch komme mit zur Tür, wenn ich darf.', 'When the door opens, it prints one more letter. You know who for.\nI took it with me. Take it again. It prints it every time.\n\nI will come with you to the door, if I may.'),
    liegen: t('Wenn die Tür aufgeht, dreh dich noch einmal um. Der Drucker am Empfang.\nIch habe es gehört und bin trotzdem gegangen. Er ist angekommen.\n\nIch komme mit zur Tür, wenn ich darf.', 'When the door opens, turn around once more. The printer at reception.\nI heard it and left anyway. The letter arrived.\n\nI will come with you to the door, if I may.'),
    sonst: t('An der Tür will es, dass du lächelst.\nZeig ihm etwas, das es noch nie gesehen hat. Und achte auf den Drucker.\n\nIch komme mit zur Tür, wenn ich darf.', 'At the door it wants you to smile.\nShow it something it has never seen. And mind the printer.\n\nI will come with you to the door, if I may.'),
  },
} satisfies Record<string, Record<string, Text> & { sonst: Text }>;

export type ZettelId = keyof typeof ZETTEL_TEXTE;

export const wx = (lang: Lang, text: Text, vars: Record<string, string | number> = {}): string =>
  text[lang].replace(/\{(\w+)\}/g, (all, k: string) => (k in vars ? String(vars[k]) : all));
