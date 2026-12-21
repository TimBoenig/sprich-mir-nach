# SPRICH MIR NACH — Skript: alle Texte und Dialoge

Stand: Fassung 1.0. Gehört zu `docs/story.md`. Abschnittsnummern entsprechen den Szenen dort.

## Lesehilfe

- Jede Zeile hat eine feste **ID**. Code, Untertitel und Tonaufnahmen beziehen sich nur auf IDs. `docs/story-lines.json` enthält dieselben Zeilen maschinenlesbar und wird aus dieser Datei erzeugt.
- **Sprecher:**
  - `JUNA`: warm, wach, duzt. Vor jeder Zeile nach dem Kipp-Moment summt sie das Morgenlied oder wenigstens die ersten zwei Töne. Die Angabe `summt` in der Regie-Spalte ist Pflicht, sie ist Spielregel.
  - `FALSCHE_JUNA`: der Nachhall mit Junas Bändern. Klingt gleich, summt nicht (Akt 3) oder falsch (Akt 4).
  - `NACHHALL`: viele Stimmen, hart geschnitten. Ein Schrägstrich ist ein Schnitt zu einer anderen Stimme.
  - `ANDENKEN`: deine Kopie. Bis 75 % spielt sie nur Clips von dir ab. Danach freie Sätze (zur Stimme siehe `notes-story.md`).
  - `DU_CLIP`: eine Aufnahme des Spielers wird abgespielt. Der Text ist der Satz, der in Akt 1 vorgegeben war. Untertitel zeigen ihn in Anführungszeichen mit dem Zusatz „(deine Stimme)".
  - `MORGENROTH`: Diktatbänder. Ruhig, müde, genau.
  - `HAUS`: die Automatenstimme des Studios (Tür, Durchsagen). Siezt. Freundlich wie eine Zeitansage.
  - `SCHILD`: Text in der Welt (Schilder, Formulare, Etiketten, Monitore).
  - `UI`: Text der Oberfläche. Wo `src/ui/i18n.ts` schon einen Schlüssel hat, steht er in der Regie-Spalte.
- **Platzhalter:** `{name}` getippter Name (nur Text, nie im Stream-Modus), `{prozent}`, `{n}`, `{zeit}`.
- **Anrede:** Juna und das Andenken sagen „du". Das Haus, Formulare und Schilder sagen „Sie". Der Nachhall wechselt, je nach Schnipsel.
- Zeilen mit `[Stream]` in der Regie laufen nur im Stream-Modus.

---

## A0 Einverständnis

### A0.1 Echte Zustimmung (nicht Teil der Fiktion)

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A0_REAL_01 | UI | Bevor wir aufnehmen | Überschrift, `consent.title` |
| A0_REAL_02 | UI | Dieses Spiel benutzt deine Kamera und dein Mikrofon. Sie sind kein Extra, sie sind das Spiel: Es reagiert darauf, ob du die Augen schließt, lächelst, wegsiehst, still bist oder schreist. | |
| A0_REAL_03 | UI | Alles wird nur auf deinem Gerät ausgewertet. Kein Bild und kein Ton verlässt es, nichts wird hochgeladen. | |
| A0_REAL_04 | UI | Das Spiel nimmt kurze Stücke deiner Stimme und einzelne Bilder deines Gesichts auf und spielt sie dir später wieder vor. Diese Aufnahmen liegen nur im Arbeitsspeicher und sind weg, sobald du das Spiel schließt. | wichtig: ehrlich sagen, dass aufgenommen wird |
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
| A0_FORM_08 | SCHILD | Empfohlen von: | Feld ist leer. In A4.2 steht hier „0417" |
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
| A1_EMP_02 | JUNA | Du bist Nummer vierhundertsiebzehn. Das ist eine schöne Zahl. Sie lässt sich durch nichts teilen außer durch sich selbst. | summt |
| A1_EMP_03 | JUNA | Siehst du das kleine Mikrofon auf dem Tresen? Das ist neugierig. Sag ihm, wie du heißt. | summt. Start Aufnahme `NAME` |
| A1_EMP_04 | UI | Sag deinen Namen ins Mikrofon. | |
| A1_EMP_05 | JUNA | Schön. Den hebe ich gut auf. | summt. Nach erkannter Stimme. Sie wiederholt den Namen nicht |
| A1_EMP_06 | JUNA | Du darfst ruhig lauter. Hier hört dich keiner außer mir. | summt. Falls zu leise |
| A1_EMP_07 | UI | Und einmal zum Aufschreiben: Wie sollen wir dich nennen? | Textfeld, darf leer bleiben. Im Stream-Modus ausgeblendet |
| A1_EMP_08 | JUNA | Siehst du den Zeiger da an der Wand? Der tanzt, wenn du sprichst. Probier mal. Die hängen bei uns überall. Wir hören gern zu. | summt. VU-Meter wird eingeführt |
| A1_EMP_09 | JUNA | Jetzt das Wichtigste: dein Lächelfoto. Schau in die Kamera und denk an etwas, das du magst. | summt |
| A1_EMP_10 | SCHILD | Bitte lächeln. | Leuchtschild über der Fotokamera |
| A1_EMP_11 | JUNA | Ein bisschen mehr. Noch ein bisschen. Mit den Augen auch! | summt. Solange Lächeln unter der Schwelle |
| A1_EMP_12 | JUNA | Da ist es! Halten, halten, halten … | summt. Lächeln erkannt, drei Sekunden halten |
| A1_EMP_13 | JUNA | Wunderschön. Das ist ein Gesicht, das man behalten möchte. | summt. Blitz, Drucker rattert |
| A1_EMP_14 | SCHILD | 0417 | Namensschild, darunter das gerasterte Lächelfoto |
| A1_EMP_15 | JUNA | Steck es dir an. Das bist jetzt du, hier bei uns. Geh schon mal ins Wartezimmer, ich wärme die Bänder vor. Bis gleich! | summt. „Bis gleich" ist ihr Abschied, immer |

