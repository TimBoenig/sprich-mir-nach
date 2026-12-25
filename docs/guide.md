# Zielanzeige (src/guide)

Der Spieler soll jederzeit wissen, was er als Nächstes tun soll.

- **Ziel oben links:** eine Zeile ohne Kasten, im Trockenlauf mit der Taste. In Akt 1 bleibt sie stehen. Nachts blendet sie nach dem Lesen aus (`Attention` in `logic.ts`) und kommt wieder: bei neuem Ziel oder Zähler, beim Feststecken und auf **Q / Tab**. Ziele, die sofort eine Handlung brauchen (sprechen, lächeln, summen …, `staysOpen`), bleiben immer stehen.
- **Darunter höchstens ein Zusatz** (`pickExtras`): Zeichen, Regel, Tipp, Wozu, Ort, in dieser Reihenfolge. Nur auf Q stehen Tipp und Regel (sonst Wozu) zusammen da.
- **Tagesplan „Heutiger Ablauf“:** in Akt 1 die ersten 6 s jedes Abschnitts und auf Q. Nachts nur, wenn das Haus ihn bei einem Schock verfälscht.
- **Schreck** (`horror:scare` ab 0,6): 2,5 s lang verschwindet alles, die Lesezeit wird danach nachgeholt.
- **Einstellung** „Ziel und Prozente immer zeigen“ (`hudPinned`, Standard aus) für alle, die das dauernd sehen wollen.
- **Markierung im Bild** (Camcorder-Schrift): zeigt durch die richtigen Türen zum Ziel (`world.waypoint`, Breitensuche über Räume und Durchgänge in `src/world/game/route.ts`). Akt 1 sofort, ab Akt 2 erst nach 20 s ohne Annäherung oder auf **Q / Tab** (8 s). Rätselwege (`hiddenWay`, Akt 3 „Folge dem Summen“) erst nach 60 s.
- **Tipp** (12 s, dann alle 45 s wieder) nach 35 s ohne Fortschritt (Rätselwege 60 s): der `hint` des Ziels oder ein allgemeiner.

- **Einweisung** (`lessons.ts`): eine Karte über der Bildmitte mit der Taste, die gerade zum ersten Mal gebraucht wird (umsehen, gehen, rennen, ab Akt 2 Taschenlampe und Weg zeigen). Sie erscheint nur, wenn der Spieler es nicht nach kurzer Zeit selbst tut, und geht weg, sobald er die Taste benutzt. Gelerntes steht in den Flags `lesson_<id>`. Während Sensor-Aufgaben, Filmen und Menüs schweigt sie.
- **„Hör zu“** (nur auf Q zu sehen, denn ein leeres Bild ist jetzt normal): wenn gerade jemand spricht und nichts zu tun ist (`quiet`, ohne Blinken). Bis zum 23.12. nur in Akt 1; nachts war der Kasten dann leer, und man suchte eine Aufgabe, die es noch nicht gab.
- **Fundstücke** (`clues.ts`) sind nicht bedienbar, solange ein Ziel mit `sense` läuft: Ihr Band würde ins Mikro reden, und ihr „Anhören“ sähe aus wie die Aufgabe.

## Wozu, Regel, Grund

Ab Akt 2 beantwortet der Kasten drei Fragen, ohne die Lösung zu verraten:

- **Wozu mache ich das?** (`why.ts`): ein Satz je Abschnitt, kurz nach dem ersten Ziel.
- **Was hilft, was kostet?** (`rules.ts`): je Situation eine Karte mit `+` und `!`. Mit `s.brief('show')` angekündigt, steht sie schon während Junas Erklärung da (höchstens 21 s) und zu Beginn noch einmal 9 s. **Q** holt Wozu und Regel zurück, die Pause zeigt beides immer.
- **Warum steigt die Zahl?** (`cause.ts`): Bei jeder Änderung erscheint die Zahl für einige Sekunden mit ihrem Grund („+3 % Du hast hingesehen“). Sonst ist sie unsichtbar, ab 90 % bleibt sie stehen. Dass die Untergrenze mit der Zeit steigt, steht nur beim ersten Mal da. Schnelle Folgen werden zusammengezählt. Nach einer Situation sagt eine Zeile, wie viel es bekommen hat.

Zeichen der Situation (Lampe an, Auge auf) erklärt der Kasten nur die ersten drei Male (`signText`), danach muss der Spieler sie selbst lesen. Zähler („2 von 3“) kommen aus `s.count(n, max)`.

**Verfolger:** Karten mit `short: true` zeigen von selbst nur den Satz mit `+`, den zweiten erst auf Q und in der Pause.

