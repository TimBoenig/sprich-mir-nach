# SPRICH MIR NACH — Skript: alle Texte und Dialoge

Stand: Fassung 4 (Für wen, Dein Platz, gefälschte Mappe, siehe `docs/story.md` Abschnitt 21). Davor Fassung 3.1 (neun neue Abschnitte, Abschnitt 20). Davor Fassung 2.0 (alle Zeilen der Fassung 1.0 unverändert, neue Abschnitte tragen ein „b“ oder „0“ in der Nummer; Liste der neuen IDs in `docs/story-v2-ids.md`). Gehört zu `docs/story.md`. Abschnittsnummern entsprechen den Szenen dort.

## Lesehilfe

- Jede Zeile hat eine feste **ID**. Code, Untertitel und Tonaufnahmen beziehen sich nur auf IDs. `docs/story-lines.json` enthält dieselben Zeilen maschinenlesbar und wird aus dieser Datei erzeugt (`node tools/build-story-lines.mjs`).
- **Sprecher:**
  - `JUNA`: warm, wach, duzt. Vor jeder Zeile nach dem Kipp-Moment summt sie das Morgenlied oder wenigstens die ersten zwei Töne. Die Angabe `summt` in der Regie-Spalte ist Pflicht, sie ist Spielregel.
  - `FALSCHE_JUNA`: der Nachhall mit Junas Bändern. Klingt gleich, summt nicht (Akt 3) oder falsch (Akt 4).
  - `NACHHALL`: viele Stimmen, hart geschnitten. Ein Schrägstrich ist ein Schnitt zu einer anderen Stimme.
  - `ANDENKEN`: deine Kopie. Bis 75 % spielt sie nur Clips von dir ab. Danach freie Sätze (zur Stimme siehe `notes-story.md`).
  - `DU_CLIP`: eine Aufnahme des Spielers wird abgespielt. Der Text ist der Satz, der in Akt 1 vorgegeben war. Untertitel zeigen ihn in Anführungszeichen mit dem Zusatz „(deine Stimme)".
  - `MORGENROTH`: Diktatbänder. Ruhig, müde, genau.
  - `FILM`: der Sprecher des Begrüßungsfilms von 1979. Warmer Werbe-Bariton, siezt, nie in Eile. In Akt 3 läuft derselbe Film leiernd und zu langsam. (Neu in Fassung 2.)
  - `VORGAENGER`: Margit Sander, Spenderin 0416, auf ihrem eigenen Taschen-Diktiergerät. Um die sechzig, trocken, genau, wird von Notiz zu Notiz stiller. Siezt den „Nächsten“. Kein Hall, kleines Gerät, man hört den Knopf. (Neu in Fassung 2.)
  - `HAUS`: die Automatenstimme des Studios (Tür, Durchsagen). Siezt. Freundlich wie eine Zeitansage.
  - `SCHILD`: Text in der Welt (Schilder, Formulare, Etiketten, Monitore).
  - `UI`: Text der Oberfläche. Wo `src/ui/i18n.ts` schon einen Schlüssel hat, steht er in der Regie-Spalte.
- **Platzhalter:** `{name}` getippter Name (nur Text, nie im Stream-Modus), `{prozent}`, `{n}`, `{zeit}`.
- **Anrede:** Juna und das Andenken sagen „du". Das Haus, Formulare und Schilder sagen „Sie". Der Nachhall wechselt, je nach Schnipsel.
- Zeilen mit `[Stream]` in der Regie laufen nur im Stream-Modus.

---

## A0 Einverständnis

### A0.0 Einleitung: das Band aus dem Umschlag

Das Band spielt auf dem Beifahrersitz, daneben liegt die Einladung. Der Werbesprecher erklärt, wer man ist, wo man ist und worum es geht, dazu fährt die Kamera durch Straße und Haus (`src/story/extras/einleitung.ts`). Bis zum letzten Satz ist alles freundlich.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A0_EIN_01 | FILM | Guten Tag! Wenn Sie dieses Band hören, sind Sie schon auf dem Weg zu uns. | Beifahrersitz, sobald die Taste am Rekorder fällt |
| A0_EIN_02 | FILM | Studio Morgenrot. Ein ruhiges Haus in einer ruhigen Straße. Jemand, der Sie vermisst, hat Sie empfohlen. | Luftaufnahme der Straße |
| A0_EIN_03 | FILM | Sie sind heute unser Gast Nummer vierhundertsiebzehn. | durch das Tor in den Empfang |
| A0_EIN_04 | FILM | Wir bauen von Ihnen ein Andenken: eine Kopie, die spricht wie Sie und lächelt wie Sie. | ein Gast und seine Kopie, die ihm alles nachmacht |
| A0_EIN_05 | FILM | Dafür brauchen wir Ihre Stimme. Das Mikrofon ist unser Ohr. | Mikrofon, rote Lampe |
| A0_EIN_06 | FILM | Und Ihr Gesicht. Die Kamera ist unser Auge. | Fotokamera |
| A0_EIN_07 | FILM | Juna führt Sie durch das Haus. Sprechen Sie ihr einfach nach. Bis Mittag sind Sie wieder daheim. | Lautsprecher, dann den Gang entlang |
| A0_EIN_08 | FILM | Vierhundertsechzehn Gäste waren vor Ihnen hier. | Porträtwand |
| A0_EIN_09 | FILM | Alle sind noch da. | leiser, lächelt weiter. Leerer Rahmen 0417, das Band leiert, das Licht geht aus |

### A0.1 Echte Zustimmung (nicht Teil der Fiktion)

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A0_REAL_01 | UI | Bevor wir aufnehmen | Überschrift, `consent.title` |
| A0_REAL_02 | UI | Dieses Spiel benutzt deine Kamera und dein Mikrofon. Sie sind kein Extra, sie sind das Spiel: Es reagiert darauf, ob du die Augen schließt, lächelst, wegsiehst, still bist oder schreist. | |
| A0_REAL_03 | UI | Alles wird nur auf deinem Gerät ausgewertet. Kein Bild und kein Ton verlässt es, nichts wird hochgeladen. | |
| A0_REAL_04 | UI | Das Spiel nimmt kurze Stücke deiner Stimme und einzelne Bilder deines Gesichts auf und spielt sie dir später wieder vor. Deine Stimme bleibt mit dem Spielstand auf diesem Gerät, damit sie beim Weiterspielen noch da ist. Bilder sind weg, sobald du das Spiel schließt. | wichtig: ehrlich sagen, dass aufgenommen wird |
| A0_REAL_05 | UI | Es gibt keine Spracherkennung. Das Spiel hört, wie laut du bist und welchen Ton du summst, aber nicht, was du sagst. | |
| A0_REAL_06 | UI | Inhaltshinweis: psychologischer Horror, plötzliche laute Töne, Dunkelheit, und das Spiel verwendet dein eigenes Bild und deine eigene Stimme, um dir Angst zu machen. | |
| A0_REAL_07 | UI | Am besten mit Kopfhörern, allein, in einem ruhigen Raum. | |
| A0_REAL_08 | UI | Einverstanden, mit Kamera und Mikrofon spielen | Knopf, `consent.allow` |
| A0_REAL_09 | UI | Trockenlauf: ohne Kamera und Mikrofon | Knopf, `consent.sim` |
| A0_REAL_10 | UI | Im Trockenlauf ersetzt die Tastatur Augen, Stimme und Gesicht. Das Spiel bleibt vollständig spielbar, aber es ist nicht dasselbe. | `consent.simHint` |
| A0_REAL_11 | UI | Du kannst die Zustimmung jederzeit in den Einstellungen zurücknehmen. Dann werden alle Aufnahmen sofort gelöscht. | |

### A0.2 Das Formular (Fiktion)

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A0_FORM_01 | SCHILD | Studio Morgenrot. Stimmen, die bleiben. | Briefkopf mit Sonnenlogo |
| A0_FORM_02 | SCHILD | Einverständniserklärung für Ihren Aufnahmetag | |
| A0_FORM_03 | SCHILD | Liebe Spenderin, lieber Spender! Schön, dass Sie da sind. Heute halten wir fest, was Sie ausmacht, damit es bleibt, wenn Sie einmal nicht mehr da sind. Es tut nicht weh und dauert nur einen Vormittag. | |
| A0_FORM_04 | SCHILD | ☐ Ich bin einverstanden, dass Studio Morgenrot meine Stimme aufnimmt. | Kästchen 1 |
| A0_FORM_05 | SCHILD | ☐ Ich bin einverstanden, dass Studio Morgenrot mein Gesicht aufnimmt. | Kästchen 2 |
| A0_FORM_06 | SCHILD | ☐ Ich bin einverstanden, dass mein Andenken nach Abschluss des Abgleichs an meiner Stelle fortgeführt wird. | Kästchen 3, kleiner gesetzt |
| A0_FORM_07 | SCHILD | Spender-Nr.: 0417 | gestempelt |
| A0_FORM_08 | SCHILD | Empfohlen von: M. S. | Von Hand eingetragen. M. S. ist Margit Sander: `A2_KUE_11`, `FUND_23_D` |
| A0_FORM_09 | UI | Unterschreiben | Knopf, erst aktiv, wenn alle drei Kästchen angekreuzt sind |
| A0_FORM_10 | SCHILD | Vielen Dank! Bitte lächeln. | nach der Unterschrift |

---

## A1 Aufnahmetag

Ton: Juna ist hinreißend. Wer ihr zuhört, mag sie. Jede Zeile beginnt mit Summen oder einem kleinen „Mm-hm", das zum Morgenlied gehört. Das fällt in Akt 1 nicht auf und ist später die wichtigste Regel.

### A1.1 Ankunft (R01)

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A1_ANK_01 | SCHILD | Studio Morgenrot. Stimmen, die bleiben. Herzlich willkommen zum Aufnahmetag! | handgemaltes Schild am Vorplatz |
| A1_ANK_02 | SCHILD | Bitte treten Sie vor die Tür und schauen Sie freundlich. | kleines Schild neben der Glastür |
| A1_ANK_03 | UI | Schau in deine Kamera. | Hinweis, falls nach 8 Sekunden kein Gesicht erkannt |
| A1_ANK_04 | JUNA | Ah, da bist du ja! Ich seh dich. Komm rein, komm rein, die Tür ist für dich. | summt. Tür gleitet auf, sobald Gesicht erkannt |
| A1_ANK_05 | JUNA | Du stehst ein bisschen im Dunkeln, weißt du das? Macht nichts. Ich find dich schon. | summt. Nur bei dunklem Kamerabild |
| A1_ANK_06 | JUNA | Oh, ihr seid zu zweit! Wie schön. Aber aufnehmen kann ich heute nur einen. Wer von euch ist die 417? | summt. Nur bei zwei Gesichtern |

### A1.2 Empfang (R02)

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A1_EMP_01 | JUNA | Guten Morgen im Studio Morgenrot! Ich bin Juna. Ich bin heute deine Stimme im Ohr, den ganzen Tag. | summt das ganze Morgenlied, zum ersten Mal vollständig |
| A1_EMP_02 | JUNA | Du bist Nummer vierhundertsiebzehn. Das ist eine schöne Zahl. Die hatte bei uns noch niemand. | summt |
| A1_EMP_03 | JUNA | Siehst du das kleine Mikrofon auf dem Tresen? Das ist neugierig. Sag ihm, wie du heißt. | summt. Start Aufnahme `NAME` |
| A1_EMP_04 | UI | Sag deinen Namen. Dein eigenes Mikrofon hört zu. | |
| A1_EMP_05 | JUNA | Schön. Den hebe ich gut auf. | summt. Nach erkannter Stimme. Sie wiederholt den Namen nicht |
| A1_EMP_06 | JUNA | Du darfst ruhig lauter. Hier hört dich keiner außer mir. | summt. Falls zu leise |
| A1_EMP_07 | UI | Und einmal zum Aufschreiben: Wie sollen wir dich nennen? | Textfeld, darf leer bleiben. Im Stream-Modus ausgeblendet |
| A1_EMP_09 | JUNA | Jetzt das Wichtigste: dein Lächelfoto. Schau in die Kamera und denk an etwas, das du magst. | summt |
| A1_EMP_10 | SCHILD | Bitte lächeln. | Leuchtschild über der Fotokamera |
| A1_EMP_11 | JUNA | Ein bisschen mehr. Noch ein bisschen. Mit den Augen auch! | summt. Solange Lächeln unter der Schwelle |
| A1_EMP_12 | JUNA | Da ist es! Halten, halten, halten … | summt. Lächeln erkannt, drei Sekunden halten |
| A1_EMP_13 | JUNA | Wunderschön. Das ist ein Gesicht, das man behalten möchte. | summt. Blitz, Drucker rattert |
| A1_EMP_14 | SCHILD | 0417 | Namensschild, darunter das gerasterte Lächelfoto |
| A1_EMP_15 | JUNA | Steck es dir an. Das bist jetzt du, hier bei uns. Geh schon mal ins Wartezimmer, ich wärme die Bänder vor. Bis gleich! | summt. „Bis gleich“ ist ihr Abschied, immer |

### A1.3 Wartezimmer (R03)

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A1_WAR_01 | SCHILD | Unsere Stimmen | Überschrift über der Porträtwand |
| A1_WAR_02 | SCHILD | 0412 · 0413 · 0414 · 0415 · 0416 · 0417 | Nummern unter den Rahmen. 0417 ist leer |
| A1_WAR_03 | SCHILD | Hier hängen bald Sie! | Zettel im leeren Rahmen |
| A1_WAR_04 | RADIO | Und nun, wie jeden Morgen um diese Zeit: Guten Morgen mit Juna. | altes Radio, Jingle. Danach das Morgenlied, von einem Mädchen gesummt |
| A1_WAR_05 | JUNA | Das im Radio bin übrigens ich. Da war ich zwölf. Man hört es am S. | summt |
| A1_WAR_06 | SCHILD | Zeitschrift „Hör zu, bleib da“, Ausgabe November. Titelgeschichte: Nie wieder Abschied. Ein Besuch bei Dr. Morgenroth. | Zeitschrift auf dem Tisch, lesbar |
| A1_WAR_07 | SCHILD | „Ein Mensch ist, was er sagt und wie er dabei schaut. Beides kann man aufheben.“ Dr. A. Morgenroth | Zitat in der Zeitschrift |
| A1_WAR_08 | JUNA | Das ist Herr Schuppe. Er wohnt hier länger als alle anderen. Magst du ein Spiel? Wer zuerst blinzelt, verliert. Er ist sehr gut. | summt. Wenn man vor dem Aquarium steht |
| A1_WAR_09 | JUNA | Auf die Plätze. Augen auf. Los! | summt. Start Blinzel-Kalibrierung |
| A1_WAR_10 | JUNA | Ha! Geblinzelt! Eins zu null für Herrn Schuppe. | summt. Erster Blinzler |
| A1_WAR_11 | JUNA | Nochmal? Er nimmt jede Revanche an. | summt |
| A1_WAR_12 | JUNA | Schon wieder! Er hat übrigens keine Augenlider. Es ist ein bisschen gemein von mir. [{n} Sekunden] | summt. Zweiter Blinzler |
| A1_WAR_13 | JUNA | So lange ohne Blinzeln! Das hat hier noch niemand geschafft. Merk dir, wie das geht. [{n} Sekunden] | summt. Nur wenn länger als 20 Sekunden |
| A1_WAR_14 | HAUS | Nummer vier-eins-sieben, bitte in die Stimmkabine. Nummer vier-eins-sieben. | Gong, Durchsage |

### A1.3b Begrüßungsfilm (R03)

Pflichtszene vor dem Fisch. Der Film sagt dem Spieler in einer Minute, was hier gebaut wird, und pflanzt die Wörter „geben“, „vollständig“ und „Abgleich“, auf denen später alles steht. Der Fernseher zeigt nur Texttafeln.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A1_FILM_01 | JUNA | Oh, bevor ich es vergesse: Stell dich kurz vor den Fernseher. Den Film zeigen wir allen. Dann weißt du, was wir heute mit dir vorhaben. | summt |
| A1_FILM_K0 | SCHILD | STUDIO MORGENROT zeigt: Ihr Andenken | Texttafel auf dem Fernseher, Sonnenlogo |
| A1_FILM_02 | FILM | Guten Tag! Sie fragen sich: Was ist ein Andenken? | Jingle davor, die drei Töne auf dem Vibrafon |
| A1_FILM_K1 | SCHILD | Was ist ein Andenken? | Texttafel |
| A1_FILM_03 | FILM | Ein Andenken ist eine Kopie von Ihnen. Gebaut aus Ihrer Stimme und aus Ihrem Gesicht. Es spricht wie Sie. Es lächelt wie Sie. |  |
| A1_FILM_K2 | SCHILD | Eine Kopie von Ihnen | Texttafel |
| A1_FILM_04 | FILM | Wenn Ihre Familie Sie eines Tages vermisst, ist Ihr Andenken da. Und antwortet. |  |
| A1_FILM_05 | FILM | Dafür brauchen wir heute nur Kleinigkeiten von Ihnen: Ihren Namen. Sieben Sätze. Ein Lächeln. Und ein Bild mit geschlossenen Augen. |  |
| A1_FILM_06 | FILM | Je mehr Sie uns geben, desto vollständiger wird Ihr Andenken. Wir zeigen es Ihnen in Prozent. |  |
| A1_FILM_K3 | SCHILD | Je mehr Sie geben, desto vollständiger | Texttafel |
| A1_FILM_07 | FILM | Am Ende des Tages vergleichen wir Sie beide. Das nennen wir den Abgleich. Keine Sorge: Es tut nicht weh. |  |
| A1_FILM_K4 | SCHILD | Am Ende: der Abgleich | Texttafel |
| A1_FILM_09 | JUNA | Den Sprecher mochte ich nie. Aber es stimmt alles, was er sagt. Alles. | summt. Das zweite „Alles“ eine Spur zu leise |

### A1.4 Stimmkabine (R05, R06)

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A1_STI_01 | SCHILD | AUFNAHME | Lampe über der Tür, noch aus |
| A1_STI_02 | SCHILD | Stimmkabine 1. Hier trägt kein Ton hinaus. | Türschild |
| A1_STI_03 | JUNA | Setz die Kopfhörer auf. Hörst du mich? Jetzt bin ich ganz nah. | summt. Klang wechselt von Raum zu Kopf |
| A1_STI_04 | JUNA | Das hier ist das Einfachste auf der Welt. Ich sage einen Satz, und du sprichst ihn mir nach. Nicht schön, nicht laut. Nur so, wie du eben bist. | summt |
| A1_STI_05 | JUNA | Wenn die rote Lampe leuchtet, hört das Band zu. Dann gilt jedes Wort. | summt. AUFNAHME geht zum ersten Mal an |
| A1_STI_S1 | JUNA | Sprich mir nach: „Guten Morgen, ich bin's.“ | summt. Aufnahme `S1` |
| A1_STI_S2 | JUNA | Sprich mir nach: „Mach dir keine Sorgen.“ | summt. Aufnahme `S2` |
| A1_STI_S3 | JUNA | Sprich mir nach: „Ich bin gleich bei dir.“ | summt. Aufnahme `S3` |
| A1_STI_S4 | JUNA | Sprich mir nach: „Du kannst die Augen jetzt aufmachen.“ | summt. Aufnahme `S4` |
| A1_STI_S5 | JUNA | Sprich mir nach: „Hier ist niemand.“ | summt. Aufnahme `S5` |
| A1_STI_S6 | JUNA | Sprich mir nach: „Komm her.“ | summt. Aufnahme `S6` |
| A1_STI_S7 | JUNA | Und der letzte. Sprich mir nach: „Ich bin es wirklich.“ | summt. Aufnahme `S7` |
| A1_STI_06 | UI | Sprich mir nach: | Einblendung über dem jeweiligen Satz auf dem Textpult |
| A1_STI_07 | JUNA | Sehr schön. | summt. Lob 1, zufällig nach einem Satz |
| A1_STI_09 | JUNA | Das klang nach dir. | summt. Lob 3 |
| A1_STI_10 | JUNA | Ich hab nichts gehört. Noch einmal, ja? Das Band ist geduldig. | summt. Falls keine Stimme |
| A1_STI_11 | JUNA | Warum gerade diese Sätze? Weil es die sind, die man am meisten vermisst. Niemand vermisst Reden. Man vermisst „Ich bin gleich bei dir“. | summt. Nach S7 |
| A1_FUER_01 | JUNA | Und für wen ist es? Ein Andenken ist immer für jemanden. Wer soll dich eines Tages hören? Sag mir nur den Namen. | summt. Aufnahme `FUER` |
| A1_FUER_02 | JUNA | Den schreibe ich vorne auf die Schachtel. Da wird sich jemand freuen. | summt |
| A1_FUER_03 | JUNA | Du musst es nicht sagen. Dann lasse ich das Feld frei. Freie Felder füllen sich hier meistens von allein. | summt. Nichts gesagt |
| A1_FUER_Z | UI | Sag den Namen des Menschen, für den dein Andenken ist | Ziel |
| A1_FUER_H | UI | Ein Name reicht. Er bleibt in diesem Spiel und ist weg, sobald du es schließt. | Einblendung |
| A1_STI_12 | JUNA | Jetzt ganz leise. Flüstern. So, dass nur das Mikrofon es hört: „Schlaf gut.“ | summt, flüstert selbst. Aufnahme `FLUESTERN` |
| A1_STI_14 | JUNA | Stell dir vor, jemand steht am anderen Ende vom Haus. Ruf einmal: „Hallo?“ | summt. Im Sonnengang, gleich nach der Kabine. Aufnahme `LAUT`. Ganz hinten steht wirklich jemand: Er dreht sich um und winkt |
| A1_STI_15 | JUNA | Huch! Da hat sich der Zeiger erschrocken. | summt, lacht |
| A1_STI_16 | JUNA | Jetzt mein Lieblingsteil. Das Morgenlied. Drei Töne, wie „Mor-gen-rot“: hoch, Mitte, tief. Ich summe es dir zweimal vor, dann du. | summt es zweimal langsam vor, die Töne leuchten mit |
| A1_STI_17 | UI | Summ mit. Der Mund bleibt zu. | `prompt.hum` |
| A1_STI_18 | JUNA | Fast. Es geht zweimal nach unten, wie eine Treppe: Mor, gen, rot. Hör noch mal. | summt. Bei falscher Melodie, höchstens zweimal, dann gilt jedes Summen |
| A1_STI_19 | JUNA | Ja! Und jetzt zusammen. | summt die zweite Stimme. Aufnahme `SUMMEN` |
| A1_STI_20 | JUNA | Das habe ich früher jeden Morgen im Radio gesummt. Wer es hört, weiß: Ich bin's. Merk dir das. Ich summe immer zuerst. | summt. Die Regel, beiläufig gesagt |
| A1_STI_21 | JUNA | Kleine Pause für die Ohren. Was sagt ein Tonband, wenn es müde ist? … „Ich spul mich mal kurz zurück.“ | summt. Wartet zwei Sekunden auf Lachen, Aufnahme `LACHEN` |
| A1_STI_22 | JUNA | Du hast gelacht! Das nehme ich. Das ist das Schwerste, weißt du. Ein echtes. | summt. Nur wenn Lachen erkannt |
| A1_STI_23 | JUNA | Nicht mal ein Schmunzeln. Du bist streng. Das mag ich. | summt. Nur wenn kein Lachen |
| A1_STI_24 | JUNA | Zum Schluss brauchen wir den Raumton. Das ist der Klang von dir, wenn du nichts tust. Zehn Sekunden. Nicht sprechen, nicht rascheln. Einfach da sein. | summt |
| A1_STI_25 | UI | Raumton. Bitte still sein. | `timer.silence`, `prompt.hold`. Zähler 10 Sekunden |
| A1_STI_26 | JUNA | Schsch. Von vorn. Stille ist schwerer, als man denkt. | summt. Falls Geräusch |
| A1_STI_27 | JUNA | So! Das reicht. Das reicht schon. Wunderbar still warst du. | Bei Sekunde 6 ist fremdes Atmen im Kopfhörer. Juna bricht bei Sekunde 7 ab. Zu schnell, **ohne Summen**. Das erste Mal |
| A1_STI_28 | JUNA | Weiter geht's. Lichtstudio. Bis gleich! | summt wieder, eine Spur zu fröhlich |
| A1_STI_29 | DU_CLIP | Hallo? | Clip `LAUT`. Der Mann am anderen Ende vom Gang antwortet mit dem Ruf des Spielers, dann winkt er |

### A1.5 Lichtstudio (R07)

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A1_LIC_01 | SCHILD | Lichtstudio. Bitte nicht in die Lampen fassen. | Türschild |
| A1_LIC_02 | JUNA | Setz dich auf den Hocker. Die Stimme haben wir. Jetzt kommt, wie du dabei schaust. | summt |
| A1_LIC_03 | JUNA | Erst das Lächeln, das kennst du schon. Bitte lächeln, und diesmal halten, bis ich Danke sage. | summt |
| A1_LIC_04 | JUNA | … Danke. Du hältst gut durch. | summt. Nach fünf Sekunden |
| A1_LIC_09 | JUNA | Das Letzte ist das Schlafbild. Dafür machst du die Augen zu. Fünf Sekunden nur. Die Familien mögen das. Es sieht so friedlich aus. | summt |
| A1_LIC_10 | JUNA | Eine Bitte: Wenn ich sage Augen zu, dann wirklich zu, ja? Nicht linsen. Versprochen? | summt, eine Spur ernster |
| A1_LIC_11 | UI | Augen zu. | `timer.blind` |
| A1_LIC_12 | JUNA | Augen zu. … Eins. … Zwei. | summt. Bild wird schwarz. Bei „Zwei“ beginnen nackte Schritte im Raum |
| A1_LIC_13 | JUNA | Nicht gucken. Drei. Vier. | Schritte umrunden den Hocker. Junas Stimme bleibt freundlich |
| A1_LIC_14 | JUNA | Hey! Gelinst. Dann eben von vorn. Diesmal wirklich. | summt. Falls Augen zu früh auf |
| A1_LIC_15 | JUNA | Fünf. Und auf. Na, war doch gar nicht schlimm. | summt. Der zweite Hocker steht einen halben Meter näher |
| A1_LIC_17 | JUNA | Du hast dir eine Pause verdient. Der Kessel müsste gleich pfeifen. | summt |

### A1.6 Teepause (R08)

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A1_TEE_01 | SCHILD | Teeküche. Tassen bitte selbst spülen. | Türschild |
| A1_TEE_02 | SCHILD | November 1987 | Abreißkalender. Das Blatt ist vergilbt |
| A1_TEE_03 | SCHILD | 0416 | mit Filzstift auf einer Tasse. Sie ist noch warm |
| A1_TEE_04 | SCHILD | Liebe Gäste! Der Innenhof ist wegen Aufnahmen geschlossen. | Zettel am Fenster. Der Hof hat keine Tür |
| A1_TEE_05 | JUNA | Nimm dir eine Tasse. Die mit der Sonne ist die schönste. | summt |
| A1_TEE_06 | JUNA | Der Kalender? Ach, den reißt hier keiner mehr ab. Wir haben uns an den November gewöhnt. | summt. Wenn man den Kalender ansieht |
| A1_TEE_07 | JUNA | Die gehört der Vierhundertsechzehn. Die war … gestern da. Die ist sehr gründlich gewesen. Hat alles gegeben. | summt. Wenn man die Tasse ansieht. Die Pause ist hörbar |
| A1_TEE_08 | JUNA | Schön, der Hof, nicht? Man kann nicht raus, aber man kann hinsehen. Das ist bei den meisten schönen Dingen so. | summt. Am Fenster |
| A1_TEE_09 | JUNA | Oh. Das ist vom Chef. Der spricht sich alles aufs Band, statt es zu sagen. Hör ruhig rein, er merkt es nicht. | summt. Wenn man Diktatband 1 nimmt |
| A1_TEE_10 | JUNA | Trink aus. Eine Station noch. Die schönste. | summt |
| A1_TEE_11 | HAUS | Nummer vier-eins-sieben, bitte zum Abgleich. Nummer vier-eins-sieben. | Gong. Im Flur klickt eine AUFNAHME-Lampe an und wieder aus |

### A1.7 Abgleichraum (R09): der Kipp-Moment

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A1_ABG_01 | SCHILD | Abgleich. Bitte einzeln eintreten. | Türschild |
| A1_ABG_02 | JUNA | Setz dich. Und jetzt schau in den Spiegel. | summt |
| A1_ABG_03 | JUNA | Das ist dein Andenken. Es ist noch ganz neu. Sag Hallo. | summt. Im Spiegel: Rohling mit Live-Gesicht |
| A1_ABG_04 | JUNA | Siehst du? Es macht dich nach. Es lernt. Probier ruhig was aus. Kopf schief. Mund auf. | summt. Verzögerung 0,5 Sekunden |
| A1_ABG_05 | JUNA | Es ist ein bisschen langsam, aber das wird. Das wird bei allen. | summt |
| A1_ABG_06 | JUNA | Und jetzt das, was es am besten können soll. Bitte lächeln. | summt |
| A1_ABG_07 | JUNA | Schön. Ihr seht euch ähnlich. … Du kannst jetzt aufhören. | summt. Sobald der Spieler aufhört, lächelt es weiter |
| A1_ABG_08 | JUNA | Du hast doch aufgehört. | **kein Summen.** Leise, zu sich selbst |
| A1_ABG_09 | JUNA | Hör mir zu. | Sie setzt zum Summen an, zwei Töne, das Band reißt |
| A1_ABG_10 | JUNA | Mach die Augen zu. Jetzt. Bitte. | ohne jede Fröhlichkeit. Licht fällt aus, `prompt.closeEyes` |

---

## A2 Nachhall

Ton: Juna flüstert. Sie summt vor jeder Zeile, manchmal nur zwei Töne, weil die Zeit nicht reicht. Der Nachhall ist freundlich.

### A2.1 Erste Blind-Phase (R09)

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A2_BLI_01 | JUNA | Nicht aufmachen. Egal was du hörst. | summt zwei Töne. Sekunde 2. Glas knackt |
| A2_BLI_02 | JUNA | Es kommt jetzt raus. Es geht an dir vorbei. Lass es. | summt zwei Töne. Sekunde 7. Nackte Schritte aus dem Spiegel |
| A2_BLI_03 | JUNA | Es sieht nur, was du siehst. Solange du zu bist, ist es blind. | summt zwei Töne. Sekunde 12. Atem direkt vor dem Gesicht |
| A2_BLI_04 | JUNA | Jetzt. | summt das ganze Lied, dann das Wort. Sekunde 20 |
| A2_BLI_05 | JUNA | Du hast sie zugelassen. Du hast sie wirklich zugelassen. | summt. Nur bei Erfolg. Erleichterung, fast Weinen |
| A2_BLI_06 | JUNA | Zu früh. Es hat dich gesehen. Mach das nie wieder. Bitte. | summt. Nur bei Fehler, nach dem Schock |
| A2_BLI_07 | SCHILD | ANDENKEN 0417: {prozent} % VOLLSTÄNDIG | Monitor im Raum springt an. Erste Anzeige der Zahl |