### A1.3 Wartezimmer (R03)

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A1_WAR_01 | SCHILD | Unsere Stimmen | Überschrift über der Porträtwand |
| A1_WAR_02 | SCHILD | 0412 · 0413 · 0414 · 0415 · 0416 · 0417 | Nummern unter den Rahmen. 0417 ist leer |
| A1_WAR_03 | SCHILD | Hier hängen bald Sie! | Zettel im leeren Rahmen |
| A1_WAR_04 | RADIO | Und nun, wie jeden Morgen um diese Zeit: Guten Morgen mit Juna. | altes Radio, Jingle. Danach das Morgenlied, von einem Mädchen gesummt |
| A1_WAR_05 | JUNA | Das im Radio bin übrigens ich. Da war ich zwölf. Man hört es am S. | summt |
| A1_WAR_06 | SCHILD | Zeitschrift „Hör zu, bleib da", Ausgabe November. Titelgeschichte: Nie wieder Abschied. Ein Besuch bei Dr. Morgenroth. | Zeitschrift auf dem Tisch, lesbar |
| A1_WAR_07 | SCHILD | „Ein Mensch ist, was er sagt und wie er dabei schaut. Beides kann man aufheben." Dr. A. Morgenroth | Zitat in der Zeitschrift |
| A1_WAR_08 | JUNA | Das ist Herr Schuppe. Er wohnt hier länger als alle anderen. Magst du ein Spiel? Wer zuerst blinzelt, verliert. Er ist sehr gut. | summt. Wenn man vor dem Aquarium steht |
| A1_WAR_09 | JUNA | Auf die Plätze. Augen auf. Los! | summt. Start Blinzel-Kalibrierung |
| A1_WAR_10 | JUNA | Ha! Geblinzelt! Eins zu null für Herrn Schuppe. | summt. Erster Blinzler |
| A1_WAR_11 | JUNA | Nochmal? Er nimmt jede Revanche an. | summt |
| A1_WAR_12 | JUNA | Schon wieder! Das waren {n} Sekunden. Er hat übrigens keine Augenlider. Es ist ein bisschen gemein von mir. | summt. Zweiter Blinzler |
| A1_WAR_13 | JUNA | {n} Sekunden ohne Blinzeln. Das hat hier noch niemand geschafft. Merk dir, wie das geht. | summt. Nur wenn länger als 20 Sekunden |
| A1_WAR_14 | HAUS | Nummer vier-eins-sieben, bitte in die Stimmkabine. Nummer vier-eins-sieben. | Gong, Durchsage |

