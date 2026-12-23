/**
 * Regelkarten: Was in einer Situation zu tun ist und was dich verrät. Je zwei Sätze, die im Zielkasten stehen, solange
 * die Situation erklärt wird (Script.brief), kurz nach ihrem Beginn und wieder auf Q. In der Pause stehen sie immer.
 *
 * Eine Regelkarte sagt, wie die Situation funktioniert, nie die Lösung (welche Maske, welche Reihenfolge, wer lügt).
 */
import { tr } from '../i18n/lang';

export interface Rule { /** Das hilft. */ yes: string; /** Das kostet. */ no: string; /** Von selbst steht nur `yes` da, `no` erst auf Q und in der Pause: Wer verfolgt wird, liest nicht zwei Sätze. */ short?: boolean }

const RULES = {
  blindFirst: () => ({
    yes: tr('Solange du nichts siehst, sieht es auch nichts.'),
    no: tr('Sind deine Augen offen, sieht es durch sie. Dann steigt die Zahl.'),
  }),
  blanks: () => ({
    yes: tr('Sieh in den Raum und geh weiter. Solange du summst, schlafen sie.'),
    no: tr('Jedes Blinzeln ist ein Schritt auf dich zu. Drehst du den echten Kopf weg, laufen sie.'),
    short: true,
  }),
  listen: () => ({
    yes: tr('Geh weiter, aber ohne einen Laut, bis die Lampe ausgeht. Atmen und Flüstern gehen.'),
    no: tr('Es stellt Fragen und macht Krach. Wer antwortet oder aufschreit, gibt ihm etwas.'),
  }),
  voiceLock: () => ({
    yes: tr('Die Tür braucht nur deine Stimme. Irgendein Satz reicht.'),
    no: tr('Leuchtet die AUFNAHME-Lampe, hört es mit. Warte, bis sie ausgeht.'),
  }),
  margit: () => ({
    yes: tr('Geh rückwärts und behalt Margit im Blick. Summen hält sie an.'),
    no: tr('Blinzelst du oder siehst du weg, kommt sie einen Schritt näher.'),
    short: true,
  }),
  offer: () => ({
    yes: tr('Du darfst ablehnen. Warte einfach, dann geht es weiter.'),
    no: tr('Alles, was du der Tür gibst, macht deine Kopie vollständiger.'),
  }),
  foley: () => ({
    yes: tr('Es zählt, was in der Geschichte zuerst passiert, nicht, was zuerst dasteht.'),
    no: tr('Bei einem falschen Geräusch wird es misstrauisch, und du fängst von vorn an.'),
  }),
  foleyStill: () => ({
    yes: tr('Es prüft, ob du weg bist. Kein lauter Ton, bis die Lampe ausgeht.'),
    no: tr('Antworte auf nichts. Wer weg ist, antwortet nicht.'),
  }),
  calls: () => ({
    yes: tr('Frag nach und vergleich. Andere Worte: ein Mensch. Wort für Wort gleich: ein Band.'),
    no: tr('Nicken verbindet, Kopfschütteln legt auf. Ein verbundenes Band kostet dich.'),
  }),
  lures: () => ({
    yes: tr('Geh einfach weiter. Der Weg steht im Ziel, nicht in dem, was du hörst.'),
    no: tr('Hinter Türen, aus denen deine eigene Stimme kommt, steht jemand anderes.'),
    short: true,
  }),
  shut: () => ({
    yes: tr('Drück die Tür zu, bevor es da ist.'),
    no: tr('Es kommt auf die Tür zu. Bleibst du stehen, hat es dich.'),
    short: true,
  }),
  word: () => ({
    yes: tr('Sag das Wort auf den Monitoren, laut und immer wieder. Du darfst auch schweigen.'),
    no: tr('Jedes Mal, wenn du es sagst, gehört es ein Stück mehr dem Haus.'),
  }),
  masks: () => ({
    yes: tr('Einmal benutzen: anhören. Noch einmal: abnehmen. Lies vorher das Buch auf dem Schminktisch.'),
    no: tr('Jede falsche Maske, die du abnimmst, kostet.'),
  }),
  stoneface: () => ({
    yes: tr('Drei Witze lang ernst bleiben, mit deinem echten Gesicht.'),
    no: tr('Lächelst du, kostet es, und der Witz kommt noch einmal.'),
  }),
  fakeJuna: () => ({
    yes: tr('Prüf erst, wer da bittet: Hat sie gesummt, bevor sie sprach?'),
    no: tr('Gehorchst du der Falschen, kostet es sehr viel. Schweigen ist auch eine Antwort.'),
  }),
  slides: () => ({
    yes: tr('Leeres Dia: Blinzeln schaltet weiter. Steht jemand im Bild, der nicht dazugehört: Augen offen halten.'),
    no: tr('Blinzelst du dann doch, steigt er aus dem Bild in den Saal.'),
  }),
  show: () => ({
    yes: tr('Erst Summen, dann ein Befehl: sofort machen und kurz halten.'),
    no: tr('Ein Befehl ohne Summen ist eine Falle: gar nichts tun.'),
  }),
  racks: () => ({
    yes: tr('Es ist immer nur ein Gang offen. Fahren die Regale zusammen, renn weiter bis ans Ende.'),
    no: tr('Bleibst du dazwischen stecken, drücken sie dich, und es kostet.'),
    short: true,
  }),
  gaze: () => ({
    yes: tr('Bei Licht einfach weitergehen. Geht es aus: Augen zu, bis der Gong kommt.'),
    no: tr('Nur der Gong zählt, keine Stimme. Öffnest du früher, sieht es dich.'),
  }),
  valves: () => ({
    yes: tr('Dröhnt der Kessel, ist es taub: Dreh jedes Ventil zweimal.'),
    no: tr('Ist es still, quietscht das Ventil. Das kostet, und die Drehung zählt nicht.'),
  }),
  exposure: () => ({
    yes: tr('Schüttle den echten Kopf, solange der Verschluss offen ist. Dann bist du auf dem Bild nur ein Strich.'),
    no: tr('Das Band will, dass du stillhältst. Wer stillhält, schenkt seiner Kopie ein scharfes Gesicht.'),
  }),
  decoy: () => ({
    yes: tr('Er ist blind, aber er hört dich. Bleibt er dicht vor dir stehen, rühr dich nicht.'),
    no: tr('Rennen, Reden und Türen locken ihn an. Der Plan: Deine Stimme vom Band lockt ihn in Stimmkabine 1.'),
    short: true,
  }),
  dorm: () => ({
    yes: tr('Setzt sich jemand auf, flüstere „Schlaf gut“. Dann legt er sich wieder hin.'),
    no: tr('Laut sprechen kostet. Gar nichts sagen auch.'),
  }),
  questions: () => ({
    yes: tr('Nicken, Kopf schütteln oder nichts tun. Nach ein paar Sekunden geht es von selbst weiter.'),
    no: tr('Auch Nicken ist etwas, das du gibst. Nur Schweigen kostet nichts.'),
  }),
  dontLook: () => ({
    yes: tr('Knarrt es, geht das Auge auf. Dreh deinen echten Kopf vom Bildschirm weg und geh weiter.'),
    no: tr('Siehst du bei offenem Auge hin, steigt die Zahl jede Sekunde. Ist es zu, darfst du schauen.'),
  }),
  mirrorCopy: () => ({
    yes: tr('Neigen, nicken oder wegdrehen: Mach es mit deinem echten Kopf nach, solange es die Haltung zeigt.'),
    no: tr('Zu spät oder falsch kostet.'),
  }),
  mirrorStill: () => ({
    yes: tr('Kopf ruhig halten, auch wenn es weitermacht.'),
    no: tr('Jede Bewegung, die du nachmachst, kostet.'),
  }),
  mirrorLead: () => ({
    yes: tr('Vier Bewegungen zählen: links neigen, rechts neigen, nicken, wegdrehen. Zwei davon reichen.'),
    no: tr('Dieselbe Bewegung zweimal zählt nur einmal.'),
  }),
  smile: () => ({
    yes: tr('Lächle, bis der Balken voll ist. Nur der Balken sagt die Wahrheit. Auf Ansage Augen zu und weiterlächeln.'),
    no: tr('Bricht dein Lächeln ab, fällst du zehn Sekunden zurück, und es kostet.'),
  }),
  witness: () => ({
    yes: tr('Es geht um das, was du heute erlebt hast. Stimmt der Satz: irgendetwas sagen. Stimmt er nicht: schweigen.'),
    no: tr('Du hast sieben Sekunden je Satz. Jede falsche Antwort kostet.'),
  }),
  song: () => ({
    yes: tr('Augen zu und kein Wort, gut eine Minute lang. Mitsummen darfst du.'),
    no: tr('Ein Blick oder ein Wort, und das Lied bricht ab. Alle werden dir sagen, es sei vorbei.'),
  }),
  echo: () => ({
    yes: tr('Jedes Flüstern macht für ein paar Sekunden Licht. Zieh dabei die drei Vorhänge zu.'),
    no: tr('Bist du laut oder zu lange im Dunkeln, kommt es näher.'),
    short: true,
  }),
  inventory: () => ({
    yes: tr('Eine halbe Minute: Augen zu, still, und auch vor deiner echten Kamera nicht bewegen.'),
    no: tr('Antworte nicht, wenn deine Nummer kommt. Jede Bewegung kostet.'),
  }),
  march: () => ({
    yes: tr('Gehen sie, geh mit. Bleiben sie stehen, bleib sofort stehen. Dein Platz ist unter dem Schild 0417.'),
    no: tr('Wer sich rührt, während sie stehen, fällt auf. Das kostet.'),
  }),
  erase: () => ({
    yes: tr('Halt deine echte Hand vor die Kamera: Dann bleibt deine Kopie stehen, und das Band wird gelöscht.'),
    no: tr('Sieht sie dich oder hört sie dich reden, kommt sie auf dich zu.'),
    short: true,
  }),
  crowd: () => ({
    yes: tr('Rennen. Kommen sie zu nah, ruf etwas: Sie bleiben stehen und müssen es nachsprechen.'),
    no: tr('Jedes Mal hält es sie kürzer auf. Berühren sie dich zu oft, sitzt du wieder im Saal.'),
    short: true,
  }),
  flee: () => ({
    yes: tr('Sie läuft genau deinen Weg ab, ein paar Sekunden später. Bleib in Bewegung und mach Türen hinter dir zu.'),
    no: tr('Bleibst du stehen oder siehst du dich um, holt sie auf. Berührt sie dich zu oft, spult das Band zurück.'),
    short: true,
  }),
  morning: () => ({
    yes: tr('Alles wie beim ersten Mal: weiter bis ans Ende. Etwas anders, auch ein Geräusch: umkehren.'),
    no: tr('Falsch entschieden wirft dich einen Durchgang zurück.'),
  }),
  door: () => ({
    yes: tr('Zwinkern, Backen aufblasen, Kussmund oder Augenbrauen hoch. Jedes Gesicht kurz halten.'),
    no: tr('Lächeln kennt es schon. Was deine Kopie nachmacht, zählt nicht. Du hast weniger als eine Minute.'),
  }),
} satisfies Record<string, () => Rule>;

export type RuleId = keyof typeof RULES;
export const RULE_IDS = Object.keys(RULES) as RuleId[];
export const ruleText = (id: RuleId): Rule => RULES[id]();

/**
 * Zeichen, die im Lauf einer Situation umschlagen (Lampe, Auge). Die ersten Wechsel erklärt der Kasten mit,
 * danach muss der Spieler sie selbst erkennen.
 */
export const SIGNS_TOLD = 3;
export type Sign = 'lampOn' | 'lampOff' | 'eyeOpen' | 'eyeShut';
export function signText(rule: RuleId | undefined, sign: Sign): string | undefined {
  if (rule === 'voiceLock') return sign === 'lampOn' ? tr('Lampe an: warten') : sign === 'lampOff' ? tr('Lampe aus: jetzt sprechen') : undefined;
  if (rule === 'dontLook') return sign === 'eyeOpen' ? tr('Das Auge ist offen: Kopf weg, weitergehen') : sign === 'eyeShut' ? tr('Das Auge ist zu: jetzt darfst du schauen') : undefined;
  return undefined;
}