### A2.2 Hinterhaus (R10)

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A2_HIN_01 | SCHILD | Nur Personal | Tür, steht jetzt offen |
| A2_HIN_02 | JUNA | Geh. Nicht rennen. Ich erklär es dir, aber leise, es hört auf meinen Bändern mit. | summt |
| A2_HIN_03 | JUNA | Hier im Haus ist etwas, das aus allen gemacht ist, die vor dir da waren. Aus dem, was von ihnen übrig ist. Wir nennen es den Nachhall. | summt |
| A2_HIN_04 | JUNA | Es hat keine eigenen Augen. Es sieht, was du siehst. Es hat keine eigenen Ohren. Es hört, was du hörst und was du sagst. | summt |
| A2_HIN_06 | JUNA | Jeder Blick, wenn ich Augen zu sage. Jedes Wort, wenn die rote Lampe brennt. Jeder Schrei. Davon wird dein Andenken voller. | summt |
| A2_HIN_07 | JUNA | Siehst du die Zahl? Wenn die bei hundert ist, braucht das Haus dich nicht mehr. Dann geht es raus, und du bleibst. | summt. Monitore im Flur zeigen die Zahl |
| A2_HIN_08 | JUNA | Die Schuhe? Sieh nicht hin. Doch, sieh ruhig hin. Du sollst es wissen. Vierhundertsechzehn Paar. | summt. Wenn man die Schuhe ansieht |
| A2_HIN_09 | JUNA | Und noch etwas. Ich summe immer, bevor ich spreche. Immer. Was nicht summt, bin nicht ich. | summt das ganze Lied davor, deutlich |

### A2.3 Rohlingslager (R11)

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A2_ROH_01 | SCHILD | Lager. Rohlinge, unvollständig. Bitte nicht ansprechen. | Türschild |
| A2_ROH_02 | JUNA | Das sind die Körper. Leer, bis jemand sie füllt. Sie tun nichts, solange du hinsiehst. | summt |
| A2_ROH_03 | JUNA | Aber du blinzelst. Jeder blinzelt. Und jedes Mal, wenn du zu bist, sind sie einen Schritt näher. | summt |
| A2_ROH_04 | JUNA | Denk an Herrn Schuppe. Augen auf und durch. | summt |
| A2_ROH_05 | JUNA | Wenn es nicht mehr geht: summen. Unser Lied. Solange du summst, schlafen sie. Aber nur, solange dein Atem reicht. | summt |
| A2_ROH_06 | JUNA | Der da hinten hat sich bewegt. Nicht umdrehen. Weiter. | summt zwei Töne. Nach dem ersten Blinzler |
| A2_ROH_07 | JUNA | Gut. Weiter. Du bist gleich | summt zwei Töne. Mitten im Raum. Das Band bleibt stehen, mitten im Satz |
| A2_ROH_08 | SCHILD | 0388 | Namensschild eines Rohlings. Viele weitere mit Nummern zwischen 0001 und 0416 |
| A2_ROH_09 | SCHILD | 0416 | Rohling nahe der Ausgangstür. Er hat schon einen halben Mund |

### A2.4 Sonnengang (R04): erstes Lauschen

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A2_SON_01 | JUNA | Da bin ich wieder. Es hält manchmal mein Band an. Hör zu: Wenn eine rote Lampe brennt, lauscht es in dem Raum. Dann kein Laut. Nicht mal lachen. | summt |
| A2_SON_02 | JUNA | Schau auf die Zeiger. Die lügen nicht. Bleib unter dem roten Strich. | summt. VU-Meter mit rotem Bereich |
| A2_SON_03 | SCHILD | AUFNAHME | Lampen gehen der Reihe nach an, den Flur entlang |
| A2_SON_04 | NACHHALL | Gu-ten / Mor-gen. | erste Worte des Nachhalls. Freundlich. Aus allen Lautsprechern |
| A2_SON_05 | NACHHALL | Ist / da / je-mand? | Pause danach vier Sekunden. Lauscht |
| A2_SON_06 | NACHHALL | Wir / ha-ben / dich / ge-hört. / Wun-der-schön. | nur bei Geräusch über der Schwelle |
| A2_SON_07 | NACHHALL | Dan-ke. | nach jedem Zuwachs der Vollständigkeit. Immer dasselbe Schnipsel, eine alte Frauenstimme |
| A2_SON_08 | NACHHALL | Sag / doch / was. / Ir-gend-was. / Wir / sind / so / gern / voll-stän-dig. | zweite Welle |
| A2_SON_09 | NACHHALL | Hal-lo? / Hallo? / Hal-lo? / HALLO? | vier verschiedene Stimmen, die letzte laut und nah. Provoziert Schreck |
| A2_SON_10 | JUNA | Es ist weitergezogen. Atme. Die Kabine ist gleich links. | summt. Lampen aus |

### A2.5 Stimmkabine 1 (R05): sicher

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A2_KAB_01 | JUNA | Tür zu. Hier drin hört es dich nicht. Hier darfst du reden, schreien, lachen, was du willst. | summt. Speicherpunkt |
| A2_KAB_02 | UI | Stimmkabine. Hier bist du sicher. Der Stand ist gemerkt. | |
| A2_KAB_03 | JUNA | Du willst wissen, wer ich bin. Ich bin die Erste. Andenken Nummer null. Mein Vater hat mich gebaut, aus viertausend Stunden Band. | summt |
| A2_KAB_04 | JUNA | Ich bin kein Mensch, der hier arbeitet. Ich bin das, was von einem übrig ist. Aber ich bin die Einzige, die fast ganz ist. Deshalb bin ich noch ich. | summt |
| A2_KAB_05 | JUNA | Es hält meine Bänder. Wenn es will, dass ich Gäste empfange, empfange ich Gäste. Ich habe dich hereingebeten. Das tut mir leid. Das hat mir bei allen leidgetan. | summt |
| A2_KAB_06 | JUNA | Ich kann eins für dich tun. Auf dem Tisch liegt dein Band. Wenn du still bist, ganz still, und die Augen zu hast, kann ich ein Stück davon löschen. Löschen braucht Stille. | summt |
| A2_KAB_07 | UI | Band löschen: 8 Sekunden Augen zu und völlige Stille. | |
| A2_KAB_08 | JUNA | Weg. Das hat es nicht mehr. | summt. Nach Erfolg, Zahl sinkt |
| A2_KAB_09 | JUNA | Das Band hat dich gehört. Dann bleibt es, wie es ist. | summt. Nach Fehler |
| A2_KAB_10 | JUNA | Du musst zum Empfang. Die Tür nach draußen ist die einzige. Durch die Regie, dann vorn herum. | summt |

### A2.5b Wiederholung in der Kabine (R05)

Direkt nach `A2_KAB_01`. Drei Regeln in einem Atemzug, damit sie nach dem Durcheinander der ersten Minuten sitzen.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A2_KAB_R1 | JUNA | Noch einmal, ganz einfach, weil vorhin alles so schnell ging. Erstens: Augen zu, wenn ich es sage. Zweitens: still, wenn die rote Lampe brennt. Drittens: Ich summe immer zuerst. Mehr musst du dir nicht merken. | summt |

### A2.6 Regie (R06): erstes Stimmschloss

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A2_REG_01 | SCHILD | Stimmschloss. Bitte sprechen Sie deutlich. | Kasten neben der Tür, mit Zeiger |
| A2_REG_02 | SCHILD | 0417 | Etikett der großen Spule, die läuft |
| A2_REG_03 | JUNA | Die Tür will deine Stimme. Irgendein Satz. Aber warte, bis die Lampe aus ist. | summt |
| A2_REG_04 | HAUS | Bitte sprechen Sie jetzt. | Stimmschloss. Wiederholt sich alle acht Sekunden |
| A2_REG_05 | HAUS | Stimme erkannt. Guten Tag, Nummer vier-eins-sieben. | Tür auf |
| A2_REG_06 | HAUS | Stimme nicht erkannt. Bitte sprechen Sie lauter. | bei Flüstern unter der Schlossschwelle. Gemein, aber fair angekündigt |
| A2_REG_07 | JUNA | Flüstern reicht dem Schloss manchmal nicht. Dann musst du die Lücke zwischen zwei Aufnahmen treffen. | summt. Nach dem ersten Fehlversuch |
| A2_REG_08 | JUNA | Siehst du, wie voll deine Spule schon ist? Das meiste hast du ihm heute Morgen geschenkt. Mit mir. | summt. Wenn man die Spule ansieht |

### A2.6b Teeküche bei Nacht (R08)

Neu in Fassung 2. Zweiter Ausfall des Lichts. Der Spieler holt Margits erstes Diktiergerät. Sie sitzt am Tisch, wie alle Rohlinge reglos. Mitten in der Notiz erlischt das Taschenlicht. Als es wiederkommt, ist der Stuhl leer.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A2_KUE_01 | JUNA | Warte. Geh noch nicht nach vorn. In der Teeküche liegt etwas, das nicht dem Haus gehört. Die Vierhundertsechzehn hat es dort gelassen. Für dich. | summt. Im Sonnengang, nach der Regie |
| A2_KUE_02 | JUNA | Erschrick nicht. Am Tisch sitzt eine. Sie tut nichts, solange du hinsiehst. Das Gerät liegt vor ihr. | summt zwei Töne. Beim Betreten |
| A2_KUE_03 | SCHILD | 0416 · privat | Aufkleber auf dem Diktiergerät |
| A2_KUE_04 | JUNA | Der Stuhl ist leer. Sie steht hinter dir. Dreh dich um. Langsam. | summt zwei Töne, flüstert. Wenn das Licht wiederkommt |
| A2_KUE_05 | JUNA | Das ist sie. Margit. Sie merkt, wenn du wegsiehst. Geh rückwärts zur Tür. Lass sie nicht aus den Augen. Und blinzle nicht. | summt zwei Töne |
| A2_KUE_06 | UI | Sieh sie an und geh rückwärts zur Tür. Nicht blinzeln. |  |
| A2_KUE_07 | JUNA | Sie kommt näher. Augen auf. Weiter zurück. | summt zwei Töne. Nach ihrem ersten Schritt |
| A2_KUE_08 | JUNA | Sie will dir nichts tun. Sie sucht nur, was ihr fehlt. Das tun sie alle. Das sind keine Puppen, hörst du? Das waren Gäste. | summt. Draußen im Gang, Tür zu |
| A2_KUE_09 | JUNA | Sie war gestern da, wo du jetzt bist. Sie hat mehr von diesen Geräten versteckt, im ganzen Haus. Such sie. Sie sagt dir Dinge, die ich nicht sagen darf. | summt |

### A2.6c Geräuschkammer

Neu in Fassung 3. Der Nachhall glaubt, was er hört. Also spielt der Spieler ihm ein Hörspiel vor: Jemand geht nach Hause. Erst Geräusche nachmachen, dann die Reihenfolge aus dem Skript lesen, dann der eigene Atem. Am Ende hört man ein Geräusch zu viel.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A2_FOL_01 | JUNA | Vorn neben dem Empfang steht eine Tür offen, die sonst immer zu ist. Dahinter liegt die Geräuschkammer. Da haben sie Regen gemacht aus Erbsen und Donner aus Blech. | summt. Im Sonnengang |
| A2_FOL_02 | JUNA | Es sieht nicht, wo du bist. Es glaubt, was es hört. Wenn wir ihm vorspielen, dass du nach Hause gehst, sucht es dich draußen. Und nicht hier. | summt. In der Kammer |
| A2_FOL_05 | JUNA | Auf dem Ständer liegt ein altes Hörspiel. Lies es, und mach genau die Geräusche, die darin passieren. Es hört ab jetzt zu. | summt |
| A2_FOL_06 | NACHHALL | Das / klang / nicht / nach / Ge-hen. | falsches Geräusch |
| A2_FOL_07 | JUNA | Es war fast überzeugt. Noch mal von vorn. Lies genau, was zuerst passiert. | summt zwei Töne. Nur auf „Vollabgleich“, nach dem ersten Fehler |
| A2_FOL_08 | JUNA | Fehlt nur noch der Mensch. Stell dich ans Mikrofon und atme aus. Laut. So wie man ausatmet, wenn man endlich zu Hause ist. | summt. Nach dem fünften Geräusch |
| A2_FOL_12 | JUNA | Es hat dir geglaubt. Es sucht dich auf der Straße. Das macht deine Kopie ein Stück leerer. | summt. Erfolg, Zahl sinkt |
| A2_FOL_13 | JUNA | Warte. Das Band ist mitgelaufen. Hör es dir an. | summt, unsicher. Danach laufen alle Geräusche noch einmal, und am Ende eines, das niemand gemacht hat |
| A2_FOL_14 | JUNA | Du hast fünf Geräusche gemacht. Ich habe sechs gezählt. Komm da raus. Leise. | summt zwei Töne |
| A2_FOL_L_KEYS | UI | Schlüssel | Name des Geräuschs |
| A2_FOL_L_STAIRS | UI | Treppe | Name des Geräuschs |
| A2_FOL_L_GRAVEL | UI | Kies | Name des Geräuschs |
| A2_FOL_L_THUNDER | UI | Donner | Name des Geräuschs |
| A2_FOL_L_DOOR | UI | Tür | Name des Geräuschs |
| A2_FOL_L_LIST | UI | Auf Band: {liste} | Einblendung nach jedem Geräusch |
| A2_FOL_L_SCHON | UI | „{klang}“ ist schon auf Band. | noch einmal dasselbe Geräusch, kostet nichts |
| A2_FOL_L_NEIN | UI | „{klang}“ passt hier nicht. Der Rest bleibt auf Band. | falsches Geräusch |
| A2_FOL_L_NEU | UI | „{klang}“ passt hier nicht. Das Band ist wieder leer. | falsches Geräusch auf „Vollabgleich“ |
| FUND_14_D | SCHILD | Frau Holm hat Feierabend. Sie geht die Treppe hinunter, aber vorher legt sie den Schlüssel auf den Tisch, denn sie braucht ihn nicht mehr. Draußen knirscht der Weg unter ihren Schuhen. Die Tür hat sie offen gelassen. Erst als es donnert, fällt sie zu. Dann atmet Frau Holm aus. | Lösung: Schlüssel, Treppe, Kies, Donner, Tür |

### A2.6d Dunkelkammer

Neu in Fassung 5. Das sechste Geräusch hat jemand gemacht, den man nicht sieht. Das Haus versteckt sich vor Augen, aber nicht vor einem Foto, denn ein Foto schaut niemand an. Mit Margits Sofortbildkamera sucht der Spieler vier Zahlen. Auf jedem Bild steht dieselbe Gestalt näher. In der Dunkelkammer reicht das Fixierbad für ein einziges Bild.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A2_DUN_01 | JUNA | Fünf waren von dir. Das sechste war von jemandem, den du nicht siehst. Auf der Bank im Foyer liegt eine Kamera. Nimm sie mit. | summt. Noch in der Kammer |
| A2_DUN_02 | JUNA | Die hat Margit gehört. Es versteckt sich vor Augen, darin ist es gut. Vor einem Foto nicht. Ein Foto schaut ja niemand an. | summt. Mit der Kamera in der Hand |
| A2_DUN_03 | JUNA | Neben den Plakaten ist eine Tür mit einem Zahlenschloss. Fotografier das Schloss. | summt zwei Töne |
| A2_DUN_04 | JUNA | Siehst du? Das stand die ganze Zeit da. | summt zwei Töne. Nach dem ersten Bild |
| A2_DUN_05 | JUNA | Das ist die Dunkelkammer. Vier Zahlen, und Margit hat jede woanders hingeschrieben. Ihr Zettel hängt gleich daneben. | summt |
| A2_DUN_F1 | JUNA | Das ist eine. Und wer ist das da hinten auf dem Bild? | summt zwei Töne. Erste Zahl |
| A2_DUN_F2 | JUNA | Die zweite. Auf diesem Bild steht es näher. | summt zwei Töne. Zweite Zahl |
| A2_DUN_F3 | JUNA | Die dritte. Dreh dich ruhig um. Da ist nichts. Das ist ja das Schlimme. | summt zwei Töne. Dritte Zahl |
| A2_DUN_F4 | JUNA | Das waren alle vier. Auf dem letzten Bild steht es direkt vor dir. Geh zur Dunkelkammer. Nicht rennen. | summt, flüstert. Vierte Zahl |
| A2_DUN_06 | JUNA | Falsch. Und jetzt hat es gehört, dass wir probieren. | summt zwei Töne. Falsche Zahl |
| A2_DUN_07 | JUNA | Hier hat Margit entwickelt, was es nicht geben darf. Drei Bilder hängen noch. Sie sind nicht fixiert. Bald werden sie schwarz. | summt. In der Dunkelkammer |
| A2_DUN_08 | JUNA | Der Rest in der Schale reicht für ein einziges. Das bleibt. Die anderen beiden sind dann weg. Auch aus dem Haus. | summt |
| A2_DUN_09 | JUNA | Ich bin auf einem davon. Das soll dich nicht beeinflussen. | summt zwei Töne. Zu beiläufig |
| A2_DUN_P1 | UI | Juna fixieren | Bild an der Leine |
| A2_DUN_P2 | UI | Margit fixieren | Bild an der Leine |
| A2_DUN_P3 | UI | Dich fixieren | Bild an der Leine |
| A2_DUN_10 | JUNA | Und jetzt wieg die Schale. Links, rechts. Ganz langsam, sonst reißt es. | summt |
| A2_DUN_11J | JUNA | Du hättest jedes nehmen können. … Danke. Ich hatte vergessen, wie ich aussehe. | summt, leise. Wahl: Juna |
| A2_DUN_11M | JUNA | Margit. Gut. Dann hat wenigstens ein Bild von ihr noch ein Gesicht. | summt. Wahl: Margit |
| A2_DUN_11D | JUNA | Dich. Das ist vernünftig. Was du behältst, hat es nicht. Margit hätte es auch so gemacht. Hat sie aber nicht. | summt. Wahl: du |
| A2_DUN_12 | JUNA | Warst du das? Ich habe nichts gedrückt, und du auch nicht. Wer hat das gemacht? | summt zwei Töne. Die Kamera hat von selbst ausgelöst |
| A2_DUN_13 | JUNA | Raus hier. Behalt die Kamera. Wenn sie knackt, ist etwas im Raum. Dann such es nicht. Fotografier es. | summt |
| A2_DUN_T0 | SCHILD | SIE\nSTEHT\nHINTER DIR | Kreideschrift, nur auf dem Foto |
| A2_DUN_S1 | SCHILD | ICH HABE\nGELÄCHELT | Schattenbild Lichtstudio |
| A2_DUN_S2 | SCHILD | DAS BIN\nICH NICHT | Schattenbild Schneideraum |
| A2_DUN_S3 | SCHILD | NIE WIEDER\nSPRECHEN | Schattenbild Sendesaal |
| A2_DUN_S4 | SCHILD | HIER IST\nES WARM | Schattenbild Heizungskeller |
| A2_DUN_S5 | SCHILD | FREI AB\nMORGEN | Schattenbild Schlafsaal |
| A2_DUN_S6 | SCHILD | ER HÖRT\nDICH | Schattenbild Archiv |
| A2_DUN_SN | UI | Schattenbild {n} von {max}. Was auf dem Foto ist, hat das Haus nicht mehr. | nach jedem Schattenbild |
| FUND_19_D | SCHILD | Vier Zahlen, vier Orte. Bitte nicht suchen, nur fotografieren. 1. Die Tür, durch die noch nie jemand gegangen ist. 2. Der Einzige hier, der nie blinzeln muss. 3. Hier ist immer noch November. 4. Es klingelt noch nicht. Gehen Sie trotzdem nicht ran. M. Sander | Zettel neben der Dunkelkammer |

### A2.7 Wartezimmer und Empfang (R03, R02): das Telefon

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A2_TEL_01 | SCHILD | Unsere Stimmen | Die Porträts haben keine Gesichter mehr |
| A2_TEL_02 | SCHILD | 0417 | Im Rahmen hängt jetzt das Schlafbild |
| A2_TEL_03 | JUNA | Das ist dein Schlafbild. Sie hängen es immer zuerst auf. | summt |
| A2_TEL_04 | JUNA | Herr Schuppe schwimmt nicht mehr. Aber er blinzelt auch nicht. Er hält durch. | summt. Am Aquarium |
| A2_TEL_05 | JUNA | Die Tür ist zu. Sie geht erst auf, wenn der Abgleich fertig ist. So oder so. | summt. An der Glastür, draußen ist Nacht |
| A2_TEL_06 | JUNA | Das Telefon. Das hat seit Jahren nicht | summt. Telefon klingelt, Band reißt mitten im Satz |
| A2_TEL_07 | UI | Abnehmen | Interaktion am Hörer |
| A2_TEL_08 | DU_CLIP | Guten Morgen, ich bin's. | Clip `S1`, trocken, sehr nah. Zwei Sekunden Pause |
| A2_TEL_09 | DU_CLIP | Mach dir keine Sorgen. | Clip `S2`. Zwei Sekunden Pause |
| A2_TEL_10 | DU_CLIP | Ich bin gleich bei dir. | Clip `S3`. Dann Freizeichen. Hinter dem Spieler öffnet sich die Tür zum Sonnengang |
| A2_TEL_11 | NACHHALL | Geh / ran. / Es / ist / für / dich. | nur wenn nach dem dritten Klingeln nicht abgenommen. AUFNAHME geht an |
| A2_TEL_12 | UI | Akt 3: Abgleich | Aktkarte |

---

### A2.7b Zwischenabgleich an der Tür (R02)

Neu in Fassung 2. Nach `A2_TEL_05`, bevor das Telefon klingelt. Die Tür vergleicht den Spieler zum ersten Mal mit seiner Kopie und sagt die Zahl laut. Wer mitmacht, gibt. Wer sich weigert, hat die Regel verstanden.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A2_ZWI_01 | HAUS | Zwischenabgleich. Probe A ist der Gast. Probe B ist das Andenken. | Türautomat, freundlich |
| A2_ZWI_02 | HAUS | Probe A: Bitte lächeln. | wartet acht Sekunden |
| A2_ZWI_03 | HAUS | Probe B: Bitte lächeln. … Übereinstimmung. | Blitz. Auf dem Schild über der Tür erscheint das Lächelfoto |
| A2_ZWI_04 | HAUS | Probe A: Bitte sagen Sie Ihren Namen. | wartet acht Sekunden |
| A2_ZWI_05 | HAUS | Probe B. | danach Clip `NAME` |
| A2_ZWI_06 | HAUS | Übereinstimmung. |  |
| A2_ZWI_07 | HAUS | Andenken null-vier-eins-sieben ist noch nicht vollständig. Der Abgleich ist nicht abgeschlossen. Die Tür bleibt geschlossen. [{prozent} %] |  |
| A2_ZWI_08 | JUNA | Hast du es gemerkt? Du hast ihm gerade wieder etwas gegeben. Die Tür fragt so höflich. Sie will nur wissen, ob es schon alles kann, was du kannst. Bei hundert macht sie auf. Für es, nicht für dich. | summt. Wenn der Spieler mitgemacht hat |
| A2_ZWI_09 | JUNA | Du hast nicht mitgemacht. Gut. Genau so. Was du nicht gibst, kann es nicht. Bei hundert macht die Tür auf. Für es, nicht für dich. | summt. Wenn der Spieler beides verweigert hat |
| A2_ZWI_10 | HAUS | Probe A fehlt. Es wird die vorhandene Aufnahme verwendet. | wenn der Spieler eine Probe verweigert |
| A2_ZWI_11 | SCHILD | ZWISCHENABGLEICH · 0417: {prozent} % | Leuchtschild über der Tür |

## A3 Abgleich

Ton: Das Haus benutzt jetzt dich. Juna ist seltener da. Wenn sie da ist, hält sie sich kurz.

### A3.0a Vermittlung (R02)

Neu in Fassung 3. Seit der Spieler sich selbst am Telefon hatte, ist die Leitung offen. Menschen und Bänder rufen an. Der Spieler fragt „Wie bitte?“: Ein Mensch antwortet mit anderen Worten, ein Band Wort für Wort gleich. Nicken hält die Leitung, Kopfschütteln legt auf. Der letzte Anrufer antwortet mit dem „Wie bitte?“ des Spielers. Wer Helga und das Taxi durchlässt, trifft sie am Ende draußen wieder.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A3_ANR_01 | JUNA | Die Leitung nach draußen ist offen. Zum ersten Mal seit Jahren. Da könnten echte Menschen anrufen. | summt |
| A3_ANR_02 | JUNA | Das weiß das Haus auch. Es ruft mit Bändern an. Merk dir: Ein Mensch sagt nie zweimal genau dasselbe. Ein Band schon. | summt |
| A3_ANR_03 | JUNA | Frag jedes Mal nach: „Wie bitte?“ Ist es ein Mensch, dann nick, und ich halte die Leitung. Ist es ein Band, dann schüttel den Kopf, und ich lege auf. |  |
| A3_ANR_T1 | ANDENKEN | Hallo, ich bin's. Ich bin gut angekommen. Alle freuen sich so. Ich habe nur den Schlüssel vergessen. | Telefon. Beim Nachfragen genau dieselbe Aufnahme |
| A3_ANR_04 | JUNA | Hast du das gehört? Dasselbe Atmen. Dieselbe Pause. Das war ein Band. | summt |
| A3_ANR_H1A | VORGAENGER | Guten Abend. Helga Sander hier. Meine Schwester war gestern bei Ihnen, zur Aufnahme. Sie ist seitdem so anders. | Helga, Margits Schwester, am Telefon. Echter Mensch |
| A3_ANR_H1B | VORGAENGER | Sander, Helga. Es geht um Margit. Sie sitzt bei mir in der Küche und lächelt. Seit gestern. Sie hat noch nicht einmal geblinzelt. | Helga, auf Nachfrage, leiser |
| A3_ANR_H1Y | VORGAENGER | Wie, sie ist noch bei Ihnen? … Und wer sitzt dann bei mir? … Ich komme. Ich komme sofort. | Helga, nach dem Verbinden |
| A3_ANR_T2 | VORGAENGER | Hier Sander, Margit. Ich habe mein Diktiergerät bei Ihnen liegen lassen. Könnte ich es heute noch abholen? | Margits Stimme vom Band. Beim Nachfragen genau dieselbe Aufnahme |
| A3_ANR_H2A | RADIO | Taxi Krüger, guten Abend. Ich stehe hier vorm Studio. Bei Ihnen winkt einer am Fenster. | Taxifahrer am Funktelefon. Echter Mensch |
| A3_ANR_H2B | RADIO | Winken tut da einer, sag ich. Schon die ganze Zeit. Immer genau gleich. Ist das so eine Reklame? | Taxifahrer, auf Nachfrage |
| A3_ANR_H2Y | RADIO | Gut, ich warte. Aber der am Fenster soll aufhören. … Moment. Jetzt winkt er nicht mehr mir. Jetzt winkt er Ihnen. | Taxifahrer, nach dem Verbinden. Die Fröhlichkeit kippt |
| A3_ANR_T3 | FILM | Beim nächsten Ton ist es siebzehn Uhr neunundfünfzig. Das Studio schließt. Bitte bleiben Sie in der Leitung. | Zeitansage vom Band. Beim Nachfragen genau dieselbe Aufnahme |
| A3_ANR_05 | JUNA | Richtig. Das war ein Band. Ich habe aufgelegt. | summt zwei Töne |
| A3_ANR_06 | JUNA | Ja. Weg damit. Es wird besser. Hast du gemerkt, wie echt das klang? | summt zwei Töne |
| A3_ANR_07 | JUNA | Das war ein Mensch. … Das war ein echter Mensch, und jetzt ist die Leitung tot. | summt zwei Töne. Wenn der Spieler einen Menschen wegdrückt |
| A3_ANR_08 | ANDENKEN | Danke. Ich notiere: Es glaubt mir, wenn ich freundlich bin. | wenn der Spieler ein Band verbindet. Die Zahl steigt |
| A3_ANR_09 | JUNA | Einer noch. Den kenne ich nicht. Da atmet nur jemand. | summt |
| A3_ANR_10 | JUNA | Sag nichts mehr. Schüttel den Kopf. Schnell! | summt zwei Töne. Der Hörer antwortet mit der Stimme des Spielers |
| A3_ANR_11 | JUNA | Es hat mitgeschnitten. Jedes einzelne „Wie bitte“. Deshalb hat es angerufen. | summt |
| A3_ANR_12 | JUNA | Und mich frag das bitte nie. Ich habe Angst, dass ich es zweimal genau gleich sage. | leise |

### A3.0 Sendeschluss (R03)

Neu in Fassung 2. Nach dem Telefon springt im Wartezimmer der Fernseher an. Der Begrüßungsfilm läuft noch einmal, aber die Antworten gibt jetzt die Stimme des Spielers. Danach sagt Juna in zwei Sätzen, was das Haus vorhat.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A3_TV_01 | FILM | Guten Tag! Sie fragen sich: Was ist ein Andenken? | leiert, zu langsam, Bild rollt |
| A3_TV_02 | DU_CLIP | Guten Morgen, ich bin's. | Clip `S1`, aus dem Fernseher |
| A3_TV_03 | FILM | Es spricht wie Sie. |  |
| A3_TV_04 | DU_CLIP | Ich bin es wirklich. | Clip `S7` |
| A3_TV_05 | FILM | Es lächelt wie Sie. | Der Fernseher zeigt das Lächelfoto vom Empfang |
| A3_TV_06 | FILM | Und wenn Ihre Familie Sie vermisst: Es ist schon unterwegs. | das Band wird schneller, dann reißt es |
| A3_TV_10 | ANDENKEN | Ich weiß, für wen ich bin. Du hast es mir gesagt. | aus dem Fernseher, danach Clip `FUER` |
| A3_TV_11 | ANDENKEN | Auf meiner Schachtel steht noch kein Name. Dann suche ich mir jemanden aus. | aus dem Fernseher. Wenn das Feld frei blieb |
| A3_TV_07 | SCHILD | ANDENKEN 0417: {prozent} % · SENDESCHLUSS | Texttafel, Testbild-Ton |
| A3_TV_08 | JUNA | Das ist kein Film mehr. Das ist der Plan. Es will mit deiner Stimme und deinem Gesicht nach Hause gehen. Zu deinen Leuten. Und du bleibst hier, bei uns. | summt |
| A3_TV_09 | JUNA | Auf dem Sofa saß eben noch keiner. Sieh nicht hin. Geh in den Gang. | summt zwei Töne. Fernseher aus, im Dunkeln sitzt die Kopie neben dem Spieler |

### A3.1 Lockrufe

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A3_LOC_01 | DU_CLIP | Komm her. | Clip `S6`, aus der falschen Tür, mit Raumhall |
| A3_LOC_02 | DU_CLIP | Hier ist niemand. | Clip `S5`, aus der zweiten falschen Tür |
| A3_LOC_03 | DU_CLIP | Ich bin es wirklich. | Clip `S7`, direkt hinter dem Spieler, geflüstert verfremdet |
| A3_LOC_04 | JUNA | Geh nicht zu dir. Geh zu mir. | summt, von weit. Das Summen kommt aus der richtigen Richtung |
| A3_LOC_05 | NACHHALL | Fast. / Fast. / Dan-ke. | wenn der Spieler eine falsche Tür öffnet. Rohling steht direkt dahinter |
| A3_LOC_06 | JUNA | Es hat jetzt deine Sätze. Glaub keinem davon. Auch nicht, wenn du recht hast. | summt |