**Neue Situation:** Karte in `RULES`, `rule` am Ziel, `s.brief` vor der Erklärung. **Neuer Abschnitt:** Satz in `why.ts`. **Neuer `give.*`-Grund:** Text in `cause.ts`. Texte höchstens 110 Zeichen, deutsch und englisch. `tests/guide.klarheit.test.ts` meldet Lücken. Die Karte nennt die Regel, nie die Lösung eines Rätsels.

## Vertrag mit der Story

Bus-Ereignis `story:goal` (`StoryGoal` in `src/story/script.ts`): `{ id, text?, kind?: 'go'|'use'|'do', target?, sense?, hint?, hiddenWay?, rule?, prompt?, clear? }`.

- `s.reach(name)` und `s.interact(name, prompt)` setzen ihr Ziel selbst (Text aus `src/guide/places.ts`, mit `goal: '…'` überschreibbar, `goal: false` = keins) und räumen es danach ab.
- `s.lead(name, 'Text', () => s.say(…))` zeigt das Ziel schon, während noch jemand spricht: Wer will, geht los und hört im Gehen zu. Es kommt erst zurück, wenn beides fertig ist. Mit `kind: 'use'` oder `soft` kündigt es nur an, der nächste Schritt wartet selbst. **Für jedes Gespräch vor einem Weg nehmen**, außer die Tür ist noch zu oder am Ziel beginnt etwas, das man ohne die Erklärung nicht versteht.
- `s.speech(…, goal, sense)` zeigt „Sprich …“.
- Für alles andere: `s.task('Text', () => …, { kind: 'do', sense: 'smile' })` oder `s.goal(…)` / `s.clearGoal(id)`.
- `s.brief(rule)` (Bus `guide:brief`) und `s.count(n, max, text?)` (Bus `guide:count`), siehe oben.
- Ziele gelten nur in ihrem Story-Abschnitt.

## Hat es geklappt? (25.12.2026)

Regel für jede Aufgabe: Der Spieler merkt sofort, ob es geklappt hat, und wenn nicht, was falsch war. Kein Druck auf E verfällt still.

- **Sensor-Aufgaben** (`s.task` mit `sense`, `s.speech`): Bei Erfolg steht 1,4 s lang „✓ Geschafft“ an der Stelle der Sensor-Anzeige, bei Nicken und Kopfschütteln das, was verstanden wurde. Das macht `doneSign` in `script.ts` von selbst, wenn die Aufgabe `true`, `{ ok: true }`, `'passed'`, `'nod'` oder `'shake'` zurückgibt. Wer Ziele von Hand setzt, ruft `s.clearGoal(id, 'ok')`.
- **Augen zu oder Hand vor der Kamera** (`eyes`, `cover`): dazu der Signalton `signal_ok`. Den lernt man beim Schlafbild in Akt 1.
- **`noSign: true`**, wenn Mitmachen etwas kostet (Abgleich an der Tür), sofort ein Schreck folgt oder die Szene selbst zählt. `true` darf nur „gelungen“ heißen, nicht „fertig“: sonst lobt das Spiel einen Fehler.
- **Rätsel mit mehreren Schritten**: richtig und falsch sofort und an Ort und Stelle zeigen (Hörspiel: Schild am Gerät wird grün oder rot), Drücke in eine Schlange stellen statt sie während einer Ansage zu verwerfen.
- **Sitzplätze** bekommen `near: SEAT`: Davorstehen genügt, niemand muss nach unten auf den Hocker zielen.

## Mit den Augen eines Neulings prüfen

`node tools/playtest/neuling.mjs` spielt alles durch und schreibt je Stück mit, was auf dem Bildschirm steht (`playtest-out/neuling/*.txt`: Untertitel, Kasten, Regel, Tipp, Grund der Prozente). Im Terminal steht, wo man sechs Sekunden oder länger frei herumläuft und der Kasten leer ist. `--bilder` legt je Ziel ein Bild dazu. Nach Änderungen an Texten und Zielen einmal lesen, als kennte man das Spiel nicht.

Zeichen im Raum gehen vor Text: Das Schild über der richtigen Tür leuchtet, die Bandmaschine der Kabine dreht sich und ihre Lampe brennt, solange man dort löschen kann.

Der Kasten darf mitlügen: Bis der falsche Morgen auffliegt (`morning_seen`), sagt „Wozu“ dort nur, dass es hell wird.

Die Welt kann auf `story:goal` hören (z. B. Türlampen); bei `hiddenWay` bitte nichts anzeigen.