### A1.4 Stimmkabine (R05, R06)

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A1_STI_01 | SCHILD | AUFNAHME | Lampe über der Tür, noch aus |
| A1_STI_02 | SCHILD | Stimmkabine 1. Hier trägt kein Ton hinaus. | Türschild |
| A1_STI_03 | JUNA | Setz die Kopfhörer auf. Hörst du mich? Jetzt bin ich ganz nah. | summt. Klang wechselt von Raum zu Kopf |
| A1_STI_04 | JUNA | Das hier ist das Einfachste auf der Welt. Ich sage einen Satz, und du sprichst ihn mir nach. Nicht schön, nicht laut. Nur so, wie du eben bist. | summt |
| A1_STI_05 | JUNA | Wenn die rote Lampe leuchtet, hört das Band zu. Dann gilt jedes Wort. | summt. AUFNAHME geht zum ersten Mal an |
| A1_STI_S1 | JUNA | Sprich mir nach: „Guten Morgen, ich bin's." | summt. Aufnahme `S1` |
| A1_STI_S2 | JUNA | Sprich mir nach: „Mach dir keine Sorgen." | summt. Aufnahme `S2` |
| A1_STI_S3 | JUNA | Sprich mir nach: „Ich bin gleich bei dir." | summt. Aufnahme `S3` |
| A1_STI_S4 | JUNA | Sprich mir nach: „Du kannst die Augen jetzt aufmachen." | summt. Aufnahme `S4` |
| A1_STI_S5 | JUNA | Sprich mir nach: „Hier ist niemand." | summt. Aufnahme `S5` |
| A1_STI_S6 | JUNA | Sprich mir nach: „Komm her." | summt. Aufnahme `S6` |
| A1_STI_S7 | JUNA | Und der letzte. Sprich mir nach: „Ich bin es wirklich." | summt. Aufnahme `S7` |
| A1_STI_06 | UI | Sprich mir nach: | Einblendung über dem jeweiligen Satz auf dem Textpult |
| A1_STI_07 | JUNA | Sehr schön. | summt. Lob 1, zufällig nach einem Satz |
| A1_STI_08 | JUNA | Genau so. Als würdest du jemanden anrufen, der sich freut. | summt. Lob 2 |
| A1_STI_09 | JUNA | Das klang nach dir. | summt. Lob 3 |
| A1_STI_10 | JUNA | Ich hab nichts gehört. Noch einmal, ja? Das Band ist geduldig. | summt. Falls keine Stimme |
| A1_STI_11 | JUNA | Warum gerade diese Sätze? Weil es die sind, die man am meisten vermisst. Niemand vermisst Reden. Man vermisst „Ich bin gleich bei dir". | summt. Nach S7 |
| A1_STI_12 | JUNA | Jetzt ganz leise. Flüstern. So, dass nur das Mikrofon es hört: „Schlaf gut." | summt, flüstert selbst. Aufnahme `FLUESTERN` |
| A1_STI_13 | JUNA | Oh, das war sehr leise. Das war fast gar nicht da. Das kannst du gut. | summt |
| A1_STI_14 | JUNA | Und jetzt das Gegenteil. Stell dir vor, jemand steht am anderen Ende vom Haus. Ruf einmal: „Hallo?" | summt. Aufnahme `LAUT` |
| A1_STI_15 | JUNA | Huch! Da hat sich der Zeiger erschrocken. | summt, lacht |
| A1_STI_16 | JUNA | Jetzt mein Lieblingsteil. Das Morgenlied. Drei Töne, wie „Mor-gen-rot“: hoch, Mitte, tief. Ich summe es dir zweimal vor, dann du. | summt es zweimal langsam vor, die Töne leuchten mit |
| A1_STI_17 | UI | Summ mit. Der Mund bleibt zu. | `prompt.hum` |
| A1_STI_18 | JUNA | Fast. Es geht zweimal nach unten, wie eine Treppe: Mor, gen, rot. Hör noch mal. | Bei falscher Melodie, höchstens zweimal, dann gilt jedes Summen |
| A1_STI_19 | JUNA | Ja! Und jetzt zusammen. | summt die zweite Stimme. Aufnahme `SUMMEN` |
| A1_STI_20 | JUNA | Das habe ich früher jeden Morgen im Radio gesummt. Wer es hört, weiß: Ich bin's. Merk dir das. Ich summe immer zuerst. | summt. Die Regel, beiläufig gesagt |
| A1_STI_21 | JUNA | Kleine Pause für die Ohren. Was sagt ein Tonband, wenn es müde ist? … „Ich spul mich mal kurz zurück." | summt. Wartet zwei Sekunden auf Lachen, Aufnahme `LACHEN` |
| A1_STI_22 | JUNA | Du hast gelacht! Das nehme ich. Das ist das Schwerste, weißt du. Ein echtes. | summt. Nur wenn Lachen erkannt |
| A1_STI_23 | JUNA | Nicht mal ein Schmunzeln. Du bist streng. Das mag ich. | summt. Nur wenn kein Lachen |
| A1_STI_24 | JUNA | Zum Schluss brauchen wir den Raumton. Das ist der Klang von dir, wenn du nichts tust. Zehn Sekunden. Nicht sprechen, nicht rascheln. Einfach da sein. | summt |
| A1_STI_25 | UI | Raumton. Bitte still sein. | `timer.silence`, `prompt.hold`. Zähler 10 Sekunden |
| A1_STI_26 | JUNA | Schsch. Von vorn. Stille ist schwerer, als man denkt. | summt. Falls Geräusch |
| A1_STI_27 | JUNA | So! Das reicht. Das reicht schon. Wunderbar still warst du. | Bei Sekunde 6 ist fremdes Atmen im Kopfhörer. Juna bricht bei Sekunde 7 ab. Zu schnell, **ohne Summen**. Das erste Mal |
| A1_STI_28 | JUNA | Weiter geht's. Lichtstudio, den Sonnengang runter, zweite Tür. Bis gleich! | summt wieder, eine Spur zu fröhlich |