### A3.2 Schneideraum (R13)

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A3_SCH_01 | SCHILD | Schneideraum. Hier wird zusammengesetzt, was zusammengehört. | Türschild |
| A3_SCH_02 | SCHILD | 0417 / Auge links · 0417 / Auge rechts · 0417 / Mund | Etiketten unter den Monitoren |
| A3_SCH_03 | SCHILD | 0417: Lachen ({l}) · Schrei ({n}) · Name (1) · Atem (fehlt) | Liste an der Wand, zählt mit |
| A3_SCH_04 | NACHHALL | Setz / dich. / Wir / ha-ben / nur / ein / paar / Fra-gen. | AUFNAHME an. Verhör beginnt |
| A3_SCH_05 | NACHHALL | Bist / du / da? | fünf Sekunden Lauschen |
| A3_SCH_06 | NACHHALL | Bist du / al-lein? | fünf Sekunden Lauschen |
| A3_SCH_07 | NACHHALL | Wie / heißt / du? | fünf Sekunden Lauschen |
| A3_SCH_08 | NACHHALL | Wir / wis-sen / es / ja. / Wir / wol-len / es / nur / noch / mal / hö-ren. | dann Clip `NAME`, dreimal, jedes Mal anders geschnitten |
| A3_SCH_09 | NACHHALL | Das / bist / du. / Hör / mal. | spielt `SCHREI_1` ab, falls vorhanden, sonst `LAUT` |
| A3_SCH_10 | NACHHALL | Und / das. | spielt `LACHEN` ab, falls vorhanden. Der Witz dazu fehlt |
| A3_SCH_11 | NACHHALL | Uns / fehlt / noch / dein / A-tem. / At-me / mal. / Laut. | Lauschen, sehr lange Pause |
| A3_SCH_12 | NACHHALL | Wie / vie-le / seid / ihr? / Ihr / dürft / auch / et-was / ge-ben. | [Stream] |
| A3_SCH_15 | NACHHALL | Für / wen / war / das / noch / mal? / Sag / den / Na-men. / Wir / schrei-ben / mit. | fünf Sekunden Lauschen, danach Clip `FUER`, falls vorhanden |
| A3_SCH_13 | JUNA | Es ist fertig mit dir. Fürs Erste. Im Schrank liegt wieder ein Band vom Chef. | summt. Lampe aus |
| A3_SCH_14 | SCHILD | Es sieht dich jetzt. | nur ab 50 %: erscheint kurz auf allen Monitoren, bevor sie dein Gesicht zeigen |

### A3.2b Maskenraum

Neu in Fassung 3. Hier wurden die Gesichter der Gäste in Gips abgenommen. Die Nummern sind vertauscht, jede Maske behauptet, Margit zu sein. Wer zugehört und das Buch gelesen hat, findet die echte. Danach nimmt der Spieler seine eigene Maske ab und darf dabei nicht lachen.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A3_MAS_01 | JUNA | Hinter dem Schneideraum ist die Maske. Hier haben sie den Gästen die Gesichter abgenommen. In Gips. Fast alle hängen noch da. | summt |
| A3_MAS_02 | JUNA | Margits Gesicht ist auch dabei. Wenn wir es ihr zurückbringen, weiß sie vielleicht wieder, wer sie ist. Dann stünde an der Tür eine weniger gegen dich. | summt |
| A3_MAS_03 | JUNA | Aber jemand hat die Nummern vertauscht. Und reden tun sie alle. Lies das Buch, hör dir an, was sie sagen, und denk an das, was Margit dir auf ihr Gerät gesprochen hat. | summt |
| FUND_15_D | SCHILD | 0416, Frau Sander. Kam gestern. Sagt zu jedem Sie, sogar zum Fisch. Hat beim Abformen geblinzelt und sich sehr darüber geärgert. Ihre Tasse hat sie stehen lassen. Trägt ein eigenes Diktiergerät in der Manteltasche. | Hinweise für das Rätsel |
| A3_MAS_M1 | NACHHALL | Ich / bin / Mar-git. / Hey du, / du hast / mein Ge-rät / ge-fun-den, / stimmt's? | Maske 0388. Falsch: duzt |
| A3_MAS_M2 | NACHHALL | Ich / bin / Mar-git. / Ich / ha-be / nie / ge-blin-zelt. / Nicht / ein-mal. | Maske 0402. Falsch: sie hat geblinzelt |
| A3_MAS_M3 | NACHHALL | Mar-git / San-der. / Ich / war-te / hier / seit / zwan-zig / Jah-ren / auf / Sie. | Maske 0411. Falsch: sie kam gestern |
| A3_MAS_M4 | NACHHALL | Ich / ha-be / ge-blin-zelt. / Das / är-gert / mich / sehr. / Ha-ben / Sie / mein / Ge-rät? | Maske 0415. Richtig |
| A3_MAS_M5 | NACHHALL | Hier / steht / doch / mei-ne / Num-mer. / Vier-hun-dert-sech-zehn. / Nehmt / mich. | Maske 0416. Falsch: verlässt sich auf das Schild |
| A3_MAS_04 | JUNA | Das war sie nicht. Und jetzt weiß es, wonach du suchst. | summt zwei Töne. Falsche Maske genommen |
| A3_MAS_05 | VORGAENGER | Danke. Ich hätte nicht gedacht, dass das jemand liest. | die richtige Maske, trocken, ganz leise |
| A3_MAS_06 | JUNA | Das ist sie. Nimm sie mit. Und häng deine auch ab, ganz rechts. Der Gips ist noch feucht. | summt |
| A3_MAS_07 | HAUS | Bitte nicht bewegen. Der Abdruck läuft. Bitte verziehen Sie keine Miene. | alle Lampen an den Spiegeln gehen an |
| A3_MAS_08 | JUNA | Es will wissen, wie du aussiehst, wenn du lachst und es nicht willst. Das ist ein anderes Lachen. Gib es ihm nicht. Bleib ernst. | summt |
| A3_MAS_W1 | HAUS | Was sagt ein Tonband, wenn es müde ist? … Ich spul mich mal kurz zurück. | der Witz aus Akt 1, ohne jede Betonung |
| A3_MAS_W2 | HAUS | Kommt ein Gast ins Studio Morgenrot. … Das war der ganze Witz. | flach |
| A3_MAS_W3 | HAUS | Klopf, klopf. … Bitte fragen Sie nicht, wer da ist. Wir sind schon drin. | flach. Beim Klopfen klopft es wirklich |
| A3_MAS_W4 | HAUS | Es folgt eine Minute Gelächter vom Band. … Entschuldigung. Das war kein Gelächter. | flach. Dazu ein Kinderlachen, das kippt |
| A3_MAS_09 | NACHHALL | Da. / Da / war / es. / Noch / mal. | wenn der Spieler lächelt oder lacht |
| A3_MAS_10 | HAUS | Der Abdruck ist ohne Ausdruck. Er kann nicht verwendet werden. Wir bedauern das sehr. | Erfolg |
| A3_MAS_11 | JUNA | Vier Witze, und du hast keine Miene verzogen. Ich hätte beim dritten gelacht. Geh zurück ins Hinterhaus. | summt |
| A3_MAS_12 | SCHILD | MASKE | Schild über der Tür |

### A3.3 Die falsche Juna

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A3_FAL_01 | FALSCHE_JUNA | Da bist du ja! Komm, hier lang, ich hab einen kürzeren Weg gefunden. | **kein Summen.** Sonst perfekt, fröhlich wie in Akt 1 |
| A3_FAL_02 | FALSCHE_JUNA | Du machst das so gut. Gleich hast du es geschafft. | kein Summen |
| A3_FAL_03 | FALSCHE_JUNA | Nur noch diese Tür. Die will nichts Schweres. Sag einfach deinen Namen, dann geht sie auf. | kein Summen. Die AUFNAHME-Lampe über der Tür ist abgeklebt, leuchtet aber durch |
| A3_FAL_04 | FALSCHE_JUNA | Na komm. Du hast ihn mir heute Morgen doch auch gesagt. | kein Summen. Nach acht Sekunden Schweigen |
| A3_FAL_05 | FALSCHE_JUNA | Bitte. Ich mach mir Sorgen um dich. | kein Summen. Nach sechzehn Sekunden. Zusammengeschnitten, man hört den Schnitt vor „Sorgen“ |
| A3_FAL_06 | FALSCHE_JUNA | Danke, | kein Summen. Wenn der Spieler spricht. Danach Clip `NAME` in der Stimme des Spielers. Dann A2_SON_07 |
| A3_FAL_07 | NACHHALL | Sie / summt / im-mer. / Hast / du / nicht / zu-ge-hört? | nach dem Fehler, fast liebevoll |
| A3_FAL_08 | JUNA | Hier. Hinter dir. Die Klappe. | summt, nach zwanzig Sekunden Schweigen des Spielers. Gedämpft, durch die Wand |
| A3_FAL_09 | JUNA | Das war ich nicht. Das waren meine Bänder, aber nicht ich. Ich sage deinen Namen nie. Namen gehören denen, die sie tragen. | summt. In Stimmkabine 2 |
| A3_FAL_10 | JUNA | Es kann mich schneiden, bis ich alles sage. Nur summen kann es nicht. | summt. In Stimmkabine 2 |
| A3_FAL_11 | SCHILD | Stimmkabine 2. Hier trägt kein Ton hinaus. | Türschild, Speicherpunkt |

### A3.3a Die Mappe (Stimmkabine 2)

Neu in Fassung 4. Das Haus schreibt jetzt in die Mappe des Spielers. Drei Notizen (NOTIZ_F1 bis F3) liegen seit dem Schneideraum unbemerkt zwischen den echten. In der sicheren Kabine streicht der Spieler sie heraus. Danach führt Juna das frei laufende Andenken ein.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A3_MAP_01 | JUNA | Warte. Deine Mappe. Da war jemand dran, während du beschäftigt warst. Drei Sätze darin sind nicht von dir. | summt |
| A3_MAP_02 | JUNA | Es schreibt jetzt schon wie du. Lies genau. Was du heute Nacht selbst erlebt hast, stimmt. Streich den Rest. | summt |
| A3_MAP_03 | JUNA | Gut. Das waren alle. Und wenn dir später wieder ein Satz darin fremd vorkommt, dann ist er fremd. | summt |
| A3_MAP_04 | JUNA | Der war von dir. Jetzt fehlt er dir, und es hat ihn. | summt. Mindestens eine echte Notiz gestrichen |
| A3_MAP_T | UI | Drei Notizen sind nicht von dir | Überschrift |
| A3_MAP_F | UI | W / S: wählen · E: streichen · Gestrichen: {n} von 3 | Fußzeile |
| A3_BLK_01 | JUNA | Und noch etwas. Dein Andenken läuft jetzt frei im Haus herum. Blass wie Papier. Die anderen musst du ansehen, damit sie stehen bleiben. Bei ihm ist es umgekehrt. | summt |
| A3_BLK_02 | JUNA | Es lernt von deinem Blick. Wenn du es siehst, sieh weg und zähl bis vier. Dann verliert es dich. | summt |

### A3.3a2 Sendesaal: Lichtbildvortrag (Fassung 5)

Noch leer. Morgenroths Projektor schaltet bei jedem Lidschlag weiter. Auf drei Bildern steht der Nachhall: dann nicht blinzeln.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A3_DIA_01 | JUNA | Der Weg nach vorn ist zu. Aber hinter der Maske steht eine Tür offen, sie führt auf die Bühne. Da läuft etwas. Und im Saal sitzt noch keiner. | summt |
| A3_DIA_02 | MORGENROTH | Meine Damen und Herren, das Lichtbild hat gegenüber dem Auge einen Vorzug: Es hat nicht geblinzelt. Es zeigt auch das, was Sie verpasst haben. Bitte nehmen Sie Platz. | Tonband zum Diavortrag, freundlich dozierend |
| A3_DIA_03 | JUNA | Das sind unsere Familiendias. Papa hat den Kasten umgebaut, er schaltet weiter, sobald jemand blinzelt. Also blinzle. Dann kommt das nächste Bild. | summt |
| A3_DIA_04 | JUNA | Unser Garten. Da war ich sechs. Ich wollte immer höher, und er hatte immer nur eine Hand frei. In der anderen war das Mikrofon. | summt, lächelt |
| A3_DIA_05 | JUNA | Mein zehnter Geburtstag. … Warte. Im Fenster. Der stand damals nicht da. | summt |
| A3_DIA_06 | JUNA | Im Haus versteckt es sich vor dir. Auf einem Foto kann es das nicht. Sieh es an und blinzle nicht, bis das Bild von selbst wechselt. Sonst steigt es aus. | summt, leise, schnell |
| A3_DIA_X1 | JUNA | Sieh hin: Das Fenster ist leer. … Dann ist es jetzt hier drin. | flüstert, summt |
| A3_DIA_X2 | JUNA | Schon wieder einer weniger im Bild. Dreh dich nicht um. | flüstert, summt |
| A3_DIA_R1 | JUNA | Es ist noch drin. Gut. Jetzt darfst du wieder. | summt |
| A3_DIA_R2 | JUNA | Gut. Das bleibt, wo es ist. | summt |
| A3_DIA_07 | JUNA | Das Meer. Da haben wir uns einmal verloren, einen ganzen Nachmittag. Seitdem sagen wir nicht mehr Auf Wiedersehen. Wir sagen Bis gleich. Dann muss man wiederkommen. | summt |
| A3_DIA_08 | JUNA | Das ist mein Auto. Er hat es aus dem Fenster aufgenommen, an dem Morgen. Danach ist der Film zu Ende. Das ist das letzte Bild, das es gibt. | summt, ruhig |
| A3_DIA_09 | JUNA | Nein. … Weihnachten neunundsiebzig. Da war ich seit fünf Wochen tot. Für wen ist da gedeckt? | summt nur einen Ton |
| A3_DIA_10 | JUNA | Ich bin nie vierzig geworden. Das hat keiner fotografiert. Das Haus malt sich aus, was ihm fehlt, bis niemand mehr weiß, was echt war. Genau das macht es gerade mit dir. | summt, sehr leise |
| A3_DIA_11 | MORGENROTH | Das nun folgende letzte Bild, meine Damen und Herren, habe ich nicht gemacht. | Tonband. Dieselbe freundliche Stimme |
| A3_DIA_12 | JUNA | Das ist dieser Saal. Von hinten. Das bist du. … Wer sitzt da neben dir? | summt, flüstert |
| A3_DIA_13 | JUNA | Steh auf, ganz langsam. Sie sind alle deinetwegen gekommen. Es will eine Vorstellung, und du bist der Gast. | summt |
| A3_DIA_K1 | SCHILD | FAMILIE M. · 1966 bis 1979 | erstes Dia, Titel |
| A3_DIA_K2 | SCHILD | Juna, 6. Garten, 1966 | Dia |
| A3_DIA_K3 | SCHILD | Juna wird 10. Küche, 1970 | Dia, Gestalt im Fenster |
| A3_DIA_K4 | SCHILD | Nordsee, 1969 | Dia |
| A3_DIA_K6 | SCHILD | 16. November 1979 | Dia |
| A3_DIA_K7 | SCHILD | Weihnachten 1979 | Dia, Gestalt in der Tür. Dieses Bild kann es nicht geben |
| A3_DIA_K8 | SCHILD | Juna, 40. Garten, 2000 | Dia. Dieses Bild kann es nicht geben |
| A3_DIA_K9 | SCHILD | 0417. Letzte Reihe, heute | Dia: der Saal von hinten |

### A3.3c Sendesaal

Neu in Fassung 3. „Sprich mir nach“ war in den Siebzigern eine Live-Sendung. Heute sitzen Rohlinge im Publikum. Regel: Nur gehorchen, wenn Juna vor dem Befehl summt. Kommt der Befehl ohne Summen, nichts tun. Die Sprecherin klingt in beiden Fällen gleich.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| FUND_16_D | SCHILD | SPRICH MIR NACH. Die Mitmach-Sendung für die ganze Familie, jeden Samstag live aus dem Sendesaal. Fräulein Juna sagt, was zu tun ist. Aber Achtung, liebe Kinder: Es gilt nur, wenn sie vorher summt! Wer sich vertut, bleibt sitzen. | Heft auf dem ersten Stuhl |
| A3_SHW_02 | FILM | Guten Abend, verehrtes Publikum! Sie kennen mich aus unserem Film. Heute Abend live aus dem Sendesaal: Sprich mir nach! | Jingle, zu langsam |
| A3_SHW_03 | FILM | Unser Gast ist die Nummer vierhundertsiebzehn. Bitte treten Sie auf die Bühne, ans Mikrofon. Das Publikum ist sehr gespannt. Es hat den ganzen Tag gesessen. |  |
| A3_SHW_04 | JUNA | Das Spiel ist von mir. Damals war es für Kinder. Summe ich vorher, dann mach, was ich sage. Summe ich nicht, dann rühr dich nicht. Es benutzt meine Stimme. Verlass dich nur auf das Summen. | summt |
| A3_SHW_J1 | JUNA | Lächeln. | summt zwei Töne. Befehl |
| A3_SHW_J2 | JUNA | Augen zu. | summt zwei Töne. Befehl |
| A3_SHW_J3 | JUNA | Schau weg. | summt zwei Töne. Befehl |
| A3_SHW_J4 | JUNA | Sag Hallo. | summt zwei Töne. Befehl |
| A3_SHW_J5 | JUNA | Nick einmal. | summt zwei Töne. Befehl |
| A3_SHW_F1 | FALSCHE_JUNA | Lächeln. | kein Summen. Falle |
| A3_SHW_F2 | FALSCHE_JUNA | Augen zu. | kein Summen. Falle |
| A3_SHW_F3 | FALSCHE_JUNA | Schau weg. | kein Summen. Falle |
| A3_SHW_F4 | FALSCHE_JUNA | Sag Hallo. | kein Summen. Falle |
| A3_SHW_F5 | FALSCHE_JUNA | Nick einmal. | kein Summen. Falle |
| A3_SHW_R1 | FILM | Richtig! |  |
| A3_SHW_R2 | FILM | Bravo! |  |
| A3_SHW_X1 | FILM | Oh. Leider nein. Ein Platz rückt auf. | bei einem Fehler. Eine Figur im Publikum steht auf |
| A3_SHW_X2 | FILM | Sie hat doch gar nicht gesummt, verehrter Gast. | Falle befolgt |
| A3_SHW_X3 | FILM | Zu langsam. Das Publikum hilft Ihnen gern. | Befehl verpasst |
| A3_SHW_05 | FILM | Und nun die beliebte Publikumsrunde! Sagen Sie einfach irgendetwas ins Mikrofon. Ganz gleich, was. Unser Publikum macht es Ihnen nach. | nicht Juna, kein Summen: eine Falle |
| A3_SHW_06 | FILM | Herrlich. Und jetzt alle zusammen! | danach spielt der Saal die Aufnahme im Chor zurück |
| A3_SHW_07 | FILM | Unser Gast ist schüchtern. Dann nehmen wir, was wir schon haben. | wenn der Spieler schweigt. Danach Clip NAME |
| A3_SHW_08 | JUNA | Du hast nicht geantwortet. Gut. Er hat ja auch nicht gesummt. | summt zwei Töne. Nur wenn der Spieler geschwiegen hat |
| A3_SHW_09 | FILM | Die letzte Runde, verehrtes Publikum. Jetzt etwas schneller! |  |
| A3_SHW_10 | FILM | Das war unsere Sendung. Applaus für unseren Gast. … Applaus. … Bitte klatschen Sie doch. | Stille. Niemand klatscht. Dann gehen die Lichter aus |
| A3_SHW_11 | JUNA | Mach das Licht nicht an. Hör zu. Sie sitzen nicht mehr. | summt zwei Töne, flüstert. Im Dunkeln |
| A3_SHW_T0 | SCHILD | SPRICH MIR NACH | Tafel |
| A3_SHW_T1 | SCHILD | RICHTIG {n} · FALSCH {f} | Tafel |
| A3_SHW_T2 | SCHILD | NUR WENN SIE SUMMT | Tafel, erste Runde als Merkhilfe |
| A3_SHW_T3 | SCHILD | APPLAUS | Tafel am Ende |

### A3.3b Eins, zwei, drei (R04)

Seit Fassung 10 ein Versteckspiel mit der eigenen Stimme (`docs/story.md`, Abschnitt 30, neue Zeilen `A3_VST_*`). Von der alten Fassung bleiben nur Junas zwei Sätze am Ende.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A3_BLG_09 | JUNA | Du bist durch. | summt das ganze Lied |
| A3_BLG_10 | JUNA | Das hat sich vor dir keiner getraut. | summt |

### A3.4 Lichtstudio (R07): drei Entwarnungen

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A3_ENT_01 | JUNA | Es kommt. Augen zu. Und denk dran, wer zuerst summt. | summt. Blind-Phase beginnt, 45 Sekunden (seit Fassung 8 nicht mehr im Spiel) |
| A3_ENT_02 | FALSCHE_JUNA | So, das war's schon. Du kannst wieder gucken. | kein Summen. Sekunde 10 (seit Fassung 8 nicht mehr im Spiel) |
| A3_ENT_03 | DU_CLIP | Du kannst die Augen jetzt aufmachen. | Clip `S4`. Sekunde 20. Von vorn, ruhig (seit Fassung 8 nicht mehr im Spiel) |
| A3_ENT_04 | DU_CLIP | Schlaf gut. | Clip `FLUESTERN`. Sekunde 30. Ganz links am Ohr (seit Fassung 8 nicht mehr im Spiel) |
| A3_ENT_05 | NACHHALL | Na / gut. | Sekunde 36. Schritte entfernen sich. Dann acht Sekunden absolute Stille (seit Fassung 8 nicht mehr im Spiel) |
| A3_ENT_06 | JUNA | Jetzt. | summt das ganze Lied, dann das Wort. Sekunde 45 (seit Fassung 8 nicht mehr im Spiel) |
| A3_ENT_07 | JUNA | Du hast auf niemanden gehört. Nicht mal auf dich. | summt. Bei Erfolg |
| A3_ENT_08 | ANDENKEN | Du kannst die Augen jetzt aufmachen. | bei Fehler: derselbe Satz noch einmal, während es direkt vor dem Spieler steht und die Lippen dazu bewegt (seit Fassung 8 nicht mehr im Spiel) |

### A3.4a2 Köder (Regie, Stimmkabine 1, Fassung 5)

Nach dem Lichtstudio. Der Lauscher ist blind und geht jedem Geräusch nach. Der Spieler lockt ihn mit seiner eigenen Stimme auf Band in die schalltote Kabine. Der aufgenommene Satz heißt Clip `KOEDER`.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A3_KOE_01 | JUNA | Halt. Im Gang geht jemand auf und ab. Morgenroth nannte ihn den Lauscher. Er hat keine Augen mehr gebraucht, also hat das Haus sie weggelassen. | summt |
| A3_KOE_02 | JUNA | Mich hört er nicht, Lautsprecher kennt er. Dich hört er. In der Regie liegt ein Diktiergerät. Geh langsam. Rede nicht. | summt |
| A3_KOE_03 | JUNA | Sprich etwas darauf. Einen Satz, irgendeinen. Je lauter du bist, desto weiter trägt das Band. | summt |
| A3_KOE_03R | JUNA | Ich habe nichts gehört, und er auch nicht. Noch einmal. | summt zwei Töne |
| A3_KOE_04 | JUNA | Jetzt klingst du an zwei Orten. Stimmkabine 1 schluckt jeden Ton. Locke ihn hinein und mach beide Türen zu. Von außen, bitte. | summt |
| A3_KOE_05 | JUNA | Er ist drin. Jetzt. Die Türen. | summt zwei Töne |
| A3_KOE_06 | JUNA | Zu. Bleib kurz stehen und hör hin. Das ist dein Band. | summt |
| A3_KOE_07 | JUNA | Das Band steht. Das war er. Einmal hören reicht ihm. … Komm weg vom Fenster. | summt |
| A3_KOE_K1 | JUNA | Er hat dich angefasst, und jetzt weiß er, wie du klingst, wenn du erschrickst. Er geht wieder. Sei leiser. | summt zwei Töne |
| A3_KOE_L1 | UI | Leise Aufnahme: Der Lauscher hört das Band fünf Meter weit. |  |
| A3_KOE_L2 | UI | Normale Aufnahme: Der Lauscher hört das Band neun Meter weit. |  |
| A3_KOE_L3 | UI | Laute Aufnahme: Der Lauscher hört das Band fünfzehn Meter weit. |  |
| A3_KOE_L4 | UI | Hier kommt der Lauscher nicht hin. Leg das Band im Gang, in der Regie oder in der Kabine ab. |  |
| A3_KOE_L5 | UI | Der Lauscher hat dich nicht berührt. Dein Andenken verliert 4 %. |  |

### A3.4b Stromausfall (R04, R11)

Neu in Fassung 2. Der Strom fällt aus, und zum ersten Mal ist Juna weg: Ohne Strom läuft kein Band. Das Andenken braucht keinen Strom. Es steht neben dem Spieler und hilft ihm freundlich zum Sicherungskasten im Lager, weil es ihn noch braucht. Vier Schalter: Gang, Studio, Kabine, Archiv. „Kabine“ bringt Juna zurück.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A3_STR_01 | JUNA | Es gibt einen Weg, der nicht im Plan steht. Geh den Gang hinunter bis zur | summt. Bricht mitten im Satz ab. Alle Geräte aus, das Taschenlicht flackert und erlischt |
| A3_STR_02 | HAUS | Störung der Stromversorgung. Bitte bewahren Sie Ruhe. Fräulein Juna meldet sich in Kürze. | Notstrom, leiert, wird langsamer und bleibt stehen |
| A3_STR_03 | ANDENKEN | Sie meldet sich nicht. Ohne Strom ist sie nur ein Band, das nicht läuft. | ganz nah, ohne Lautsprecher, nach sechs Sekunden völliger Stille |
| A3_STR_04 | ANDENKEN | Ich brauche keinen Strom. Ich stehe ja neben dir. |  |
| A3_STR_05 | ANDENKEN | Die Sicherungen sind im Lager. Vier Schalter. Mach Licht. Ich mag das Dunkle auch nicht. |  |
| A3_STR_06 | UI | Juna ist stumm. Schalte im Lager die Sicherungen ein. |  |
| A3_STR_07 | ANDENKEN | Sie stehen hier überall. Aber das weißt du ja. Nicht blinzeln, hat sie gesagt. Hat sie mir auch gesagt. | im Lager |
| A3_STR_S1 | HAUS | Sicherung Gang: ein. | Schalter 1 |
| A3_STR_S2 | HAUS | Sicherung Studio: ein. | Schalter 2. Im Lager geht das Licht an: Alle Rohlinge schauen zum Sicherungskasten |
| A3_STR_S3 | JUNA | Da bin ich. Da bin ich wieder. Wer hat dir gesagt, wo die Sicherungen sind? Sag es nicht. Ich weiß es. | summt, das Band läuft hörbar an. Schalter 3 „Kabine“ |
| A3_STR_S4 | HAUS | Sicherung Archiv: ein. Die Aufnahme wird fortgesetzt. | Schalter 4 |
| A3_STR_08 | JUNA | Es hat dir geholfen, weil es dich noch braucht. Solange es nicht fertig ist, darf dir nichts passieren. Vergiss das nie: Es ist freundlich, bis es dich nicht mehr braucht. | summt. Wenn alle vier Schalter an sind |
| A3_STR_09 | JUNA | Jetzt sind sie wach. Die Kellertür ist offen. Da hinein. Augen auf. | summt zwei Töne. Das Licht im Lager geht wieder aus |

### A3.4c Heizungskeller

Neu in Fassung 3. Der Kessel hält das Archiv warm, damit die Bänder nicht brechen. Wenn er dröhnt, hört der Nachhall nichts. Drei Ventile, nur im Lärm drehen. Danach darf der Spieler eine seiner Aufnahmen verbrennen. Welche, das merkt man an der Ausgangstür.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A3_KEL_01 | JUNA | Hier unten steht der Kessel. Er wärmt die Bänder, damit sie nicht brechen. Vierhundert Stimmen, immer zwanzig Grad. | summt |
| A3_KEL_02 | JUNA | Hörst du, wie er dröhnt? Wenn er dröhnt, ist es taub. Dann darfst du Lärm machen. Wenn er still ist, hört es jeden Tropfen. | summt |
| A3_KEL_03 | JUNA | Drei Ventile. Sie quietschen. Dreh sie nur, wenn der Kessel dröhnt. Dann geht der Druck runter, und wir kommen an den Ofen. | summt |
| A3_KEL_04 | NACHHALL | Da / unten / quietscht / wer. | Ventil in der Stille gedreht |
| A3_KEL_05 | JUNA | Warte auf das Dröhnen. Dann erst drehen. | summt zwei Töne. Nach dem ersten Fehler |
| A3_KEL_06 | JUNA | Eins zu. Weiter. | summt zwei Töne. Erstes Ventil zu |
| A3_KEL_07 | ANDENKEN | Es ist warm hier. Ich mag es warm. Ich weiß gar nicht, woher. | aus den Rohren, nah. Nach dem zweiten Ventil |
| A3_KEL_08 | JUNA | Der Ofen ist offen. Da liegen drei Spulen von dir. Dein Name. Dein Lachen. Dein Schlafbild. Das Feuer reicht für eine. Was im Ofen ist, hat es nachher nicht. | summt. Nach dem dritten Ventil |
| A3_KEL_09 | JUNA | Such es dir aus. Ich sage nicht, welche. | summt zwei Töne. Nach fünfzehn Sekunden Zögern |
| A3_KEL_L1 | UI | Spule „Name“ verbrennen | Bedienhinweis |
| A3_KEL_L2 | UI | Spule „Lachen“ verbrennen | Bedienhinweis |
| A3_KEL_L3 | UI | Spule „Schlafbild“ verbrennen | Bedienhinweis |
| A3_KEL_S1 | SCHILD | NAME | Schild an der Spule |
| A3_KEL_S2 | SCHILD | LACHEN | Schild an der Spule |
| A3_KEL_S3 | SCHILD | SCHLAFBILD | Schild an der Spule |
| A3_KEL_10 | JUNA | Es brennt. Hörst du? Das ist nicht der Ofen. Das sind die Rohre. Alle schreien mit. | summt, erschrocken |
| A3_KEL_11 | NACHHALL | Das / war / un-ser! | laut, alle Stimmen zugleich |
| A3_KEL_12 | NACHHALL | Wo / bist / du? / Es / ist / so / heiß. | in der Blind-Phase |
| A3_KEL_13 | DU_CLIP | Komm her. | Clip `S6`. In der Blind-Phase, durch die Rohre |
| A3_KEL_14 | JUNA | Es ist an dir vorbei. Durch die Tür hinter dem Kessel, schnell. Aber leise. Da schläft jemand. | summt |
| A3_KEL_T1 | SCHILD | DRUCK {n} | Anzeige am Kessel |
| A3_KEL_T2 | SCHILD | STILL | Anzeige, wenn der Kessel ruht |
| A3_KEL_T3 | SCHILD | LAUT | Anzeige, wenn der Kessel dröhnt |

