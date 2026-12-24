/**
 * „Wozu“: ein Satz je Abschnitt der Nacht, warum der Spieler hier ist. Er steht zu Beginn des Abschnitts und auf Q im
 * Zielkasten, in der Pause immer. Er verrät nur, was bis dahin schon gesagt wurde. Akt 1 hat stattdessen den Tagesplan.
 */
import { tr } from '../i18n/lang';
import type { PHASE_ORDER } from '../story/extras/order';

export type NightPhase = Exclude<(typeof PHASE_ORDER)[number], `act1.${string}`>;

const WHY: Record<NightPhase, () => string> = {
  'act2.blind1': () => tr('Etwas ist im Raum. Es sieht nur, was du siehst.'),
  'act2.backhouse': () => tr('Juna bringt dich heimlich hinaus. Der Weg führt durch das Hinterhaus.'),
  'act2.blanks': () => tr('Der Weg hinaus führt durch das Lager der Rohlinge.'),
  'act2.listen1': () => tr('Es horcht durch dein Mikrofon. Was es hört, bekommt deine Kopie.'),
  'act2.booth1': () => tr('In der Kabine hört dich niemand. An der Bandmaschine wirst du Prozente wieder los.'),
  'act2.control': () => tr('Nach vorn geht es nur durch die Regie. Ihre Tür öffnet auf Stimmen.'),
  'act2.kitchen': () => tr('Margit, der Gast vor dir, hat in der Teeküche etwas für dich versteckt.'),
  'act2.foley': () => tr('Glaubt es, dass du nach Hause gehst, sucht es dich draußen.'),
  'act2.darkroom': () => tr('Auf Fotos kann es sich nicht verstecken. Margit hat damit etwas gefunden.'),
  'act2.phone': () => tr('Vorn ist die Tür nach draußen.'),
  'act3.calls': () => tr('Die Leitung nach draußen ist offen. Vielleicht ruft ein echter Mensch an.'),
  'act3.tv': () => tr('Im Fernseher läuft, was das Haus mit dir vorhat.'),
  'act3.lures': () => tr('Du willst zu Junas Vater ins Archiv. Der Weg führt durch den Schneideraum.'),
  'act3.cutting': () => tr('Es lässt dich nicht zum Archiv durch: Ihm fehlt noch ein einziges Wort von dir.'),
  'act3.mask': () => tr('Bekommt Margit ihr Gesicht zurück, steht an der Tür eine weniger gegen dich.'),
  'act3.fakejuna': () => tr('In Stimmkabine 2 wärst du wieder sicher.'),
  'act3.booth2': () => tr('Hier bist du sicher. An der Bandmaschine wirst du Prozente wieder los.'),
  'act3.slides': () => tr('Der Weg zum Archiv ist zu. Hinter dem Maskenraum geht es über die Bühne weiter.'),
  'act3.show': () => tr('Das Haus will eine Vorstellung. Erst danach lässt es dich weiter zum Archiv.'),
  'act3.blindwalk': () => tr('Es will spielen. Nur so lässt es dich durch den Gang weiter zum Archiv.'),
  'act3.light': () => tr('Im Lichtstudio fehlt noch ein Bild von dir. Ohne das Bild geht die Tür nicht auf.'),
  'act3.decoy': () => tr('Der Lauscher versperrt den Gang zum Archiv. Er muss weg, bevor du weiterkannst.'),
  'act3.plan': () => tr('In der Regie hängt die zweite Seite des Aufnahmeplans. Sie zeigt, was das Haus vorhat.'),
  'act3.regler': () => tr('Das Haus sammelt deine Stimme. Am Mischpult hörst du, was daraus geworden ist.'),
  'act3.blackout': () => tr('Ohne Strom ist Juna stumm. Auch das Archiv hängt an den Sicherungen im Lager.'),
  'act3.boiler': () => tr('Der Weg zum Archiv führt durch den Keller. Am Ofen verbrennst du eine deiner Aufnahmen.'),
  'act3.dorm': () => tr('Hier hat Margit gelegen. Mit Gesicht und Namen kannst du ihr helfen.'),
  'act3.home': () => tr('Deine Kopie telefoniert mit dem Menschen, für den das Andenken ist. Noch kannst du ihn warnen.'),
  'act3.dontlook': () => tr('Vor der Schleuse zum Archiv wartet deine Kopie. Sie lernt davon, wie du schaust.'),
  'act3.reverse': () => tr('Solange dein Abgleich offen ist, geht die Schleuse zum Archiv nicht auf.'),
  'act3.smilegate': () => tr('Hinter der Schleuse liegt das Archiv. Sie öffnet nur für lächelnde Gäste.'),
  'act3.meet': () => tr('Deine Kopie spricht jetzt selbst.'),
  'act4.stairs': () => tr('Unten im Archiv sitzt Dr. Morgenroth. Er hat die Ausgangstür gebaut.'),
  'act4.memory': () => tr('Das Haus prüft, wer sich besser an deinen Tag erinnert: du oder deine Kopie.'),
  'act4.archive': () => tr('Hier liegen die Bänder aller Gäste. Hinter den Regalen ist Junas Zimmer.'),
  'act4.room': () => tr('Juna zeigt dir, wer sie war und wie du an der Tür bestehst.'),
  'act4.song': () => tr('Junas letztes Lied. Hältst du es durch, ist es für alle vorbei.'),
  'act4.place': () => tr('Das Haus lässt dich erst zurück, wenn du diesen Raum gesehen hast.'),
  'act4.echo': () => tr('Im Hallraum ist der Nachhall entstanden. Hier kannst du ihn schwächen.'),
  'act4.return': () => tr('Im Studio laufen deine letzten drei Bänder. Mit ihnen spricht deine Kopie. Lösch sie.'),
  'act4.erase': () => tr('Deine Kopie spricht mit diesen drei Bändern. Sind sie leer, fehlen ihr die Worte.'),
  'act4.corridor': () => tr('Deine Kopie ist hinter dir. Vorn am Empfang ist die Tür nach draußen.'),
  'act4.morning': () => tr('Dieser Morgen ist aus deinen Aufnahmen gebaut. Findest du die Fehler, reißt er.'),
  'act4.margit': () => tr('Margit steht vor der Tür. Du hast ihr Gesicht und ihren Namen.'),
  'act4.door': () => tr('Die Tür lässt nur einen hinaus: den, der mehr du ist.'),
};

/** `fooled`: Der falsche Morgen ist noch nicht aufgeflogen. Bis dahin lügt auch der Zielkasten. */
export function whyFor(phase: string | null | undefined, fooled = false): string | undefined {
  if (fooled && phase === 'act4.morning') return tr('Es wird hell. Vorn ist die Tür nach draußen.');
  return phase && phase in WHY ? WHY[phase as NightPhase]() : undefined;
}