### A1.5 Lichtstudio (R07)

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A1_LIC_01 | SCHILD | Lichtstudio. Bitte nicht in die Lampen fassen. | Türschild |
| A1_LIC_02 | JUNA | Setz dich auf den Hocker. Die Stimme haben wir. Jetzt kommt, wie du dabei schaust. | summt |
| A1_LIC_03 | JUNA | Erst das Lächeln, das kennst du schon. Bitte lächeln, und diesmal halten, bis ich Danke sage. | summt |
| A1_LIC_04 | JUNA | … Danke. Du hältst gut durch. | summt. Nach fünf Sekunden |
| A1_LIC_05 | JUNA | Jetzt gar nichts. Schau einfach geradeaus, als würdest du auf den Bus warten. | summt. Neutrales Gesicht |
| A1_LIC_06 | JUNA | Jetzt dreh den Kopf nach links. Den echten, nicht den im Spiel. So, als hätte dort jemand deinen Namen gesagt. | summt |
| A1_LIC_07 | JUNA | Und nach rechts. Schön langsam. | summt |
| A1_LIC_08 | JUNA | Und wieder zu mir. Da bist du ja. | summt |
| A1_LIC_09 | JUNA | Das Letzte ist das Schlafbild. Dafür machst du die Augen zu. Fünf Sekunden nur. Die Familien mögen das. Es sieht so friedlich aus. | summt |
| A1_LIC_10 | JUNA | Eine Bitte: Wenn ich sage Augen zu, dann wirklich zu, ja? Nicht linsen. Versprochen? | summt, eine Spur ernster |
| A1_LIC_11 | UI | Augen zu. | `timer.blind` |
| A1_LIC_12 | JUNA | Augen zu. … Eins. … Zwei. | summt. Bild wird schwarz. Bei „Zwei" beginnen nackte Schritte im Raum |
| A1_LIC_13 | JUNA | Nicht gucken. Drei. Vier. | Schritte umrunden den Hocker. Junas Stimme bleibt freundlich |
| A1_LIC_14 | JUNA | Hey! Gelinst. Dann eben von vorn. Diesmal wirklich. | summt. Falls Augen zu früh auf |
| A1_LIC_15 | JUNA | Fünf. Und auf. Na, war doch gar nicht schlimm. | summt. Der zweite Hocker steht einen halben Meter näher |
| A1_LIC_16 | JUNA | Das war das Tonband in der Regie. Das läuft manchmal von allein. Altes Haus. | summt. Nur falls der Spieler länger als drei Sekunden den Hocker ansieht |
| A1_LIC_17 | JUNA | Du hast dir eine Pause verdient. Die Teeküche ist gegenüber. Der Kessel müsste gleich pfeifen. | summt |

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
| A2_HIN_05 | JUNA | Und es kann dir nichts wegnehmen. Hörst du? Gar nichts. Es kann nur behalten, was du ihm gibst. | summt |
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
| A2_KAB_07 | UI | Band löschen: 15 Sekunden Augen zu und völlige Stille. | |
| A2_KAB_08 | JUNA | Weg. Das hat es nicht mehr. | summt. Nach Erfolg, Zahl sinkt |
| A2_KAB_09 | JUNA | Das Band hat dich gehört. Dann bleibt es, wie es ist. | summt. Nach Fehler |
| A2_KAB_10 | JUNA | Du musst zum Empfang. Die Tür nach draußen ist die einzige. Durch die Regie, dann vorn herum. | summt |
| A2_KAB_11 | JUNA | Ihr seid ja viele. Ich hör euch nicht, aber ich merk es, wenn jemand für andere spricht. Sagt ihm, er soll still sein, wenn die Lampe brennt. Auf mich hört er ja nicht. | summt. [Stream] |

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

## A3 Abgleich

Ton: Das Haus benutzt jetzt dich. Juna ist seltener da. Wenn sie da ist, hält sie sich kurz.

### A3.1 Lockrufe

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A3_LOC_01 | DU_CLIP | Komm her. | Clip `S6`, aus der falschen Tür, mit Raumhall |
| A3_LOC_02 | DU_CLIP | Hier ist niemand. | Clip `S5`, aus der zweiten falschen Tür |
| A3_LOC_03 | DU_CLIP | Ich bin es wirklich. | Clip `S7`, direkt hinter dem Spieler, geflüstert verfremdet |
| A3_LOC_04 | JUNA | Geh nicht zu dir. Geh zu mir. | summt, von weit. Das Summen kommt aus der richtigen Richtung |
| A3_LOC_05 | NACHHALL | Fast. / Fast. / Dan-ke. | wenn der Spieler eine falsche Tür öffnet. Rohling steht direkt dahinter |
| A3_LOC_06 | JUNA | Es hat jetzt deine Sätze. Alle sieben. Glaub keinem davon. Auch nicht, wenn du recht hast. | summt |