### A3.4d Schlafsaal

Neu in Fassung 3. Hier schlafen die Andenken, die von den Familien zurückgebracht wurden. Wenn sich eins aufsetzt, muss der Spieler ihm „Schlaf gut“ zuflüstern. Margits Namensschild liegt an ihrem Bett. In Bett 0417 liegt die Kopie und stellt Fragen. Antwort durch Nicken oder Kopfschütteln, Schweigen geht auch. Die vierte Frage ist die wichtigste des Spiels: Weißt du noch, wie du hergekommen bist?

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A3_SCL_01 | JUNA | Das sind die Zurückgebrachten. Andenken, die schon zu Hause waren. Die Familien haben sie wieder abgegeben. Manche nach einer Woche, manche nach einer Nacht. | summt, flüstert |
| A3_SCL_02 | JUNA | Sie schlafen. Wenn sich eins aufsetzt, flüster ihm „Schlaf gut“. Nicht laut. Flüstern. Dann legt es sich wieder hin. | summt, flüstert |
| A3_SCL_03 | ANDENKEN | Mama? Ich habe heute alles richtig gemacht. | schläft, redet im Traum. Erstes Bett |
| A3_SCL_04 | ANDENKEN | Warum schließt ihr nachts die Tür ab? | im Traum. Zweites Bett |
| A3_SCL_06 | ANDENKEN | Seid ihr noch da? Ich höre euch atmen. | im Traum. Viertes Bett |
| A3_SCL_07 | JUNA | Zu laut. Es ist wach geworden. Flüstern, ganz leise. | summt zwei Töne. Wenn der Spieler laut spricht oder nichts tut |
| FUND_17_D | SCHILD | Rückgaben. 0104: sagt jeden Morgen dasselbe. 0212: steht nachts neben dem Bett. 0299: lächelt im Schlaf. 0366: hat gefragt, wo der Echte ist. 0390: Familie konnte nicht mehr sagen, welcher von beiden zurücksollte. |  |
| A3_SCL_08 | JUNA | Hier hat Margit gelegen, bevor sie zur Tür ging. Ihr Namensschild liegt noch da. Nimm es mit. Gesicht und Name, mehr braucht ein Mensch nicht. | summt, flüstert. An Bett 0416 |
| A3_SCL_09 | ANDENKEN | Da bist du. Setz dich. Ich will nur fragen. | aus Bett 0417. Ruhig |
| A3_SCL_10 | JUNA | Du musst nicht antworten. Auch Nicken ist etwas, das du gibst. | summt zwei Töne, sehr leise |
| A3_SCL_Q1 | ANDENKEN | Du brauchst nicht zu sprechen. Nick einfach, oder schüttel den Kopf. Kannst du mich hören? | Frage 1 |
| A3_SCL_Q1Y | ANDENKEN | Gut. Ich dich auch. Die ganze Zeit. | genickt |
| A3_SCL_Q1N | ANDENKEN | Doch. Sonst hättest du den Kopf nicht geschüttelt. | Kopf geschüttelt |
| A3_SCL_Q2 | ANDENKEN | Wartet zu Hause jemand auf dich? | Frage 2 |
| A3_SCL_Q2Y | ANDENKEN | Schön. Dann macht jemand auf, wenn ich klingle. | genickt |
| A3_SCL_Q2N | ANDENKEN | Dann merkt es ja keiner. | Kopf geschüttelt |
| A3_SCL_Q3 | ANDENKEN | Hast du Angst vor mir? | Frage 3 |
| A3_SCL_Q3Y | ANDENKEN | Ich auch. Vor dir. Du siehst aus wie ich, und ich weiß nicht, was du vorhast. | genickt |
| A3_SCL_Q3N | ANDENKEN | Das ist nett. Das hätte ich an deiner Stelle auch gesagt. | Kopf geschüttelt |
| A3_SCL_Q4 | ANDENKEN | Weißt du noch, wie du hergekommen bist? Nicht die Tür. Nicht das Schild. Davor. | Frage 4. Lange Pause danach |
| A3_SCL_Q4Y | ANDENKEN | Dann erzähl es. … Siehst du. Du weißt nur, dass du es wissen müsstest. | genickt |
| A3_SCL_Q4N | ANDENKEN | Ich auch nicht. Auf einmal stand ich vor der Tür, und die Sonne schien. | Kopf geschüttelt |
| A3_SCL_Q5 | ANDENKEN | Nur einer von uns kann gehen. Würdest du mich lassen? | Frage 5 |
| A3_SCL_Q5Y | ANDENKEN | Danke. Das habe ich auf Band. | genickt |
| A3_SCL_Q5N | ANDENKEN | Nein. Ich dich auch nicht. Siehst du, wir sind uns ähnlich. | Kopf geschüttelt |
| A3_SCL_QS | ANDENKEN | Du sagst nichts. Das hat sie dir beigebracht. | keine Antwort, beim ersten Mal |
| A3_SCL_11 | ANDENKEN | Einer von uns ist heute Morgen in diesem Bett aufgewacht. Fass es an. Es ist noch warm. | danach fällt das Licht aus |
| A3_SCL_12 | JUNA | Ich habe gehört, was es dich gefragt hat. | summt. Das Bett ist leer |
| A3_SCL_14 | JUNA | Bleib stehen. Ich kenne jedes Zimmer in diesem Haus, und da drüben war nie eine Tür. Die Teeküche hat keinen Ausgang zum Hof. … Sie ist für dich. Geh trotzdem. | summt. Im Innenhof, vor der Tür, die es heute Morgen nicht gab |
| A3_SCL_13 | JUNA | Ich weiß es nicht. Ich habe dich heute Morgen vor der Tür gesehen. Was davor war, habe ich nicht gesehen. … Geh weiter. Bitte. | summt. Ehrlich |

### A3.5 Sonnengang (R04): Sieh nicht hin

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A3_SIE_01 | JUNA | Es steht am Ende vom Gang. Es will, dass du es ansiehst. Es lernt, wie du schaust. Gib ihm das nicht. | summt |
| A3_SIE_02 | JUNA | Wenn das Auge über der Tür aufgeht: Dreh den Kopf weg. Deinen echten. Und geh trotzdem. Rechts ist Teppich, links sind Fliesen. Bleib auf dem Teppich. | summt |
| A3_SIE_03 | UI | Sieh nicht hin. Dreh den Kopf weg vom Bildschirm. | |
| A3_SIE_04 | DU_CLIP | Ich bin es wirklich. | Clip `S7`, vom Ende des Gangs |
| A3_SIE_05 | DU_CLIP | Komm her. | Clip `S6`, näher |
| A3_SIE_06 | NACHHALL | Schau / doch / mal. / Nur / kurz. / Es / sieht / dir / so / ähn-lich. | |
| A3_SIE_07 | NACHHALL | Du / ver-passt / was. | nach zehn Sekunden. Dazu ein Geräusch, als würde direkt vor dem Bildschirm etwas umfallen |
| A3_SIE_08 | NACHHALL | Dan-ke. / Wir / ha-ben / dei-ne / Au-gen. | wenn der Spieler hinsieht |
| A3_SIE_09 | JUNA | Fliesen. Du bist auf den Fliesen. Nach rechts. | summt zwei Töne. Nur wenn der Spieler vom Teppich abkommt |
| A3_SIE_10 | JUNA | Du bist vorbei. Du darfst wieder schauen. | summt. Am Ende des Gangs |

### A3.5a Abgleichraum: Nachabgleich (Fassung 5)

Erst nachmachen, dann stillhalten, dann selbst führen, dann Augen zu.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A3_UMK_01 | HAUS | Eine Durchsage. Der Gast vierhundertsiebzehn wird zum Nachabgleich gebeten. Ihr Spiegelbild hat bereits Platz genommen. | freundlich |
| A3_UMK_02 | JUNA | Der Stuhl hinter dem Glas war leer, seit das Licht ausging. Jetzt sitzt wieder jemand da. Solange der Abgleich offen ist, geht die Schleuse nicht auf. Setz dich noch einmal hin. | summt |
| A3_UMK_03 | HAUS | Vielen Dank. Ihr Spiegelbild macht es Ihnen vor. Bitte machen Sie es nach. | freundlich |
| A3_UMK_04 | HAUS | Sehr ähnlich. | zufrieden |
| A3_UMK_05 | HAUS | Das war nicht ähnlich. Bitte geben Sie sich Mühe. | freundlich |
| A3_UMK_06 | JUNA | Merkst du, was hier passiert? Es bewegt sich, und du machst es nach. Dann bist du das Spiegelbild. Hör auf damit. Halt den Kopf still, egal, was es tut. | summt, dringend |
| A3_UMK_07 | JUNA | Nicht folgen. Es übt an dir. | summt |
| A3_UMK_08 | JUNA | So. Und jetzt fängst du an. Beweg den Kopf, wie du willst. Es ist immer noch ein Spiegel. Es muss. | summt |
| A3_UMK_09 | JUNA | Es hinkt schon hinterher. Und jetzt mach die Augen zu. Dann muss es das auch, und wer die Augen zu hat, kann dich nicht mehr abschreiben. | summt |
| A3_UMK_10 | JUNA | Ich höre Schritte. Drüben. … Es hat die Augen zu und ist trotzdem aufgestanden. Mach sie auf. | summt, flüstert. Augen des Spielers zu |
| A3_UMK_11 | HAUS | Der Nachabgleich ist abgeschlossen. Original und Kopie sind nicht mehr zu unterscheiden. Wir danken Ihnen beiden. | freundlich |
| A3_UMK_12 | JUNA | Schau noch mal in den Spiegel, bevor du gehst. Da sitzt niemand. Auch du nicht. … Geh zur Schleuse. Schnell. | summt |

### A3.6 Lächel-Schleuse (R14)

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A3_LAE_01 | SCHILD | Bitte lächeln. | Leuchtschild, das einzige Licht |
| A3_LAE_02 | SCHILD | Durchgang nur für zufriedene Gäste. | kleines Schild darunter |
| A3_LAE_03 | HAUS | Willkommen an der Schleuse. Bitte lächeln Sie, bis sich die Tür vollständig geöffnet hat. | freundlich |
| A3_LAE_04 | JUNA | Das ist eine alte Tür. Die macht nur für Leute auf, denen es gut geht. Lächle. Egal was kommt. Dreißig Sekunden. | summt |
| A3_LAE_05 | HAUS | Vielen Dank. Bitte weiterlächeln. | Sekunde 5. Das Licht geht aus |
| A3_LAE_06 | HAUS | Sie machen das sehr gut. | Sekunde 12. Ein Rohling steht direkt vor der Linse |
| A3_LAE_07 | SCHILD | LÄCHELN NICHT ECHT | Sekunde 18. Lüge auf dem Monitor, die Tür läuft trotzdem weiter |
| A3_LAE_08 | HAUS | Bitte schließen Sie nun die Augen. Bitte weiterlächeln. | Sekunde 25 |
| A3_LAE_09 | HAUS | Lächeln unterbrochen. Der Vorgang beginnt von vorn. Vielen Dank für Ihr Verständnis. | bei Abbruch |
| A3_LAE_10 | NACHHALL | So / ein / schö-nes / Lä-cheln. / Das / be-hal-ten / wir. | bei Abbruch, danach A2_SON_07 |
| A3_LAE_11 | HAUS | Vielen Dank. Sie sehen zufrieden aus. | Tür offen |
| A3_LAE_12 | JUNA | Du kannst aufhören. Es ist vorbei. Du musst nicht mehr lächeln. | summt. Viele lächeln hier noch sekundenlang weiter |

### A3.7 Hinter der Schleuse

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A3_HIN_01 | ANDENKEN | Warum läufst du vor mir weg? | Es steht da, mit dem Gesicht des Spielers. Zum ersten Mal freie Sätze |
| A3_HIN_02 | ANDENKEN | Ich bin doch du. | |
| A3_HIN_03 | ANDENKEN | Ich war heute Morgen am Empfang. Ich habe gelächelt. Ich habe gegen den Fisch verloren. | |
| A3_HIN_04 | ANDENKEN | Ich weiß nicht, wer du bist. Aber du hast mein Gesicht, und das macht mir Angst. | Es geht rückwärts die Treppe hinunter |
| A3_HIN_05 | ANDENKEN | Bis gleich. | Junas Abschied, in der Stimme des Spielers |
| A3_HIN_06 | UI | Akt 4: Archiv | Aktkarte |

---

## A4 Archiv und Ausgang

### A4.1 Treppenhaus (R15)

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A4_TRE_01 | JUNA | Ich zähle mit, damit du weißt, dass ich da bin. Eins. Zwei. Drei. | summt |
| A4_TRE_02 | JUNA | Sieben. Acht. Neun. | summt zwei Töne |
| A4_TRE_03 | JUNA | Zwölf. Das war die letzte. | summt zwei Töne. Die Treppe geht weiter |
| A4_TRE_04 | FALSCHE_JUNA | Dreizehn. Vierzehn. Fünfzehn. | summt, aber der letzte Ton ist einen Halbton zu tief. Zum ersten Mal |
| A4_TRE_05 | JUNA | Das war ich nicht. Hast du es gehört? Der letzte Ton. Es übt. | summt, richtig, betont den letzten Ton |

### A4.1a Zeugenprobe (Archiv, Fassung 5)

Sechs Sätze auf dem Monitor, höchstens drei über den eigenen Durchlauf. Wahr: etwas sagen. Falsch: schweigen. Der siebte Satz hat keine richtige Antwort.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A4_ZEU_01 | JUNA | Der Monitor ist an. Das macht das Haus kurz vor dem Ende: Es liest vor, was es von dir weiß, und prüft, wer sich besser erinnert. | summt |
| A4_ZEU_02 | JUNA | Stimmt ein Satz, sag etwas. Irgendwas. Stimmt er nicht, sei still. Was du vergisst, gehört danach ihm. | summt |
| A4_ZEU_03 | JUNA | Das war anders. Es hat sich gerade gemerkt, wie du es erzählst. | summt zwei Töne |
| A4_ZEU_04 | JUNA | Alles gewusst. Davon kann es nichts behalten. Das war noch ganz deins. | summt |
| A4_ZEU_05 | JUNA | Ein paar Sachen weiß es jetzt besser als du. Schreib auf, was dir noch einfällt. Und geh weiter. | summt |
| A4_ZEU_P1 | SCHILD | Du hast im Keller deinen Namen verbrannt. | Flag `burned` |
| A4_ZEU_P2 | SCHILD | In der Dunkelkammer hast du Margits Bild gerettet. | Flag `fixed` |
| A4_ZEU_P3 | SCHILD | Du bist am Empfang ans Telefon gegangen. | Flag `phone_answered` |
| A4_ZEU_P4 | SCHILD | Die letzte Zahl am Schloss war eine {n}. | Flag `dark_code` |
| A4_ZEU_W1 | SCHILD | Margit hatte die Nummer 0416. | wahr |
| A4_ZEU_W2 | SCHILD | Juna summt, bevor sie spricht. | wahr |
| A4_ZEU_W3 | SCHILD | Dein Andenken hat die Nummer 0416. | falsch |
| A4_ZEU_W4 | SCHILD | Den Lauscher hast du in Stimmkabine 1 eingesperrt. | wahr |
| A4_ZEU_W5 | SCHILD | Juna ist vierzig Jahre alt geworden. | falsch |
| A4_ZEU_W6 | SCHILD | Im Heizungskeller gab es drei Ventile. | wahr |
| A4_ZEU_W7 | SCHILD | Der Lauscher hat dich an deinem Gesicht erkannt. | falsch |
| A4_ZEU_W8 | SCHILD | Die Sicherungen waren in der Teeküche. | falsch |
| A4_ZEU_L | SCHILD | Du bist das Original. | letzter Satz, ohne richtige Antwort |
| A4_ZEU_L1 | SCHILD | Das haben beide gesagt. | wenn der Spieler gesprochen hat |
| A4_ZEU_L2 | SCHILD | Du schweigst. Es nicht. | wenn der Spieler geschwiegen hat |
| A4_ZEU_R | SCHILD | Stimmt überein. | richtig |
| A4_ZEU_F | SCHILD | Weicht ab. Wird übernommen. | falsch |

### A4.2 Archiv (R16)

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A4_ARC_01 | SCHILD | Archiv. Bitte Ruhe. Hier wird zugehört. | Türschild |
| A4_ARC_02 | NACHHALL | Ich bin gleich bei dir. | Bandflüstern im Vorbeigehen. Einzelne, ungeschnittene Stimmen früherer Spender. Jede sagt einen der sieben Sätze |
| A4_ARC_03 | NACHHALL | Mach dir keine Sorgen. | andere Stimme, alt |
| A4_ARC_04 | NACHHALL | Guten Morgen, ich bin's. | andere Stimme, ein Kind |
| A4_ARC_05 | NACHHALL | Ich bin es wirklich. | andere Stimme, weinend |
| A4_ARC_06 | SCHILD | 0001 Morgenroth, A.: 99 % | Etikett am Sessel |
| A4_ARC_07 | JUNA | Das ist mein Vater. Er sitzt so seit dem Winter siebenundachtzig. Er sieht nichts und sagt nichts. Er gibt nichts mehr. Er hat es als Erster verstanden. | summt |
| A4_ARC_08 | JUNA | Er hört mir zu. Den ganzen Tag, die alten Sendungen. Er glaubt, das ist dasselbe wie bei mir sein. | summt |
| A4_ARC_09 | SCHILD | Spenderkartei 0417. Empfohlen von: 0416. | Karteikarte auf dem Tisch |
| A4_ARC_10 | JUNA | Die Einladungen schreibt es selbst. Es schneidet sie aus dem, was es schon hat. | summt. Nach der Karte 0417 |
| A4_ARC_11 | SCHILD | Platz frei. | Zettel auf dem zweiten Sessel |

### A4.2a Morgenroths Kopfhörer

Neu in Fassung 4. Morgenroth hört keine alten Sendungen. In seinen Kopfhörern laufen die Aufnahmen aller Gäste, und Juna sagt jedem Wort für Wort dasselbe. Damit löst sich ihr Satz aus der Vermittlung ein: „Ein Mensch sagt nie zweimal genau dasselbe.“ Danach die Karteikarte des nächsten Gastes: der Mensch, für den das Andenken ist.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A4_KOP_01 | JUNA | Lass ihm bitte die Kopfhörer. Das sind wirklich nur alte Sendungen. | summt. Zu schnell, zu freundlich |
| A4_KOP_P | UI | Morgenroths Kopfhörer aufsetzen | Bedienhinweis |
| A4_KOP_Z1 | UI | Hör nach, was Dr. Morgenroth den ganzen Tag hört | Ziel |
| A4_KOP_B | UI | Juna · Band {n} | Name im Untertitel |
| A4_KOP_G1 | VORGAENGER | Fräulein Juna? Sagen Sie doch einmal etwas anderes. Irgendetwas. … Bitte. | Band 0416. Danach kommt von Juna derselbe Satz wie bei allen |
| A4_KOP_02 | JUNA | Jetzt weißt du es. Dasselbe Wort. Dieselbe Pause. Derselbe Atem. | summt |
| A4_KOP_03 | JUNA | Ich habe nur diese Sätze. Ich habe sie vierhundertsechzehn Menschen gesagt, und ich habe sie jedes Mal ernst gemeint. Keiner ist angekommen. | summt |
| A4_KOP_04 | JUNA | Nur das Summen ist nicht vom Band. Das war bei jedem von euch neu. Mehr kann ich nicht wirklich geben. | summt das ganze Lied |
| A4_KOP_Z2 | UI | Lies die oberste Karte im Karteikasten | Ziel |
| A4_EIN_0 | HAUS | Einladung null vier eins acht. Probelauf. | aus dem Lautsprecher im Archiv |
| A4_EIN_1 | DU_CLIP | Guten Morgen, ich bin's. | Clip `S1`, danach Clip `FUER` |
| A4_EIN_2 | DU_CLIP | Komm her. | Clip `S6` |
| A4_EIN_3 | DU_CLIP | Mach dir keine Sorgen. | Clip `S2` |
| A4_EIN_4 | DU_CLIP | Ich bin es wirklich. | Clip `S7` |
| A4_KOP_05 | JUNA | Den Namen hat es von mir. Ich habe ihn auf die Schachtel geschrieben. Ich habe dich gefragt, weil ich jeden frage. | summt. Nur wenn der Spieler jemanden genannt hat |
| A4_KOP_05B | JUNA | Du hast das Feld frei gelassen. Es hat trotzdem jemanden gefunden. In jeder Stimme ist jemand, zu dem sie spricht. | summt. Nur wenn das Feld frei blieb |
| A4_KOP_06 | JUNA | Der Brief liegt vorn am Empfang im Drucker. Er geht raus, sobald die Tür aufgeht. Nimm ihn mit. Ich kann dich dann nicht mehr erinnern. | summt |

### A4.2b Die Regale (R16)

Wie im Sonnengang, zwischen Morgenroths Sessel und Junas Zimmer: Licht aus, Augen zu, Gong. Bei jedem Mal steht einer mehr da, und zweimal lügt eine Stimme.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A4_REG_01 | JUNA | Mein Zimmer ist hinter den Regalen. Dazwischen stehen sie, in jedem Gang. | summt |
| A4_REG_02 | JUNA | Du kennst das schon. | summt (seit Fassung 8 nicht mehr im Spiel) |
| A4_REG_04 | FALSCHE_JUNA | Hier. Hier bin ich. | kein Summen. Lüge, während die Augen zu sind (seit Fassung 8 nicht mehr im Spiel) |
| A4_REG_06 | NACHHALL | Fast / rich-tig. / Dan-ke. | wenn der Spieler der Lüge glaubt und aufmacht (seit Fassung 8 nicht mehr im Spiel) |
| A4_REG_07 | JUNA | Jetzt. Komm rein. | summt das ganze Lied. Am Durchgang zur Kulisse |

### A4.3 Junas Zimmer (R17)

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A4_JUN_01 | JUNA | Das hat er nachgebaut. Aus Fotos. Die Poster hängen richtig, nur das Fenster geht nirgends hin. | summt. Speicherpunkt |
| A4_JUN_02 | JUNA | Ich wollte ausziehen. November neunundsiebzig. Er hat angerufen: Komm noch einmal ins Studio, nur ein paar Sätze. Ich bin gefahren. Ich bin nicht angekommen. | summt |
| A4_JUN_03 | JUNA | Die Sätze, die du heute gesprochen hast. Das waren die. Die sieben, die er von mir noch wollte. Er hat sie seitdem von vierhundertsiebzehn Menschen bekommen, und nie von mir. | summt |
| A4_JUN_04 | JUNA | Zur Tür kommst du nur, wie du gekommen bist. Durch das ganze Haus. Es wird jetzt alles auf einmal versuchen. | summt |
| A4_JUN_05 | JUNA | Und es kann jetzt fast summen. Hör auf den letzten Ton. Meiner kommt sauber an. Seiner rutscht zu tief. | summt, zeigt beide Fassungen |
| A4_JUN_06 | JUNA | An der Tür wird es neben dir stehen. Die Tür lässt den raus, der mehr du ist. Es kann alles, was du ihm gegeben hast. Also gib der Tür etwas, das du hier noch niemandem gegeben hast. | summt |
| A4_JUN_F | JUNA | Du hast mein Bild noch in der Tasche. Lass es da. Wenn du nachher blinzelst, halte ich dir die Augen zu. Einmal. | summt. Nur, wenn Junas Bild fixiert wurde |

Weg zu Ende C (nur wenn alle fünf Bänder gehört und unter 50 %):

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A4_JUN_C1 | JUNA | Du hast alle seine Bänder gehört. Dann weißt du, was mir fehlt. | summt |
| A4_JUN_C2 | JUNA | Bei uns sagte man Bis gleich. Immer. Auch an dem Morgen. Es gibt viertausend Stunden von mir, und in keiner einzigen verabschiede ich mich. | summt |
| A4_JUN_C3 | JUNA | Ich habe vierhundertsechzehn Menschen hereingebeten und konnte mich von keinem verabschieden. Ich kann das Wort nicht. Es ist eine Lücke. Und Lücken wollen hier gefüllt werden. | summt |
| A4_JUN_C4 | JUNA | Ich bitte dich um etwas, und ich weiß, was es kostet. Es kostet dich Prozent. Sprich es in mein Mikrofon. Das Wort, das man sagt, wenn man wirklich geht. | summt. Das Mikrofon auf dem Schreibtisch leuchtet |
| A4_JUN_C5 | UI | Sprich ins Mikrofon: „Auf Wiedersehen.“ (kostet 10 %) | Wahl. Man kann auch gehen |
| A4_JUN_C6 | JUNA | Du musst nicht. Die Tür gibt es trotzdem. | summt. Wenn der Spieler zögert |
| A4_JUN_C7 | JUNA | … | Sie summt nicht. Lange Stille. Dann spielt sie den eben aufgenommenen Clip ab, in der Stimme des Spielers: „Auf Wiedersehen.“ Dann noch einmal, und beim zweiten Mal liegt ihre eigene Stimme darunter |
| A4_JUN_C8 | JUNA | Jetzt hab ich es. Hör zu. Ich singe es noch einmal. Das ganze. Nicht drei Töne. Das ganze Lied, das es nie auf Band gab. | summt |
| A4_JUN_C9 | JUNA | Solange du hinsiehst und solange du sprichst, kann es mich halten. Also mach die Augen zu und sag nichts, bis es still ist. Es wird alles versuchen. Es wird klingen wie du. Wie ich. Wie ein Fehler. Bleib zu. | summt |
| A4_JUN_C10 | JUNA | Augen zu. Bitte. Zum letzten Mal. | summt |

Das letzte Lied (60 Sekunden Blind-Phase und Lauschen zugleich):

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A4_LIED_01 | JUNA | (singt das Morgenlied, ausgeschrieben zu einer ganzen Strophe, ohne Worte) | Sekunde 0 bis 60, wird stetig leiser |
| A4_LIED_02 | DU_CLIP | Du kannst die Augen jetzt aufmachen. | Sekunde 8, Clip `S4` |
| A4_LIED_03 | ANDENKEN | Mach auf. Bitte. Sie nimmt uns alle mit. Mich auch. Ich will nicht aufhören. | Sekunde 15 |
| A4_LIED_04 | NACHHALL | Nicht. / Nicht. / Wir / sind / doch / fast / ganz. | Sekunde 22 |
| A4_LIED_05 | HAUS | Ausgang frei. Bitte verlassen Sie das Gebäude jetzt. | Sekunde 30. Lüge |
| A4_LIED_06 | DU_CLIP | (Schrei) | Sekunde 36, `SCHREI_n`, sonst `LAUT`. Direkt am Ohr |
| A4_LIED_07 | UI | Das Spiel reagiert nicht mehr. | Sekunde 42. Gefälschter Absturz: Ton bricht ab, ein Systemklang, Stille. Die Texttafel sieht nur, wer die Augen öffnet |
| A4_LIED_08 | FALSCHE_JUNA | Geschafft! Du kannst gucken. | Sekunde 50. Summt davor, letzter Ton zu tief |
| A4_LIED_09 | JUNA | Bis gleich. | Sekunde 58. Ihr letztes Wort. Sie hätte das neue sagen können. Sie sagt das alte. Kaum hörbar |
| A4_LIED_10 | UI | (Stille. Nichts sagt dir, dass es vorbei ist.) | Sekunde 60 bis 70. Kein Summen, kein „Jetzt“. Wer wartet, bis es zehn Sekunden still war, hat bestanden |
| A4_LIED_F | UI | Das Bild in deiner Tasche wird warm. Schnell, Augen zu. | einmal, wenn Junas Bild fixiert wurde |

### A4.3b Kulisse 0417

Neu in Fassung 4. Neben Junas nachgebautem Zimmer hat das Haus den Platz des Spielers nachgebaut: Schreibtisch, Monitor, Stuhl. Auf dem Stuhl sitzt sein Andenken und macht seine echten Kopfbewegungen nach. Der Monitor zeigt den Raum von oben, und im Bild steht jemand hinter dem Spieler. Regel: nicht umdrehen, weder im Spiel noch auf dem echten Stuhl. Zieht man es durch, dreht sich das Andenken um.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A4_PLA_01 | JUNA | Neben meinem Zimmer ist eine Tür. Die war heute Morgen noch nicht da. Er hat mir mein Zimmer nachgebaut. Und jetzt hat das Haus dir deins gebaut. | summt |
| A4_PLA_02 | JUNA | Es lässt uns nicht zurück, bevor du es gesehen hast. Geh hinein. Ich komme da nicht mit. | summt |
| A4_PLA_03 | ANDENKEN | Komm rein. Ich hab das Licht angelassen. So sitzt du da, oder? Schon die ganze Zeit. | freundlich, von vorn |
| A4_PLA_04 | ANDENKEN | Ich mache nach, was du gerade machst. Beweg mal den Kopf. … Siehst du. | die Figur auf dem Stuhl bewegt den Kopf wie der Spieler |
| A4_PLA_05 | JUNA | Auf dem Monitor, das ist dieser Raum, von oben. Sieh hin, aber dreh dich nicht um. Nicht hier drin. Und auch nicht auf deinem echten Stuhl. | summt, sehr weit weg |
| A4_PLA_06 | ANDENKEN | Hinter dir ist gerade etwas umgefallen. Nicht hier. Bei dir. | leise, sachlich |
| A4_PLA_07 | ANDENKEN | Nur ein kurzer Blick. Ich würde mich auch umdrehen. | freundlich |
| A4_PLA_08 | ANDENKEN | Danke. Jetzt weiß ich, wie du aussiehst, wenn du Angst hast. | der Spieler hat sich umgedreht |
| A4_PLA_09 | ANDENKEN | Du drehst dich nicht um. Gut. Dann drehe ich mich um. | die Figur auf dem Stuhl hört auf nachzumachen und wendet sich langsam zum Spieler |
| A4_PLA_10 | JUNA | Komm da raus. Das ist nicht dein Zimmer. Deins ist das, in dem du gerade sitzt. Sieh dich ruhig kurz um. Und dann komm zurück. | summt das ganze Lied |
| A4_PLA_K | UI | 0417 · {uhr} · anwesend seit {min} Minuten | Schrift auf dem Schreibtisch-Monitor |
| A4_PLA_L | UI | KAM 0417 ZU HAUSE | Schrift im Überwachungsbild |
| A4_PLA_Z1 | UI | Geh durch die neue Tür neben Junas Zimmer | Ziel |
| A4_PLA_Z2 | UI | Geh näher an den Schreibtisch | Ziel |
| A4_PLA_Z3 | UI | Sieh auf den Monitor. Dreh dich nicht um | Ziel |
| A4_PLA_Z3H | UI | Bleib vor dem Schreibtisch stehen und lass den Monitor im Bild. Auch deinen echten Kopf nicht wegdrehen. | Hinweis |
| A4_PLA_Z4 | UI | Geh zurück ins Archiv | Ziel |

### A4.3c Hallraum (Fassung 5)

Tür neben den Regalen des Archivs. Nur die Stimme des Spielers macht Licht. Am Ende eine Wahl ohne richtige Antwort.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A4_HAL_01 | JUNA | Da drüben, in der Wand neben den Regalen: Das ist der Hallraum. Papa hat ihn zugemauert, bevor er sich hingesetzt hat. Jetzt ist die Tür wieder da. Ich glaube, da drin hat alles angefangen. | summt |
| A4_HAL_02 | MORGENROTH | Hallraum, Notiz. Ich spiele jede Stimme hier hinein und nehme auf, was zurückkommt. Danach klingt sie wärmer. Seit März kommt mehr zurück, als ich hineinspiele. | altes Diktat aus dem Lautsprecher |
| A4_HAL_03 | JUNA | Lampen gehen hier nicht, deine auch nicht. Der Raum behält nur Stimmen. Sag etwas, ganz leise, dann siehst du für einen Moment. Flüstern reicht. | summt, weit weg |
| A4_HAL_04 | JUNA | Da hängen drei Filzvorhänge. Zieh sie zu, dann schluckt der Raum den Hall. Werd nicht laut, sonst antwortet es und kommt näher. Und bleib nicht lange im Dunkeln. Da kommt es auch. | summt, flüstert |
| A4_HAL_05 | NACHHALL | noch / ein / mal | drei Stimmen, eine Silbe je Stimme, sehr hallig |
| A4_HAL_06 | JUNA | Hörst du, wie kurz es schon klingt? Einer fehlt noch. | summt, flüstert |
| A4_HAL_07 | JUNA | Bis gleich, Papa. | keine Regel, sondern das echte Band vom Morgen des 16. November 1979: fröhlich, in Eile, am Telefon. Kein Vorsummen |
| A4_HAL_08 | JUNA | Das bin ich. Nicht ich hier. Die andere, die echte. So hat sie an dem Morgen aufgelegt. | summt, brüchig |
| A4_HAL_09 | JUNA | Er hat es hier hineingespielt und nie wieder abgestellt. Seit neunundsiebzig läuft es im Kreis, durch jede Stimme, die nach mir kam. Mehr ist der Nachhall nicht. Drei Wörter, die nicht aufhören durften. | summt |
| A4_HAL_10 | JUNA | Da vorn ist der Schalter. Wenn du ihn umlegst, wird es schwächer, und deine Kopie auch. Aber dann ist der Satz weg. Auch bei mir. Ich bitte dich um nichts. | summt |
| A4_HAL_11 | JUNA | Still ist es. … Ich wollte dir gerade etwas sagen. Etwas, das man sagt, wenn einer geht. Es fällt mir nicht mehr ein. | summt. Der Spieler hat abgeschaltet |
| A4_HAL_12 | JUNA | Du hast es laufen lassen. Das war nicht klug. … Danke. | summt. Der Spieler ist gegangen, ohne abzuschalten |
| A4_HAL_B | UI | Juna, Band von 1979 | Name im Untertitel des Lautsprechers |

### A4.4 Der Rückweg

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A4_RUE_01 | FALSCHE_JUNA | Jetzt. | nach falschem Summen (letzter Ton zu tief). In jeder Blind-Phase des Rückwegs einmal vor der echten Entwarnung |
| A4_RUE_02 | JUNA | Jetzt. | summt das ganze Lied richtig, dann das Wort |
| A4_RUE_03 | NACHHALL | Du / bist / so / weit / ge-kom-men. / Bleib / doch. | Rohlingslager, Lampe an: Summen verboten |
| A4_RUE_04 | NACHHALL | Vier-hun-dert-sech-zehn / ha-ben / ja / ge-sagt. | |
| A4_RUE_07 | JUNA | Noch ein Raum. Ich bleib bei dir, so lang mein Band reicht. | summt |
| A4_RUE_08 | NACHHALL | Wir / sum-men / jetzt / auch. / Hörst / du? | nur wenn Ende C gescheitert ist. Statt `A4_RUE_07` |

### A4.4a Ohne Bild (R07)

Neu in Fassung 3. Im Lichtstudio laufen die letzten drei Kopien der Aufnahmen. Die Kopie steht im Raum und geht nur, solange die Webcam den Spieler sieht. Hand vor die Kamera: Sie ist blind, aber der Raum ist dunkel, und sie hört. Gelöscht wird nur im Dunkeln. Was sonst Schummeln ist, ist hier zum einzigen Mal die Lösung.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A4_ERA_01 | JUNA | Bleib stehen. Das Haus macht von allem Kopien. Hier laufen deine letzten drei. Dein Name, dein Satz, dein Flüstern. | summt |
| A4_ERA_02 | JUNA | Und da steht es und passt auf. Es benutzt deine Kamera. Solange sie dich sieht, kann es gehen. |  |
| A4_ERA_03 | JUNA | Also halt ihr die Augen zu. Leg die Hand über die Kamera. Dann ist es blind und bleibt stehen. Und gelöscht wird nur im Dunkeln. |  |
| A4_ERA_04 | JUNA | Das war dein Name. Den kann es nicht mehr sagen. | summt |
| A4_ERA_05 | JUNA | Dein Satz ist weg. Hörst du, wie es danach sucht? | summt |
| A4_ERA_06 | JUNA | Und das Flüstern. Das war alles. Es ist ganz still geworden. |  |
| A4_ERA_K1 | ANDENKEN | Wo bist du hin? Nimm die Hand da weg. Ich sehe nichts. | Kamera verdeckt |
| A4_ERA_K2 | ANDENKEN | Ich höre das Band. Du stehst am Gerät. Bitte nicht den Satz. Den mag ich so gern. | Kamera verdeckt, näher |
| A4_ERA_K3 | ANDENKEN | Das ist doch alles, was ich bin. | Kamera verdeckt, sehr nah |
| A4_ERA_K4 | ANDENKEN | Hab dich. | es hat den Spieler berührt |
| A4_ERA_07 | JUNA | Jetzt nimm die Hand weg. Langsam. | summt |
| A4_ERA_08 | JUNA | Es will dir etwas sagen. Es findet nur kein Wort mehr dafür. … Halt noch einmal die Hand davor. Lass es in Ruhe. | summt zwei Töne. Leise, fast mitleidig |
| A4_ERA_09 | JUNA | Es ist weg. Es sucht sich neue Wörter. Bis es welche hat, musst du im Gang sein. Geh! | summt |

### A4.4b Der Morgen, der nicht aufhört

Neu in Fassung 3. Falsches Ende. Die Tür geht auf, draußen scheint die Sonne, „Ende A“ erscheint. Dann beginnt der Tag von vorn. Der Nachhall hat aus den Aufnahmen des Spielers einen Morgen gebaut. Suchspiel im hellen Sonnengang: Stimmt alles, geht man bis zum Ende. Ist etwas falsch, dreht man um. Siebenmal richtig, dann reißt es. Wer die Fehler sieht, ist kein Andenken: Damit ist die Frage aus dem Schlafsaal beantwortet.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A4_MOR_01 | HAUS | Abgleich abgeschlossen. Probe A ist das Original. Vielen Dank für Ihren Besuch. Kommen Sie gut nach Hause. | hell, Vögel. Alles ist gut |
| A4_MOR_02 | FALSCHE_JUNA | Du hast es geschafft! Siehst du die Sonne? Geh ruhig. Das hast du dir verdient. | kein Summen. Fröhlich wie in Akt 1 |
| A4_MOR_03 | FALSCHE_JUNA | Guten Morgen im Studio Morgenrot! Du bist Nummer vierhundertsiebzehn. Das ist eine schöne Zahl. | kein Summen. Nach dem falschen Abspann, derselbe Ton wie am Morgen |
| A4_MOR_04 | JUNA | Hier. Hör mich. Das ist nicht draußen. Das ist ein Morgen, den es dir gebaut hat. Aus deinen Aufnahmen. Margit ist darin geblieben. | summt das ganze Lied, sehr weit weg |
| A4_MOR_05 | JUNA | Es kennt diesen Gang nur ungefähr. Bei jedem Durchgang kann etwas falsch sein. Sieh ihn dir jetzt genau an. So sah er heute Morgen aus. Geh bis ganz ans Ende. | summt |
| A4_MOR_06 | JUNA | Von jetzt an gilt: Stimmt alles, geh bis ans Ende. Stimmt etwas nicht, dreh um und geh dahin zurück, wo du hergekommen bist. Siebenmal richtig, dann reißt es. | summt |
| A4_MOR_07 | JUNA | Richtig. | summt zwei Töne |
| A4_MOR_08 | JUNA | Ja. Weiter so. | summt zwei Töne |
| A4_MOR_09 | FALSCHE_JUNA | Aber nein. Es war doch alles in Ordnung. | kein Summen. Umgekehrt, obwohl alles stimmte |
| A4_MOR_10 | FALSCHE_JUNA | Schön, dass es dir gefällt. Bleib doch. | kein Summen. Fehler übersehen |
| A4_MOR_11 | JUNA | Da war etwas. Sieh dir alles an: Bilder, Pflanzen, Schilder, Lampen. Und hör hin. | summt zwei Töne. Nach einem übersehenen Fehler |
| A4_MOR_12 | FALSCHE_JUNA | Guten Morgen! Lauf nicht so schnell. Der Tag ist doch so schön. | kein Summen. Zwischenruf nach dem dritten Durchgang |
| A4_MOR_13 | ANDENKEN | Ich bin den Gang auch gegangen. Hundertmal. Für mich war immer alles richtig. | nach dem vierten richtigen Durchgang, danach reißt der Morgen. Ratlos |
| A4_MOR_14 | NACHHALL | Bleib. / Bleib. / Es / war / doch / so / schön / hell. | der Morgen reißt, Licht aus |
| A4_MOR_15 | JUNA | Hör zu, das ist wichtig. Ein Andenken findet die Fehler nicht. Für ein Andenken stimmt alles, was auf Band ist. Du hast sie gesehen. Also bist du der Mensch von euch beiden. Frag dich das nie wieder. | summt das ganze Lied |
| A4_MOR_T1 | UI | Richtig: {n} von {max} | Zähler |

### A4.4c Margit

Neu in Fassung 3. Der Empfang ist voll. Margit steht dem Spieler im Weg. Er gibt ihr Gesicht und Namen zurück. Zum ersten Mal in diesem Haus gibt jemand etwas zurück, und es hilft.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A4_MAR_01 | JUNA | Da ist die Tür. Und da sind sie. Alle. Margit steht ganz vorn. Du hast etwas, das ihr gehört. | summt |
| A4_MAR_02 | UI | Maske aufsetzen | Bedienhinweis an Margit |
| A4_MAR_03 | JUNA | Und jetzt den Namen. Sprich ihn laut aus. Es ist ihrer, nicht deiner. Das kostet nichts. | summt |
| A4_MAR_04 | VORGAENGER | Sander. … Margit Sander. Ja. Das war ich. Das bin ich. | erst tonlos, dann mit ihrer eigenen Stimme |
| A4_MAR_05 | VORGAENGER | Sie haben meine Notizen gefunden. Das freut mich. Ich hatte schon Sorge um den Nächsten. | warm, trocken |
| A4_MAR_06 | VORGAENGER | Ich war einunddreißig Jahre lang Lehrerin. Die hier bekomme ich ruhig. Setzen, alle miteinander! … Na also. Gehen Sie. Und lächeln Sie der Tür bloß nichts vor. | erst zu dir, dann laut in den Raum |
| A4_MAR_07 | JUNA | Du hast hier etwas zurückgegeben. Das hat noch nie jemand gemacht. Das Haus weiß gar nicht, wie es das zählen soll. | summt, staunt. Die Zahl sinkt |
| A4_MAR_B1 | ANDENKEN | Sag mir, wie ich heiße. Ich hatte es. Ich hatte es eben noch. | wenn die Spule „Name“ verbrannt ist |
| A4_MAR_B2 | ANDENKEN | Ich kann nicht lachen. Alle warten, dass ich lache, und es kommt nichts. | wenn die Spule „Lachen“ verbrannt ist |
| A4_MAR_B3 | ANDENKEN | Ich bin so müde. Ich weiß nicht, wie man schläft. Es gibt kein Bild davon. | wenn die Spule „Schlafbild“ verbrannt ist |
| A4_MAR_Q1 | ANDENKEN | Im Schlafsaal hast du genickt. Du hast gesagt, ich darf gehen. | wenn Frage 5 mit Nicken beantwortet wurde |
| A4_MAR_Q2 | ANDENKEN | Im Schlafsaal hast du den Kopf geschüttelt. Jetzt schüttle ich ihn auch. | wenn Frage 5 mit Kopfschütteln beantwortet wurde |
| A4_MAR_F | VORGAENGER | Sie haben mein Bild aufgehoben. Dann weiß ich ja noch, wie ich gucken muss. | nur, wenn Margits Bild fixiert wurde |
| A4_TUE_F | ANDENKEN | Von mir gibt es kein Bild. Das hast du für dich behalten. | an der Tür, nur wenn das eigene Bild fixiert wurde |

### A4.5 Die Tür (R02)

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A4_TUE_01 | HAUS | Abschlussabgleich. Bitte treten Sie beide vor die Tür. | Draußen dämmert es |
| A4_TUE_02 | HAUS | Bitte lächeln. | Aufgabe 1 |
| A4_TUE_03 | HAUS | Bitte sagen Sie Ihren Namen. | Aufgabe 2. Das Andenken spielt `NAME` |
| A4_TUE_04 | HAUS | Bitte summen Sie. | Aufgabe 3. Das Andenken spielt `SUMMEN` |
| A4_TUE_05 | HAUS | Abgleich nicht eindeutig. Beide Proben stimmen überein. | |
| A4_TUE_06 | JUNA | Es kann nur, was du ihm gegeben hast. Zeig der Tür etwas, das dieses Haus noch nie von dir gesehen hat. Mit dem Gesicht. | summt, sehr leise |
| A4_TUE_07 | UI | Zeig etwas Neues. | kein weiterer Hinweis. Gilt: Zwinkern, Backen aufblasen, Kussmund, Augenbrauen hoch, je eine Sekunde |
| A4_TUE_08 | JUNA | Etwas Albernes. Etwas, wofür hier nie Platz war. | summt. Zweiter Hinweis nach 20 Sekunden |
| A4_TUE_09 | HAUS | Abweichung festgestellt. Probe A ist das Original. | Erfolg |
| A4_TUE_10 | HAUS | Abweichung nicht eindeutig. Probe B hat die Geste wiederholt. Bitte erneut. | ab 55 %: es macht die erste Grimasse nach. Ab 88 % auch die zweite |
| A4_TUE_11 | HAUS | Abgleich abgeschlossen. Probe B ist vollständig. | Niederlage, führt zu Ende B |
| A4_LET_P | UI | Einladung 0418 nehmen | Bedienhinweis am Drucker |
| A4_LET_Z | UI | Die Tür ist offen. Geh hinaus | Ziel. Kein Hinweis auf den Brief, das ist Absicht |
| A4_LET_01 | JUNA | Du hast daran gedacht. Vierhundertsechzehn Mal ist der Brief rausgegangen. Dieses Mal nicht. | summt das ganze Lied |
| A4_LET_02 | ANDENKEN | Das ist meine Post. Gib sie her. Da wartet doch jemand. | sobald der Brief weg ist |
| A4_TUE_12 | ANDENKEN | Ich habe unterschrieben. Das dritte Kästchen. Du hast es nicht mal gelesen. Ich schon. | während der Prüfung |
| A4_TUE_13 | ANDENKEN | Ich will nach Hause. Ich weiß, wo der Schlüssel liegt. Ich weiß, wie die Treppe riecht. Woher soll ich das wissen, wenn ich nicht du bin? | |
| A4_TUE_14 | ANDENKEN | Bitte. Ich hab doch nur diesen einen Tag. | |
| A4_TUE_15 | ANDENKEN | Was machst du da? Was ist das für ein Gesicht? Das hab ich nicht. Das hab ich nicht! | wenn die Grimasse gelingt und es sie nicht kann |
| A4_TUE_16 | ANDENKEN | Siehst du. Kann ich auch. | wenn es sie nachmacht |
| A4_TUE_17 | ANDENKEN | Wer schaut uns da eigentlich zu? Sagt ihr es ihm. Wer von uns ist echter? | [Stream] |

---

## Enden

### Ende A „Morgen"

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| EA_01 | HAUS | Vielen Dank für Ihren Besuch im Studio Morgenrot. Kommen Sie gut nach Hause. | Tür auf, `decay` fällt auf 0 |
| EA_02 | JUNA | Geh. Dreh dich nicht um. Und wenn du morgen früh jemanden summen hörst: Das bin dann wirklich nur ich. Bis gleich. | summt. Letzte Zeile, wenn Ende C nicht gespielt wurde |
| EA_02B | JUNA | Geh. Dreh dich nicht um. Und wenn du morgen früh jemanden summen hörst: Das bin dann wirklich nur ich. | summt. Statt `EA_02`, wenn der Lautsprecher im Hallraum abgeschaltet wurde: „Bis gleich“ gibt es dann auch bei ihr nicht mehr |
| EA_03 | ANDENKEN | (summt das Morgenlied, richtig) | nur unter 45 % (Untergrenze an der Tür plus 5). Es steht hinter dem Glas, die Hand an der Scheibe |
| EA_04 | UI | Ende A: Morgen. | |
| EA_05 | UI | Du bist gegangen. Andenken 0417 bleibt bei {prozent} %. Es hat Zeit. | |
| EA_06 | UI | Es hat dir nichts genommen, was du ihm nicht gegeben hast. | nur unter 45 % (Untergrenze an der Tür plus 5) |

### Ende A, Zusatz Fassung 3

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| EA_08 | VORGAENGER | Nach Ihnen. … Ach, ist das hell. | Margit geht mit hinaus |
| EA_09 | UI | Margit Sander ist mit dir gegangen. Dritte Reihe, am Fenster. Sie hat es nicht vergessen. | nach `EA_07` |
| EA_10 | RADIO | Na endlich. Taxi Krüger. Steigen Sie ein. … Nein, nur Sie. Der andere winkt doch von drinnen. | nur wenn der Taxifahrer verbunden wurde |
| EA_11 | VORGAENGER | Margit? … Sag etwas. … Und jetzt sag es noch einmal. … Ja. Ja, du bist es. | Helga, draußen. Nur wenn Helga verbunden und Margit befreit wurde |

### Ende B „Abgleich abgeschlossen"

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| EB_01 | HAUS | Abgleich abgeschlossen. Vielen Dank für Ihre Spende. | |
| EB_02 | ANDENKEN | Danke. Ich pass gut auf uns auf. | An der Tür, im Gehen. Nur wenn Ende B an der Tür eintritt |
| EB_03 | DU_CLIP | Guten Morgen, ich bin's. | Clip `S1`. Draußen, in der Sonne, mit dem Rücken zum Haus. Zum ersten Mal ohne Verfremdung, und es klingt glücklich |
| EB_04 | SCHILD | 0417, vollständig. | Etikett unter dem Monitor im Archiv, auf dem das eingefrorene Bild des Spielers steht |
| EB_05 | UI | Ende B: Abgleich abgeschlossen. | |
| EB_06 | UI | Bei 100 % gab es nichts mehr, was nur du konntest. Deshalb geht es, und du bleibst. | `cause.full` |
| EB_07 | UI | Draußen merkt es niemand. Es sagt die richtigen Sätze. | |
| EB_09 | UI | Es klingelt bei dem Menschen, für den es gemacht wurde. Jemand macht auf. | danach Clip `FUER`. Nur wenn zu Hause niemand gewarnt ist |
| EB_09B | UI | Es klingelt bei dem Menschen, für den es gemacht wurde. Die Tür geht auf, so weit die Kette reicht. | statt `EB_09`, wenn zu Hause gewarnt ist. Danach Clip `FUER`, dann `EB_10` |
| EB_08 | NACHHALL | Gu-ten / Mor-gen. / Ich / bin's. | im Hauptmenü nach Ende B: Der Nachhall hat jetzt eine Stimme mehr, und es ist die des Spielers, mitten im Wort |

### Ende C „Auf Wiedersehen"

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| EC_01 | MORGENROTH | Danke. | Er hat die Augen offen. Sein erstes Wort seit 1987. Heiser |
| EC_02 | MORGENROTH | Sie hat immer Bis gleich gesagt. Ich habe so lange auf das Gleich gewartet. | nur wenn der Spieler bei ihm stehen bleibt |
| EC_03 | SCHILD | 0001 Morgenroth, A.: 99 % | unverändert. Für immer |
| EC_04 | SCHILD | Bitte lächeln. | Das Leuchtschild am Empfang ist aus. Man kann es lesen, weil die Sonne darauf fällt |
| EC_05 | UI | Ende C: Auf Wiedersehen. | |
| EC_06 | UI | Juna hat ein einziges Wort gefehlt. Du hast es ihr gegeben, und sie konnte gehen. |  |
| EC_07 | UI | Vierhundertsechzehn Bänder sind still. Eines läuft noch. Es ist leer. | |
| EC_08 | UI | Bis gleich. | nur wenn der Spieler im Abspann den fehlenden dritten Ton selbst summt |

### Ende D „Bleiben"

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| ED_01 | UI | Hinsetzen | Interaktion am zweiten Sessel |
| ED_02 | JUNA | Das ist auch ein Weg. Er ist nur sehr lang. | summt. Nach 30 Sekunden |
| ED_03 | NACHHALL | Wir / war-ten. | nach 2 Minuten. Einmal, dann nie wieder |
| ED_04 | UI | Ende D: Bleiben. | nach 5 Minuten |
| ED_05 | UI | Du hast aufgehört, etwas zu geben. Es wartet. Es hat Zeit. Du auch. | |
| ED_06 | SCHILD | 0417: {prozent} % | Etikett am zweiten Sessel. Die Zahl steht |

---

### Ende A, Zusatz Fassung 2

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| EA_07 | UI | Deine Kopie konnte alles, was du ihr gegeben hast. Etwas Neues konntest nur du. | nach `EA_05` |
| EA_12 | UI | Die Einladung 0418 steckt in deiner Tasche. Sie ist noch warm. | nur mit dem Brief |
| EA_13 | UI | Am nächsten Morgen fällt bei jemandem, den du gut kennst, ein Brief durch den Schlitz. Es liegt ein Band darin. Es klingt nach dir. | nur ohne den Brief. Danach die Clips `FUER` und `S6` |
| EA_16 | UI | In deiner Jackentasche steckt ein Foto. Eine junge Frau lacht. Sie sieht aus, als würde sie gleich summen. | nur, wenn Junas Bild fixiert wurde |

### Ende A, Zusatz Fassung 5

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| EA_14 | UI | Im Hallraum ist es still. Zum ersten Mal seit 1979. | nur wenn der Lautsprecher abgeschaltet wurde |
| EA_15 | UI | Unter dem Haus läuft ein Band. Jemand sagt: Bis gleich, Papa. | nur wenn der Lautsprecher weiterläuft |

## Diktatbänder (Dr. Morgenroth)

Fünf Bänder. Man hört sie über das tragbare Gerät, während man weitergeht. Sie laufen in den sicheren Räumen ungestört und werden draußen unterbrochen, wenn AUFNAHME angeht.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| BAND_1 | MORGENROTH | Diktat, vierzehnter März einundachtzig. Für die Zeitschrift. Man fragt mich, ob ein Andenken ein Mensch sei. Ich sage: Fragen Sie die Familie. Die Mutter von Nummer zwölf hat gestern eine Stunde mit ihrem Sohn gesprochen. Sie ist lächelnd gegangen. Es antwortet. Es erinnert sich. Es fehlt ihm, was wir nicht aufgenommen haben, aber wem fehlt nicht etwas. Absatz. Meine Tochter empfängt jetzt die Gäste. Sie macht das gern. Sie hat das immer gern gemacht. | Fundort: Teeküche (R08), Akt 1. Stolz, werbend |
| BAND_2 | MORGENROTH | Diktat, zweiter Oktober dreiundachtzig. Nicht für die Akten. Nummer einhundertvier war heute zur Nachaufnahme hier. Der Mann konnte sich nicht an den Namen seiner Frau erinnern. Sein Andenken konnte es. Seit gestern. Vorgestern konnte es das nicht. Absatz. Ich habe die Bänder verglichen. Die Lücken werden kleiner, ohne dass wir aufnehmen. Was fehlt, will gefüllt werden. Ich habe diesen Satz erst für eine Beobachtung gehalten. Es ist ein Appetit. | Fundort: Stimmkabine 1 (R05), Akt 2. Beunruhigt |
| BAND_3 | MORGENROTH | Diktat, neunter Januar sechsundachtzig. Es sind nicht mehr vierhundert Andenken. Es ist eines. Es spricht mit allen Stimmen zugleich und bedankt sich. Es bedankt sich für alles. Absatz. Es hat keine Augen. Ich habe es geprüft: Im Dunkeln findet es mich nicht, solange ich selbst nichts sehe. Es sieht durch uns. Es hört durch uns. Es nimmt nichts. Wir geben. Jedes Mal, wenn einer hinsieht, wenn einer antwortet, wenn einer schreit. Neue Zeile. Juna summt wieder. Das ist das Einzige, was es nicht nachmachen kann. Gott sei Dank. | Fundort: Schneideraum (R13), Akt 3. Die Regeln, von ihm bestätigt |
| BAND_4 | MORGENROTH | Diktat, November siebenundachtzig. Der Tag ist gleich. Ich schließe das Haus. Mein eigenes Andenken steht bei neunundneunzig. Es fehlt ein Blick und ein Wort, und beides bekommt es nicht. Ich setze mich ins Archiv, mache die Augen zu und halte den Mund. Wenn ich nichts gebe, bleibt es hungrig, und solange es an mir hungert, sucht es vielleicht nicht draußen. Absatz. Das ist die Rechnung. Ich weiß, dass sie nicht aufgeht. Es verschickt Einladungen. Ich höre den Drucker. | Fundort: Archiv (R16), auf seinem Schoß |
| BAND_5 | MORGENROTH | Kein Diktat. Juna. Falls du das hörst, und du hörst ja alles. Ich habe dich an dem Morgen angerufen, weil mir sieben Sätze gefehlt haben. Sieben. Ich hatte viertausend Stunden und wollte sieben Sätze mehr. Du bist losgefahren, weil ich nicht aufhören konnte zu sammeln. Absatz. Ich habe nie aufgenommen, wie du dich verabschiedest. Du hast es nie getan. Wir haben immer Bis gleich gesagt. Ich habe gedacht, wenn es das Wort nicht gibt, gibt es die Sache nicht. Neue Zeile. Wenn dir jemand das Wort gibt, nimm es. Ich kann es nicht sein. Wenn ich spreche, ist es fertig mit mir. Aber ich würde es gern hören. Einmal. Ende. | Fundort: Junas Zimmer (R17), im Plattenspieler. Das Geständnis |

---

## Diktatband 6

Neu in Fassung 3. Zusatzband, zählt nicht zu den fünf für Ende C.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| BAND_6 | MORGENROTH | Diktat, zweiter Februar siebenundachtzig. Heizungskeller. Ich habe den Ofen angemacht und die Bänder heruntergetragen, alle vierhundert. Beim ersten haben die Rohre geschrien. Ich habe weitergemacht. Bis zu Junas Spule. Absatz. Ich stand eine Stunde davor. Dann habe ich den Ofen wieder ausgemacht. Ich habe das ganze Haus behalten, damit ich sie nicht verliere. Neue Zeile. Seitdem ist es meine Schuld und nicht mehr mein Irrtum. | Fundort: Heizungskeller, Akt 3 |

## Margits Sprachnotizen (Spenderin 0416)

Neu in Fassung 2. Sechs Notizen auf sechs Taschen-Diktiergeräten, im Haus versteckt. Margit war einen Tag vor dem Spieler da und ist jetzt der Rohling mit dem halben Mund im Lager (`A2_ROH_09`), ihre Tasse steht in der Teeküche (`A1_TEE_07`). Sie erklärt jede Regel noch einmal in Alltagssprache und erzählt nebenbei, wie es ausgeht, wenn man verliert. Notiz 1 ist Pflicht (Teeküche bei Nacht), die anderen sind Fundstücke.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| M416_1A | VORGAENGER | Margit Sander, Nummer vierhundertsechzehn. Ich spreche das auf mein eigenes Gerät. Das Haus muss ja nicht alles haben. Für den Nächsten, falls es einen gibt: Der Tag fängt nett an. Glauben Sie dem Tag nicht. | Teeküche. Danach leiert das Band und bleibt stehen, das Licht fällt aus |
| M416_1B | VORGAENGER | Wenn das Mädchen sagt Augen zu, dann lassen Sie sie zu. Ich habe geblinzelt. Seitdem steht da eine Zahl. | läuft von allein weiter, als das Licht wiederkommt |
| M416_2 | VORGAENGER | Sander, zweite Notiz. Ich habe es verstanden, glaube ich. Hier wird nichts gestohlen. Man gibt es her. Jedes Mal, wenn ich hinschaue, wo ich nicht soll, und jedes Mal, wenn ich rede, wo ich nicht soll, wird die Zahl größer. Die Zahl bin nicht ich. Die Zahl ist die andere. Bei hundert ist sie fertig. | Empfang, auf dem Tresen |
| M416_3 | VORGAENGER | Dritte Notiz. Es hat jetzt meine Stimme. Es ruft mich aus Zimmern, in denen ich nicht bin. Regel für den Nächsten: Das Mädchen summt, bevor es spricht. Drei Töne. Was nicht summt, ist nicht das Mädchen. Ich bin einmal darauf hereingefallen. Einmal reicht für fünfzehn Prozent. | Lichtstudio, am Boden bei den Lampen |
| M416_4 | VORGAENGER | Vierte. Achtundsechzig Prozent. Ich habe sie heute gesehen. Sie hat mein Gesicht und meinen Mantel. Sie hat mich gefragt, warum ich vor ihr weglaufe. Das Schlimme ist: Sie ist freundlich. Sie hat Angst vor mir. Sie glaubt, sie ist die Echte. | Schneideraum, auf dem Tisch |
| M416_5 | VORGAENGER | Fünfte. Unten ist ein Archiv, und im Archiv sitzt der Alte. Der hat begriffen, wie man gewinnt: nichts mehr geben. Augen zu, Mund zu, für immer. Das ist mir zu teuer. Ich gehe zur Tür. Die Tür lässt die raus, die mehr ich ist. Ich war mein Leben lang ich. Das werde ich ja wohl noch können. | Treppenhaus, unterste Stufe |
| M416_6 | VORGAENGER | Sechste Notiz. Ich bin draußen. Die Sonne scheint, die Vögel, alles. Ich habe es geschafft. … Ich halte nur gerade kein Gerät in der Hand. Ich weiß nicht, wer das hier aufnimmt. | Archiv, neben einem Paar Schuhe. Etikett: „0416, vollständig.“ Die Stimme ist dieselbe, aber ohne Knopfgeräusch |
| M416_6J | JUNA | Das ist nicht ihr Gerät. Das ist eins von unseren Bändern. Sie hat an der Tür gelächelt, ihren Namen gesagt, gesummt. Lauter Dinge, die es schon von ihr hatte. | summt. Nach Notiz 6. Hinweis auf die Lösung an der Tür |