### A3.2 Schneideraum (R13)

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A3_SCH_01 | SCHILD | Schneideraum. Hier wird zusammengesetzt, was zusammengehört. | Türschild |
| A3_SCH_02 | SCHILD | 0417 / Auge links · 0417 / Auge rechts · 0417 / Mund | Etiketten unter den Monitoren |
| A3_SCH_03 | SCHILD | 0417: Lachen (1) · Schrei ({n}) · Name (1) · Atem (fehlt) | Liste an der Wand, zählt mit |
| A3_SCH_04 | NACHHALL | Setz / dich. / Wir / ha-ben / nur / ein / paar / Fra-gen. | AUFNAHME an. Verhör beginnt |
| A3_SCH_05 | NACHHALL | Bist / du / da? | fünf Sekunden Lauschen |
| A3_SCH_06 | NACHHALL | Bist du / al-lein? | fünf Sekunden Lauschen |
| A3_SCH_07 | NACHHALL | Wie / heißt / du? | fünf Sekunden Lauschen |
| A3_SCH_08 | NACHHALL | Wir / wis-sen / es / ja. / Wir / wol-len / es / nur / noch / mal / hö-ren. | dann Clip `NAME`, dreimal, jedes Mal anders geschnitten |
| A3_SCH_09 | NACHHALL | Das / bist / du. / Hör / mal. | spielt `SCHREI_1` ab, falls vorhanden, sonst `LAUT` |
| A3_SCH_10 | NACHHALL | Und / das. | spielt `LACHEN` ab, falls vorhanden. Der Witz dazu fehlt |
| A3_SCH_11 | NACHHALL | Uns / fehlt / noch / dein / A-tem. / At-me / mal. / Laut. | Lauschen, sehr lange Pause |
| A3_SCH_12 | NACHHALL | Wie / vie-le / seid / ihr? / Ihr / dürft / auch / et-was / ge-ben. | [Stream] |
| A3_SCH_13 | JUNA | Es ist fertig mit dir. Fürs Erste. Im Schrank liegt wieder ein Band vom Chef. | summt. Lampe aus |
| A3_SCH_14 | SCHILD | Es sieht dich jetzt. | nur ab 50 %: erscheint kurz auf allen Monitoren, bevor sie dein Gesicht zeigen |

### A3.3 Die falsche Juna

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A3_FAL_01 | FALSCHE_JUNA | Da bist du ja! Komm, hier lang, ich hab einen kürzeren Weg gefunden. | **kein Summen.** Sonst perfekt, fröhlich wie in Akt 1 |
| A3_FAL_02 | FALSCHE_JUNA | Du machst das so gut. Gleich hast du es geschafft. | kein Summen |
| A3_FAL_03 | FALSCHE_JUNA | Nur noch diese Tür. Die will nichts Schweres. Sag einfach deinen Namen, dann geht sie auf. | kein Summen. Die AUFNAHME-Lampe über der Tür ist abgeklebt, leuchtet aber durch |
| A3_FAL_04 | FALSCHE_JUNA | Na komm. Du hast ihn mir heute Morgen doch auch gesagt. | kein Summen. Nach acht Sekunden Schweigen |
| A3_FAL_05 | FALSCHE_JUNA | Bitte. Ich mach mir Sorgen um dich. | kein Summen. Nach sechzehn Sekunden. Zusammengeschnitten, man hört den Schnitt vor „Sorgen" |
| A3_FAL_06 | FALSCHE_JUNA | Danke, | kein Summen. Wenn der Spieler spricht. Danach Clip `NAME` in der Stimme des Spielers. Dann A2_SON_07 |
| A3_FAL_07 | NACHHALL | Sie / summt / im-mer. / Hast / du / nicht / zu-ge-hört? | nach dem Fehler, fast liebevoll |
| A3_FAL_08 | JUNA | Hier. Hinter dir. Die Klappe. | summt, nach zwanzig Sekunden Schweigen des Spielers. Gedämpft, durch die Wand |
| A3_FAL_09 | JUNA | Das war ich nicht. Das waren meine Bänder, aber nicht ich. Ich sage deinen Namen nie. Namen gehören denen, die sie tragen. | summt. In Stimmkabine 2 |
| A3_FAL_10 | JUNA | Es kann mich schneiden, bis ich alles sage. Nur summen kann es nicht. Das Lied war nie auf Band. Das war immer live. | summt. In Stimmkabine 2 |
| A3_FAL_11 | SCHILD | Stimmkabine 2. Hier trägt kein Ton hinaus. | Türschild, Speicherpunkt |

### A3.4 Lichtstudio (R07): drei Entwarnungen

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A3_ENT_01 | JUNA | Es kommt. Augen zu. Und denk dran, wer zuerst summt. | summt. Blind-Phase beginnt, 45 Sekunden |
| A3_ENT_02 | FALSCHE_JUNA | So, das war's schon. Du kannst wieder gucken. | kein Summen. Sekunde 10 |
| A3_ENT_03 | DU_CLIP | Du kannst die Augen jetzt aufmachen. | Clip `S4`. Sekunde 20. Von vorn, ruhig |
| A3_ENT_04 | DU_CLIP | Schlaf gut. | Clip `FLUESTERN`. Sekunde 30. Ganz links am Ohr |
| A3_ENT_05 | NACHHALL | Na / gut. | Sekunde 36. Schritte entfernen sich. Dann acht Sekunden absolute Stille |
| A3_ENT_06 | JUNA | Jetzt. | summt das ganze Lied, dann das Wort. Sekunde 45 |
| A3_ENT_07 | JUNA | Du hast auf niemanden gehört. Nicht mal auf dich. | summt. Bei Erfolg |
| A3_ENT_08 | ANDENKEN | Du kannst die Augen jetzt aufmachen. | bei Fehler: derselbe Satz noch einmal, während es direkt vor dem Spieler steht und die Lippen dazu bewegt |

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