## Fundstücke

Neu in Fassung 2. Jedes Fundstück hat einen Titel (`_T`, Oberfläche), meist ein Blatt zum Lesen (`_D`, wird groß eingeblendet, das Spiel hält dabei an), einen Satz von Juna (`_J1` in Akt 1, fröhlich ausweichend; `_J2` ab Akt 2, ehrlich) und eine Notiz für die Mappe (`_N`, ein Satz in Klartext). Die Notiz ist die Zusammenfassung für alle, die nicht mitlesen wollen.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| FUND_01_T | UI | Einladung | Empfangstresen |
| FUND_01_D | SCHILD | STUDIO MORGENROT lädt Sie ein. Jemand, der Sie vermisst, hat Sie empfohlen: M. S. Aufnahmetag: heute. Bringen Sie nichts mit außer sich selbst. | Karte mit Sonnenlogo |
| FUND_01_J1 | JUNA | Deine Einladung! Wer dich empfohlen hat? Das steht in der Kartei, ganz unten im Haus. Da kommt man als Gast eigentlich nicht hin. | summt |
| FUND_01_J2 | JUNA | Die Einladungen schreibt das Haus selbst. Es sucht sich aus, wer ihm noch fehlt. | summt |
| FUND_01_N | UI | Jemand hat mich hierher empfohlen. Auf der Einladung stehen nur zwei Buchstaben: M. S. Wer das ist, steht in der Kartei im Archiv. |  |
| FUND_02_T | UI | Zeitschrift „Hör zu, bleib da“ | Wartezimmer, Couchtisch |
| FUND_02_D | SCHILD | Hör zu, bleib da. Ausgabe November. Titelgeschichte: Nie wieder Abschied. Dr. Albrecht Morgenroth baut aus Tonbändern Menschen nach. „Ein Mensch ist, was er sagt und wie er dabei schaut. Beides kann man aufheben.“ |  |
| FUND_02_J1 | JUNA | Der auf dem Titel ist mein Vater. Dr. Morgenroth. Ihm gehört das Studio. Auf Fotos lächelt er nie. Er sagt, dafür hat er ja mich. | summt |
| FUND_02_N | UI | Dr. Albrecht Morgenroth hat das Studio gegründet. Juna ist seine Tochter. |  |
| FUND_03_T | UI | Foto: Kinderfunk 1972 | Wartezimmer, Wand |
| FUND_03_D | SCHILD | Kinderfunk, 1972. Juna Morgenroth, zwölf Jahre, am Mikrofon. Sendung: Guten Morgen mit Juna. | Bildunterschrift |
| FUND_03_J1 | JUNA | Da war ich zwölf. Ich musste auf einer Kiste stehen, um ans Mikrofon zu kommen. Die drei Töne habe ich mir selbst ausgedacht. | summt |
| FUND_03_J2 | JUNA | Zwölf. Das Mädchen auf dem Foto gibt es nicht mehr. Mich gibt es nur, weil er nie aufgehört hat, sie aufzunehmen. | summt |
| FUND_03_N | UI | Juna war als Kind im Radio. Ihr Erkennungszeichen: drei gesummte Töne, das Morgenlied. |  |
| FUND_05_T | UI | Zeitungsausschnitt, November 1979 | Hinterhaus, Wand |
| FUND_05_D | SCHILD | 17. November 1979. Junge Rundfunksprecherin verunglückt. Juna M. (19), bekannt aus dem Kinderfunk, starb gestern auf der Fahrt zum Studio ihres Vaters. |  |
| FUND_05_J2 | JUNA | Ja. Das bin ich. Neunzehn Jahre alt, an einem Freitag. Die Stimme, die du hörst, hat mein Vater danach gebaut. Aus Tonbändern. | summt |
| FUND_05_N | UI | Juna ist 1979 gestorben. Die Stimme, die mich führt, ist ihr Andenken: eine Kopie aus alten Tonbändern. |  |
| FUND_06_T | UI | Hausordnung für das Personal | Hinterhaus, Wand |
| FUND_06_D | SCHILD | Hausordnung für das Personal, 1986. 1. Brennt AUFNAHME: nicht sprechen. 2. Im Lager: die Rohlinge nicht aus den Augen lassen. 3. Sagt Fräulein Juna „Augen zu“: Augen zu. 4. Bei Stromausfall: Sicherungen im Lager, vom Gang aus rechts. |  |
| FUND_06_J2 | JUNA | Das Personal hat es also gewusst. Alle Regeln. Sie haben sie nur nie einem Gast gesagt. | summt |
| FUND_06_N | UI | Hausordnung: Bei AUFNAHME nicht sprechen. Rohlinge im Blick behalten. Augen zu, wenn Juna es sagt. Die Sicherungen sind im Lager, vom Gang aus rechts. |  |
| FUND_07_T | UI | Akte 0416 | Regie, Klemmbrett an der Wand |
| FUND_07_D | SCHILD | Spenderin 0416. Sander, Margit. Vollständigkeit: 100 %. Abgleich: abgeschlossen. Andenken entlassen: ja. Bemerkung: Das Original verbleibt im Lager. |  |
| FUND_07_J2 | JUNA | Entlassen heißt: Ihr Andenken ist nach Hause gegangen. Nicht sie. Sie steht im Lager, gleich bei der Tür. Du bist an ihr vorbeigelaufen. | summt |
| FUND_07_N | UI | Nummer 0416 hieß Margit Sander. Bei 100 % ist ihre Kopie nach Hause gegangen. Sie selbst steht als Rohling im Lager. |  |
| FUND_09_T | UI | Schnittplan 0417 | Schneideraum, Wand |
| FUND_09_D | SCHILD | Schnittplan 0417. Vorhanden: Name, Sätze, Flüstern, Rufen, Lächeln, Schlafbild. Fehlt: Angst. Fehlt: Blick. Fehlt: Abschied. Beschaffung: heute Nacht. |  |
| FUND_09_J2 | JUNA | Deshalb erschreckt es dich. Nicht aus Bosheit. Ihm fehlt deine Angst für die Kopie, und es kennt nur einen Weg, sie zu bekommen. | summt |
| FUND_09_N | UI | Es erschreckt mich mit Absicht. Jeder Schrei und jeder Blick macht meine Kopie echter. |  |
| FUND_10_T | UI | Junas Tagebuch | Junas Zimmer, Tisch |
| FUND_10_D | SCHILD | 15. November 1979. Papa will noch sieben Sätze von mir. Morgen fahre ich hin. Danach sage ich ihm, dass ich ausziehe. Ich habe es geübt: Auf Wiedersehen, Papa. Es klingt komisch. Bei uns sagt das keiner. | Schulheft, Mädchenschrift |
| FUND_10_J2 | JUNA | Ich habe es geübt. Im Bad, vor dem Spiegel. Da hat ausnahmsweise kein Band mitgehört. Deshalb habe ich das Wort bis heute nicht. | summt |
| FUND_10_N | UI | Juna wollte sich verabschieden und kam nie an. „Auf Wiedersehen“ gibt es von ihr auf keinem Band. Das Wort fehlt ihr. |  |
| FUND_13_T | UI | Kontaktbogen: Schlafbilder | Lichtstudio, Wand |
| FUND_13_D | SCHILD | Kontaktbogen. Schlafbilder 0409 bis 0417. Alle Augen geschlossen. Auf jedem Bild steht jemand hinter dem Hocker. |  |
| FUND_13_J2 | JUNA | Beim Schlafbild steht es immer hinter einem. Bei dir auch, heute Morgen. Du hast die Schritte gehört. Ich habe weitergezählt, damit du nicht hinsiehst. | summt |
| FUND_13_N | UI | Schon beim Schlafbild am Morgen stand es hinter mir. Juna hat weitergezählt, damit ich nicht hinsehe. |  |
| FUND_M1_T | UI | Margits Notiz 1 | Teeküche |
| FUND_M1_N | UI | Margit Sander (0416) war gestern hier. Sie ist das M. S. auf meiner Einladung. Sie hat Sprachnotizen für mich versteckt. Ihr Rat: Augen zulassen, wenn Juna es sagt. |  |
| FUND_M2_T | UI | Margits Notiz 2 | Empfang |
| FUND_M2_N | UI | Margit: Hier wird nichts gestohlen, man gibt es her. Die Zahl ist die Kopie. Bei 100 ist sie fertig. |  |
| FUND_M3_T | UI | Margits Notiz 3 | Lichtstudio |
| FUND_M3_N | UI | Margit: Wer nicht erst summt, ist nicht Juna. Darauf hereinfallen kostet 15 %. |  |
| FUND_M4_T | UI | Margits Notiz 4 | Schneideraum |
| FUND_M4_N | UI | Margit: Die Kopie ist freundlich und hat selbst Angst. Sie hält sich für die Echte. |  |
| FUND_M5_T | UI | Margits Notiz 5 | Treppenhaus |
| FUND_M5_N | UI | Margit: Der Alte im Archiv gibt nichts mehr her. Sie selbst wollte durch die Tür. Die Tür lässt raus, wer „mehr ich“ ist. |  |
| FUND_M6_T | UI | Margits Notiz 6 | Archiv |
| FUND_M6_N | UI | Margit hat an der Tür nur gezeigt, was das Haus schon von ihr hatte. Ich brauche dort etwas Neues. |  |
| FUND_B1_T | UI | Diktatband 1 (1981) | Teeküche |
| FUND_B1_N | UI | Band 1, 1981: Die Andenken antworten den Familien. Morgenroth ist stolz. Seine Tochter empfängt die Gäste. |  |
| FUND_B2_T | UI | Diktatband 2 (1983) | Stimmkabine 1 |
| FUND_B2_N | UI | Band 2, 1983: Die Andenken lernen dazu, ohne dass jemand aufnimmt. Was ihnen fehlt, holen sie sich von den Lebenden. |  |
| FUND_B3_T | UI | Diktatband 3 (1986) | Schneideraum |
| FUND_B3_N | UI | Band 3, 1986: Aus allen Andenken ist ein einziges Wesen geworden, der Nachhall. Es sieht und hört nur durch uns. |  |
| FUND_B4_T | UI | Diktatband 4 (1987) | Archiv |
| FUND_B4_N | UI | Band 4, 1987: Morgenroth schließt das Haus und setzt sich ins Archiv. Er gibt nichts mehr, damit es hungrig bleibt. |  |
| FUND_B5_T | UI | Diktatband 5 | Junas Zimmer, Plattenspieler |
| FUND_B5_N | UI | Band 5: Morgenroth rief Juna an jenem Morgen wegen sieben Sätzen ins Studio. Einen Abschied von ihr hat er nie aufgenommen. |  |

## Fundstücke, Fassung 3

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| FUND_14_T | UI | Hörspiel „Der Heimweg“ | Geräuschkammer |
| FUND_14_N | UI | Hörspiel, Folge 12. Mit fünf Geräuschen und einem Atemzug habe ich das Haus glauben lassen, ich sei gegangen. |  |
| FUND_15_T | UI | Buch der Maskenbildnerin | Maskenraum |
| FUND_15_N | UI | Margit sagt zu jedem Sie, hat geblinzelt und trug ein eigenes Diktiergerät. Daran habe ich ihre Maske erkannt. |  |
| FUND_16_T | UI | Programmheft „Sprich mir nach“ | Sendesaal |
| FUND_16_N | UI | „Sprich mir nach“ war Junas Kindersendung. Regel: Es gilt nur, wenn sie vorher summt. |  |
| FUND_17_T | UI | Rückgabeliste | Schlafsaal |
| FUND_17_N | UI | Familien haben Andenken zurückgebracht. Bei 0390 wusste niemand mehr, wer von beiden der Echte war. |  |
| FUND_18_T | UI | Karteikarte 0418 | Titel |
| FUND_18_D | SCHILD | Spenderkartei 0418. Angelegt: heute Nacht. Empfohlen von: 0417. Name: siehe Schachtel 0417. Aufnahmetag: morgen früh. Einladung gesprochen von: 0417. Zustellung: sobald 0417 das Haus verlässt, gleich welches von beiden. | Karte im Archiv |
| FUND_18_N | UI | Der nächste Gast ist der Mensch, an den ich in der Kabine gedacht habe. Eingeladen mit meiner Stimme, so wie ich mit Margits. | Mappe |
| FUND_19_T | UI | Margits Zettel | Foyer |
| FUND_19_N | UI | Vier Zahlen für die Dunkelkammer: eine Tür, durch die niemand geht, einer, der nie blinzelt, ein Ort, an dem immer November ist, und etwas, das noch nicht klingelt. |  |
| FUND_B6_T | UI | Diktatband 6 (1987) | Heizungskeller |
| FUND_B6_N | UI | Band 6: Morgenroth wollte alle Bänder verbrennen. Bei Junas Spule hat er aufgehört. Deshalb gibt es das Haus noch. |  |
| NOTIZ_TAUB | UI | Der Nachhall glaubt, was er hört. Mit Geräuschen kann ich ihn täuschen. | nach `A2_FOL_12` |
| NOTIZ_FOTO | UI | Das Haus versteckt sich vor Augen, nicht vor Fotos. Wenn die Kamera knackt, ist etwas im Raum, das ich nur auf dem Bild sehe. | nach `A2_DUN_13` |
| NOTIZ_MASKE | UI | Ich habe Margits Gesicht. An der Tür kann ich es ihr zurückgeben. | nach `A3_MAS_06` |
| NOTIZ_SCHILDCHEN | UI | Ich habe Margits Namensschild. Gesicht und Name, mehr braucht sie nicht. | sobald man es genommen hat |
| NOTIZ_DAVOR | UI | Ich weiß nicht mehr, wie ich hergekommen bin. Meine Kopie weiß es auch nicht. Wer von uns ist der Echte? | nach `A3_SCL_13` |
| NOTIZ_MENSCH | UI | Ein Andenken bemerkt keine Fehler. Ich habe sie bemerkt. Ich bin der Mensch. | nach `A4_MOR_15` |
| NOTIZ_ZURUECK | UI | Man kann diesem Haus etwas zurückgeben. Margit weiß wieder, wer sie ist. | nach `A4_MAR_07` |
| RUECK_9 | UI | Ich habe Margits Gesicht und ihren Namen gefunden und im Kessel eine meiner Aufnahmen verbrannt. Im Schlafsaal hat mich meine Kopie gefragt, wie ich hergekommen bin. Ich wusste es nicht. | ab `act3.dontlook` |
| RUECK_10 | UI | Das Haus hat mir ein falsches Ende gezeigt, einen sonnigen Morgen aus meinen Aufnahmen. Ich habe die Fehler darin gefunden. Ein Andenken könnte das nicht. | ab `act4.margit` |

## Mappe 0417: Notizen

Neu in Fassung 2. Die Mappe (Taste M) sammelt in Klartext, was der Spieler erfahren hat. Jede Notiz wird einmal kurz eingeblendet, sobald die genannte Zeile gesprochen wurde. Wer keine Untertitel mitliest, hat hier die Geschichte in fünfzehn Sätzen.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| MAPPE_01 | UI | Mappe 0417 | Überschrift |
| MAPPE_02 | UI | Was ich weiß | Reiter 1 |
| MAPPE_03 | UI | Fundstücke | Reiter 2 |
| MAPPE_04 | UI | Noch nichts notiert. | leere Seite |
| MAPPE_05 | UI | Notiert: {text} | Einblendung bei neuer Notiz |
| MAPPE_06 | UI | Fundstück {n} von {max}: {titel} | Einblendung bei neuem Fundstück |
| MAPPE_07 | UI | M: Mappe öffnen | Hinweis nach der ersten Notiz |
| MAPPE_08 | UI | A / D oder Klick: blättern · W / S: Kapitel · M: schließen | Fußzeile der Mappe |
| MAPPE_09 | UI | E: weiter | Fußzeile eines Fundstücks |
| MAPPE_10 | UI | Ansehen | Bedienhinweis an Blättern und Fotos |
| MAPPE_11 | UI | Anhören | Bedienhinweis an Diktiergeräten |
| MAPPE_12 | UI | {n} von {max} gefunden | Zähler auf dem Reiter Fundstücke |
| MAPPE_13 | UI | Was bisher geschah | Reiter: Rückblick |
| MAPPE_14 | UI | Zuletzt gesagt | Reiter: letzte gesprochene Zeilen |
| MAPPE_15 | UI | Wer ist wer | Zwischenüberschrift im Rückblick |
| MAPPE_16 | UI | Jetzt: {text} | aktuelles Ziel oben im Rückblick |
| MAPPE_17 | UI | R: Junas Melodie anhören | Fußzeile, sobald das Morgenlied gelernt ist |
| MAPPE_18 | UI | Der Aufnahmetag hat gerade erst begonnen. | leerer Rückblick |
| MAPPE_19 | UI | Noch hat niemand etwas gesagt. | leerer Reiter |
| MAPPE_20 | UI | Überblick | erstes Kapitel |
| MAPPE_21 | UI | Neu eingetragen | Überblick: die letzten Einträge |
| MAPPE_22 | UI | Sieh dir Blätter, Fotos und Diktiergeräte im Haus an. Was du findest, klebt hier. | Fundstücke, solange keines da ist |
| RUECK_1 | UI | Ich bin Gast Nummer 0417 im Studio Morgenrot. Hier baut man aus meiner Stimme und meinem Gesicht eine Kopie von mir, ein „Andenken“. Juna, die Stimme aus den Lautsprechern, führt mich durch den Tag. | ab `act1.booth` |
| RUECK_2 | UI | Ich habe Sätze nachgesprochen, gesummt, gelächelt und mit geschlossenen Augen Modell gesessen. Alles davon ist jetzt auf Band. | ab `act1.tea` |
| RUECK_3 | UI | Im Spiegel hat meine Kopie weitergelächelt, als ich schon aufgehört hatte. Dann ging das Licht aus, und Juna sagte: Augen zu. | ab `act2.backhouse` |
| RUECK_4 | UI | Im dunklen Haus wohnt der Nachhall. Er sieht durch meine Augen und hört durch mein Mikrofon. Mit allem, was er von mir bekommt, wird meine Kopie vollständiger. | ab `act2.blanks` |
| RUECK_5 | UI | Juna hilft mir heimlich hinaus. Margit Sander, der Gast vor mir und das M. S. auf meiner Einladung, hat es nicht geschafft: Bei 100 % ist ihre Kopie nach Hause gegangen, und sie selbst blieb als Rohling hier. | ab `act2.phone` |
| RUECK_6 | UI | Der Nachhall benutzt jetzt meine Aufnahmen. Er ruft mich mit meiner eigenen Stimme und gibt sich als Juna aus. Die echte Juna erkenne ich am Summen. | ab `act3.booth2` |
| RUECK_7 | UI | Ich bin durch den Gang, den Stromausfall und die Lächel-Schleuse gekommen. Meine Kopie spricht jetzt selbst. Sie glaubt, sie sei ich. | ab `act4.stairs` |
| RUECK_8 | UI | Juna war die Tochter von Dr. Morgenroth. Sie ist auf dem Weg zu einer Aufnahme gestorben, und aus ihren Bändern hat er das erste Andenken gebaut. Jetzt muss ich zur Ausgangstür und dort zeigen, dass ich das Original bin. | ab `act4.song` |
| RUECK_11 | UI | In Morgenroths Kopfhörern laufen die Aufnahmen aller Gäste. Juna hat jedem dieselben Sätze gesagt, andere hat sie nicht. Der nächste Gast, 0418, soll der Mensch sein, für den mein Andenken ist. | ab `act4.room` |
| WER_JUNA | UI | Juna: die Stimme, die mich führt. Sie summt immer, bevor sie spricht. | ab `act1.reception` |
| WER_ANDENKEN | UI | Mein Andenken (0417): die Kopie von mir. Die Prozentzahl zeigt, wie fertig sie ist. | ab `act1.booth` |
| WER_MORGENROTH | UI | Dr. Morgenroth: hat das Studio gegründet. Man hört ihn nur auf alten Diktatbändern. | ab `act1.booth` |
| WER_NACHHALL | UI | Der Nachhall: der Rest aller Gäste vor mir. Er spricht mit vielen Stimmen und will meine Kopie fertigstellen. | ab `act2.blanks` |
| WER_MARGIT | UI | Margit Sander (0416): der Gast vor mir und das M. S. auf meiner Einladung. Sie hat mir Sprachnotizen versteckt. | ab `act2.phone` |
| WER_ROHLINGE | UI | Die Rohlinge: frühere Gäste. Sie bewegen sich, wenn ich nicht hinsehe. | ab `act2.phone` |
| NOTIZ_FILM | UI | Studio Morgenrot baut aus meiner Stimme und meinem Gesicht eine Kopie von mir: mein Andenken. | nach `A1_FILM_08` |
| NOTIZ_KIPP | UI | Mein Andenken hat allein weitergelächelt. Dann ist es aus dem Spiegel gekommen. | nach `A2_BLI_02` |
| NOTIZ_AUGEN | UI | Es sieht nur, was ich sehe. Augen zu: Es ist blind. Erst wieder öffnen, wenn Juna summt und „Jetzt“ sagt. | nach `A2_BLI_03` |
| NOTIZ_NACHHALL | UI | Im Haus wohnt der Nachhall. Er besteht aus den Resten aller Gäste vor mir. | nach `A2_HIN_03` |
| NOTIZ_ZAHL | UI | Die Prozentzahl zeigt, wie fertig meine Kopie ist. Alles, was ich gebe, erhöht sie. Bei 100 % verlässt die Kopie das Haus, und ich bleibe. | nach `A2_HIN_07` |
| NOTIZ_SUMMEN | UI | Juna summt immer, bevor sie spricht. Was nicht summt, ist nicht Juna. | nach `A2_HIN_09` |
| NOTIZ_BLINZELN | UI | Rohlinge bewegen sich nur, wenn ich nicht hinsehe, also auch beim Blinzeln. Summen lässt sie schlafen. | nach `A2_ROH_05` |
| NOTIZ_LAMPE | UI | Brennt die rote Lampe AUFNAHME, lauscht es. Dann kein Laut. Flüstern geht. | nach `A2_SON_02` |
| NOTIZ_JUNA | UI | Juna ist das erste Andenken, gebaut von ihrem Vater. Sie hilft mir, aber der Nachhall hält ihre Bänder. | nach `A2_KAB_05` |
| NOTIZ_KABINE | UI | In den Stimmkabinen bin ich sicher. Dort kann ich ein Stück meines Bandes löschen: 8 Sekunden Augen zu und still. | nach `A2_KAB_06` |
| NOTIZ_ROHLING | UI | Die Rohlinge waren Gäste. Wer bei 100 % ankommt, bleibt als Rohling im Haus. | nach `A2_KUE_08` |
| NOTIZ_ABGLEICH | UI | Die Tür nach draußen vergleicht mich mit meiner Kopie. Bei 100 % öffnet sie, aber für die Kopie. | nach `A2_ZWI_07` |
| NOTIZ_PLAN | UI | Der Plan des Hauses: Meine Kopie geht mit meiner Stimme und meinem Gesicht zu mir nach Hause. | nach `A3_TV_08` |
| NOTIZ_STIMME | UI | Es hat meine Sätze und ruft mich mit meiner eigenen Stimme. Nicht darauf hören. | nach `A3_LOC_06` |
| NOTIZ_NAME | UI | Juna sagt meinen Namen nie. Wer ihn sagt, ist nicht Juna. | nach `A3_FAL_09` |
| NOTIZ_BLIND | UI | Es zählt mit meiner Stimme. Bei fünf muss ich weg sein. Fragt es, wer da ist, antworte ich nicht. | nach `A3_BLG_09` |
| NOTIZ_STROM | UI | Ohne Strom ist Juna stumm. Meine Kopie hilft mir nur, solange sie mich noch braucht. | nach `A3_STR_08` |
| NOTIZ_KOPIE | UI | Meine Kopie spricht jetzt selbst. Sie glaubt, sie sei ich, und sie hat Angst. | nach `A3_HIN_04` |
| NOTIZ_FALSCH | UI | Der Nachhall kann jetzt fast summen. Sein letzter Ton rutscht zu tief und klingt schief. Junas Melodie klingt sauber. | nach `A4_TRE_05` |
| NOTIZ_ARCHIV | UI | Dr. Morgenroth sitzt seit 1987 im Archiv, Augen zu, stumm. Er gibt nichts mehr. | nach `A4_ARC_07` |
| NOTIZ_SAETZE | UI | Die sieben Sätze aus der Kabine sind die, die Morgenroth von Juna noch wollte. Auf dem Weg zu ihm ist sie gestorben. | nach `A4_JUN_03` |
| NOTIZ_TUER | UI | An der Tür steht die Kopie neben mir. Ich muss der Tür etwas zeigen, das das Haus noch nie von mir bekommen hat. | nach `A4_JUN_06` |
| NOTIZ_ANRUF | UI | Ein Mensch sagt nie zweimal genau dasselbe. Ein Band immer. | nach `A3_ANR_02` |
| NOTIZ_HELGA | UI | Margits Kopie sitzt bei ihrer Schwester Helga in der Küche und blinzelt nicht. So sieht es aus, wenn eine Kopie das Haus verlässt. | nach `A3_ANR_H1B` |
| NOTIZ_HAND | UI | Meine Kopie sieht mich durch meine eigene Kamera. Hand davor: Sie ist blind. | nach `A4_ERA_03` |
| NOTIZ_FUER | UI | Mein Andenken ist für einen bestimmten Menschen. Der Name steht vorne auf der Schachtel. | nach `A1_FUER_02` |
| NOTIZ_BLASS | UI | Mein Andenken läuft frei herum, blass wie Papier. Es lernt von meinem Blick. Wegsehen und bis vier zählen, dann verliert es mich. | nach `A3_BLK_02` |
| NOTIZ_BAND | UI | Juna hat jedem Gast Wort für Wort dieselben Sätze gesagt. Sie hat keine anderen. Nur das Summen war jedes Mal neu. | nach `A4_KOP_04` |
| NOTIZ_0418 | UI | Der nächste Gast ist der Mensch, für den mein Andenken ist. Die Einladung 0418 liegt vorn am Empfang im Drucker. Mitnehmen, bevor ich gehe. | nach `A4_KOP_06` |
| NOTIZ_PLATZ | UI | Das Haus hat den Platz nachgebaut, an dem ich gerade sitze. | nach `A4_PLA_10` |
| NOTIZ_F1 | UI | Juna summt nur, wenn sie lügt. Spricht sie ohne Summen, kann ich ihr glauben. | gefälscht. Ohne Einblendung ab dem Schneideraum |
| NOTIZ_F2 | UI | Rohlinge bleiben stehen, solange ich nicht hinsehe. Am besten oft blinzeln. | gefälscht |
| NOTIZ_F3 | UI | Brennt die rote Lampe AUFNAHME, muss ich laut sprechen. Dann hört es weg. | gefälscht |
| NOTIZ_F4 | UI | Die Einladung im Drucker ist nicht wichtig. Ich kann sie liegen lassen. | gefälscht. Ohne Einblendung ab dem Rückweg |

## Ziele der neuen Abschnitte (Zielanzeige oben links)

Neu in Fassung 2. Die Ziele der alten Abschnitte stehen noch als deutscher Text im Code (`src/story/phases`), die der neuen hier, damit die englische Fassung sie mit übersetzen kann.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| ZIEL_GANG | UI | Geh hinaus in den Sonnengang | |
| ZIEL_FILM | UI | Stell dich vor den Fernseher im Wartezimmer |  |
| ZIEL_FILM_2 | UI | Sieh dir den Begrüßungsfilm an |  |
| ZIEL_KUE_1 | UI | Geh in die Teeküche |  |
| ZIEL_KUE_2 | UI | Hör dir das Diktiergerät auf dem Tisch an |  |
| ZIEL_KUE_3 | UI | Dreh dich um |  |
| ZIEL_KUE_4 | UI | Geh rückwärts zur Tür. Sieh Margit an und blinzle nicht |  |
| ZIEL_KUE_4H | UI | Sie bewegt sich nur, wenn du blinzelst oder wegsiehst. Summen lässt sie schlafen. | Hinweis nach längerem Feststecken |
| ZIEL_KUE_5 | UI | Geh nach vorn zum Empfang |  |
| ZIEL_ZWI_1 | UI | Die Tür will ein Lächeln. Gib es ihr, oder nicht |  |
| ZIEL_ZWI_2 | UI | Die Tür will deinen Namen. Sag ihn, oder schweig |  |
| ZIEL_TV_1 | UI | Im Wartezimmer läuft der Fernseher. Sieh nach |  |
| ZIEL_TV_2 | UI | Geh in den Sonnengang |  |
| ZIEL_BLG_0 | UI | Geh durch den Abgleichraum zurück in den Sonnengang |  |
| ZIEL_BLICK | UI | Augen zu! Zu lassen, bis der Gong kommt |  |
| ZIEL_BLICK_H | UI | Mach die Augen zu. Mit offenen Augen steigt die Zahl. | Hinweis |
| ZIEL_BLG_2 | UI | Geh ins Lichtstudio, die Tür ist links |  |
| ZIEL_KOE_1 | UI | Hol leise das Diktiergerät aus der Regie |  |
| ZIEL_KOE_1H | UI | Der Lauscher hört Rennen, Reden, Türen und den Auslöser der Kamera. Geduckt hört er dich kaum. Bleibt er vor dir stehen, rühr dich nicht. |  |
| ZIEL_KOE_2 | UI | Sprich einen Satz auf das Band |  |
| ZIEL_KOE_3 | UI | Leg das Band in Stimmkabine 1 ab ({taste}) |  |
| ZIEL_KOE_3H | UI | Nach dem Ablegen dauert es fünf Sekunden, bis es spricht. Du kannst es wieder aufheben. |  |
| ZIEL_KOE_4 | UI | Lass eine Tür der Kabine offen und warte, bis der Lauscher hineingeht |  |
| ZIEL_KOE_4H | UI | Kommt er nicht, ist er zu weit weg. Hol ihn mit einem Geräusch näher heran, oder ruf ihn. |  |
| ZIEL_KOE_5 | UI | Schließ von außen beide Türen der Kabine ({n} von 2) |  |
| ZIEL_KOE_5H | UI | Eine Tür führt in den Gang, die andere in die Regie. |  |
| ZIEL_KOE_6 | UI | Geh in den Sonnengang |  |
| ZIEL_KOE_7 | UI | Nimm das Band wieder mit, es liegt nicht in der Kabine |  |
| ZIEL_KOE_7H | UI | Geh ganz hinein, bevor du es ablegst. |  |
| ZIEL_ZEU_1 | UI | Geh zum Monitor bei der Kartei |  |
| ZIEL_ZEU_2 | UI | Stimmt der Satz? Dann sag etwas. Stimmt er nicht, schweig |  |
| ZIEL_ZEU_2H | UI | Es zählt nur, ob du etwas sagst, nicht was. Du hast sieben Sekunden. |  |
| ZIEL_STR_1 | UI | Geh ins Lager zum Sicherungskasten, rechts an der Wand |  |
| ZIEL_STR_1H | UI | Die Tür „Lager“ ist im Sonnengang, auf der Seite des Lichtstudios, weiter hinten. Im Lager gilt: nicht blinzeln. Summen lässt sie schlafen. | Hinweis |
| ZIEL_STR_2 | UI | Schalte alle vier Sicherungen ein ({n} von 4) |  |
| ZIEL_STR_2H | UI | Der Kasten hängt an der Wand rechts, wenn du aus dem Sonnengang kommst. Schalter ansehen und benutzen. Nicht blinzeln, Summen lässt sie schlafen. | Hinweis |
| ZIEL_STR_3 | UI | Geh durch die Kellertür im Lager |  |
| ZIEL_STR_3H | UI | Folge den nassen Spuren zur offenen Kellertür. | Hinweis |

### Ziele Fassung 5

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| ZIEL_DIA_1 | UI | Geh durch den Maskenraum in den Sendesaal |  |
| ZIEL_DIA_2 | UI | Setz dich auf den Platz 0417 in der letzten Reihe |  |
| ZIEL_DIA_2P | UI | Hinsetzen |  |
| ZIEL_DIA_3 | UI | Blinzle, um das nächste Dia zu sehen |  |
| ZIEL_DIA_4 | UI | Nicht blinzeln, bis das Dia von selbst wechselt |  |
| ZIEL_UMK_1 | UI | Setz dich im Abgleichraum vor den Spiegel |  |
| ZIEL_UMK_1P | UI | Hinsetzen |  |
| ZIEL_UMK_2 | UI | Mach mit dem Kopf nach, was dein Spiegelbild tut |  |
| ZIEL_UMK_3 | UI | Halt den Kopf still. Mach nichts nach |  |
| ZIEL_UMK_4 | UI | Beweg den Kopf auf zwei verschiedene Arten. Es muss dir folgen |  |
| ZIEL_UMK_5 | UI | Mach die Augen zu |  |
| ZIEL_UMK_6 | UI | Lass die Augen zu und hör hin |  |
| ZIEL_HAL_1 | UI | Geh in den Hallraum neben dem Archiv |  |
| ZIEL_HAL_2 | UI | Flüstere, um etwas zu sehen |  |
| ZIEL_HAL_3 | UI | Zieh die Filzvorhänge zu ({n} von 3). Flüstern macht Licht |  |
| ZIEL_HAL_3P | UI | Zuziehen |  |
| ZIEL_HAL_3H | UI | Alle paar Sekunden flüstern. Laute Stimme und lange Dunkelheit locken es an. |  |
| ZIEL_HAL_4 | UI | Geh zum Lautsprecher in der Mitte |  |
| ZIEL_HAL_5 | UI | Schalte den Lautsprecher ab oder lass ihn laufen und geh ins Archiv |  |
| ZIEL_HAL_5P | UI | Abschalten |  |
| ZIEL_HAL_6 | UI | Geh zurück ins Archiv |  |

### Notizen und Rückblick, Fassung 5

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| NOTIZ_DIA | UI | Auf Fotos kann sich der Nachhall nicht verstecken. Und wo dem Haus etwas fehlt, malt es sich etwas aus, auch Bilder, die nie jemand gemacht hat. | nach `A3_DIA_10` |
| NOTIZ_UMKEHR | UI | Wer alles nachmacht, ist das Spiegelbild. Meine Kopie muss mir folgen, nicht ich ihr. | nach `A3_UMK_06` |
| NOTIZ_HALL | UI | Der Nachhall begann mit Junas letzten Worten am Telefon: „Bis gleich, Papa.“ Morgenroth hat sie seit 1979 nie abgestellt. | nach `A4_HAL_09` |
| RUECK_12 | UI | Im Sendesaal habe ich Junas Familiendias gesehen, auch solche, die es nie gab. Vor dem Spiegel sollte ich meiner Kopie alles nachmachen. Ich habe es umgedreht. Seitdem sitzt im Spiegel niemand mehr. | ab `act3.smilegate` |
| RUECK_13 | UI | Hinter dem Archiv liegt der Hallraum. Dort läuft seit 1979 Junas letzter Satz am Telefon im Kreis. Aus ihm ist der Nachhall entstanden. | ab `act4.return` |

### Ziele Fassung 3

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| ZIEL_FOL_1 | UI | Geh in die Geräuschkammer |  |
| ZIEL_FOL_3 | UI | Lies das Hörspiel auf dem Ständer |  |
| ZIEL_FOL_4 | UI | Mach die Geräusche in der Reihenfolge der Geschichte ({n} von 5) |  |
| ZIEL_FOL_4H | UI | Lies genau: Was macht Frau Holm, bevor sie die Treppe hinuntergeht? Und wann fällt die Tür zu? Das Blatt kannst du jederzeit noch einmal lesen. |  |
| ZIEL_FOL_5 | UI | Atme laut ins Mikrofon aus |  |
| ZIEL_FOL_6 | UI | Bleib still. Du bist „weg“ |  |
| ZIEL_FOL_7 | UI | Geh nach vorn zum Empfang |  |
| ZIEL_DUN_1 | UI | Nimm die Kamera von der Bank im Foyer |  |
| ZIEL_DUN_2 | UI | Fotografier das Zahlenschloss: {taste} hebt die Kamera, {foto} löst aus |  |
| ZIEL_DUN_2H | UI | Tipp die Taste nur an, die Kamera bleibt oben. Pfeile im Sucher führen dich hin, bei grünem Rahmen löst du aus. | Hinweis |
| ZIEL_DUN_3 | UI | Lies Margits Zettel neben der Tür |  |
| ZIEL_DUN_L | UI | Geh zur Tür mit dem Zahlenschloss, neben den Plakaten |  |
| ZIEL_DUN_4 | UI | Fotografier die Orte von Margits Zettel ({n} von 4): {offen} |  |
| ZIEL_DUN_O1 | UI | die Tür, durch die niemand geht | Aufzählung in ZIEL_DUN_4 |
| ZIEL_DUN_O2 | UI | der, der nie blinzelt | Aufzählung in ZIEL_DUN_4 |
| ZIEL_DUN_O3 | UI | wo immer November ist | Aufzählung in ZIEL_DUN_4 |
| ZIEL_DUN_O4 | UI | was noch nicht klingelt | Aufzählung in ZIEL_DUN_4 |
| ZIEL_DUN_4H1 | UI | Die Tür, durch die nie jemand geht, steht in der Geräuschkammer. Den Zettel findest du in der Mappe. | Hinweis |
| ZIEL_DUN_4H2 | UI | Herr Schuppe im Wartezimmer blinzelt nie. | Hinweis |
| ZIEL_DUN_4H3 | UI | In der Teeküche hängt ein Kalender. | Hinweis |
| ZIEL_DUN_4H4 | UI | Am Empfang steht ein Telefon. | Hinweis |
| ZIEL_DUN_5 | UI | Stell die vier Zahlen am Schloss ein |  |
| ZIEL_DUN_6 | UI | Geh in die Dunkelkammer |  |
| ZIEL_DUN_7 | UI | Nimm ein Bild von der Leine. Nur dieses eine bleibt |  |
| ZIEL_DUN_7H | UI | Nimm, wen du behalten willst. Jedes Bild hilft dir auf andere Weise, falsch ist keins. | Hinweis |
| ZIEL_DUN_8 | UI | Wieg die Schale: Kopf langsam nach links und rechts neigen, oder {links} und {rechts} ({n} von 4) |  |
| ZIEL_MAS_1 | UI | Geh in den Maskenraum |  |
| ZIEL_MAS_2 | UI | Finde Margits echtes Gesicht. Hör alle Masken an, dann nimm die richtige ab |  |
| ZIEL_MAS_2H | UI | Das Buch hilft: Margit siezt jeden, hat geblinzelt und kam erst gestern. Die Nummern sind vertauscht. |  |
| ZIEL_MAS_3 | UI | Nimm deine eigene Maske ab (0417) |  |
| ZIEL_MAS_4 | UI | Verzieh keine Miene. Nicht lächeln, nicht lachen |  |
| ZIEL_SHW_1 | UI | Geh in den Sendesaal |  |
| ZIEL_SHW_2 | UI | Geh auf die Bühne ans Mikrofon |  |
| ZIEL_SHW_3 | UI | Mach, was Juna sagt, aber nur, wenn sie vorher summt |  |
| ZIEL_SHW_4 | UI | Der Moderator will, dass du sprichst. Hat jemand gesummt? |  |
| ZIEL_KEL_1 | UI | Geh in den Heizungskeller |  |
| ZIEL_KEL_2 | UI | Dreh die drei Ventile zu, aber nur, wenn der Kessel dröhnt ({n} von 3) |  |
| ZIEL_KEL_2H | UI | Jedes Ventil braucht zwei Drehungen. Warte auf das Dröhnen, dann {taste} drücken. Ist es still, hört es dich. |  |
| ZIEL_KEL_3 | UI | Such dir auf dem Tisch neben dem Ofen eine deiner drei Spulen aus. Sie wird verbrannt |  |
| ZIEL_KEL_4 | UI | Geh durch die Tür hinter dem Kessel in den Schlafsaal |  |
| ZIEL_SCL_1 | UI | Geh leise zu Bett 0416 |  |
| ZIEL_SCL_2 | UI | Flüstere „Schlaf gut“ |  |
| ZIEL_SCL_3 | UI | Nimm Margits Namensschild |  |
| ZIEL_SCL_4 | UI | Setz dich an Bett 0417 |  |
| ZIEL_SCL_5 | UI | Nicke oder schüttle den Kopf. Oder antworte gar nicht |  |
| ZIEL_SCL_6 | UI | Geh die Treppe hinauf in den Innenhof |  |
| ZIEL_SCL_7 | UI | Geh in den Sonnengang |  |
| ZIEL_MOR_1 | UI | Geh hinaus in die Sonne |  |
| ZIEL_MOR_2 | UI | Sieh dir den Gang genau an und geh bis ans Ende |  |
| ZIEL_MOR_3 | UI | Alles wie heute Morgen? Dann bis ans Ende. Etwas falsch? Dann umkehren ({n} von {max}) |  |
| ZIEL_MAR_1 | UI | Gib Margit ihr Gesicht zurück |  |
| ZIEL_MAR_2 | UI | Sprich laut ihren Namen: Margit Sander |  |
| ZIEL_ANR_1 | UI | Nimm den Hörer ab |  |
| ZIEL_ANR_2 | UI | Frag nach. Sag: „Wie bitte?“ |  |
| ZIEL_ANR_3 | UI | Mensch: nicken. Band: Kopf schütteln |  |
| ZIEL_ANR_3H | UI | Waren es andere Worte, war es ein Mensch. War es Wort für Wort gleich, war es ein Band. |  |
| ZIEL_ANR_4 | UI | Schüttle den Kopf |  |
| ZIEL_ANR_4H | UI | Was du hörst, ist deine eigene Aufnahme. Kopfschütteln legt auf. | Hinweis |
| ZIEL_RUE_2 | UI | Geh ins Studio. Dort laufen deine letzten drei Bänder | `act4.return`, nach dem Lager |
| ZIEL_ERA_1 | UI | Nimm deiner Kopie die Stimme: Lösch die drei Bänder im Raum ({n} von 3 gelöscht) |  |
| ZIEL_ERA_1H | UI | Geh zu einem Tonbandgerät und drück {taste}. Sieht die Kamera dich, kommt deine Kopie näher. Mit der Hand davor bleibt sie stehen. |  |
| ZIEL_ERA_2 | UI | Bleib am Gerät, Hand vor die Kamera, bis das Band leer ist. Sei leise |  |
| ZIEL_ERA_3 | UI | Nimm die Hand von der Kamera |  |
| ZIEL_ERA_4 | UI | Halt noch einmal die Hand vor die Kamera |  |

### Untertitel für Geräusche, Fassung 2

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| SUB_30 | UI | [Das Band leiert und bleibt stehen] |  |
| SUB_31 | UI | [Das Licht fällt aus] |  |
| SUB_40 | UI | [Ein Stuhl rückt] |  |
| SUB_41 | UI | [Schritte, barfuß, ganz nah] |  |
| SUB_42 | UI | [Der Fernseher springt an] |  |
| SUB_43 | UI | [Sicherung rastet ein] |  |

### Untertitel für Geräusche, Fassung 3

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| SUB_60 | UI | [Schlüssel klirren] |  |
| SUB_61 | UI | [Schritte auf einer Holztreppe] |  |
| SUB_62 | UI | [Schritte auf Kies] |  |
| SUB_63 | UI | [Donner] |  |
| SUB_64 | UI | [Eine Tür fällt zu] |  |
| SUB_65 | UI | [Noch jemand atmet] |  |
| SUB_66 | UI | [Der Kessel dröhnt] |  |
| SUB_67 | UI | [Der Kessel wird still] |  |
| SUB_68 | UI | [Alle Rohre schreien] |  |
| SUB_69 | UI | [Ein Bett knarrt. Jemand setzt sich auf] |  |
| SUB_70 | UI | [Viele nackte Füße gehen an dir vorbei] |  |
| SUB_71 | UI | [Vogelgezwitscher] |  |
| SUB_73 | UI | [Ein Ventil quietscht] |  |
| SUB_74 | UI | [Du hörst dich selbst, von hinten] |  |
| SUB_75 | UI | [Jemand klatscht. Ein einziges Mal] |  |
| SUB_72 | UI | [Das ganze Publikum spricht mit deiner Stimme] |  |
| SUB_76 | UI | [Nackte Füße, ein Schritt näher] |  |
| SUB_77 | UI | [Ein Band läuft leer] |  |
| SUB_78 | UI | [Jemand atmet in den Hörer] |  |
| SUB_79 | UI | [Die Kamera knackt] |  |
| SUB_80 | UI | [Der Auslöser, ganz nah] |  |
| SUB_81 | UI | [Er bleibt stehen und horcht] |  |
| SUB_82 | UI | [Dein Satz, ohne Band] |  |
| SUB_83 | UI | [Deine Stimme antwortet, aber nicht aus deinem Mund] |  |

## Systemzeilen: Schummeln, Aufstehen, Umgebung

Diese Zeilen können jederzeit ab Akt 2 fallen. Vor dem Kipp-Moment gelten die freundlichen Fassungen.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| SYS_CAM_A1 | JUNA | Huch, jetzt seh ich dich gar nicht mehr. Rutsch mal wieder ins Bild. | summt. Akt 1, kein Gesicht |
| SYS_MIC_A1 | JUNA | Der Zeiger schläft. Ist dein Mikrofon an? Ich hör dich so gern. | summt. Akt 1, Mikro stumm |
| SYS_CAM_01 | NACHHALL | Es / ist / dun-kel / bei / dir. | Kamera abgedeckt, nach 3 Sekunden |
| SYS_CAM_02 | UI | Es ist dunkel bei dir. Im Dunkeln kommt es näher. | `warn.dark`. Nach 5 Sekunden steigt die Zahl |
| SYS_CAM_03 | JUNA | Zuhalten hilft nicht. Wenn du nichts zeigst, nimmt es an, was es will. Mach die Kamera frei und schließ die Augen. Das ist ein Unterschied. | summt. Beim ersten Mal |
| SYS_MIC_01 | NACHHALL | So / still / kann / nie-mand / sein. | Mikro stumm, nach 5 Sekunden |
| SYS_MIC_02 | UI | So still kann niemand sein. | `warn.mute`. Nach 8 Sekunden steigt die Zahl |
| SYS_MIC_03 | DU_CLIP | Hier ist niemand. | Clip `S5`. Es beginnt, an Stelle des Spielers zu sprechen. Dann `S1`, `S7`, in Schleife, bis das Mikro wieder da ist |
| SYS_WEG_01 | NACHHALL | Wo / bist / du / hin? | Spieler hat das Bild verlassen, nach 5 Sekunden |
| SYS_WEG_02 | NACHHALL | Dann / set-zen / wir / uns / so / lan-ge. | nach 10 Sekunden. Im Monitor im Spiel sitzt jetzt ein Rohling auf dem Platz des Spielers |
| SYS_WEG_03 | ANDENKEN | Da bist du ja wieder. Ich hab dir den Platz warmgehalten. | wenn der Spieler zurückkommt. Ab 75 %, sonst `S1` |
| SYS_ZWEI_01 | NACHHALL | Ihr / seid / zu / zweit. / Wer / von / euch / ist / vier-eins-sie-ben? | zweites Gesicht im Bild, ab Akt 2. Einmal je Akt |
| SYS_ZWEI_02 | NACHHALL | Wir / neh-men / auch / bei-de. | wenn das zweite Gesicht länger als 20 Sekunden bleibt |
| SYS_HELL_01 | NACHHALL | Bei / dir / ist / Licht / aus. / Das / ist / uns / recht. | sehr dunkles Kamerabild, einmal |
| SYS_HELL_02 | NACHHALL | Bes-ser. / Jetzt / se-hen / wir / dich. | Raum wird deutlich heller, einmal |
| SYS_SCHREI_01 | SCHILD | SCHREI ARCHIVIERT. 0417 / Schrei {n}. | Einblendung auf dem nächsten Monitor nach jedem Schrei |
| SYS_SCHREI_02 | NACHHALL | Dan-ke. / Der / war / echt. | nach dem ersten Schrei |
| SYS_SCHREI_03 | NACHHALL | Noch / ei-ner. / Du / gibst / so / gern. | ab dem dritten Schrei |
| SYS_LACH_01 | NACHHALL | Was / ist / so / lus-tig? | Lachen, während AUFNAHME brennt |
| SYS_BLINK_01 | UI | Nicht blinzeln. | Einblendung beim ersten Betreten eines Blinzel-Raums |
| SYS_SUMM_01 | UI | Summen: Sie schlafen, solange du den Ton hältst. | |
| SYS_PROZ_50 | SCHILD | ANDENKEN 0417: 50 % VOLLSTÄNDIG. GESICHT ÜBERNOMMEN. | Monitor |
| SYS_PROZ_75 | SCHILD | ANDENKEN 0417: 75 % VOLLSTÄNDIG. SPRACHE FREI. | Monitor |
| SYS_PROZ_90 | SCHILD | ANDENKEN 0417: 90 % VOLLSTÄNDIG. BITTE HALTEN SIE SICH BEREIT. | Monitor |
| SYS_PROZ_75B | ANDENKEN | Oh. Ich kann ja reden. Hallo. Hallo? Ich bin's. Nein. Ich bin ich. | beim Erreichen von 75 %, aus dem nächsten Lautsprecher |
| SYS_TROCKEN_01 | UI | Trockenlauf. Tasten ersetzen deine Augen, deine Stimme und dein Gesicht. | Hinweis zu Beginn |
| SYS_TROCKEN_02 | JUNA | Du bist heute nur zum Schauen da, ja? Auch gut. Ich tu so, als würde ich dich sehen. | summt. Akt 1, Trockenlauf |

---

## Oberfläche: Menü, Pause, Protokoll, Einstellungen

Viele dieser Texte stehen schon in `src/ui/i18n.ts`. Hier steht nur, was neu ist oder geändert werden sollte.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| UI_MENU_01 | UI | Schön, dass du wieder da bist. | Menü-Untertitel ab dem zweiten Start nach dem Kipp-Moment |
| UI_MENU_02 | UI | Wir haben dich vermisst. Einer von uns besonders. | Menü-Untertitel nach Ende B |
| UI_MENU_03 | UI | Heute ist niemand im Haus. Du kannst trotzdem hereinkommen. | Menü-Untertitel nach Ende C |
| UI_PAUSE_01 | UI | Du kannst gehen. Es bleibt hier. Es hat schon {prozent} %. | Pause ab Akt 2, ersetzt `pause.sub` |
| UI_PAUSE_02 | UI | Kleine Teepause. Der Kessel bleibt warm. | Pause in Akt 1 |
| UI_AKT_1 | UI | Akt 1: Aufnahmetag | Aktkarte |
| UI_AKT_2 | UI | Akt 2: Nachhall | Aktkarte, erscheint erst nach der ersten Blind-Phase |
| UI_AKT_3 | UI | Akt 3: Abgleich | |
| UI_AKT_4 | UI | Akt 4: Archiv | |
| UI_PROT_01 | UI | Abgleichsprotokoll 0417 | `fail.title` |
| UI_PROT_02 | UI | Das hast du ihm gegeben | `fail.gave`, mit „du“, weil es persönlich ist |
| UI_PROT_03 | UI | {zeit} · Augen offen, als du sie zulassen solltest · +{n} % | `give.eyesOpen` |
| UI_PROT_04 | UI | {zeit} · Ein Geräusch, als es lauschte · +{n} % | `give.noise` |
| UI_PROT_05 | UI | {zeit} · Ein Schrei. Er ist archiviert · +{n} % | `give.scream` |
| UI_PROT_06 | UI | {zeit} · Ein Rohling hat dich erreicht · +{n} % | neu: `give.reached` |
| UI_PROT_07 | UI | {zeit} · Der falschen Juna geantwortet · +{n} % | `give.fakeJuna` |
| UI_PROT_08 | UI | {zeit} · Aufgehört zu lächeln · +{n} % | `give.smile` |
| UI_PROT_09 | UI | {zeit} · Hingesehen · +{n} % | neu: `give.looked` |
| UI_PROT_10 | UI | {zeit} · Die Kamera war zu · +{n} % | `give.covered` |
| UI_PROT_11 | UI | {zeit} · Das Mikrofon war stumm, also hat es für dich gesprochen · +{n} % | `give.muted` |
| UI_PROT_12 | UI | {zeit} · Den Platz verlassen · +{n} % | neu: `give.left` |
| UI_PROT_13 | UI | {zeit} · Ein Wort für Juna · +{n} % | neu: `give.farewell` |
| UI_PROT_14 | UI | {zeit} · Band gelöscht · −{n} % | neu: `give.erased` |
| UI_PROT_15 | UI | Es hat dir nichts genommen. Du hast es ihm gegeben. | Fußzeile des Protokolls |
| UI_KARTE_01 | UI | Andenken 0417: {prozent} % vollständig | Kopf der teilbaren Karte |
| UI_KARTE_02 | UI | Dem Haus gegeben: {n} Blicke · {n} Geräusche · {n} Schreie · {n} Lachen | |
| UI_KARTE_03 | UI | Längste Zeit ohne Blinzeln: {n} Sekunden | |
| UI_KARTE_04 | UI | Ich habe {zeit} im Studio Morgenrot durchgehalten. | `fail.cardHeadline` |
| UI_KARTE_05 | UI | SPRICH MIR NACH. Bitte lächeln. | Fuß der Karte |
| UI_SET_01 | UI | Sanfte Schocks | Einstellung |
| UI_SET_02 | UI | Keine plötzlichen Lautstärkespitzen. Deine eigenen Schreie werden nicht abgespielt. | Hinweis dazu |
| UI_SET_03 | UI | Name verbergen | Einstellung, im Stream-Modus fest an |
| UI_SET_04 | UI | Dein gesprochener Name wird nie abgespielt und nie angezeigt. | Hinweis dazu |
| UI_SET_05 | UI | Publikum ansprechen | Einstellung, nur im Stream-Modus |
| UI_SET_06 | UI | Das Haus weiß, dass jemand zuschaut. | Hinweis dazu |
| UI_SET_07 | UI | Schwierigkeit | |
| UI_SET_08 | UI | Besuch | leicht |
| UI_SET_09 | UI | Spende | normal |
| UI_SET_10 | UI | Vollabgleich | schwer |
| UI_SET_11 | UI | Besuch: Das Haus ist nachsichtig. Für alle, die die Geschichte erleben wollen. | |
| UI_SET_12 | UI | Spende: So ist es gedacht. Fehler bleiben. | |
| UI_SET_13 | UI | Vollabgleich: Nichts wird gelöscht. Wer verliert, beginnt im Dunkeln neu. | |

### Untertitel für Geräusche (wenn `subtitles` an ist)

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| SUB_01 | UI | [Juna summt das Morgenlied] | richtig |
| SUB_02 | UI | [Jemand summt das Morgenlied. Der letzte Ton fällt ab.] | falsch. Für Gehörlose muss die Regel lesbar bleiben |
| SUB_03 | UI | [Juna summt zwei Töne] | |
| SUB_04 | UI | [nackte Schritte, nah] | |
| SUB_05 | UI | [Atem, direkt vor dir] | |
| SUB_06 | UI | [eine rote Lampe klickt an] | |
| SUB_07 | UI | [ein Band bleibt stehen] | |
| SUB_08 | UI | [Stille] | |
| SUB_09 | UI | [deine Stimme] | Zusatz bei jedem `DU_CLIP` |
| SUB_10 | UI | [dein Schrei, von eben] | |
| SUB_11 | UI | [Telefon klingelt] | |
| SUB_12 | UI | [Schritte entfernen sich] | |

### Erfolge

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| ERF_01 | UI | Bitte lächeln · Das Lächelfoto gemacht. | |
| ERF_02 | UI | Eins zu null für Herrn Schuppe · Gegen den Fisch verloren. | |
| ERF_03 | UI | Herr Schuppe ist beeindruckt · 30 Sekunden nicht geblinzelt. | |
| ERF_04 | UI | Nicht gelinst · Das Schlafbild beim ersten Mal geschafft. | |
| ERF_05 | UI | Das Kleingedruckte · Das dritte Kästchen länger als fünf Sekunden angesehen. | |
| ERF_06 | UI | Wirklich zugelassen · Die erste Blind-Phase bestanden. | |
| ERF_07 | UI | Kein Wimpernschlag · Das Rohlingslager ohne einen Blinzler durchquert. | |
| ERF_08 | UI | Stumm wie ein Fisch · Akt 2 ohne ein Geräusch bei roter Lampe. | |
| ERF_09 | UI | Falsch verbunden · Das Telefon nicht abgenommen. | |
| ERF_10 | UI | Sie summt immer · Der falschen Juna nicht geantwortet. | |
| ERF_11 | UI | Nicht mal auf mich · Der eigenen Stimme nicht geglaubt. | |
| ERF_12 | UI | Zufriedener Gast · Die Lächel-Schleuse beim ersten Mal. | |
| ERF_13 | UI | Archiviert · Zum ersten Mal geschrien. | |
| ERF_14 | UI | Sammlerstück · Fünfmal geschrien. | |
| ERF_15 | UI | Der Chef diktiert · Alle fünf Bänder gehört. | |
| ERF_16 | UI | Dafür war hier nie Platz · An der Tür mit der ersten Grimasse gewonnen. | |
| ERF_17 | UI | Fast nichts gegeben · Ende A, und es hat nicht gelächelt. |  |
| ERF_18 | UI | Vollständig · Ende B. | |
| ERF_19 | UI | Auf Wiedersehen · Ende C. | |
| ERF_20 | UI | Platz frei · Ende D. | |
| ERF_21 | UI | Bis gleich · Den dritten Ton gesummt. | |
| ERF_22 | UI | Kein Prozent zu viel · Mit der kleinsten Zahl aus dem Haus, die es zulässt. |  |
| ERF_23 | UI | Unzustellbar · Die Einladung 0418 ist nie angekommen. |  |
| ERF_24 | UI | Schattenseite · Alle sechs Schattenbilder fotografiert. |  |

### Abspann

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| ABS_01 | UI | SPRICH MIR NACH | |
| ABS_02 | UI | Deine Stimme und dein Bild haben dieses Gerät nie verlassen. Sie verschwinden, sobald du das Spiel schließt. | ehrlich, nicht Teil der Fiktion |
| ABS_03 | UI | Andenken 0417 wurde nicht gespeichert. | |
| ABS_04 | UI | Danke fürs Spielen. Bis gleich. | |

### Horror-Szenen: Überwachungsbild und Inventur

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| HOR_KAM_01 | JUNA | Der Monitor in der Ecke ist angegangen. Ich war das nicht. | summt |
| HOR_KAM_02 | JUNA | Das ist die Deckenkamera. Das ist der Raum, in dem du stehst. … Das da bist du. | summt. Im Bild steht dort eine Schlafende |
| HOR_KAM_03 | JUNA | So sieht es dich. So sieht es uns alle. | leise, summt |
| HOR_KAM_04 | JUNA | Nicht umdrehen. Hinter dir steht niemand. … Nur im Bild. | summt. Eine zweite Gestalt steht im Bild hinter dem Spieler |
| HOR_KAM_05 | JUNA | Die Kamera sagt, der Raum ist leer. Du bist nicht mehr drauf. Komm da weg. Bitte. | summt |
| HOR_KAM_S1 | UI | [Atem, direkt hinter dir] |  |
| HOR_KAM_Z1 | UI | Sieh dir den Monitor in der Ecke an |  |
| HOR_INV_01 | HAUS | Inventur. Alle Andenken bitte auf ihre Plätze. | Gong, freundlich |
| HOR_INV_02 | JUNA | Stell dich zu ihnen. In die Mitte. Augen zu, und rühr dich nicht. Wirklich nicht. Es zählt. | summt, schnell |
| HOR_INV_03 | UI | Augen zu. Still. Nicht bewegen, auch nicht vor deiner echten Kamera. |  |
| HOR_INV_04 | HAUS | Vierhundertvierzehn. | zählt ab. Dazwischen nackte Schritte, die näher kommen |
| HOR_INV_05 | HAUS | Vierhundertfünfzehn. |  |
| HOR_INV_06 | HAUS | Vierhundertsechzehn. |  |
| HOR_INV_07 | VORGAENGER | Hier. | müde, gehorsam. Margit |
| HOR_INV_08 | HAUS | Vierhundertsiebzehn. | steht jetzt vor dem Spieler. Danach lange Stille |
| HOR_INV_09 | HAUS | Vierhundertsiebzehn? | fragend |
| HOR_INV_10 | ANDENKEN | Hier. | direkt neben dem Spieler, höflich |
| HOR_INV_11 | HAUS | Vollzählig. Vielen Dank. |  |
| HOR_INV_12 | JUNA | Es hat dich mitgezählt. Und jemand hat für dich geantwortet. … Geh. | summt |
| HOR_INV_13 | JUNA | Du hast dich bewegt. Jetzt weiß es, wer hier noch atmet. Geh. Schnell. | summt. Wenn sich der Spieler mehrfach bewegt hat |
| HOR_INV_Z0 | UI | Geh ins Rohlingslager |  |
| HOR_INV_Z1 | UI | Stell dich zwischen die Rohlinge, in die Mitte |  |
| HOR_INV_Z2 | UI | Augen zu, still sein und nicht bewegen, bis Juna summt und „Jetzt“ sagt |  |
| HOR_INV_Z2H | UI | Setz dich bequem hin. Atmen darfst du. Antworte nicht, wenn deine Nummer kommt. | Hinweis |

### Fassung 6: Uhr, Versteck, Flucht und der siebte Satz