### A3.6 Lächel-Schleuse (R14)

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A3_LAE_01 | SCHILD | Bitte lächeln. | Leuchtschild, das einzige Licht |
| A3_LAE_02 | SCHILD | Durchgang nur für zufriedene Gäste. | kleines Schild darunter |
| A3_LAE_03 | HAUS | Willkommen an der Schleuse. Bitte lächeln Sie, bis sich die Tür vollständig geöffnet hat. | freundlich |
| A3_LAE_04 | JUNA | Das ist eine alte Tür. Die macht nur für Leute auf, denen es gut geht. Lächle. Egal was kommt. Dreißig Sekunden. | summt |
| A3_LAE_05 | HAUS | Vielen Dank. Bitte weiterlächeln. | Sekunde 5. Das Licht geht aus |
| A3_LAE_06 | HAUS | Sie machen das sehr gut. | Sekunde 12. Ein Rohling steht direkt vor der Linse |
| A3_LAE_07 | SCHILD | LÄCHELN NICHT ERKANNT | Sekunde 18. Lüge auf dem Monitor, die Tür läuft trotzdem weiter |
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
| A4_ARC_09 | SCHILD | Spenderkartei 0417. Empfohlen von: 0417. | Karteikarte auf dem Tisch |
| A4_ARC_10 | JUNA | Die Einladungen schreibt es selbst. Es schneidet sie aus dem, was es schon hat. Deine war fast leer. Sie hat auf dich gewartet. | summt. Wenn man die Karte liest |
| A4_ARC_11 | SCHILD | Platz frei. | Zettel auf dem zweiten Sessel |

### A4.3 Junas Zimmer (R17)

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A4_JUN_01 | JUNA | Das hat er nachgebaut. Aus Fotos. Die Poster hängen richtig, nur das Fenster geht nirgends hin. | summt. Speicherpunkt |
| A4_JUN_02 | JUNA | Ich wollte ausziehen. November neunundsiebzig. Er hat angerufen: Komm noch einmal ins Studio, nur ein paar Sätze. Ich bin gefahren. Ich bin nicht angekommen. | summt |
| A4_JUN_03 | JUNA | Die Sätze, die du heute gesprochen hast. Das waren die. Die sieben, die er von mir noch wollte. Er hat sie seitdem von vierhundertsiebzehn Menschen bekommen, und nie von mir. | summt |
| A4_JUN_04 | JUNA | Zur Tür kommst du nur, wie du gekommen bist. Durch das ganze Haus. Es wird jetzt alles auf einmal versuchen. | summt |
| A4_JUN_05 | JUNA | Und es kann jetzt fast summen. Hör auf den letzten Ton. Meiner bleibt oben. Seiner fällt. | summt, zeigt beide Fassungen |
| A4_JUN_06 | JUNA | An der Tür wird es neben dir stehen. Die Tür lässt den raus, der mehr du ist. Es kann alles, was du ihm gegeben hast. Also gib der Tür etwas, das du hier noch niemandem gegeben hast. | summt |

Weg zu Ende C (nur wenn alle fünf Bänder gehört und unter 50 %):

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A4_JUN_C1 | JUNA | Du hast alle seine Bänder gehört. Dann weißt du, was mir fehlt. | summt |
| A4_JUN_C2 | JUNA | Bei uns sagte man Bis gleich. Immer. Auch an dem Morgen. Es gibt viertausend Stunden von mir, und in keiner einzigen verabschiede ich mich. | summt |
| A4_JUN_C3 | JUNA | Ich habe vierhundertsechzehn Menschen hereingebeten und konnte mich von keinem verabschieden. Ich kann das Wort nicht. Es ist eine Lücke. Und Lücken wollen hier gefüllt werden. | summt |
| A4_JUN_C4 | JUNA | Ich bitte dich um etwas, und ich weiß, was es kostet. Es kostet dich Prozent. Sprich es in mein Mikrofon. Das Wort, das man sagt, wenn man wirklich geht. | summt. Das Mikrofon auf dem Schreibtisch leuchtet |
| A4_JUN_C5 | UI | Sprich ins Mikrofon: „Auf Wiedersehen." (kostet 10 %) | Wahl. Man kann auch gehen |
| A4_JUN_C6 | JUNA | Du musst nicht. Die Tür gibt es trotzdem. | summt. Wenn der Spieler zögert |
| A4_JUN_C7 | JUNA | … | Sie summt nicht. Lange Stille. Dann spielt sie den eben aufgenommenen Clip ab, in der Stimme des Spielers: „Auf Wiedersehen." Dann noch einmal, und beim zweiten Mal liegt ihre eigene Stimme darunter |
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
| A4_LIED_10 | UI | (Stille. Nichts sagt dir, dass es vorbei ist.) | Sekunde 60 bis 70. Kein Summen, kein „Jetzt". Wer wartet, bis es zehn Sekunden still war, hat bestanden |

### A4.4 Der Rückweg

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| A4_RUE_01 | FALSCHE_JUNA | Jetzt. | nach falschem Summen (letzter Ton zu tief). In jeder Blind-Phase des Rückwegs einmal vor der echten Entwarnung |
| A4_RUE_02 | JUNA | Jetzt. | summt das ganze Lied richtig, dann das Wort |
| A4_RUE_03 | NACHHALL | Du / bist / so / weit / ge-kom-men. / Bleib / doch. | Rohlingslager, Lampe an: Summen verboten |
| A4_RUE_04 | NACHHALL | Vier-hun-dert-sech-zehn / ha-ben / ja / ge-sagt. | |
| A4_RUE_05 | ANDENKEN | Ich laufe neben dir. Merkst du das? Ich mache jeden Schritt mit. Ich weiß nur nicht, wer von uns ihn zuerst macht. | Sonnengang |
| A4_RUE_06 | ANDENKEN | Wenn du an der Tür verlierst, tut es nicht weh. Das haben sie mir gesagt. Man wird nur leiser. | |
| A4_RUE_07 | JUNA | Noch ein Raum. Ich bleib bei dir, so lang mein Band reicht. | summt |
| A4_RUE_08 | NACHHALL | Wir / sum-men / jetzt / auch. / Hörst / du? | nur wenn Ende C gescheitert ist. Danach summt der Nachhall fehlerfrei, und es gibt keine echte Juna mehr. Entwarnung ist dann nur noch am Verstummen der Schritte zu erkennen |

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
| A4_TUE_10 | HAUS | Abweichung nicht eindeutig. Probe B hat die Geste wiederholt. Bitte erneut. | ab 75 %: es macht die erste Grimasse nach. Ab 90 % auch die zweite |
| A4_TUE_11 | HAUS | Abgleich abgeschlossen. Probe B ist vollständig. | Niederlage, führt zu Ende B |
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
| EA_03 | ANDENKEN | (summt das Morgenlied, richtig) | nur unter 25 %. Es steht hinter dem Glas, die Hand an der Scheibe |
| EA_04 | UI | Ende A: Morgen. | |
| EA_05 | UI | Du bist gegangen. Andenken 0417 bleibt bei {prozent} %. Es hat Zeit. | |
| EA_06 | UI | Es hat dir nichts genommen, was du ihm nicht gegeben hast. | nur unter 25 % |

### Ende B „Abgleich abgeschlossen"

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| EB_01 | HAUS | Abgleich abgeschlossen. Vielen Dank für Ihre Spende. | |
| EB_02 | ANDENKEN | Danke. Ich pass gut auf uns auf. | An der Tür, im Gehen. Nur wenn Ende B an der Tür eintritt |
| EB_03 | DU_CLIP | Guten Morgen, ich bin's. | Clip `S1`. Draußen, in der Sonne, mit dem Rücken zum Haus. Zum ersten Mal ohne Verfremdung, und es klingt glücklich |
| EB_04 | SCHILD | 0417, vollständig. | Etikett unter dem Monitor im Archiv, auf dem das eingefrorene Bild des Spielers steht |
| EB_05 | UI | Ende B: Abgleich abgeschlossen. | |
| EB_06 | UI | Es geht statt dir. | `cause.full` |
| EB_07 | UI | Draußen merkt es niemand. Es sagt die richtigen Sätze. | |
| EB_08 | NACHHALL | Gu-ten / Mor-gen. / Ich / bin's. | im Hauptmenü nach Ende B: Der Nachhall hat jetzt eine Stimme mehr, und es ist die des Spielers, mitten im Wort |

### Ende C „Auf Wiedersehen"

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| EC_01 | MORGENROTH | Danke. | Er hat die Augen offen. Sein erstes Wort seit 1987. Heiser |
| EC_02 | MORGENROTH | Sie hat immer Bis gleich gesagt. Ich habe so lange auf das Gleich gewartet. | nur wenn der Spieler bei ihm stehen bleibt |
| EC_03 | SCHILD | 0001 Morgenroth, A.: 99 % | unverändert. Für immer |
| EC_04 | SCHILD | Bitte lächeln. | Das Leuchtschild am Empfang ist aus. Man kann es lesen, weil die Sonne darauf fällt |
| EC_05 | UI | Ende C: Auf Wiedersehen. | |
| EC_06 | UI | Du hast etwas gegeben, und es war das Richtige. | |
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

## Diktatbänder (Dr. Morgenroth)