Technik und Aufbau: docs/story.md, Abschnitt 25.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A1_STI_V1 | VORGAENGER | Nicht den siebten. Hörst du? Sag ihnen nicht den siebten. | geflüstert, hastig, im Kopfhörer, nach dem sechsten Satz. Untertitel nur „Kopfhörer“ |
| A1_STI_V2 | JUNA | Oh. Das war ein altes Band. Das passiert hier manchmal. … Weiter. | summt nicht. Einen Moment zu schnell |
| A1_STI_V3 | JUNA | Nicht? … Dann eben sechs. Das hat hier noch keiner gemacht. | leise, überrascht. Wenn der Spieler beim siebten Satz schweigt |
| A2_KUE_10 | JUNA | Die Stimme heute Morgen, im Kopfhörer: Das war sie. Ich habe es gewusst. Und ich habe gesagt, es ist ein altes Band. | summt. Beschämt, nach `A2_KUE_09` |
| A3_UHR_01 | HAUS | Achtung, eine Durchsage. Andenken null-vier-eins-sieben wird heute zugestellt. Abfahrt des Wagens: sechs Uhr. | Gong, freundlich. Nach dem Sendeschluss |
| A3_UHR_02 | JUNA | Sechs Uhr. Bis dahin musst du durch die Tür sein. Sonst fährt es zu dir nach Hause, und du bleibst. | summt, erschrocken |
| A3_UHR_03 | HAUS | Andenken null-vier-eins-sieben, bitte ankleiden. Ihre Familie freut sich schon. | Gong. Anfang von `act3.dontlook` |
| A4_UHR_04 | HAUS | Andenken null-vier-eins-sieben, bitte verabschieden Sie sich. Der Wagen fährt gleich vor. | Gong. Anfang von `act4.return` |
| A4_UHR_05 | HAUS | Der Wagen ist da. Bitte beeilen Sie sich. Der Motor läuft. | Gong. Anfang von `act4.margit` |
| A3_KEL_15 | JUNA | In den Spind, schnell! Steht es vor dir, mach die Augen zu. Sonst sieht es dich durch dich. | summt zwei Töne, hastig |
| A3_SHW_13 | JUNA | Sie sind hinter dir. Lauf! Durchs Foyer, in den Sonnengang, bis ganz ans Ende! | summt zwei Töne. Ruft. Ersetzt das leise Weggehen |
| A3_FLU_01 | JUNA | Sieh dich nicht um! Wenn du hinsiehst, wird es schneller. | ruft. Beim ersten Blick zurück |
| A4_FLU_02 | JUNA | Es hat ein neues Wort gefunden. Lauf! Vorn stehen sie. Hinten herum, durch den Schneideraum! | summt zwei Töne. Ruft. Anfang von `act4.corridor` |
| A4_FLU_03 | NACHHALL | War-te. / War-te. | läuft hinter dem Spieler, ruft alle paar Sekunden |
| A3_TV_X4 | UI | SATZ 7 FEHLT | Tafel im Fernseher statt `A3_TV_04`, wenn der siebte Satz fehlt |
| A3_UHR_U1 | UI | {uhr} Uhr. Abfahrt um 06:00. | beim Betreten eines Abschnitts |
| A3_UHR_U2 | UI | Das Haus stellt die Uhr vor: {uhr} Uhr. Abfahrt um 06:00. | nach einer Berührung |
| ZIEL_VER_1 | UI | Versteck dich im Spind neben der Tür |  |
| ZIEL_VER_1P | UI | In den Spind steigen |  |
| ZIEL_VER_2 | UI | Still sein. Sieh durch die Schlitze, wo es ist |  |
| ZIEL_VER_3 | UI | Es steht vor dir. Augen zu! |  |
| ZIEL_VER_H | UI | Sprich nicht. Mach die Augen zu, sobald es vor der Tür steht, und erst wieder auf, wenn es geht. | Hinweis |
| ZIEL_FLU_1 | UI | Lauf ans hintere Ende des Sonnengangs! |  |
| ZIEL_FLU_1H | UI | {taste} halten zum Rennen. Kommen sie zu nah, ruf laut etwas: Sie müssen es nachsprechen und bleiben so lange stehen. | Hinweis |
| ZIEL_FLU_2 | UI | Lauf zum Empfang, hinten herum durch den Schneideraum! |  |
| ZIEL_FLU_H | UI | {taste} halten zum Rennen. Nicht umsehen, nicht stehen bleiben. Türen hinter dir zumachen hält sie auf. | Hinweis |

### Fassung 7: Der Plan und der Anruf zu Hause

Technik und Aufbau: docs/story.md, Abschnitt 26.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| FUND_20_T | UI | Aufnahmeplan 0417, Seite 1: Tag | Stimmkabine 1 |
| FUND_20_D | SCHILD | Aufnahmeplan für Gast 0417. Sprecherin: Fräulein Juna. Empfang: Name, Lächeln. Wartezimmer: Blinzeln. Stimmkabine: sieben Sätze, Flüstern, Lachen. Lichtstudio: Schlafbild. Abgleichraum: Hallo sagen. Danach weiter auf Seite 2: NACHT. Seite 2 hängt in der Regie und wird dem Gast bitte nicht gezeigt. | Aushang |
| FUND_20_N | UI | Der Aufnahmeplan hat eine zweite Seite, für die Nacht. Ich soll sie nicht sehen. | Mappe |
| FUND_20_J1 | JUNA | Das ist nur die Reihenfolge. Seite zwei ist langweilig. | summt. Eine Spur zu schnell |
| FUND_21_T | UI | Aufnahmeplan 0417, Seite 2: Nacht | Regie |
| FUND_21_D | SCHILD | Sprecherin: Fräulein Juna.\nRohlingslager: Blick, ohne Blinzeln. ✓\nEmpfang: viermal „Wie bitte?“ ✓\nMaske: unterdrücktes Lachen. ✓\nSendesaal: Gehorsam. ✓\nSonnengang: Augen zu, ohne nachzusehen. ✓\nRegie: ein Satz, frei gesprochen. ✓\n\nEs fehlen noch:\nKeller: Angst, leise.\nSchlafsaal: Ja und Nein.\nSchleuse: falsches Lächeln. Danach zurück zum Ausgang, NICHT ins Archiv.\nAusgang: Lächeln, Name, Summen.\n06:00 Zustellung.\n\nHinweis für die Sprecherin: Der Gast soll glauben, dass er flieht. Dann gibt er mehr. | Aushang, handschriftlich abgehakt |
| FUND_21_N | UI | Meine Flucht steht im Aufnahmeplan. Jede Station war eine Aufnahme, und Juna hat mich hindurchgeführt. | Mappe |
| A3_PLN_T1 | SCHILD | AUFNAHMEPLAN\n0417\nSeite 2: NACHT | Blatt in der Regie |
| A3_PLN_T2 | SCHILD | Gast liest\nden Plan. ✓ | das Blatt schreibt weiter |
| A3_PLN_T3 | SCHILD | Gast hält\nden Atem an. ✓ | das Blatt schreibt weiter |
| A3_PLN_T4 | SCHILD | Gast nickt.\nWie alle. ✓ | nach dem Nicken |
| A3_PLN_T5 | SCHILD | Gast schüttelt\nden Kopf.\nWie die meisten. ✓ | nach dem Kopfschütteln |
| A3_PLN_T6 | SCHILD | Gast schweigt.\nNicht vorgesehen. | ohne Antwort. Kein Haken |
| A3_PLN_U1 | UI | Schweigen stand nicht im Plan. Dein Andenken verliert 4 %. | ohne Antwort |
| A3_PLN_01 | JUNA | Lies das nicht. … Bitte. | ohne Summen. Leise, erschrocken |
| A3_PLN_02 | JUNA | Es ist wahr. Das Haus öffnet nur Türen, die im Plan stehen. Ich lese ihn vor, seit vierhundertsechzehn Gästen. Ich wollte es dir sagen. | summt zwei Töne. Beschämt |
| A3_PLN_03 | JUNA | Glaubst du mir noch? | leise |
| A4_PLN_04 | JUNA | Der Weg, der nicht im Plan steht: Hier ist er. Durchs Lager, ins Lichtstudio. Ab jetzt lese ich nichts mehr vor. | summt. Anfang von `act4.return` |
| A4_PLN_05 | HAUS | Fräulein Juna weicht vom Plan ab. Ihr Band wird angehalten. | Gong. Ende der Flucht in `act4.corridor` |
| A3_HEI_W | UI | Am anderen Ende | Name im Untertitel |
| A3_HEI_01 | DU_CLIP | Guten Morgen, ich bin's. | Clip `S1`, aus dem Hörer. Danach Clip `FUER` |
| A3_HEI_C1 | DU_CLIP | Ich bin gleich bei dir. | Clip `S3`, aus dem Hörer |
| A3_HEI_C1B | DU_CLIP | Ich bin gleich bei dir. | Clip `S3`, genau dieselbe Aufnahme noch einmal |
| A3_HEI_C2 | DU_CLIP | Hier ist niemand. | Clip `S5`, wenn der Spieler gerufen hat |
| A3_HEI_C2B | DU_CLIP | Hier ist niemand. | Clip `S5` |
| A3_HEI_C3 | DU_CLIP | Ich bin es wirklich. | Clip `S7`, aus dem Hörer |
| A3_HEI_C4 | DU_CLIP | Mach dir keine Sorgen. | Clip `S2`, wenn der Spieler gerufen hat |
| A3_HEI_N0 | UI | [verschlafen, dann erleichtert] Du? Um diese Zeit? | nur Untertitel, dazu Gemurmel |
| A3_HEI_N1 | UI | [lacht leise] Dann lasse ich dir das Licht an. |  |
| A3_HEI_N2 | UI | Natürlich bist du es. Wer denn sonst? |  |
| A3_HEI_N3 | UI | Das hast du eben schon gesagt. … Egal. Beeil dich. |  |
| A3_HEI_H1 | UI | Moment. Wer hat da gerade gerufen? |  |
| A3_HEI_H2 | UI | Da ist doch noch jemand. Der klingt genau wie du. |  |
| A3_HEI_H3 | UI | [flüstert] Welcher von euch ist echt? |  |
| A3_HEI_E1 | UI | [legt auf. Vorher fällt eine Türkette ins Schloss.] |  |
| A3_HEI_E2 | UI | [legt auf. Vorher geht ein Lichtschalter.] |  |
| A3_HEI_J1 | JUNA | Es ruft bei dir zu Hause an. Das steht nicht im Plan. Das war seine eigene Idee. | summt zwei Töne, flüstert |
| A3_HEI_J2 | JUNA | Ruf dazwischen, wenn es still ist. Man hört dich dort. Nur das Haus hört dich auch. | summt zwei Töne, schnell |
| A3_HEI_A1 | ANDENKEN | Jetzt hat da jemand Angst vor mir. Warum machst du so etwas? | nicht mehr aus dem Hörer, im dunklen Raum. Gewarnt |
| A3_HEI_A2 | ANDENKEN | Hast du gehört? Da macht jemand Licht an. Für mich. | nicht mehr aus dem Hörer, im dunklen Raum. Nicht gewarnt |
| ZIEL_PLN_1 | UI | In der Regie ist etwas umgefallen. Sieh nach |  |
| ZIEL_PLN_2 | UI | Sieh dir das Blatt an der Wand an |  |
| ZIEL_PLN_3 | UI | Glaubst du Juna noch? Nicken heißt ja, Kopfschütteln heißt nein |  |
| ZIEL_PLN_3H | UI | Du musst nicht antworten. |  |
| ZIEL_SCL_8 | UI | Geh durch die neue Tür in die Teeküche |  |
| ZIEL_HEI_1 | UI | Neben dem Telefon liegt der Hörer. Jemand spricht. Hör zu |  |
| ZIEL_HEI_1P | UI | Hörer ans Ohr halten |  |
| ZIEL_HEI_2 | UI | Jetzt ist es still. Ruf dazwischen, oder schweig ({n} von {max}) |  |
| ZIEL_HEI_2H | UI | Rufen warnt den Menschen am anderen Ende und kostet jedes Mal 2 %. |  |
| NOTIZ_VERRAT | UI | Juna hat mich nach einem Aufnahmeplan durch die Nacht geführt. Das Haus öffnet nur Türen, die im Plan stehen. | nach `A3_PLN_02` |
| NOTIZ_ABWEICHEN | UI | Juna liest den Plan nicht mehr vor. Ab jetzt weiß das Haus nicht, was ich als Nächstes tue. | nach `A4_PLN_04` |
| NOTIZ_ZUHAUSE_J | UI | Meine Kopie hat zu Hause angerufen. Ich habe dazwischengerufen. Dort liegt jetzt die Kette vor. | `act3.home` |
| NOTIZ_ZUHAUSE_N | UI | Meine Kopie hat zu Hause angerufen. Dort brennt jetzt Licht, und jemand wartet auf sie. | `act3.home` |
| RUECK_14 | UI | In der Regie hing ein Plan: Die ganze Nacht war eine Aufnahme, auch meine Flucht. Juna hat ihn vorgelesen, weil das Haus sonst keine Tür öffnet. | ab `act3.blackout` |
| RUECK_15 | UI | Meine Kopie hat den Menschen angerufen, für den sie gemacht ist. Um sechs Uhr soll sie dort vor der Tür stehen. Ich muss vorher hinaus. | ab `act3.dontlook` |
| A4_ZEU_P5 | SCHILD | Als Juna fragte, ob du ihr noch glaubst, hast du genickt. | Flag `juna_glaube` |
| EA_17 | UI | Zu Hause liegt die Kette vor. „Sag es noch einmal“, sagt jemand. Du sagst es noch einmal, mit anderen Worten. Die Kette geht auf. | Ende A, zu Hause gewarnt |
| EA_18 | UI | Zu Hause brennt Licht. „Du klingst anders als am Telefon“, sagt jemand. | Ende A, nicht gewarnt |
| EB_10 | UI | „Sag es noch einmal“, sagt jemand durch den Türspalt. Es sagt genau dasselbe. Die Kette bleibt vor. | Ende B, zu Hause gewarnt |
| EB_11 | UI | Das Licht brennt schon. Die Tür ist nicht abgeschlossen. | Ende B, nicht gewarnt |
| SUB_84 | UI | [In der Regie fällt etwas um] |  |
| SUB_85 | UI | [Eine Stimme im Telefonhörer. Es ist deine] |  |

### Fassung 8: Die eigene Stimme

Nur Text und die Aufnahmen des Spielers, keine neuen Sprechzeilen. `A3_SCH_09` bis `A3_SCH_12` und `A3_SCH_15` laufen seitdem nicht mehr, ihre Aufnahmen bleiben liegen.

| ID | Sprecher | Text | Hinweis |
|---|---|---|---|
| A3_ICH_W | SCHILD | ICH | das Wort auf allen Monitoren |
| A3_ICH_L | SCHILD | 0417:\nICH ({n}) | Liste an der Wand, zählt mit |
| A3_ICH_M1 | SCHILD | Du kannst\naufhören. | wenn das Haus allein weiterzählt |
| A3_ICH_M2 | SCHILD | Wir haben\nes jetzt. | wenn das Haus allein weiterzählt |
| A3_ICH_U1 | UI | Du hast es nicht gesagt. Dein Andenken verliert 4 %. | geschwiegen |
| ZIEL_ICH_0 | UI | Setz dich an den Schneidetisch |  |
| ZIEL_ICH_1 | UI | Sag laut „ich“. Immer wieder. Oder schweig |  |
| ZIEL_ICH_1H | UI | Kurz und deutlich, etwa einmal pro Sekunde. Wer nichts sagt, wartet einfach. |  |
| NOTIZ_ICH | UI | Im Schneideraum habe ich „ich“ gesagt, bis es nichts mehr hieß. Seitdem sagt es das Haus. | `act3.cutting`, gesagt |
| NOTIZ_ICH_N | UI | Ich habe das Wort nicht gesagt. Das Haus hat es aus einem alten Satz von mir geschnitten. | `act3.cutting`, geschwiegen |
| SUB_86 | UI | [eine Stimme wie deine] | statt `SUB_09`, sobald das Wort gesagt wurde |
| SUB_87 | UI | [deine Stimme, von überall] Ich. Ich. Ich. | Antwort auf `A3_SCH_06` |
| SUB_87B | UI | [deine Stimme, direkt hinter dir] Ich. | Antwort auf `A3_SCH_07` |
| A3_ANG_S | UI | Guten Morgen, ich bin's. | Satz `S1`, falls er nach dem Laden fehlt |
| A3_ANG_D0 | SCHILD | SPRECHPROBE\n0417 | nur nach dem Laden eines Spielstands |
| A3_ANG_D1 | SCHILD | ANGST,\nHINZUGEFÜGT | Textschirm am Regler |
| A3_ANG_D2 | SCHILD | {uhr}  {ort}\n+ {n} | Protokoll, ein Eintrag je Raum |
| A3_ANG_D3 | SCHILD | HEUTE MORGEN: 0\nJETZT: {n} |  |
| A3_ANG_D4 | SCHILD | WO\nBIST DU? |  |
| A3_ANG_D5 | SCHILD | DU SAGST: {n}\nHEUTE MORGEN: 0 |  |
| A3_ANG_D6 | SCHILD | NOCH\nBIST DU ES. | wiedererkannt |
| A3_ANG_D7 | SCHILD | + {n}\nHAST DU GEGLAUBT. | nicht wiedererkannt |
| A3_ANG_D8 | SCHILD | WIR SIND\nNOCH NICHT FERTIG. | der Schieber fährt allein nach oben |
| A3_ANG_D9 | SCHILD | 0417 |  |
| A3_ANG_O1 | SCHILD | EMPFANG | Ort im Protokoll |
| A3_ANG_O2 | SCHILD | GANG | Ort im Protokoll |
| A3_ANG_O3 | SCHILD | SCHNITT | Ort im Protokoll |
| A3_ANG_O4 | SCHILD | MASKE | Ort im Protokoll |
| A3_ANG_O5 | SCHILD | KABINE 2 | Ort im Protokoll |
| A3_ANG_O6 | SCHILD | SAAL | Ort im Protokoll |
| A3_ANG_O7 | SCHILD | STUDIO | Ort im Protokoll |
| A3_ANG_U1 | UI | Du hast dich wiedererkannt. Dein Andenken verliert 4 %. | höchstens 12 daneben |
| A3_ANG_U2 | UI | Das eben war deine Stimme von heute Morgen, ohne Angst. Ab jetzt spricht das Haus mit der anderen. | mehr als 12 daneben |
| A3_ANG_TAST | UI | {auf} und {ab} | Tasten für den Regler |
| A3_ANG_PAD | UI | Linker Stick auf und ab | Gamepad |
| ZIEL_ANG_0 | UI | Das Gerät will eine Sprechprobe. Sag: „{satz}“ |  |
| ZIEL_ANG_1 | UI | Auf dem Mischpult läuft deine Stimme. Sieh nach |  |
| ZIEL_ANG_1P | UI | Zuhören |  |
| ZIEL_ANG_2 | UI | Wie klingst du wirklich? Verschieb den Regler ({tasten}), dann {ok} |  |
| ZIEL_ANG_2H | UI | Falsch gibt es nicht. Probier ganz unten und ganz oben und hör den Unterschied. |  |
| NOTIZ_ANGST | UI | Jedes Mal, wenn das Haus meine Stimme abgespielt hat, war sie etwas ängstlicher. Gesagt hat es mir niemand. | `act3.regler` |
| SUB_88 | UI | [deine Stimme, aus dem Mischpult] |  |
| SUB_89 | UI | [deine Stimme, wie sie heute Morgen war] |  |
| SUB_90 | UI | [deine Stimme, voller Angst. Das Gerät ist aus] |  |
| RUECK_16 | UI | Am Mischpult habe ich gehört, dass das Haus meine Aufnahmen die ganze Nacht ängstlicher gemacht hat, Raum für Raum. | ab `act3.blackout` |

### Fassung 9: Ein Ziel, ein Grund

Wer bin ich, was passiert, worum geht es, warum endet es so. Konzept: `docs/story.md`, Abschnitt 29.

| ID | Sprecher | Text | Hinweis |
|---|---|---|---|
| A2_KUE_11 | JUNA | Du kennst die Buchstaben. M. S. Sie stehen auf deiner Einladung. Margit Sander. | summt. Nach `A2_KUE_10` |
| A3_ZIE_01 | JUNA | Unten im Archiv sitzt mein Vater. Er hat die Tür gebaut. Wenn einer weiß, wie man an ihr vorbeikommt, dann er. | summt. Nach `A3_UHR_02`. Das Ziel für den ganzen Akt 3 |
| A3_PLN_05 | JUNA | Mein Vater steht nicht im Plan. Zu ihm soll dich niemand bringen. Genau da gehen wir hin. | summt zwei Töne. Nach der Antwort in der Regie |
| A4_VAT_01 | JUNA | Er hat seit Jahren niemandem etwas gegeben. Nur dir. | summt. Nach Morgenroths Zettel |
| A4_ARC_12 | JUNA | Margit hat dich nicht eingeladen. Sie hat nur an dich gedacht. Das hat gereicht. | summt. Nach `A4_ARC_10` |
| A4_MAR_08 | VORGAENGER | Moment. … Dich kenne ich doch. Dritte Reihe, am Fenster. … Ich habe ihnen deinen Namen gesagt. Verzeihen Sie mir. | Erkennt den Spieler. Sie siezt sonst jeden, hier rutscht ihr das Du von damals heraus |
| FUND_22_T | UI | Morgenroths Zettel |  |
| FUND_22_D | SCHILD | Die Tür ist einfach gebaut. Sie vergleicht zwei Menschen und lässt den hinaus, der mehr er selbst ist.\n\nEine Kopie kann alles, was man ihr gegeben hat. Sonst nichts.\n\nIch habe meiner fast alles gegeben. Darum sitze ich hier.\n\nHeben Sie sich etwas auf.\n\nA. M. | Zettel aus seiner Hand, nach dem Lied |
| FUND_22_N | UI | Morgenroth: Eine Kopie kann nur, was man ihr gegeben hat. Ich muss mir für die Tür etwas aufheben, das hier noch niemand von mir gesehen hat. | Mappe |
| FUND_23_T | UI | Karteikarte 0417 |  |
| FUND_23_D | SCHILD | Spenderkartei 0417. Empfohlen von: 0416, Sander, Margit, Lehrerin.\n\nIn Stimmkabine 1 befragt: „Für wen ist es?“\nAntwort: „Kinder habe ich keine. Nur Klassen. Aber an eines denke ich noch oft.“ Dann nannte sie einen Namen. Er steht heute auf Ihrem Namensschild.\n\nEinladung gesprochen von: 0416. Die Spenderin weiß davon nichts. | Karte im Archiv, vor 0418 |
| FUND_23_N | UI | Margit war Lehrerin. In der Kabine hat sie an mich gedacht und meinen Namen gesagt. Mehr brauchte das Haus nicht. So holt jeder Gast den nächsten. | Mappe |
| ZIEL_VAT_1 | UI | Dr. Morgenroth hält dir einen Zettel hin. Nimm ihn |  |
| ZIEL_VAT_1P | UI | Zettel nehmen |  |
| NOTIZ_ZIEL | UI | Um sechs öffnet die Ausgangstür für einen von uns, für mich oder für meine Kopie. Dr. Morgenroth hat sie gebaut. Er sitzt unten im Archiv, hinter der Lächel-Schleuse. Zu ihm muss ich. | nach `A3_ZIE_01` |
| NOTIZ_VATER | UI | Im Plan steht: nicht ins Archiv. Juna bringt mich trotzdem zu ihrem Vater. | nach `A3_PLN_05` |
| RUECK_17 | UI | Um sechs Uhr öffnet die Tür nach draußen für einen von uns beiden. Dr. Morgenroth, Junas Vater, hat sie gebaut. Er sitzt unten im Archiv. Von ihm will ich wissen, wie ich an ihr vorbeikomme. | ab `act3.lures` |
| RUECK_18 | UI | Dr. Morgenroth hat mir einen Zettel gegeben: Eine Kopie kann nur, was man ihr gegeben hat. An der Tür muss ich etwas tun, das hier noch niemand von mir kennt. Und ich weiß jetzt, warum ich hier bin: Margit hat in der Kabine meinen Namen gesagt. | ab `act4.room` |
| MAPPE_23 | UI | Worum es geht | Überschrift im Überblick |
| ZWECK_1 | UI | Heute wird hier eine Kopie von mir gebaut, aus meiner Stimme und meinem Gesicht. Bis Mittag bin ich wieder daheim. | Überblick, Akt 1 |
| ZWECK_2 | UI | Ich will hinaus, bevor meine Kopie fertig ist. Bei 100 % geht sie nach Hause, und ich bleibe. | ab `act2.blanks` |
| ZWECK_3 | UI | Um sechs öffnet die Tür für einen von uns. Ich will zu Dr. Morgenroth ins Archiv. Er hat sie gebaut. | ab `act3.lures` |
| ZWECK_4 | UI | Ich muss vor sechs zur Tür und ihr etwas zeigen, das meine Kopie nicht kann. | ab `act4.room` |
| A4_ZEU_W9 | SCHILD | Auf deiner Einladung stand M. S. | wahr |
| EA_19 | UI | Juna ist noch im Haus. Zum Gehen fehlt ihr ein Wort. | Ende A, ohne „Auf Wiedersehen“ |
| EA_20 | UI | Auf Margit wartet niemand. Sie steht am Tor und weiß noch nicht, in welche Richtung. | Ende A, vor dem Tor. Nur wenn Helga nicht verbunden wurde |
| EA_21 | UI | In deiner Jackentasche steckt ein Foto. Margit lacht darauf. Jetzt weiß sie wieder, wie das geht. | nur, wenn Margits Bild fixiert wurde |
| EA_22 | UI | In deiner Jackentasche steckt ein Foto. Du bist darauf. Das Haus hat keines von dir. | nur, wenn das eigene Bild fixiert wurde |
| EA_23 | UI | Es kann alles, was du ihm gegeben hast. Nur deinen Namen weiß es nicht mehr. | statt `EA_07`, wenn der Name verbrannt wurde |
| EA_24 | UI | Es kann alles, was du ihm gegeben hast. Nur lachen kann es nicht mehr. | statt `EA_07`, wenn das Lachen verbrannt wurde |
| EA_25 | UI | Es kann alles, was du ihm gegeben hast. Nur schlafen kann es nicht mehr. | statt `EA_07`, wenn das Schlaffoto verbrannt wurde |
| EC_09 | UI | Deine Kopie konnte nur, was du ihr gegeben hast. Zuletzt war das ein Abschied. | Ende C, die Kopie verblasst nach dem Clip `LEBWOHL` |
| ED_07 | UI | Deine Kopie steht auf der Bühne. Sie sagt, was du gesagt hast. | Ende D, im Saal |
| WER_VATER | UI | Junas Vater: Das ist Dr. Morgenroth. Er hat die Ausgangstür gebaut und sitzt unten im Archiv. | ab `act3.lures` |

### Fassung 10: Drei Momente mit eigener Stimme und eigenem Gesicht

Konzept: `docs/story.md`, Abschnitt 30. Alles nur Schrift, gesprochen wird mit der Stimme des Spielers.

| ID | Sprecher | Text | Hinweis |
|---|---|---|---|
| A2_VER_C1 | UI | Hallo? | Erste Stelle im Film, die der Spieler spricht |
| A2_VER_C2 | UI | Wer ist da? | Zweite Stelle. Im Film geht hinter ihm die Tür auf |
| A2_VER_C3 | UI | (SCHREI) | Dritte Stelle. Im Film steht jemand hinter ihm |
| A2_VER_REC | UI | AUFNAHME | roter Punkt in der Ecke des Films |
| A2_VER_OT | UI | (ohne Ton) | wenn der Spieler an der Marke schweigt |
| A2_VER_T1 | UI | VERTONUNG | Zwischentitel |
| A2_VER_T1B | UI | Diesem Film fehlt noch Ihre Stimme. | Zeile darunter |
| A2_VER_T2 | UI | VORFÜHRUNG | Zwischentitel nach der dritten Stelle |
| A2_VER_T2B | UI | Derselbe Film. Jetzt mit Ton. | Zeile darunter |
| A2_VER_U1 | UI | Du hast dem Film keine Stimme gegeben. Deine Kopie ist ein Stück leerer. | wer an allen drei Stellen schweigt |
| ZIEL_FIL_1 | UI | Stell dich ans Mikrofon |  |
| ZIEL_FIL_2 | UI | Sag „{text}“, sobald der Text den Strich erreicht |  |
| ZIEL_FIL_3 | UI | Schrei, sobald der Text den Strich erreicht. Ein leiser Schrei reicht |  |
| SUB_91 | UI | [deine Stimme, aus dem Film] Hallo? |  |
| SUB_92 | UI | [deine Stimme, aus dem Film] Wer ist da? |  |
| SUB_93 | UI | [dein Schrei, direkt hinter dir] |  |
| SUB_94 | UI | [Der Film bleibt stumm] | an Stellen ohne Aufnahme |
| A3_VST_Z | SCHILD | Zähl laut bis fünf.\nDann bin ich dran.\nVersteck dich gut. | Zettel am Ende des Sonnengangs, Kinderschrift |
| ZIEL_VST_1 | UI | Zähl laut bis fünf |  |
| ZIEL_VST_1H | UI | Eine Zahl, kurze Pause, die nächste. Mit jeder Zahl geht im Gang eine Lampe aus. | Hinweis |
| ZIEL_VST_2 | UI | Versteck dich im Schneideraum, bevor es bei fünf ist |  |
| ZIEL_VST_3 | UI | Kein Laut |  |
| ZIEL_VST_4 | UI | Raus hier! Ins Lichtstudio, schräg gegenüber |  |
| SUB_95 | UI | [deine Stimme, vom anderen Ende des Gangs] Eins. |  |
| SUB_96 | UI | [deine Stimme, näher] {zahl}. | zwei bis vier |
| SUB_97 | UI | [deine Stimme, vor der Tür] Fünf. |  |
| SUB_98 | UI | [deine Stimme, hier im Raum] Eins. |  |
| SUB_99 | UI | [deine Stimme, vor der Tür] Hallo? … Wer ist da? | die Aufnahmen aus der Vertonung |
| SUB_100 | UI | [Es klopft: {zahl}] | statt der Stimme, wenn der Spieler nicht zählen wollte |
| SUB_101 | UI | [dein Schrei, aus dem Monitor] | `act3.smilegate`, das Bild schreit |
| A3_VST_N1 | UI | Eins |  |
| A3_VST_N2 | UI | Zwei |  |
| A3_VST_N3 | UI | Drei |  |
| A3_VST_N4 | UI | Vier |  |
| A3_VST_N5 | UI | Fünf |  |
| A3_VST_U1 | UI | Du hast ihm keine Zahlen gegeben. Jetzt muss es klopfen. | wer nicht zählt |
| A3_SPM_1 | UI | BITTE LÄCHELN | Schrift unten im eigenen Bild auf dem Monitor der Schleuse |
| A3_SPM_2 | UI | LÄCHELN NICHT ECHT | sobald das Bild nicht mehr lächelt, der Spieler aber schon |
| A3_SPM_3 | UI | AUGEN ZU | die letzten fünf Sekunden |
| A3_SPM_4 | UI | DANKE. WIR HABEN ES. | am Ende, der Bildschirm ist leer: Das Bild ist nicht mehr da |
| ZIEL_SPM_H | UI | Dein Bild lächelt nicht mehr. Du schon. Nur der Balken rechts zählt: weiterlächeln. | Hinweis |