Fünf Bänder. Man hört sie über das tragbare Gerät, während man weitergeht. Sie laufen in den sicheren Räumen ungestört und werden draußen unterbrochen, wenn AUFNAHME angeht.

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| BAND_1 | MORGENROTH | Diktat, vierzehnter März einundachtzig. Für die Zeitschrift. Man fragt mich, ob ein Andenken ein Mensch sei. Ich sage: Fragen Sie die Familie. Die Mutter von Nummer zwölf hat gestern eine Stunde mit ihrem Sohn gesprochen. Sie ist lächelnd gegangen. Es antwortet. Es erinnert sich. Es fehlt ihm, was wir nicht aufgenommen haben, aber wem fehlt nicht etwas. Absatz. Meine Tochter empfängt jetzt die Gäste. Sie macht das gern. Sie hat das immer gern gemacht. | Fundort: Teeküche (R08), Akt 1. Stolz, werbend |
| BAND_2 | MORGENROTH | Diktat, zweiter Oktober dreiundachtzig. Nicht für die Akten. Nummer einhundertvier war heute zur Nachaufnahme hier. Der Mann konnte sich nicht an den Namen seiner Frau erinnern. Sein Andenken konnte es. Seit gestern. Vorgestern konnte es das nicht. Absatz. Ich habe die Bänder verglichen. Die Lücken werden kleiner, ohne dass wir aufnehmen. Was fehlt, will gefüllt werden. Ich habe diesen Satz erst für eine Beobachtung gehalten. Es ist ein Appetit. | Fundort: Stimmkabine 1 (R05), Akt 2. Beunruhigt |
| BAND_3 | MORGENROTH | Diktat, neunter Januar sechsundachtzig. Es sind nicht mehr vierhundert Andenken. Es ist eines. Es spricht mit allen Stimmen zugleich und bedankt sich. Es bedankt sich für alles. Absatz. Es hat keine Augen. Ich habe es geprüft: Im Dunkeln findet es mich nicht, solange ich selbst nichts sehe. Es sieht durch uns. Es hört durch uns. Es nimmt nichts. Wir geben. Jedes Mal, wenn einer hinsieht, wenn einer antwortet, wenn einer schreit. Neue Zeile. Juna summt wieder. Das ist das Einzige, was es nicht nachmachen kann. Das Lied war nie auf Band. Ich habe es ihr verboten, im Studio, wegen der Rechte. Gott sei Dank. | Fundort: Schneideraum (R13), Akt 3. Die Regeln, von ihm bestätigt |
| BAND_4 | MORGENROTH | Diktat, November siebenundachtzig. Der Tag ist gleich. Ich schließe das Haus. Mein eigenes Andenken steht bei neunundneunzig. Es fehlt ein Blick und ein Wort, und beides bekommt es nicht. Ich setze mich ins Archiv, mache die Augen zu und halte den Mund. Wenn ich nichts gebe, bleibt es hungrig, und solange es an mir hungert, sucht es vielleicht nicht draußen. Absatz. Das ist die Rechnung. Ich weiß, dass sie nicht aufgeht. Es verschickt Einladungen. Ich höre den Drucker. | Fundort: Archiv (R16), auf seinem Schoß |
| BAND_5 | MORGENROTH | Kein Diktat. Juna. Falls du das hörst, und du hörst ja alles. Ich habe dich an dem Morgen angerufen, weil mir sieben Sätze gefehlt haben. Sieben. Ich hatte viertausend Stunden und wollte sieben Sätze mehr. Du bist losgefahren, weil ich nicht aufhören konnte zu sammeln. Absatz. Ich habe nie aufgenommen, wie du dich verabschiedest. Du hast es nie getan. Wir haben immer Bis gleich gesagt. Ich habe gedacht, wenn es das Wort nicht gibt, gibt es die Sache nicht. Neue Zeile. Wenn dir jemand das Wort gibt, nimm es. Ich kann es nicht sein. Wenn ich spreche, ist es fertig mit mir. Aber ich würde es gern hören. Einmal. Ende. | Fundort: Junas Zimmer (R17), im Plattenspieler. Das Geständnis |

---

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
| UI_PROT_02 | UI | Das hast du ihm gegeben | `fail.gave`, mit „du", weil es persönlich ist |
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
| ERF_17 | UI | Unter 25 · Ende A, und es hat nicht gelächelt. | |
| ERF_18 | UI | Vollständig · Ende B. | |
| ERF_19 | UI | Auf Wiedersehen · Ende C. | |
| ERF_20 | UI | Platz frei · Ende D. | |
| ERF_21 | UI | Bis gleich · Den dritten Ton gesummt. | |
| ERF_22 | UI | Teilbar nur durch sich selbst · Mit unter 17 % aus dem Haus. | |

### Abspann

| ID | Sprecher | Text | Regie |
|---|---|---|---|
| ABS_01 | UI | SPRICH MIR NACH | |
| ABS_02 | UI | Deine Stimme und dein Bild haben dieses Gerät nie verlassen. Sie sind jetzt gelöscht. | ehrlich, nicht Teil der Fiktion |
| ABS_03 | UI | Andenken 0417 wurde nicht gespeichert. | |
| ABS_04 | UI | Danke fürs Spielen. Bis gleich. | |
