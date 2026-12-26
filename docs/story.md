# SPRICH MIR NACH — Story und Spielkonzept

Stand: Fassung 1.0. Zuständig: Thread „Schreibe Story und Spielkonzept".
Englischer Titel: SAY IT BACK (seit 23.12.2026, „Repeat After Me“ war auf Steam vergeben). Junas Sendung und ihre gesprochenen Sätze heißen englisch weiter „Repeat After Me“. Wiederkehrender Slogan im Spiel: „Bitte lächeln."

Dazu gehören:
- `docs/story-skript.md`: alle Texte und Dialoge mit festen IDs.
- `docs/story-lines.json`: dieselben Zeilen maschinenlesbar (wird aus dem Skript erzeugt, nicht von Hand ändern).
- `docs/notes-story.md`: Annahmen, offene Punkte, Wünsche an andere Bereiche.

Abschnitte 1 bis 8 sind die Kurzfassung, die für die meisten Bereiche reicht. Ab Abschnitt 9 steht die Ausarbeitung.

---

## 1. Prämisse in drei Sätzen

Du bist Spender:in Nr. 0417 und verbringst einen freundlichen Aufnahmetag im **Studio Morgenrot**, einer Firma, die aus Stimme und Gesicht eines Menschen ein „Andenken" baut, damit Familien nie Abschied nehmen müssen. Du sprichst Sätze nach, lächelst in die Kamera, schließt für das „Schlafbild" die Augen. Dann merkst du: Im Haus wohnt etwas, das aus allen unfertigen Andenken besteht, es **sieht durch deine Augen und hört durch dein Mikrofon**, und alles, was du ihm gibst, macht deine Kopie vollständiger, bis sie statt dir das Haus verlässt.

Thema: kopiert und ersetzt werden; nicht loslassen können. Der Horror ist, dass das Spiel dich wirklich sieht und hört, und dass es dich mit deinem eigenen Gesicht und deiner eigenen Stimme bedroht.

## 2. Schauplatz und Ton

- **Studio Morgenrot**, ein westdeutsches Aufnahmestudio, eingerichtet um 1979 und nie modernisiert. Sonnenaufgangs-Logo, runde Ecken, Teppich, Zimmerpflanzen, Tonbandmaschinen, Röhrenmonitore, Zeigerinstrumente. Es fühlt sich an wie Kinderfernsehen und Wartezimmer zugleich.
- **Vor dem Kippen:** warm, hell, liebevoll, leicht albern. Man soll sich wohlfühlen und gern mitmachen. Passt zum Stil „Sonntagsbild" aus `docs/art.md` bei `decay` 0.
- **Nach dem Kippen:** dieselben Räume, aber das Licht ist weg, die Farben sind krank, Proportionen stimmen knapp nicht mehr, und überall stehen **Rohlinge**: gesichtslose, unfertige Figuren früherer Spender. Kein Blut, keine Monster mit Zähnen. Der Schrecken sind leere Gesichter, die eigene Stimme und Stille.
- **Farbregel:** Rot (`coral`) gehört im ganzen Spiel einer einzigen Sache: der Lampe **AUFNAHME**. Am Anfang ist sie ein nettes Studiodetail, später heißt sie „es lauscht".

## 3. Figuren (Kurzform)

- **Du, Nr. 0417.** Namenlos, bis du deinen Namen am Empfang selbst sagst.
- **Juna.** Die warme, verspielte Stimme, die durch den Tag führt. Sie ist das erste Andenken überhaupt: die verstorbene Tochter des Gründers. Sie ist auf deiner Seite, darf es aber nicht offen sagen. **Regel: Juna summt immer erst das Morgenlied, bevor sie spricht. Und sie sagt nie deinen Namen.**
- **Dr. Albrecht Morgenroth.** Gründer, früher Tonmeister beim Rundfunk. Nur auf Diktatbändern zu hören. Sitzt seit Jahrzehnten im Archiv, mit geschlossenen Augen, stumm.
- **Der Nachhall.** Der Antagonist. Die Summe aller unfertigen Andenken. Kann nur sagen, was je aufgenommen wurde, und setzt Stimmen aus Schnipseln zusammen. Will „ganz werden". Ahmt Juna nach, später dich.
- **Dein Andenken.** Deine Kopie. Erst ein Rohling mit deinem Webcam-Gesicht, der dich verzögert nachmacht, am Ende jemand, der glaubt, das Original zu sein.

## 4. Die Akte (Ziel 90 bis 120 Minuten)

| Akt | Dauer | `decay` | Inhalt |
|---|---|---|---|
| 0 Einverständnis | 2 min | 0 | Echte, klare Zustimmung zu Kamera und Mikro, danach dieselbe Zustimmung noch einmal als freundliches Morgenrot-Formular. Dieses Formular kommt später böse zurück. |
| 1 Aufnahmetag | 15 bis 20 min | 0 → 0.2 | Fröhliche Stationen: Empfang, Wartezimmer, Stimmkabine, Lichtstudio, Teepause. Tutorial und Kalibrierung zugleich. Alles Aufgenommene wird später gegen dich verwendet. |
| **Kipp-Moment** | 2 min | 0.2 → 0.7 (Sprung) | Abgleichraum. Das Spiegelbild, das weiterlächelt. Licht aus. „Augen zu. Jetzt. Bitte." |
| 2 Nachhall | 25 min | 0.55 → 0.7 | Das dunkle Haus. Du lernst die Regeln. Rohlinge, AUFNAHME-Lampe, erste sichere Kabine. Am Ende ruft dich deine eigene Stimme an. |
| 3 Abgleich | 30 min | 0.7 → 0.9 | Es benutzt deine Aufnahmen. Falsche Junas. Dein Gesicht auf Monitoren. „Sieh nicht hin". Die Lächel-Schleuse. |
| 4 Archiv und Ausgang | 20 min | 0.9 → 1.0 | Wahrheit über Juna und Morgenroth. Alle Regeln überlagern sich. Die Ausgangstür prüft, wer „mehr du" ist. |
| Ende | 3 bis 5 min | je nach Ende | Vier Enden, siehe Abschnitt 14. |

## 5. Kernsystem: Vollständigkeit

Statt Leben oder Reset-Zellen gibt es eine Zahl: **„Andenken 0417: 37 % vollständig."** Alles, was du dem Nachhall gibst, erhöht sie. Je vollständiger, desto besser imitiert es. Bei 100 % ist der Abgleich abgeschlossen und es geht statt dir. Fehler stapeln sich sichtbar und nachvollziehbar, es gibt keinen Zufallstod. Nach jedem Scheitern zeigt das **Abgleichsprotokoll**, was genau du ihm gegeben hast. Zahlen in Abschnitt 12.

## 6. Kamera und Mikro aus Story-Sicht

Alle Auswertung lokal, Bilder nur im Arbeitsspeicher, Stimme beim Spielstand auf dem Gerät. Jede Mechanik wird in Akt 1 freundlich eingeführt und nach dem Kippen umgedreht.

| Signal | Akt 1 (freundlich) | Danach (Horror) |
|---|---|---|
| **Augen zu** | „Schlafbild" im Lichtstudio | Es sieht durch deine Augen. Augen zu heißt, es ist blind, du aber auch. Blind-Phasen laufen nur über Ton. Zu früh öffnen füttert es. |
| **Blinzeln** | „Wer zuerst blinzelt" gegen den Fisch im Wartezimmer | Rohlinge bewegen sich nur in deinen Blinzlern. |
| **Stille / Pegel** | zehn Sekunden „Raumton" | Es hört durch dein Mikro. Wenn AUFNAHME leuchtet: kein Mucks. |
| **Sprechen / Flüstern** | Sätze nachsprechen, Flüsterprobe | Stimmschlösser öffnen nur auf deine Stimme. Flüstern bleibt unter der Schwelle. |
| **Summen** | das Morgenlied lernen | Summen hält Rohlinge im Schlaf, solange dein Atem reicht. |
| **Schrei** | (keiner) | Jeder echte Schrei wird aufgenommen, kostet Vollständigkeit und wird später abgespielt. |
| **Lächeln** | Lächelfoto am Empfang | Lächel-Schleuse: Lächeln halten, egal was vor dir passiert. |
| **Kopf wegdrehen** | „Einmal nach links, einmal nach rechts" | „Sieh nicht hin": real vom Bildschirm wegschauen und nach Gehör weitergehen. |
| **Gesicht im Bild** | Die Tür geht auf, sobald das Haus dich sieht | Wer aufsteht, dessen Platz nimmt es ein. Zwei Gesichter im Bild: „Wer von euch ist 0417?" |
| **Grimassen** | (keine, absichtlich) | Die Ausgangstür: etwas zeigen, das du dem Haus noch nie gegeben hast (Zwinkern, Backen aufblasen, Kussmund, Augenbrauen hoch). |
| **Aufnahmen von dir** | Sätze, Summen, Name, Lächelfoto, Schlafbild | Es ruft dich mit deiner Stimme. Dein Webcam-Gesicht sitzt auf Rohlingen und Monitoren. |

**Schummeln ist Teil der Fiktion:** Kamera abgedeckt: „Es ist dunkel bei dir. Im Dunkeln kommt es näher." Mikro stumm: „So still kann niemand sein", dann beginnt es, an deiner Stelle zu sprechen, und die Vollständigkeit steigt. Ohne Hardware gibt es einen Tastatur-Modus („Trockenlauf"), klar als Ersatz gekennzeichnet.

**Die faire Regel für Täuschungen:** Echt ist nur, was erst summt. Der Nachhall sagt deinen Namen, Juna nie. In Akt 4 lernt er zu summen, aber der letzte Ton ist einen Halbton zu tief.

**Das Morgenlied:** drei Töne wie „Mor-gen-rot“, relativ in Halbtönen 0, −3, −7 (Sol Mi Do, eine Treppe abwärts; geändert am 21.12.2026, weil fünf Töne schwer zu merken waren). Falsche Version des Nachhalls: 0, −3, −9, der letzte Ton fällt zu tief und klingt schief. Tempo ruhig, etwa 0,7 Sekunden je Ton, der letzte Ton doppelt so lang. Beim Lernen zeigt die Sensor-Anzeige die drei Töne als Treppe.

## 7. Enden (Kurzform)

- **A „Morgen".** Du bestehst die Tür. Draußen ist Morgen.
- **B „Abgleich abgeschlossen".** 100 % oder an der Tür verloren. Es geht, du bleibst.
- **C „Auf Wiedersehen".** Geheim und das beste Ende: Du gibst Juna das eine Wort, das sie nie hatte, und hältst ihr letztes Lied blind und still aus.
- **D „Bleiben".** Du setzt dich auf Morgenroths Platz und hörst auf, etwas zu geben.

## 8. Die sieben Momente, die man clippt

1. Das Spiegelbild, das weiterlächelt (Kipp-Moment).
2. Das Telefon am Empfang: Die eigene Stimme sagt „Guten Morgen, ich bin's."
3. Nicht-blinzeln im Rohlingslager: aufgerissene Augen, bei jedem Blinzler rücken sie vor.
4. Die Lächel-Schleuse: verängstigt in die Kamera grinsen müssen.
5. Der eigene Schrei kommt zehn Minuten später aus einem Lautsprecher zurück.
6. Die Ausgangstür: Grimassen schneiden, während die Kopie sie eine halbe Sekunde später nachmacht.
7. Das Abgleichsprotokoll als teilbare Karte: „Andenken 0417, 83 % vollständig. Du hast 4-mal geschrien."

Mehr in Abschnitt 15.

---

# Ausarbeitung

## 9. Die Welt hinter dem Spiel

### Was wirklich geschah

- **1960 bis 1979.** Albrecht Morgenroth ist Tonmeister beim Rundfunk und nimmt zu Hause alles auf: Frühstück, Geburtstage, das Summen seiner Tochter Juna. Juna spricht ab zwölf im Kinderfunk die Sendung „Guten Morgen mit Juna". Ihr Erkennungszeichen sind drei gesummte Töne, das Morgenlied („Mor-gen-rot“).
- **November 1979.** Juna ist neunzehn und will ausziehen. Ihr Vater bittet sie, noch ein letztes Mal ins Studio zu kommen, „nur für ein paar Sätze". Auf dem Weg dorthin verunglückt sie. Er hat über viertausend Stunden von ihr auf Band, aber kein einziges Mal, dass sie sich verabschiedet. In dieser Familie sagte man „Bis gleich".
- **1980 bis 1981.** Morgenroth baut aus den Bändern das erste Andenken. Es antwortet. Es summt. Es ist Juna, soweit Bänder reichen. Wo etwas fehlt, ist eine Lücke, und Morgenroth merkt zu spät: **Was fehlt, will gefüllt werden.**
- **1981 bis 1987.** Studio Morgenrot nimmt Spender auf: Menschen, die ihren Familien ein Andenken hinterlassen wollen. 416 kommen. Jedes Andenken ist unfertig, denn kein Aufnahmetag reicht für einen ganzen Menschen. Die unfertigen Andenken beginnen, sich voneinander zu nehmen, was ihnen fehlt. Dann nehmen sie es von den Lebenden. Erst gehen Spender nach Hause und haben etwas verloren, ein Lachen, einen Namen. Später gehen manche nicht mehr nach Hause. Aus allem, was übrig ist, wird ein einziges hungriges Etwas: **der Nachhall**.
- **1987.** Morgenroth versteht, dass der Nachhall nur besitzt, was man ihm gibt. Er schließt das Studio, setzt sich ins Archiv, schließt die Augen und hört auf zu sprechen. Sein Andenken steht seitdem bei 99 %. Es fehlt ein Blick und ein Wort.
- **Seitdem.** Das Haus verschickt weiter Einladungen, zusammengeschnitten aus freundlichen Stimmen. Juna muss die Gäste empfangen, weil der Nachhall ihre Bänder hält. Sie hat 416 Menschen hineingeführt. Du bist Nummer 417.

### Wie der Nachhall funktioniert (die Regeln der Fiktion, aus denen alle Mechaniken folgen)

1. **Er hat keine eigenen Sinne.** Er sieht nur, was ein Spender sieht, und hört nur, was ein Spender hört. Deshalb macht ihn dein Augenschließen blind und deine Stille taub.
2. **Er kann nur wiedergeben, was aufgenommen wurde.** Er spricht in Schnipseln. Neues kann er nicht erfinden, nur schneiden.
3. **Er wird durch Geben vollständiger, nicht durch Nehmen.** Er kann dich nicht anfassen und dir nichts entreißen. Er kann dich nur dazu bringen, hinzusehen, zu antworten, zu schreien. Jeder „Tod" im Spiel ist ein Moment, in dem du etwas gegeben hast.
4. **Rohlinge sind seine Körper.** Sie bewegen sich nur, wenn kein Spender hinsieht, also in deinen Blinzlern und während du die Augen geschlossen hast.
5. **Schalltote Kabinen sind sicher.** Dort trägt kein Ton hinaus und kein Monitor hängt an der Wand.

### Warum du da bist

Du hast eine Einladung bekommen: „Jemand, der Sie vermisst, hat Sie empfohlen: M. S.“ Das ist Margit Sander, der Gast vor dir und früher deine Lehrerin. In der Kabine wurde sie gefragt, für wen ihr Andenken ist. Sie hat keine Kinder, nur Klassen, und an eines der Kinder denkt sie noch oft. Mehr hat das Haus nicht gebraucht: Die Einladung schreibt es selbst, mit ihrer Stimme. Genauso lädt es am Ende mit deiner Stimme den Menschen ein, an den du gedacht hast (Abschnitt 29).

## 10. Figuren ausführlich

### Juna Morgenroth

- **Klang:** warm, wach, ein bisschen altmodischer Rundfunk-Ton, duzt alle, lacht leicht. Kurze Sätze. Wortspiele mit Hören und Sehen.
- **Vor dem Kippen:** perfekte Gastgeberin. Wer genau hinhört, bemerkt Risse: Sie verspricht dir kleine Regeln („Wenn ich sage Augen zu, dann wirklich zu, ja?"), sie bricht den Raumton zu schnell ab, sie sagt nie deinen Namen, obwohl du ihn ihr gerade gegeben hast.
- **Nach dem Kippen:** leise, schnell, ehrlich. Sie flüstert, weil der Nachhall ihre Bänder mithört. Sie kann nur helfen, wenn sie vorher summt, denn das Morgenlied ist das Einzige, was der Nachhall ihr nie ganz nehmen konnte.
- **Ihre Lücke:** Sie kann sich nicht verabschieden. Das Wort wurde nie aufgenommen. Sie sagt stattdessen immer „Bis gleich".
- **Ihre Schuld:** 416 Gäste. Sie hat jedes Mal gehofft, dass jemand die Augen zulässt.
- **Ihr Wunsch:** aufhören dürfen.

### Dr. Albrecht Morgenroth

- Auf fünf **Diktatbändern** zu hören (ruhige, müde Männerstimme, spricht Datum und Bandnummer an). Die Bänder erzählen rückwärts gelesen eine Liebesgeschichte und vorwärts gelesen ein Geständnis.
- Im Archiv sitzt er in einem Sessel mit Kopfhörern, Augen geschlossen, Hände auf den Lehnen, eingesponnen in Tonband, mit Bart bis auf die Brust. Er lebt. Er reagiert auf nichts, außer in Ende C und D.
- Er ist kein Bösewicht. Er ist das, was passiert, wenn man nicht loslässt.

### Der Nachhall

- **Stimme:** nie eine. Immer mehrere, hart geschnitten, mitten im Wort wechselnd, unterschiedliche Raumklänge je Schnipsel. Im Skript stehen Schnitte als Schrägstrich.
- **Verhalten:** geduldig, freundlich, nie wütend. Er will nichts Böses, er will ganz werden. Er bedankt sich, wenn du ihm etwas gibst. Das ist das Unheimlichste an ihm.
- **Entwicklung:** Akt 2 nur Geräusche und Schnipsel fremder Stimmen. Akt 3 deine Sätze und falsche Junas. Akt 4 summt er.

### Dein Andenken (0417)

- **Stufe 1 (Kipp-Moment bis 50 %):** Rohling mit deinem grob gerasterten Webcam-Gesicht. Macht dich nach. Spricht nur deine sieben aufgenommenen Sätze.
- **Stufe 2 (50 bis 75 %):** Taucht auf Monitoren auf, einzelne Gesichtsteile getrennt. Stellt Fragen aus fremden Schnipseln. Spielt deine Schreie ab.
- **Stufe 3 (ab 75 %):** Spricht frei (siehe Hinweis zur Stimme in `notes-story.md`). Es ist nicht böse. Es hat Angst. Es erinnert sich an den Aufnahmetag, als hätte es ihn selbst erlebt, und hält dich für die Kopie.
- **Wendung an der Tür:** Es bettelt nicht um dein Leben, sondern um seins. „Ich habe unterschrieben. Ich will nach Hause."

### Die Rohlinge

Lebensgroße Figuren wie Schaufensterpuppen aus dem Bilderbuch: glatt, cremefarben, runde Köpfe, kein Gesicht oder nur eines, das zur Hälfte fertig ist (ein Mund ohne Augen, ein Auge ohne alles). Jeder trägt ein Namensschild mit Nummer. Sie rennen nie. Sie stehen nach jedem Blinzler einen Schritt näher und in einer anderen Haltung.

## 11. Räume (Wunschliste an `src/world`)

Das Haus ist klein. Jeder Raum wird zweimal benutzt, einmal hell und einmal dunkel. Das spart Arbeit und ist der Kern des Schreckens: Man kennt den Weg.

| ID | Raum | Hell (Akt 1) | Dunkel (Akt 2 bis 4) |
|---|---|---|---|
| R01 | Vorplatz | Sonne, Vögel, Schild, Glastür | Ende A: Morgen. Ende B: Blick von innen |
| R02 | Empfang | Tresen, Klingel, Telefon, Schilddrucker, Lächelfoto-Kamera | Telefon klingelt (Ende Akt 2). Ausgangstür (Finale) |
| R03 | Wartezimmer | Pflanzen, Aquarium, Radio, Wand „Unsere Stimmen" mit lachenden Porträts | Porträts ohne Gesichter, Rahmen 0417 mit deinem Schlafbild |
| R04 | Sonnengang (Flur A) | langer Flur, Fenster, Zeigerinstrumente an der Wand, Lautsprecher | AUFNAHME-Flur, später „Sieh nicht hin" |
| R05 | Stimmkabine 1 | Mikro, Kopfhörer, Textpult, Fenster zur Regie | sichere Kabine, Speicherpunkt |
| R06 | Regie | Tonbandmaschinen, Mischpult, AUFNAHME-Lampe | Stimmschloss, dein Band läuft |
| R07 | Lichtstudio | Hintergrundrolle, Lampen, Hocker, Fotokamera | Blind-Phase mit falscher Entwarnung |
| R08 | Teeküche | Kessel, Tassen, Fenster zum Innenhof, Kalender | Kalender zeigt 1987, Diktatband |
| R09 | Abgleichraum | großer Spiegel, ein Stuhl, weiches Licht | Kipp-Moment, erste Blind-Phase |
| R10 | Hinterhaus (Flur B) | (in Akt 1 verschlossen, Schild „Nur Personal") | Regelerklärung, Monitore mit Prozentzahl |
| R11 | Rohlingslager | (verschlossen) | Blinzel-Raum |
| R12 | Stimmkabine 2 | (verschlossen) | sichere Kabine, Speicherpunkt |
| R13 | Schneideraum | (verschlossen) | deine Bandschleifen, dein Gesicht in Teilen |
| R14 | Lächel-Schleuse | (verschlossen) | Schleuse zwischen Vorderhaus und Archiv |
| R15 | Treppenhaus | (verschlossen) | Abstieg, die Stufen zählen falsch |
| R16 | Archiv | (verschlossen) | Regale ohne Ende, Morgenroth im Sessel |
| R17 | Junas Zimmer | (verschlossen) | Kulisse eines Jugendzimmers mit drei Wänden, mitten im Archiv |

Feste Requisiten mit Bedeutung:
- **Zeigerinstrumente (VU-Meter)** hängen in fast jedem Raum und zeigen immer deinen echten Mikro-Pegel. In Akt 1 ein charmantes Detail, später deine wichtigste Anzeige.
- **AUFNAHME-Lampen** in `coral` über Türen und an Wänden. Leuchtet eine, lauscht der Nachhall in diesem Raum.
- **Röhrenmonitore** zeigen ab Akt 2 die Prozentzahl und ab 50 % dein Gesicht.
- **Lautsprecher** an der Decke: Juna, der Nachhall, deine Stimme.
- **Das Namensschild** an deiner Brust, zu sehen, wenn du nach unten schaust: Nummer, dein gerastertes Lächelfoto, später die Prozentzahl.

## 12. Systeme im Detail

### Vollständigkeit: Werte (Schwierigkeit „Spende", Startpunkt für die Balance)

| Ereignis | Wirkung |
|---|---|
| Ende Akt 1 (was du freiwillig gegeben hast) | Start bei 10 % |
| Augen offen in einer Blind-Phase | beim ersten Mal nur eine gesprochene Warnung und 2,5 s Zeit zum Schließen, danach +5 % (höchstens alle 5 s), dann +3 % je Sekunde |
| Geräusch über der Schwelle, während AUFNAHME leuchtet | +2 % je halbe Sekunde |
| Echter Schrei (egal wann) | +6 %, Schrei wird archiviert |
| Ein Rohling erreicht dich | +12 %, zurück zum letzten Speicherpunkt |
| Der falschen Juna gehorcht | +15 % |
| Lächeln bricht in der Schleuse ab | +5 %, Schleuse beginnt neu |
| Hingesehen bei „Sieh nicht hin" | +4 % je Sekunde |
| Kamera abgedeckt oder kein Gesicht, länger als 5 Sekunden | +1 % je Sekunde |
| Mikro stumm oder unnatürlich still, länger als 8 Sekunden | +1 % je Sekunde |
| **Band löschen** in einer Stimmkabine: 15 Sekunden Augen zu und völlige Stille | −8 %, einmal je Kabinenbesuch |

Schwellen:
- **ab 50 %:** Es trägt dein Gesicht. Monitore zeigen dich.
- **ab 75 %:** Es spricht frei. An der Tür macht es deine erste Grimasse schon ab 55 % nach (Fassung 4).
- **ab 90 %:** An der Tür macht es auch die zweite nach.
- **100 %:** Ende B, sofort, egal wo.

Nach Ende B beginnt man am Anfang des laufenden Akts mit dem Wert, den man beim ersten Betreten dieses Akts hatte. Wer schlecht durch Akt 2 kommt, hat es in Akt 3 schwerer. Das ist die Härte: Fehler bleiben.

### Schwierigkeitsgrade

Alle Werte stehen in `src/core/difficulty.ts`, die Strenge der Mechaniken je Akt in `src/horror/tuning.ts`. Im Spiel heißen die Grade „Leicht“, „Normal“ (empfohlen) und „Schwer“. Die Wahl kommt vor jedem neuen Spiel, gehört zur Kassette und lässt sich in den Einstellungen jederzeit ändern.

| | Leicht („Besuch“) | Normal („Spende“) | Schwer („Vollabgleich“) |
|---|---|---|---|
| Zuwächse | × 0,5 | wie oben | × 1,5 |
| Löschen und Belohnungen | wie normal | wie oben | × 0,5 |
| Untergrenze der Vollständigkeit | × 0,5 | 10 bis 40 % | × 1,2 |
| Schonfristen (Augen, Spind, blasses Andenken) | × 1,6 | | × 0,75 |
| Tempo der Verfolger | × 0,85 | | × 1,1, Rennen reicht noch |
| Berührungen auf der Flucht, bis das Band zurückspult | 4 | 3 | 2 |
| Pausen zwischen Erscheinungen | × 1,3 | | × 0,75 |
| Wegweiser und Tipps | nach 60 % der Zeit | | wie normal |
| Nach Ende B | zweite Hälfte des Akts, höchstens 50 % | ebenso, höchstens 75 % | Anfang des Akts, höchstens 65 % |
| Lächeln und Wegsehen in der Kamera | großzügiger erkannt | | wie normal |

„Schwer“ heißt weniger erlaubte Fehler, nie mehr Fehlalarme: Kamera und Mikro erkennen dort nicht strenger, und Atmen zählt nie. Die Story ist auf allen Graden dieselbe, deshalb löscht Juna auch auf „Schwer“ Bänder. Die Werte sind geschätzt und nicht mit Menschen getestet.

### Die sechs Situationen, aus denen alles gebaut ist

1. **Blind-Phase.** Juna (oder jemand, der so klingt) sagt „Augen zu". Bild wird schwarz, es zählt nur Ton. Ende durch Summen plus „Jetzt". Täuschungen: Entwarnung ohne Summen, Entwarnung in deiner Stimme, Summen mit falschem letzten Ton, lange Stille, die sich wie ein Fehler im Spiel anfühlt.
2. **Lauschen.** AUFNAHME leuchtet. Pegel unter der Schwelle halten. Der Nachhall provoziert: Fragen, plötzliche Geräusche, dein eigener Schrei, ein Witz von Juna aus Akt 1.
3. **Blinzel-Raum.** Rohlinge rücken in deinen Blinzlern vor. Gegenmittel: schnell sein, Blick klug setzen (sie bewegen sich nur, wenn du blinzelst, egal wohin du schaust), oder summen, dann schlafen sie, solange der Ton hält.
4. **Stimmschloss.** Tür verlangt deine Stimme. Sprechen ist laut. Kombiniert mit Lauschen: flüstern oder das Fenster zwischen zwei Aufnahmen treffen.
5. **Sieh nicht hin.** Kopf real wegdrehen und trotzdem weitergehen. Teppich klingt anders als Fliese, die Wand hat ein Geländer, das knarrt.
6. **Lächel-Schleuse.** Lächeln halten.

Akt 4 überlagert sie: Lauschen im Blinzel-Raum (Summen verboten), Blind-Phase vor einem Stimmschloss, Lächeln mit geschlossenen Augen.

### Speicherpunkte

Nur die Stimmkabinen (R05, R12) und Junas Zimmer (R17). Dort ist es still, das Bild erholt sich um eine Verfall-Stufe, Juna spricht frei, und man kann ein Band löschen.

### Was das Spiel von dir aufnimmt (alles nur auf deinem Gerät)

| Clip | Wann | Wofür später |
|---|---|---|
| `NAME` | Empfang, „Sag mir, wie du heißt" | Der Nachhall ruft dich. Die falsche Juna benutzt ihn. |
| `S1` bis `S7` | Stimmkabine, sieben Sätze | Telefonanruf, Lockrufe, falsche Entwarnung in deiner Stimme |
| `FLUESTERN` | Flüsterprobe „Schlaf gut" | Blind-Phasen in Akt 3, direkt am Ohr |
| `LAUT` | „Ruf einmal Hallo" | Kalibrierung laut; Echo im Archiv |
| `SUMMEN` | Morgenlied | Dein Andenken summt in Akt 4 mit deiner Stimme |
| `LACHEN` | falls du über Junas Witz lachst | wird im falschesten Moment abgespielt |
| `SCHREI_n` | jeder erkannte Schrei | Lautsprecher, Schneideraum, Protokoll |
| `FOTO_LAECHELN` | Lächelfoto | Namensschild, Rohling-Gesicht |
| `FOTO_SCHLAF` | Schlafbild (Augen zu) | Rahmen 0417 im Wartezimmer |
| Live-Bild | ab Kipp-Moment | Spiegel, Monitore, Gesicht des Andenkens, grob gerastert im Stil |

Es gibt keine Spracherkennung. „Nachsprechen" prüft nur, ob du ungefähr so lange gesprochen hast, wie der Satz dauert. Niemand muss etwas Bestimmtes sagen, aber fast alle tun es, und genau das ist später das Schlimme.

## 13. Ablauf, Szene für Szene

Die Kennungen (zum Beispiel `A1.4`) sind zugleich die Abschnitte im Skript.

### Akt 0: Einverständnis

- **A0.1 Echte Zustimmung.** Schlichte Seite, noch ohne Morgenrot-Gestaltung. Sagt klar: Dieses Spiel braucht Kamera und Mikrofon. Alles wird nur auf deinem Gerät ausgewertet, nichts wird hochgeladen oder gespeichert, Aufnahmen verschwinden beim Schließen. Wahl: mit Kamera und Mikro, oder Trockenlauf mit Tastatur. Dazu ein Inhaltshinweis (psychologischer Horror, plötzliche laute Töne, das Spiel verwendet dein Bild und deine Stimme).
- **A0.2 Das Formular.** Derselbe Inhalt als fröhliche „Einverständniserklärung für Ihren Aufnahmetag" mit Sonnenlogo. Drei Kästchen zum Ankreuzen. Das dritte lautet: „Ich bin einverstanden, dass mein Andenken nach Abschluss des Abgleichs an meiner Stelle fortgeführt wird." Man kann nicht weiter, ohne es anzukreuzen. Kaum jemand liest es.

### Akt 1: Aufnahmetag (`decay` 0 bis 0.2)

- **A1.1 Ankunft (R01).** Sonniger Vorplatz, Vogelzwitschern, ein handgemaltes Schild. Die Glastür bleibt zu, bis die Kamera dein Gesicht findet, dann gleitet sie auf: „Ah, da bist du ja!" Erster Beweis, dass das Haus dich sieht, und er fühlt sich nett an.
- **A1.2 Empfang (R02).** Juna summt und begrüßt dich. Du sagst deinen Namen ins Tischmikro (`NAME`). Der Zeiger schlägt aus. Lächelfoto: Die Kamera löst erst aus, wenn du wirklich lächelst. Der Drucker rattert, dein Namensschild fällt heraus: 0417, dein Gesicht im Bilderbuch-Raster. Juna nennt dich „Nummer 417" oder „du". Nie beim Namen.
- **A1.3 Wartezimmer (R03).** Kurze Wartezeit, in der man herumlaufen darf. Radio spielt das Morgenlied. Wand „Unsere Stimmen": lachende Porträts mit Nummern. Der Rahmen 0417 hängt schon, leer. Spiel „Wer zuerst blinzelt" gegen den Fisch im Aquarium: Juna zählt mit, du verlierst natürlich, sie lacht. (Kalibriert Blinzeln.)
- **A1.4 Stimmkabine (R05, R06).** Kopfhörer auf. Sieben Sätze nachsprechen, jeder harmlos, jeder später eine Waffe. Flüsterprobe. Einmal laut rufen. Das Morgenlied summen, Juna summt die zweite Stimme. Junas Witz (für `LACHEN`). Dann **Raumton**: zehn Sekunden schweigen. Nach sechs Sekunden hört man im Kopfhörer ganz leise jemanden atmen, der nicht du bist. Juna bricht sofort ab: „So! Das reicht. Wunderbar still warst du." Erster Riss.
- **A1.5 Lichtstudio (R07).** Lächeln halten, neutral schauen, Kopf nach links, nach rechts. Dann das **Schlafbild**: fünf Sekunden Augen zu. Während du nichts siehst, gehen nackte Füße einmal um dich herum. Juna: „Nicht gucken." Wenn du die Augen öffnest, steht der Hocker einen halben Meter näher. Niemand erwähnt es.
- **A1.6 Teepause (R08).** Der Kessel pfeift, man kann sich Tee eingießen, aus dem Fenster in den Innenhof sehen. Der Kalender an der Wand zeigt November 1987. Im Schrank liegt Diktatband 1. Der Hof hat keine Tür. Eine Tasse steht da, noch warm, mit Lippenabdruck: Nummer 0416 war gestern hier. Wer genau hinhört, hört die AUFNAHME-Lampe im Flur einmal klicken.
- **A1.7 Abgleichraum (R09).** Juna: „Letzte Station. Die schönste." Ein großer Spiegel, davor ein Stuhl. **Kipp-Moment**, siehe unten.

### Der Kipp-Moment (A1.7), Bild für Bild

1. Im Spiegel sitzt kein Spiegelbild, sondern ein Rohling mit deinem Live-Gesicht, grob gerastert. Juna erklärt fröhlich: „Das ist dein Andenken. Sag Hallo."
2. Es macht dich nach, mit einer halben Sekunde Verzögerung. Kopf neigen, Mund auf. Das ist lustig. Spieler probieren es von selbst aus.
3. „Und jetzt: Bitte lächeln." Du lächelst. Es lächelt.
4. Du hörst auf. **Es lächelt weiter.** Die Verzögerung wird länger. Es neigt den Kopf, obwohl du stillhältst.
5. Juna summt. Der Ton bricht ab. Zum ersten Mal spricht sie ohne Fröhlichkeit: „Hör mir zu. Mach die Augen zu. Jetzt. Bitte."
6. Alle Lampen fallen aus, `decay` springt. Im Spiegel ist nur noch das Lächeln zu sehen.
7. **Erste Blind-Phase (A2.1):** zwanzig Sekunden. Glas knackt. Nackte Schritte kommen aus dem Spiegel, gehen an dir vorbei. Etwas atmet direkt vor deinem Gesicht. Dann Stille. Dann Junas Summen, dann: „Jetzt."
8. Wer zu früh öffnet, sieht es eine Sekunde lang direkt vor sich stehen, mit dem eigenen Gesicht, und die erste Prozentzahl erscheint.

### Akt 2: Nachhall (`decay` 0.55 bis 0.7)

- **A2.1 Erste Blind-Phase** (siehe oben). Der Spiegel ist leer und gesprungen. Die Tür „Nur Personal" steht offen.
- **A2.2 Hinterhaus (R10).** Juna flüstert die Regeln, zwischen den Sätzen summt sie, als müsste sie sich festhalten. Die Monitore springen an: „ANDENKEN 0417: 12 % VOLLSTÄNDIG". Auf dem Boden Schuhe. Viele Schuhe, paarweise, ordentlich.
- **A2.3 Rohlingslager (R11).** Der Blinzel-Raum. Dutzende Rohlinge in Reihen, dazwischen der Weg. Juna erklärt Summen als Gegenmittel. In der Mitte des Raums geht ihr der Ton aus, weil der Nachhall ihr Band anhält. Den Rest schaffst du allein.
- **A2.4 Sonnengang (R04).** Erstes Lauschen. Die AUFNAHME-Lampen gehen der Reihe nach an, wie etwas, das den Flur entlang sucht. Der Nachhall spricht zum ersten Mal: freundliche Schnipsel von vierhundert Menschen. Er fragt: „Ist / da / jemand?"
- **A2.5 Stimmkabine 1 (R05).** Sicher. Juna sagt, was sie ist. Band löschen wird erklärt. Diktatband 2.
- **A2.6 Regie (R06).** Erstes Stimmschloss, während die Lampe in Wellen an- und ausgeht. Auf der großen Bandmaschine läuft eine Spule mit der Aufschrift 0417. Sie ist schon erstaunlich voll.
- **A2.7 Wartezimmer und Empfang (R03, R02).** Die Porträts haben keine Gesichter mehr. Im Rahmen 0417 hängt dein Schlafbild. Am Empfang ist die Glastür verschlossen, draußen ist es Nacht, obwohl es vor einer halben Stunde Mittag war. **Das Telefon klingelt.** Wer abnimmt, hört die eigene Stimme: „Guten Morgen, ich bin's." Pause. „Mach dir keine Sorgen." Pause. „Ich bin gleich bei dir." Aufgelegt. Hinter dir geht die Tür zum Sonnengang auf. Wer nicht abnimmt: Es klingelt weiter, jedes Mal lauter, und die AUFNAHME-Lampe geht an.

### Akt 3: Abgleich (`decay` 0.7 bis 0.9)

- **A3.1 Lockrufe.** Deine Stimme ruft aus verschiedenen Räumen „Komm her." Der richtige Weg ist der, aus dem das Summen kommt. Hinter den falschen Türen kommt jemand aus dem Dunkel auf die Tür zu: Wer sie rechtzeitig zudrückt oder wegläuft, ist davongekommen, wer stehen bleibt oder hineingeht, ist gefangen (`tuerzu.ts`).
- **A3.2 Schneideraum (R13).** Bandschleifen hängen wie Girlanden. Auf sechs Monitoren dein Gesicht in Teilen: linkes Auge, rechtes Auge, Mund, jeweils live. Lauschen, während der Nachhall dich verhört: „Bist / du / da?" „Bist du / allein?" „Wie / heißt / du?" Dann spielt er, wenn vorhanden, deinen Schrei. Dann dein Lachen. Diktatband 3.
- **A3.3 Die falsche Juna.** Eine Stimme, die wie Juna klingt, führt dich freundlich zu einem Stimmschloss und bittet: „Sag einfach deinen Namen, dann geht sie auf." Sie hat nicht gesummt. Gehorchst du: „Danke, [dein NAME-Clip]." Plus 15 %. Bleibst du zwanzig Sekunden still, summt die echte Juna hinter der gegenüberliegenden Wand, und dort geht eine Klappe auf. Danach, in Stimmkabine 2 (R12): „Ich sage deinen Namen nie. Namen gehören denen, die sie tragen."
- **A3.4 Lichtstudio (R07).** *Seit Fassung 8 ersetzt durch das Gruppenbild, Abschnitt 28.* Blind-Phase mit drei Entwarnungen. Erst Junas Stimme ohne Summen. Dann deine eigene: „Du kannst die Augen jetzt aufmachen." (Satz S4.) Dann dein Flüstern am Ohr: „Schlaf gut." Erst dann das echte Summen.
- **A3.5 Sonnengang (R04): Sieh nicht hin.** Am Ende des Flurs steht dein Andenken und will angesehen werden. Solange das Auge-Symbol über der Tür offen ist, musst du den Kopf real wegdrehen und trotzdem vorwärtsgehen. Rechts Teppich, links Fliesen, dazwischen das Geländer. Es spricht dabei freundlich auf dich ein.
- **A3.6 Lächel-Schleuse (R14).** Ein enger Durchgang, ein Schild, eine Kamera: „Bitte lächeln." Dreißig Sekunden. Licht aus. Ein Rohling direkt vor der Linse. Dein eigener Schrei. Ein Monitor zeigt dich und meldet „LÄCHELN NICHT ECHT", obwohl du lächelst, nur um dich zu verunsichern. Die letzten fünf Sekunden: „Augen zu. Weiterlächeln."
- **A3.7 Hinter der Schleuse.** Dein Andenken wartet. Es spricht zum ersten Mal eigene Sätze: „Warum läufst du vor mir weg? Ich bin doch du." Es geht rückwärts die Treppe hinunter, ohne den Blick von dir zu nehmen.

### Akt 4: Archiv und Ausgang (`decay` 0.9 bis 1.0)

- **A4.1 Treppenhaus (R15).** Juna zählt die Stufen mit, damit du weißt, dass sie noch da ist. Sie zählt zwölf. Es sind mehr.
- **A4.2 Archiv (R16).** Regale bis in den Nebel. Jedes Band flüstert seinen einen Satz, wenn man vorbeigeht: vierhundert Aufnahmetage. Morgenroth im Sessel. Diktatbänder 4 und 5. Die Karteikarte „Empfohlen von: 0417".
- **A4.3 Junas Zimmer (R17).** Eine Kulisse mit drei Wänden: Bett, Poster, Plattenspieler, ein Mikrofon. Hier ist Juna ganz da und erzählt den Rest. Speicherpunkt. Hier beginnt der Weg zu Ende C (siehe Abschnitt 14).
- **A4.4 Der Rückweg.** Durch das ganze Haus zurück zum Empfang, alle Regeln überlagert. Der Nachhall summt jetzt. Nur der letzte Ton verrät ihn.
- **A4.5 Die Tür (R02).** Draußen dämmert es. Dein Andenken steht neben dir. Die Tür prüft, wer von euch hinausdarf.

### Die Tür (A4.5) im Detail

Die Tür stellt Aufgaben. Das Andenken kann alles, was du dem Haus je gegeben hast, und es ist immer eine halbe Sekunde nach dir dran.

1. „Bitte lächeln." Beide lächeln. Unentschieden.
2. „Bitte sagen Sie Ihren Namen." Beide. Unentschieden.
3. „Bitte summen Sie." Beide. Unentschieden.
4. Die Tür: „Abgleich nicht eindeutig." Juna, summend, sehr leise: „Es kann nur, was du ihm gegeben hast. Gib der Tür etwas, das du hier noch niemandem gegeben hast."
5. Lösung: eine Grimasse, die das Spiel nie verlangt hat. Zwinkern, Backen aufblasen, Kussmund, Augenbrauen hoch. Eine Sekunde halten.
6. Unter 55 %: Das Andenken steht hilflos da. Tür auf. Ab 55 %: Es macht sie nach, du brauchst eine zweite, andere. Ab 88 %: Auch die macht es nach, du brauchst eine dritte, und es gibt nur vier. Wer dabei lacht, schreit oder spricht, gibt weiter.
7. Das Andenken redet die ganze Zeit. Nicht drohend. Verzweifelt.

## 14. Enden

### A „Morgen"
Die Tür öffnet sich. Du trittst hinaus, `decay` fällt auf 0, die Farben kommen zurück, Vögel. Hinter dir, hinter dem Glas, steht dein Andenken und hebt langsam die Hand. Es winkt nicht. Es legt sie an die Scheibe.
- **Fast nichts gegeben** (höchstens 5 Punkte über der Untergrenze, Abschnitt 21): Es lächelt nicht. Es summt die drei Töne, richtig. Abspann.
- **Ab 25 %:** Du gehst los, und in der Scheibe des Schaukastens am Vorplatz geht dein Spiegelbild einen halben Schritt später los als du. Abspann.

### B „Abgleich abgeschlossen"
Es tritt hinaus. Du siehst es von innen, durch das Glas, in die Sonne gehen, mit deinem Gang. Dein Bild friert ein und wird zu einem Röhrenmonitor im Archiv, daneben 417 andere. Unter deinem steht: „0417, vollständig." Die Tür-Stimme: „Vielen Dank für Ihre Spende." Draußen dreht es sich noch einmal um und sagt mit deiner Stimme Satz S1: „Guten Morgen, ich bin's."
Im Hauptmenü steht danach ein Rohling mehr.

### C „Auf Wiedersehen" (geheim)
Bedingungen: alle fünf Diktatbänder gehört, in Junas Zimmer unter 50 %.
1. Juna sagt, was ihr fehlt: das eine Wort, das nie aufgenommen wurde. „Ich habe vierhundertsechzehn Menschen hereingebeten und konnte mich von keinem verabschieden."
2. Du kannst es ihr geben, indem du es in ihr Mikrofon sprichst. Das kostet 10 %, freiwillig. Zum ersten Mal ist Geben eine gute Tat.
3. Sie sagt es. Mit deiner Stimme, weil sie keine andere dafür hat: „Auf Wiedersehen."
4. Dann singt sie das Morgenlied zum letzten Mal, eine Minute lang, und bittet dich, die Augen zu schließen und nichts zu sagen, bis es still ist, denn solange du siehst und sprichst, hält der Nachhall sie fest. Der Nachhall tut alles, damit du öffnest oder antwortest: deine Stimme, die bettelt, dein Schrei, dein Lachen, die Stimme der Tür („Ausgang frei"), sogar ein falscher Spielabsturz-Ton. Juna wird dabei immer leiser.
5. Hältst du durch: Stille. Wenn du die Augen öffnest, sitzen alle Rohlinge. Die AUFNAHME-Lampen sind aus. Morgenroth hat die Augen offen und weint. Er sagt ein Wort, sein erstes seit 1987: „Danke." Sein Andenken bleibt für immer bei 99 %.
6. Der Weg zum Ausgang ist frei und hell. Dein Andenken sitzt am Empfang, das Gesicht wieder leer, und macht nichts mehr nach. Die Tür steht einfach offen. Abspann, darunter das Morgenlied, zwei Töne. Den dritten summt niemand. Wer ihn selbst summt, bekommt eine letzte Texttafel: „Bis gleich."

Wer in Schritt 4 scheitert: Juna ist fort, aber der Nachhall hat ihr Lied. Ab jetzt summt er fehlerfrei. Der Rückweg ist der härteste im Spiel.

### D „Bleiben"
Neben Morgenroth steht ein zweiter, leerer Sessel mit Kopfhörern. Wer sich setzt, die Augen schließt und sechzig Sekunden lang nichts sagt, bleibt. Die Prozentzahl hört auf zu steigen. Das Bild wird nicht schwarz, sondern friedlich dunkel. Texttafel: „Du hast aufgehört, etwas zu geben. Es wartet. Es hat Zeit." Man kann jederzeit wieder aufstehen, solange man will. Das Ende tritt erst ein, wenn man fünf Minuten sitzen bleibt. Streamer werden es als Mutprobe spielen.

### Finale (alle Enden)
Kein Ende hört einfach auf (Tims Wunsch, 22.12.2026). Reihenfolge: Kamerafahrt mit eigener Musik, Texttafeln, „Die Wand“, Abspann mit Leuchtschrift, Album, Protokoll, Nachspiel, Hauptmenü. Technik: `docs/enden.md`, `docs/tv.md`, `src/story/extras/finale.ts`.
- **Die Wand:** Ein Monitor zeigt den Durchlauf des Spielers, dann fährt die Kamera zurück, bis alle 417 zu sehen sind. A: Einer nach dem anderen geht aus, bis nur 0417 bleibt, daneben geht 0418 an. B: Alle 417 bekommen das Gesicht und die Stimme des Spielers. C: Alle Bilder werden zu Morgenlicht. D: Die Wand ist nur eine von vielen.
- **Nachspiel:** A: Auf 0418 rauscht es, Juna fragt „Und für wen ist es?“, geantwortet wird mit dem Namen des Spielers. A mit Einladung: nur Licht und das ganze Lied. B: Der Nachhall setzt „Guten Morgen, ich bin's“ aus Silben zusammen. C: „Bis gleich.“ D: „Bitte lächeln.“, und die Zahl steigt um eins.

### Beenden mitten im Spiel
Wer nach dem Kipp-Moment das Spiel verlässt, wird nicht aufgehalten. Die Pause-Seite sagt nur: „Du kannst gehen. Es bleibt hier. Es hat schon 41 %." Beim nächsten Start begrüßt das Menü mit: „Schön, dass du wieder da bist."

## 15. Für Clips, Streams und Mundpropaganda

### Warum dieses Spiel geteilt wird
- **Der Streamer ist selbst im Bild und im Ton.** Jede Mechanik erzeugt ein sichtbares Verhalten vor der Kamera: aufgerissene Augen, zugekniffene Augen, Zwangslächeln, weggedrehter Kopf, Grimassen, panisches Schweigen. Das Spiel ist halb Bildschirm, halb Gesicht.
- **Schweigen als Regel bricht das Streamen.** Wer kommentiert, füttert es. Zuschauer schreiben „RED NICHT" in den Chat. Der Streamer muss sich entscheiden, ob er unterhält oder überlebt.
- **Das Spiel wird persönlich.** Jede Aufnahme ist anders, weil es die eigene Stimme, das eigene Gesicht, der eigene Schrei ist. Niemand hat denselben Clip.
- **Der Anfang ist wirklich nett.** Titel und Vorschaubild verraten wenig. „Ich dachte, das wird ein Wohlfühlspiel" ist das Format.

### Weitere Clip-Momente
8. **„Wer von euch ist 0417?"** Kommt ein zweites Gesicht ins Bild (Mitbewohner, Katze zählt nicht), reagiert das Spiel darauf.
9. **„Bei dir ist es dunkel."** Das Spiel kommentiert die echte Raumhelligkeit, wenn jemand bei Licht aus spielt. Und wenn jemand Licht anmacht: „Besser. Jetzt sehe ich dich."
10. **Der Hocker.** Zuschauer bemerken vor dem Streamer, dass er sich bewegt hat.
11. **Der Fisch.** Er gewinnt jedes Blinzelduell. In Akt 3 schwimmt er nicht mehr, aber er sieht dich immer noch an.
12. **Das dritte Kästchen.** Irgendwann liest es jemand im Stream vor, zu spät.
13. **Der falsche Absturz.** In Ende C tut das Spiel, als wäre es abgestürzt. Wer die Augen öffnet, um nachzusehen, hat verloren.
14. **Die Tasse von 0416.** Fürs Theoretisieren: Wer war gestern hier?
15. **Der fünfte Ton.** Wer am Ende von C selbst summt, bekommt „Bis gleich". Das findet jemand heraus, und dann wollen es alle sehen.

### Streamer-Modus (Schalter in den Einstellungen)
- **Name verbergen:** Der gesprochene Name wird nie abgespielt und nie als Text gezeigt, stattdessen „Nummer 417".
- **Publikumszeilen:** Der Nachhall und das Andenken sprechen gelegentlich die Zuschauer an („Wie viele seid ihr? Ihr dürft auch etwas geben.").
- **Protokollkarte:** Nach jedem Scheitern und am Ende eine hübsche, teilbare Karte: Prozentzahl, Zahl der Schreie, längste Zeit ohne Blinzeln, „Dem Haus gegeben: 3 Blicke, 2 Antworten, 1 Lachen". Wird nur auf Knopfdruck als Bild gespeichert.
- **Später möglich (nicht für die erste Version):** Der Chat als Chor. Nachrichten aus dem Chat erscheinen als Aufschrift auf Bändern im Archiv, und der Chat darf abstimmen, welchen deiner Sätze der Nachhall als Nächstes abspielt.

### Erfolge (Namen stehen im Skript)
Kleine, teilbare Auszeichnungen wie „Kein Wimpernschlag" (Rohlingslager ohne Blinzler), „Fast nichts gegeben“ (Ende A ohne Nachspiel), „Stumm wie ein Fisch" (Akt 2 ohne ein Geräusch bei AUFNAHME), „Bis gleich".

## 16. Zustimmung und Schutz der Spieler

- Kamera und Mikro werden nur nach klarer Zustimmung in A0.1 verwendet. Diese Seite ist nicht Teil der Fiktion und lügt nicht.
- Bild und Ton verlassen das Gerät nie. Bilder liegen nur im Arbeitsspeicher und sind nach dem Schließen weg. Aufnahmen der Stimme bleiben beim Spielstand auf dem Gerät und lassen sich jederzeit löschen.
- Keine Spracherkennung über das Netz.
- Der Trockenlauf mit Tastatur ist vollwertig spielbar, wird aber ehrlich als Ersatz benannt.
- Inhaltshinweis vor dem Start. Einstellung „Sanfte Schocks" (keine plötzlichen Lautstärkespitzen, kein Abspielen eigener Schreie).
- Das Spiel hält niemanden vom Beenden ab und macht nichts außerhalb des eigenen Fensters.

## 17. Was dieses Konzept vom ursprünglichen Brief übernimmt und was es ändert

| Brief „DIE SCHICHT" | SPRICH MIR NACH |
|---|---|
| normaler, fummeliger Wartungsjob als Einstieg | fröhlicher Aufnahmetag, der zugleich Tutorial ist |
| getarnte Kalibrierung | offene Kalibrierung, die man gern mitmacht und die später gegen einen verwendet wird |
| Blind-Phasen, Stille, Fake-Entwarnungen | bleiben, bekommen einen Grund (es sieht und hört durch dich) und eine faire Regel (das Summen) |
| Kamera-Gesten an Knoten | Lächeln, Blinzeln, Wegsehen, Grimassen: Gesicht statt Hände, robuster und besser fürs Bild |
| Reset-Zellen | Vollständigkeit: eine Zahl, die erzählt, was passiert |
| Sensorausfall, Notfall-Lockdown | Abdecken und Stummschalten füttern es, mit eigenen Sätzen |
| Fail-Replay-Karte, Streamer-Modus | Abgleichsprotokoll, Streamer-Modus |
| Severance-Weiß | Bilderbuch-Studio von 1979, das verfällt |

## 18. Phasen für den Director (Vorschlag an Kern und Horror)

Passend zu `docs/architecture.md`. Die Namen sind ein Vorschlag, die Reihenfolge und die Speicherpunkte sind gesetzt. Skript-Abschnitt in Klammern.

| Phase | Raum (Spawn) | Speicherpunkt | Inhalt | Weiter, wenn |
|---|---|---|---|---|
| `act1.start` | R01 `forecourt` | ja | Ankunft (A1.1) | Gesicht erkannt, Tür durchschritten |
| `act1.reception` | R02 `reception` | | Name, Lächelfoto (A1.2) | Schild genommen |
| `act1.waiting` | R03 `waiting` | | Fisch, Porträts (A1.3) | Durchsage nach zwei Runden oder 90 s |
| `act1.booth` | R05 `booth1` | ja | Sätze, Flüstern, Summen, Raumton, dann der Ruf im Gang (A1.4) | Lichtstudio betreten |
| `act1.light` | R07 `light` | | Lächeln, Kopf, Schlafbild (A1.5) | Schlafbild fertig |
| `act1.tea` | R08 `kitchen` | ja | Teepause, Band 1, Witz, Beifall im Gang (A1.6) | Tee getrunken oder 120 s |
| `act1.mirror` | R09 `mirror` | | Kipp-Moment (A1.7) | Zeile `A1_ABG_10` |
| `act2.blind1` | R09 `mirror` | ja | erste Blind-Phase (A2.1) | Phase vorbei |
| `act2.backhouse` | R10 `backhouse` | | Regeln (A2.2) | Tür zum Lager |
| `act2.blanks` | R11 `blanks` | ja | Blinzel-Raum (A2.3) | Ausgang erreicht |
| `act2.listen1` | R04 `hall` | | erstes Lauschen (A2.4) | Lampen aus |
| `act2.booth1` | R05 `booth1` | ja, sicher | Juna, Band löschen, Band 2 (A2.5) | Tür zur Regie |
| `act2.control` | R06 `control` | | Stimmschloss (A2.6) | Schloss offen |
| `act2.phone` | R02 `reception` | | Porträts, Telefon (A2.7) | aufgelegt |
| `act3.lures` | R04 `hall` | ja | Lockrufe (A3.1) | richtige Tür |
| `act3.cutting` | R13 `cutting` | | Verhör, Band 3 (A3.2) | Lampe aus |
| `act3.fakejuna` | R10 `backhouse` | | falsche Juna (A3.3) | Schloss oder Klappe |
| `act3.booth2` | R12 `booth2` | ja, sicher | Aufklärung, Band löschen (A3.3) | Tür |
| `act3.light` | R07 `light` | | Gruppenbild (Abschnitt 28, vorher drei Entwarnungen A3.4) | Phase vorbei |
| `act3.dontlook` | R04 `hall` | ja | Sieh nicht hin (A3.5) | Gangende |
| `act3.smilegate` | R14 `gate` | | Lächel-Schleuse (Abschnitt 30, A3.6) | Tür offen |
| `act3.meet` | R14 `gate_out` | | das Andenken spricht (A3.7) | Zeile `A3_HIN_05` |
| `act4.stairs` | R15 `stairs` | ja | Treppe (A4.1) | unten |
| `act4.archive` | R16 `archive` | | Morgenroth, Band 4, Kartei, Sessel (A4.2) | Junas Zimmer betreten |
| `act4.room` | R17 `juna` | ja, sicher | Junas Geschichte, Band 5, Angebot C (A4.3) | Zimmer verlassen oder Wort gesprochen |
| `act4.song` | R17 `juna` | | das letzte Lied, nur Weg C | 70 s vorbei |
| `act4.return` | R16 `archive` | ja | Rückweg, alles überlagert (A4.4) | Empfang erreicht |
| `act4.door` | R02 `reception` | ja | die Tür (A4.5) | Urteil |
| `ending.a` / `ending.b` / `ending.c` / `ending.d` | | | Enden (Abschnitt 14) | Abspann |

`ending.b` kann aus jeder Phase ab `act2.blind1` erreicht werden (100 %). `ending.d` nur aus `act4.archive` und `act4.return`.

Flags, die die Story braucht:

| Flag | Typ | Bedeutung |
|---|---|---|
| `completeness` | Zahl 0 bis 100 | die Prozentzahl. Wer sie führt (Horror oder Kern), ist offen, die Story liest sie nur |
| `completeness_at_act2`, `_act3`, `_act4` | Zahl | Wert beim ersten Betreten des Akts, für den Neustart nach Ende B |
| `tapes_heard` | Zahl 0 bis 5 | Diktatbänder. 5 ist Bedingung für Ende C |
| `screams` | Zahl | archivierte Schreie |
| `laugh_recorded` | ja/nein | Lachen in A1.6 erkannt |
| `obeyed_fake_juna` | ja/nein | A3.3 |
| `phone_answered` | ja/nein | A2.7 |
| `farewell_given` | ja/nein | Wort für Juna gesprochen |
| `song_result` | `none`, `passed`, `failed` | Ausgang des letzten Lieds |
| `grimaces_used` | Zahl 0 bis 4 | an der Tür |
| `endings_seen` | Liste | für Menütexte und Erfolge |

## 19. Fassung 2: klarer und länger

Anlass: Tim hat die erste Fassung in etwa 30 Minuten durchgespielt, die Geschichte nicht ganz verstanden und sich mehr Spielzeit gewünscht. Am stärksten fand er den ersten Ausfall und die Augen-zu-Momente. Fassung 2 baut genau darauf. Ziel sind 60 bis 90 Minuten. Alle Texte stehen in `story-skript.md`, die neuen IDs für Stimmen und Englisch in `story-v2-ids.md`.

### Roter Faden

Die Geschichte wird jetzt dreimal gesagt, jedes Mal einfacher:

1. **Begrüßungsfilm** im Wartezimmer (Pflicht, eine halbe Minute): was ein Andenken ist, was „geben“ heißt, was die Prozentzahl zeigt, was der Abgleich ist. Im dritten Akt läuft derselbe Film noch einmal, mit der Stimme und dem Foto des Spielers.
2. **Mappe 0417** (Taste M): Das Spiel schreibt nach jedem wichtigen Moment einen einzigen klaren Satz hinein („Die Prozentzahl zeigt, wie fertig meine Kopie ist.“). Wer den Faden verliert, liest dort in einer Minute alles nach.
3. **Margit Sander, Nummer 0416**: die Besucherin vom Vortag. Sie hat sechs Sprachnotizen auf ihrem eigenen Diktiergerät im Haus versteckt. Sie erklärt die Regeln aus Sicht eines Gastes, einen Schritt bevor der Spieler sie braucht. Ihre Tasse steht in der Teeküche, ihre Akte hängt in der Regie, sie selbst steht als Rohling im Haus. Ihre letzte Notiz ist nicht mehr von ihr.

Dazu kommen Fundstücke zum Ansehen (Einladung, Zeitschrift, Kinderfunk-Foto, Zeitungsausschnitt, Hausordnung, Akte 0416, Kontaktbogen, Schnittplan, Junas Tagebuch). Juna sagt zu jedem einen Satz, tagsüber einen anderen als nachts.

### Neue Abschnitte

| Abschnitt | Wo | Was passiert | Baut auf |
|---|---|---|---|
| Begrüßungsfilm (in `act1.waiting`) | Wartezimmer | Fernseher erklärt das Andenken | Klarheit |
| `act2.kitchen` Teeküche bei Nacht | Teeküche | Margits erste Notiz, das Band bleibt stehen, das Licht fällt aus, der Stuhl ist leer, sie steht hinter dir. Rückwärts zur Tür, ohne zu blinzeln und ohne wegzusehen | erster Ausfall |
| Zwischenabgleich (in `act2.phone`) | Empfang, Tür | Die Tür vergleicht Gast und Kopie. Wer mitmacht, gibt. Juna erklärt die Zahl | Klarheit |
| `act3.tv` Sendeschluss | Wartezimmer | Der Film läuft wieder, das Andenken spricht die Sätze des Spielers. Licht aus, jemand sitzt neben dir | Wiedereinspielen der Stimme |
| `act3.blindwalk` Eins, zwei, drei | Sonnengang, Schneideraum | Seit Fassung 10 ein Versteckspiel mit der eigenen Stimme, siehe Abschnitt 30 | Wiedereinspielen der Stimme |
| `act3.blackout` Stromausfall | Sonnengang, Lager | Juna bricht mitten im Satz ab. Stille. Das Andenken hilft: vier Sicherungen im Lager, im Dunkeln, zwischen den Rohlingen | erster Ausfall |
| Die Regale (in `act4.archive`) | Archiv | Seit Fassung 8 ersetzt: fahrende Regale, siehe Abschnitt 28 | |

### Reihenfolge

`act2.control` → **`act2.kitchen`** → `act2.phone` (mit Zwischenabgleich) → **`act3.tv`** → `act3.lures` … `act3.booth2` → **`act3.blindwalk`** → `act3.light` → **`act3.blackout`** → `act3.dontlook` … `act4.archive` (mit Regalen) → `act4.room`.

### Änderungen an Bestehendem

- Ende C ist jetzt auch erreichbar, wer Band 5 gehört und Junas Tagebuch gelesen hat (vorher nur mit allen fünf Bändern).
- Ende A sagt am Schluss in einem Satz, was passiert ist (`EA_07`).
- Juna wiederholt in der ersten sicheren Kabine die drei Regeln in einfachen Worten (`A2_KAB_R1`).
- Zeile `A1_EMP_02`: 417 ist keine Primzahl. Juna sagt jetzt: „Die hatte bei uns noch niemand.“
- Das Morgenlied hat seit der Testversion drei Töne. Die neuen Texte sagen „drei Töne“.

## 20. Fassung 3: rund zwei Stunden

Anlass: Tim möchte etwa zwei Stunden Spielzeit und überrascht werden. Fassung 3 fügt neun Abschnitte ein. Jeder hat eine eigene Regel und eine eigene Wendung; keiner wiederholt eine alte Aufgabe nur länger. Räume dazu: Geräuschkammer, Maske, Sendesaal, Kellertreppe, Heizungskeller, Schlafsaal, Innenhof.

### Zwei neue Fäden

1. **Margit bekommt sich zurück.** Ihr Gesicht (Gipsmaske, `act3.mask`) und ihr Name (Schild am Bett 0416, `act3.dorm`) liegen im Haus. Wer beides zur Tür bringt und ihren Namen laut sagt, gibt zum ersten Mal in diesem Haus etwas zurück (`act4.margit`). Margit war Lehrerin und bringt die Andenken an der Tür zum Sitzen: Der Gips springt, sie dreht sich zur Klasse, hebt den Finger, und einer nach dem anderen geht in die Knie. Danach hat sie Aufsicht, bis die Tür offen ist. In Ende A steht sie schon an der Tür (Aussehen: `docs/figuren.md`).
2. **Bin ich der Mensch?** Die eigene Kopie fragt im Schlafsaal, ob der Spieler noch weiß, wie er hergekommen ist. Der falsche Morgen in Akt 4 beantwortet es: Ein Andenken findet die Fehler nicht, für ein Andenken stimmt alles, was auf Band ist. Der Spieler hat sie gefunden.

### Neue Abschnitte

| Abschnitt | Wo | Was passiert | Wendung |
|---|---|---|---|
| `act2.foley` | Geräuschkammer | Fünf Geräusche nachmachen (Schilder an den Geräten zeigen grün oder rot, Richtiges bleibt außer auf „Vollabgleich“ auf Band), dann einem Film die Stimme geben (Abschnitt 30) | Auf dem Band sind sechs Geräusche statt fünf |
| `act3.calls` | Empfang | Das Telefon klingelt. Nach jedem Anruf „Wie bitte?“ fragen: andere Worte heißt Mensch, Wort für Wort gleich heißt Band. Nicken hält die Leitung, Kopfschütteln legt auf | Der letzte Anrufer antwortet mit dem „Wie bitte?“ des Spielers. Wer Helga und das Taxi durchlässt, trifft sie in Ende A wieder |
| `act3.mask` | Maske | Sechs Gipsmasken, fünf behaupten Margit zu sein. Buch und Sprachnotizen verraten die echte. Danach vier Witze lang ernst bleiben | Diesmal ist Lächeln der Fehler |
| `act3.show` | Sendesaal | „Sprich mir nach“ live: gehorchen nur, wenn Juna vorher summt. 11 Runden, dazwischen eine Publikumsrunde | Bei Fehlern steht jemand im Publikum auf; wer spricht, hört sich im Chor |
| `act3.boiler` | Heizungskeller | Drei Ventile, nur im Dröhnen des Kessels drehen. Dann auf dem Tisch neben dem Ofen eine von drei eigenen Aufnahmen aussuchen, sie wird verbrannt | Die verbrannte Aufnahme fehlt der Kopie später an der Tür |
| `act3.dorm` | Schlafsaal | Aufwachende Andenken mit geflüstertem „Schlaf gut“ hinlegen, dann Fragen der eigenen Kopie mit Nicken oder Kopfschütteln beantworten | Ausgang durch eine Tür, die es am Morgen nicht gab |
| `act4.erase` | Lichtstudio | Die Kopie geht nur, solange die Webcam den Spieler sieht. Hand vor die Kamera: Sie steht, aber es ist dunkel, und sie hört. Drei Bänder löschen, nur im Dunkeln. Nach jedem Griff und jedem Band weicht sie in die fernste Ecke zurück und wartet kurz, wird aber mit jedem Band eiliger | Was sonst Schummeln ist, ist hier die Lösung. Danach steht sie vor dem Spieler und findet kein Wort mehr |
| `act4.morning` | Sonnengang, hell | Falsches Ende, dann derselbe Gang immer wieder. Stimmt alles, weitergehen; stimmt etwas nicht, umkehren. Juna kündigt sieben richtige Durchgänge an, der Morgen reißt überraschend schon nach dem vierten | Das Spiel scheint gut ausgegangen zu sein |
| `act4.margit` | Empfang | Maske und Schild zurückgeben, Margits Namen sagen | Zum ersten Mal hilft jemand |

### Reihenfolge

`act2.control` → `act2.kitchen` → **`act2.foley`** → `act2.phone` → **`act3.calls`** → `act3.tv` → `act3.lures` → `act3.cutting` → **`act3.mask`** → `act3.fakejuna` → `act3.booth2` → **`act3.show`** → `act3.blindwalk` → `act3.light` → `act3.blackout` → **`act3.boiler`** → **`act3.dorm`** → `act3.dontlook` → `act3.smilegate` → `act3.meet` → Akt 4 bis `act4.return` → **`act4.erase`** → `act4.corridor` (früher zweite Hälfte von `act4.return`) → **`act4.morning`** → **`act4.margit`** → `act4.door`.

### Folgen

- Flag `burned` (`NAME`, `LACHEN`, `FOTO_SCHLAF`): Die Kopie an der Tür kann ihren Namen nicht sagen, nicht lachen oder nicht schlafen.
- Flag `dorm_q5` (`nod`, `shake`, `none`): Die Kopie erinnert den Spieler an der Tür an die Antwort, ob sie gehen darf.
- Flags `helga`, `taxi`: Wer den Menschen am Telefon geglaubt hat, wird in Ende A abgeholt; Helga erkennt Margit nur, wenn sie befreit wurde.
- Flag `margit_free`: Ende A und Ende D erwähnen Margit.
- Nach Ende B beginnt der neue Versuch bei `act3.show` oder `act4.morning`, je nachdem, wie voll die Kopie dort war.

## 21. Fassung 4: für wen, dein Platz, kein leichter Ausgang

**Für wen (roter Faden).** In Akt 1 fragt Juna, für wen das Andenken ist. Der Spieler nennt einen Menschen, der ihm wichtig ist (Clip `FUER`). In Akt 3 kommt der Name aus dem Fernseher und aus dem Schneideraum zurück. In Akt 4 liegt die Karteikarte 0418 im Archiv: Genau dieser Mensch ist der nächste Gast, eingeladen mit der Stimme des Spielers. Wer nichts sagt, bekommt eigene Sätze („Freie Felder füllen sich hier meistens von allein“).

**Morgenroths Kopfhörer.** Er hört keine alten Sendungen, sondern Junas Bänder von 0414 bis 0417. Jedem Gast hat sie Wort für Wort dieselben Sätze gesagt, auch „Das hat sich vor dir keiner getraut“. Nur das Summen war jedes Mal neu. Juna bleibt auf der Seite des Spielers, aber er weiß jetzt, was sie ist.

**Der Vater, neu inszeniert (22.12., Tim: „sehr unspektakulär“).** Er ist vom eigenen Tonband eingesponnen, eine einzige Lampe brennt über ihm. Ohne Kopfhörer tastet seine Hand danach, und er spricht Junas Sätze stumm mit, weiter noch, als das Band schon steht. Summt Juna, hebt er den Kopf und weint. Seine Anzeige steigt von 99 auf 99,9 %, dann presst er den Mund zu. In Ende C steht dort 100 %. Kein neuer Sprechtext.

**Margit und der Vater spielen ihre Sätze (23.12.).** Jeder Satz hat Blick, Hände und Miene (`figuren.md`, „Schauspiel“). *Teeküche:* Margit tastet mit beiden Händen nach ihrem Gesicht, mit jedem Schritt greift sie mehr nach dem des Spielers. Entkommt er, bleibt sie in der Tür stehen, während Juna von ihr erzählt. *Ausgangstür:* Über ihr geht eine Lampe an, die Kamera geht nah heran. Sie fühlt erst ihr Gesicht, sieht ihre Hände an, weint, erkennt den Spieler, gesteht, und ist dann wieder Lehrerin. *Archiv:* Drei Bänder, dreimal derselbe Satz, jedes Mal näher am stummen Mund. Beim Summen fasst er sich ans Ohr, streckt die Hand aus, und bei 99,9 % öffnen sich die Lider einen Spalt.

**Der Brief.** Am Ausgang liegt die Einladung 0418 im Drucker. Juna sagt es im Archiv und kann später nicht mehr erinnern. Das Ziel sagt nur „Geh hinaus“. Mitgenommen: Die Kette reißt (Erfolg `ERF_23`). Vergessen: Ende A endet mit dem Brief im Schlitz des anderen und den Clips `FUER` und `S6`. Auch Ende B klingelt bei diesem Menschen.

**Dein Platz (`act4.place`, Kulisse 0417).** Das Haus hat den Ort nachgebaut, an dem der Spieler gerade sitzt, mit echter Uhrzeit und „anwesend seit … Minuten“. Auf dem Stuhl sitzt jemand und bewegt den Kopf wie er. Auf dem Monitor kommt von hinten etwas näher. Regel: nicht umdrehen, auch nicht auf dem echten Stuhl. Umgedreht: Es steht da, +8 %. Nicht umgedreht: Dann dreht die Figur ihren Kopf um.

**Die Mappe lügt.** In Akt 3 schreibt das Haus drei falsche Regeln in die Mappe. In Stimmkabine 2 streicht der Spieler drei Sätze. Falsch gestrichen: Die eigene Notiz ist weg, +4 % je Notiz, die Lügen bleiben stehen. In Akt 4 kommt noch eine dazu („Die Einladung im Drucker ist nicht wichtig“), ohne Warnung.

**Das blasse Andenken** läuft ab Stimmkabine 2 zwischen den Szenen herum. Es kommt näher, solange man es ansieht. Wegsehen und bis vier zählen hilft (`docs/dread.md`).

**Schwierigkeit.** Die Vollständigkeit hat eine Untergrenze, die mit dem Weg steigt: 10 % (Beginn Akt 2), 18 % (Akt 3), 30 % (Akt 4), 40 % (Tür), bei „Besuch“ die Hälfte, bei „Vollabgleich“ das 1,2-Fache. Löschen geht nie darunter. Gehör, Blick, Lächeln und Lidschlag werden von Akt zu Akt strenger (`src/horror/tuning.ts`), die Zeit an der Tür sinkt auf 45 s. „Besuch“ bleibt durchgehend mild.

## 22. Fassung 5: Lichtbildvortrag, Nachabgleich, Hallraum

Drei Abschnitte, die Lücken schließen: Wer war Juna, bevor sie eine Regel im Radio wurde? Was wurde aus dem Spiegelbild nach Akt 1? Woraus ist der Nachhall gemacht?

**`act3.slides`, Lichtbildvortrag (Sendesaal, vor der Sendung).** Morgenroths Diaprojektor schaltet weiter, sobald jemand blinzelt. Familiendias von 1966 bis 1979. Auf zwei Bildern steht der Nachhall: Auf einem Foto kann er sich nicht verstecken. Nicht blinzeln, sonst ist das Bild leer und er sitzt im Saal. Mit jedem Lidschlag füllt sich das Publikum, das danach in `act3.show` sitzt. Zwei Bilder kann es nicht geben (Weihnachten 1979, Juna mit vierzig): Das Haus malt sich aus, was ihm fehlt. Das letzte Bild zeigt den Spieler von hinten, neben ihm sitzt jemand. Hier fällt zum ersten Mal „Bis gleich“ statt „Auf Wiedersehen“.

**`act3.reverse`, Nachabgleich (Abgleichraum, vor der Schleuse).** Der Spiegel aus Akt 1, andersherum: Das Spiegelbild macht vor, der Spieler macht nach. Juna erklärt, was daran falsch ist. Stillhalten, selbst führen, dann Augen zu, denn das muss es dann auch. Es steht trotzdem auf. Danach bleibt der Spiegel leer.

**`act4.echo`, Hallraum (hinter dem Archiv, nach dem Spielerplatz).** Kein Licht außer der eigenen Stimme: Flüstern macht für ein paar Schritte hell, Lautes zeigt alles und lockt etwas an, langes Dunkel auch. Drei Filzvorhänge schlucken den Hall. Übrig bleibt Junas letzter Satz am Telefon, „Bis gleich, Papa.“, seit 1979 in der Schleife. Daraus ist der Nachhall entstanden. Der Spieler darf abschalten (8 % weniger, Juna verliert den Satz) oder gehen und es laufen lassen. Beides ist richtig, Ende A erinnert daran (`EA_14`, `EA_15`).

**Reihenfolge:** `act3.booth2` → **`act3.slides`** → `act3.show`, `act3.dontlook` → **`act3.reverse`** → `act3.smilegate`, `act4.place` → **`act4.echo`** → `act4.return`.

## 23. Fassung 5, zweiter Teil: Was nur auf dem Foto zu sehen ist

**`act2.darkroom` (Foyer, Dunkelkammer), zwischen `act2.foley` und `act2.phone`.** Margit hat eine Sofortbildkamera im Foyer gelassen. Das erste Bild zeigt eine Schrift, die im Raum nicht zu sehen ist. Ihr Zettel beschreibt vier Orte, dort steht je eine Zahl fürs Schloss der Dunkelkammer. Auf jedem Bild steht eine Gestalt, und auf jedem steht sie näher. Die Zahlen sind in jedem Durchlauf andere.

**Die Wahl.** Auf der Leine hängen drei Bilder: Juna, Margit und der Spieler. Das Bad reicht für eines. Die Schale wird gewiegt, indem man den Kopf langsam neigt (oder mit A und D). Die anderen zwei werden schwarz. Danach löst die Kamera von selbst aus, und auf dem Bild steht jemand hinter dem Spieler.

- Flag `fixed`: `juna` (im letzten Lied wird ein Ausrutscher verziehen, Zeile in Ende A), `margit` (sie erkennt sich in `act4.margit`, 12 % statt 8 % weniger), `du` (sofort 8 % weniger).
- Die Kamera bleibt beim Spieler. Ab Akt 3 stehen in sechs Räumen Schatten, die nur sie sieht (Flag `shadows`, Erfolg `ERF_24`).

Reihenfolge: … → `act2.foley` → **`act2.darkroom`** → `act2.phone` → …

## 24. Fassung 5, dritter Teil: Köder und Zeugenprobe

**`act3.decoy` (Sonnengang, Regie, Stimmkabine 1), zwischen `act3.light` und `act3.blackout`.** Im Gang geht der Lauscher auf und ab. Er sieht nichts, hört aber Schritte, Türen, den Blitz der Kamera und die Stimme des Spielers. In der Regie liegt ein Diktiergerät: Der Spieler spricht einen Satz darauf (je lauter, desto weiter trägt das Band), legt es in Stimmkabine 1 ab, wartet und schließt beide Türen von außen. Danach ist der Satz noch einmal zu hören, obwohl das Band steht. Wer nie berührt wird, verliert vier Prozent Vollständigkeit, jede Berührung gibt dem Haus fünf dazu. Kommt der Lauscher dem Spieler nah, beugt er sich vor und horcht gut drei Sekunden: Wer still steht oder schleicht, an dem geht er vorbei, jeder Laut ist eine Berührung.

**`act4.memory` (Archiv), zwischen `act4.stairs` und `act4.archive`.** Der Monitor bei der Kartei liest sechs Sätze vor, drei wahr, drei falsch: über das Haus und über den eigenen Durchlauf (verbranntes Wort, fixiertes Bild, Zahl am Schloss). Stimmt der Satz, spricht der Spieler, sonst schweigt er. Jeder Fehler gibt dem Haus drei Prozent, ohne Fehler gehen fünf ab. Der siebte Satz hat keine richtige Antwort: Darauf antwortet das Haus mit der Stimme des Spielers.

Reihenfolge: … → `act3.light` → **`act3.decoy`** → `act3.blackout` → … → `act4.stairs` → **`act4.memory`** → `act4.archive` → …

## 25. Fassung 6: Uhr, Versteck, Flucht

Anlass: Tim, 22.12.: „dass es nicht so langweilig wird und dass es halt eben auch so Spannung gibt“. Gemessen mit dem Testspieler: lange Strecken, in denen nur geredet wird, „Augen zu“ sechsmal, kein Rennen, kein Verstecken, kein Zeitdruck.

**Der siebte Satz (`act1.booth`).** Nach dem sechsten Satz flüstert jemand im Kopfhörer: Sag ihnen nicht den siebten. Juna nennt es ein altes Band. Wer schweigt, behält den Satz (Flag `no_seventh`): Im Sendeschluss bleibt der Film an der Stelle hängen (6 % weniger), und überall sonst muss das Haus den dritten Satz nehmen. In `act2.kitchen` gibt Juna zu, dass es Margit war und dass sie gelogen hat.

**Die Uhr (`uhr.ts`).** Seit dem Sendeschluss steht fest: Das Andenken wird um sechs Uhr zugestellt. Jeder Abschnitt hat eine Uhrzeit, 00:48 bis 05:13. Jede Berührung kostet sechs Minuten, höchstens 42, dann stellt das Haus die Uhr vor. Zu spät kommt niemand, aber wer Zeit verloren hat, startet die letzte Flucht mit weniger Vorsprung. Die Wanduhren zeigen dieselbe Zeit, nur im falschen Morgen ist es sechs. Das Haus sagt den Wagen an vier Stellen an.

**Das Versteck (`act3.boiler`, `versteck.ts`).** Statt der Blind-Phase nach dem Verbrennen: in den Spind, Tür zu, durch die Schlitze zusehen. Reden verrät immer. Steht es vor der Tür, müssen die Augen zu sein. Es kommt zweimal, beim zweiten Mal ohne Schritte. Gefunden: 12 %, danach gleich wieder am Spind. Wer den ersten Besuch überstanden hat, beginnt beim zweiten.

**Die Flucht (`flucht.ts`).** Zwei Verfolgungen mit zwei Regeln.
- **Publikum** (Ende von `act3.show`: Foyer, Empfang, Sonnengang): Es läuft der Spur des Spielers nach und ist schneller als ein Gehender. Ruft der Spieler etwas, bleiben alle stehen und müssen es nachsprechen, mit seiner Stimme. Beim ersten Mal drei Sekunden, danach immer kürzer.
- **Aufnahme** (`act4.corridor`: Schneideraum, Maske, Sendesaal, Foyer, Empfang): Die Kopie ist immer dort, wo der Spieler vor ein paar Sekunden war. Sie holt auf, wenn er geht, steht oder sich umsieht, geschlossene Türen halten sie auf. Die Tür vom Saal ins Foyer klemmt: dreimal stoßen, während sie kommt. Endet im falschen Morgen.

Eine Berührung kostet 5 % (ab der fünften 1 %). Nach vier, drei oder zwei Berührungen (Leicht, Normal, Schwer) spult das Band an den Anfang der Flucht zurück, ohne Menü und mit etwas langsamerem Verfolger.

**Gestrichen oder gekürzt:** VU-Meter am Empfang, Lob und zweite Vorführung in der Kabine, Kopfdrehen im Lichtstudio, Reden im Stehen im Hinterhaus (jetzt im Gehen), Übung in der Geräuschkammer, ein Band in der Vermittlung, ein Dia, drei Runden der Sendung, eine Umdrehung je Ventil, ein Traum im Schlafsaal, die Blind-Phase auf dem Rückweg, „Sieh nicht hin“ und Stimmschloss im letzten Gang.

## 26. Fassung 7: Der Plan und der Anruf zu Hause

Anlass: Tim, 22.12.: Das Spiel ist 6 von 10 und soll 8 von 10 werden, die Story soll besser werden. Zwei Schwächen: In Akt 3 folgt Raum auf Raum, ohne dass klar ist, warum. Und Juna ist zu verlässlich, es gibt keinen Zweifel. Dazu wurde die Gefahr für den Menschen zu Hause nur erzählt, nie gezeigt.

**Die Saat (Akt 1).** In Stimmkabine 1 hängt Seite 1 des Aufnahmeplans. Seite 2 ist die Nacht und wird dem Gast bitte nicht gezeigt. Juna: Seite zwei ist langweilig.

**`act3.plan` (Regie), zwischen `act3.decoy` und `act3.blackout`.** Seite 2 listet jede Station der Flucht als Aufnahme auf, die meisten schon abgehakt. Der Gast soll glauben, dass er flieht, dann gibt er mehr. Das ist die Antwort auf „Warum gehe ich durch all diese Räume?“. Das Blatt schreibt mit, was der Spieler gerade tut. Juna gibt zu, dass sie den Plan vorliest, weil das Haus sonst keine Tür öffnet. Sie fragt: Glaubst du mir noch? Nicken und Kopfschütteln stehen schon im Plan, Schweigen nicht.

**`act3.home` (Teeküche), zwischen `act3.dorm` und `act3.dontlook`.** Die Kopie telefoniert mit dem Menschen, für den das Andenken ist, mit den Sätzen aus Akt 1. In drei Pausen kann der Spieler dazwischenrufen. Zwei Rufe warnen den Menschen, jeder kostet 2 %. Die Kopie sagt einen Satz zweimal genau gleich, daran ist sie zu erkennen.

**Folgen.** Nach dem Stromausfall sucht Juna einen Weg, der nicht im Plan steht. In `act4.return` zeigt sie ihn und liest nichts mehr vor. Am Ende der Flucht in `act4.corridor` hält das Haus ihr Band an, dann kommt der falsche Morgen. In Ende A und B entscheidet der Anruf, ob zu Hause die Kette vorliegt.

**Gekürzt:** drei Haltungen im Nachabgleich, ein Traum im Schlafsaal.

Reihenfolge: … → `act3.decoy` → **`act3.plan`** → `act3.blackout` → … → `act3.dorm` → **`act3.home`** → `act3.dontlook` → …

## 27. Fassung 8: Die eigene Stimme

Anlass: Tim, 22.12.: originelle, einmalige Szenen statt Wiederholungen, dazu die Frage nach psychologischen Effekten, die Spiele bisher kaum nutzen. Zwei davon passen genau zu diesem Spiel, weil es die Stimme des Spielers hat.

**Die heimliche Veränderung (Akt 2 und 3).** Jedes Mal, wenn das Haus eine Aufnahme des Spielers abspielt, klingt sie ein wenig ängstlicher als beim letzten Mal. In Akt 1 ist sie echt, danach wächst der Wert von Abschnitt zu Abschnitt auf 60 von 100. Nichts im Spiel weist darauf hin. Hintergrund: Menschen bemerken eine langsam veränderte eigene Stimme meist nicht und übernehmen sogar das Gefühl darin.

**`act3.regler` „Der Regler“ (Regie), zwischen `act3.plan` und `act3.blackout`.** Hier kommt es heraus. Ein Gerät auf dem Mischpult spielt den ersten Satz aus Akt 1 und zeigt das Protokoll der Nacht: wo, wann und wie viel Angst dazukam. Dann soll der Spieler den Schieber selbst dahin stellen, wo er sich hört. Danach zeigt es, wie weit er danebenliegt, und spielt das Original. Bis 12 gilt er als wiedererkannt (4 % weniger). Sonst glaubt er etwas über sich, das nicht stimmt, und das Haus spricht von da an mit diesem Wert. Am Ende fährt der Schieber allein auf 100, das Gerät geht aus, und die Stimme kommt noch einmal, hinter ihm.

**`act3.cutting` „Ein Wort“ (Schneideraum), ersetzt das lange Verhör zum Zuhören.** Dem Haus fehlt ein Wort: „ich“. Der Spieler sagt es immer wieder, bis es nach nichts mehr klingt (semantische Sättigung), und die Schrift auf den Monitoren zerfällt mit. Ab dem sechsten Mal fällt seine eigene Aufnahme ein, nach dem sechzehnten zählt das Haus ohne ihn bis 30. Dann beantwortet es seine Fragen selbst: „Bist du allein?“ „Wie heißt du?“ „Ich.“ Schweigen geht: Dann schneidet es das Wort aus einem alten Satz, und es gibt 4 % weniger.

**Folgen.** Das eine Wort kommt nur noch zweimal zurück: am Telefon und im Hallraum. Der eingestellte Wert färbt jede Aufnahme in Akt 4 und den Enden.

**Verworfen:** ein fremdes Gesicht im Spiegel (Spiegel gibt es schon mehrfach, ohne Kamera wirkungslos) und untergeschobene Entscheidungen (das macht die Zeugenprobe).

Reihenfolge: … → `act3.lures` → **`act3.cutting`** → `act3.mask` → … → `act3.plan` → **`act3.regler`** → `act3.blackout` → …

## 28. Fassung 8: Einmalige Szenen

Anlass: Tim, 22.12.: mehr Szenen wie die mit dem Vater. Originell, nichts, was sich wiederholt, denn ein kurzes Spiel darf nicht lahm sein. „Augen zu“ und „nicht blinzeln“ kamen je dreimal in fast gleicher Form vor. Die schwächeren Fassungen sind ersetzt, nicht ergänzt. Keine neuen Aufnahmen.

| Abschnitt | Vorher | Jetzt |
|---|---|---|
| `act3.light` | Augen zu, drei Entwarnungen | **Das Gruppenbild** |
| Ende von `act4.archive` | Blick zwischen den Regalen | **Die Rollregale** |
| `act4.return`, nach der Inventur | zweiter Blinzel-Raum | **Im Gleichschritt** |
| `act3.blackout`, Weg zurück | zweiter Blinzel-Raum | **Das leere Lager** |

**Das Gruppenbild (Lichtstudio).** Im Dunkeln steht die große Studiokamera. Der Spieler löst aus und sieht nur im Blitz, was da ist: erst ein leerer Hocker, dann eine nette Gruppe, dann dieselben Leute leer und näher, dann zeigen alle auf den Hocker, dann niemand mehr, nur Atem. Zuletzt löst die Kamera von selbst aus. Danach soll er selbst aufs Bild. Das Band vom Nachmittag bittet, stillzuhalten, der Verschluss bleibt elf Sekunden offen. Wer den echten Kopf schüttelt, ist auf dem Abzug nur ein Strich, wer stillhält, schenkt der Kopie ein scharfes Gesicht. Der Abzug zeigt, was es war.

**Die Rollregale (Archiv).** Die Regale stehen auf Schienen, und es ist immer nur ein Gang offen. Der Spieler kurbelt ihn auf, geht hinein, und hinter ihm dreht jemand das Rad zurück. Rennen, bis ans Ende. Wer stecken bleibt, bezahlt und kommt trotzdem weiter.

**Im Gleichschritt (Rohlingslager).** Das Lager wird geräumt. Die Andenken ziehen in einer Reihe unter der Deckenschiene hinaus, unter dem Schild 0417 ist ein Platz frei. Gehen sie, geh. Stehen sie, steh, dann drehen sich alle Köpfe. Niemand hetzt: Bleibt der Spieler zurück, wartet die ganze Reihe auf ihn.

**Das leere Lager (Stromausfall).** Vier Sicherungen lang standen die Rohlinge um den Kasten herum. Als das Licht angeht, ist der Raum leer. Nasse Fußspuren führen hinaus, dorthin, wo der Spieler jetzt hinmuss.

## 29. Fassung 9: Ein Ziel, ein Grund

Wer das Spiel zum ersten Mal spielt, soll vier Fragen beantworten können. Dafür ist keine Szene dazugekommen, nur sechs Sätze, zwei Blätter und klarere Texte.

| Frage | Antwort | Wo man sie erfährt |
|---|---|---|
| Wer bin ich, und warum ich? | Margits früherer Schüler, Gast 0417. Sie hat an mich gedacht. | „M. S.“ auf Formular und Einladung, `A2_KUE_11` in der Teeküche, Karteikarte 0417 im Archiv, `A4_MAR_08` an der Tür |
| Was passiert hier? | Alles, was ich gebe, geht an meine Kopie. Bei 100 % geht sie statt mir. | Akt 2 wie bisher, in der Mappe jederzeit unter „Worum es geht“ |
| Wohin, und was steht auf dem Spiel? | Um sechs öffnet die Tür für einen von beiden. Junas Vater hat sie gebaut, er sitzt im Archiv. | `A3_UHR_02` und `A3_ZIE_01` nach dem Sendeschluss, `A3_PLN_05` nach dem Plan |
| Warum endet es so? | Eine Kopie kann nur, was man ihr gegeben hat. | Morgenroths Zettel im Archiv, danach die Tür und die Tafeln der Enden |

**Der Kernsatz.** „Eine Kopie kann alles, was man ihr gegeben hat. Sonst nichts.“ Ende A gelingt, weil der Spieler etwas Neues tut. Ende B kommt, weil nichts mehr übrig ist. Ende C kommt, weil Juna ein Wort bekommt, das ihr nie jemand gegeben hat.

**Die Kette.** Jeder Gast lädt den nächsten ein, ohne es zu wissen: 0416 Margit, 0417 der Spieler, 0418 der Mensch aus der Kabine. Karte 0417 kommt im Archiv deshalb vor Karte 0418.

**Reihenfolge der Enthüllungen.** Dass Dr. Morgenroth Junas Vater ist, sagt Juna jetzt schon nach dem Sendeschluss. Was aus ihm geworden ist, sieht man weiter erst im Archiv.

**Namen.** Der Sprecher „???“ heißt im Untertitel „Nachhall“, „0417“ heißt „Deine Kopie“. Zwei namenlose Stimmen auseinanderzuhalten, war für neue Spieler nicht zu schaffen.

## 30. Fassung 10: Selbst tun statt zuhören

Der Mittelteil (Akt 2, Akt 3, Akt 4 bis zur Tür) war zu lang: Regeln zweimal erklärt, Runden nach demselben Muster, Pausen ohne Grund. Kein Abschnitt fällt weg und keiner kommt dazu, alte Spielstände laden weiter. Gesprochene Zeilen sind nur weggelassen, nie umformuliert.

| Abschnitt | Vorher | Jetzt |
|---|---|---|
| `act2.listen1` | 40 Sekunden still stehen | ohne einen Laut an den Lampen vorbei bis in die Kabine schleichen |
| `act2.booth1` | alle Regeln noch einmal, Löschen nur als Hinweis | Band löschen ist die Aufgabe, 8 statt 15 Sekunden, freiwillig |
| `act3.calls` | fünf Anrufe, der erste immer ein Band | vier: beide Menschen und ein Band in zufälliger Folge, dann die eigene Stimme |
| `act3.lures` | stehen, hören, dem Summen folgen | die eigene Stimme ruft im Vorbeigehen, das Ziel steht die ganze Zeit da |
| `act3.cutting` | 16-mal „ich“ | 10-mal |
| `act3.mask` | fünf Masken, vier Witze (einer aus Akt 1) | drei Masken (0402, 0415, 0416), drei neue Witze |
| `act3.slides` | sieben Dias und eine Ansage | sechs Dias, keine Ansage |
| `act3.show` | elf Runden | sieben: vier vor, drei nach der Publikumsrunde |
| `act3.boiler` | 8 s still, 7 s laut | 5 s still, 8 s laut |
| `act3.dorm` | fünf Fragen | drei: Wartet jemand? Wie kamst du her? Lässt du mich gehen? |
| `act3.reverse` | 5 nachmachen, 3 stillhalten, 3 vormachen | 3, 2, 2 |
| `act4.memory` | sechs Sätze | vier |
| `act4.room` | Juna erzählt am Stück | der Spieler fasst Poster, Mikrofon und Platte an, dazu gehört je ein Teil der Geschichte |
| `act4.return` | Inventur 43 s | 31 s |

**Roter Faden.** Ab `act3.lures` nennt das „Wozu“ fast jedes Abschnitts dasselbe Ziel: zu Junas Vater ins Archiv.

**Zwischenrufe.** Die Sätze aus `src/extras` („Heute ist ein ganz normaler Tag“) kommen nachts nur noch, wenn der Spieler einfach irgendwohin geht und drei Sekunden lang niemand geredet hat.

## 31. Die ersten zehn Minuten (23.12.)

**Weniger Erklärung.** Einleitung 41 statt 67 Sekunden. Der Name wird gleich nach dem Formular aufgeschrieben. Radio und Juna reden, während man schon zum Fernseher geht, der Begrüßungsfilm dauert eine halbe Minute. In der Kabine bleiben Sätze, Flüstern, Morgenlied und Raumton. Der Ruf kommt im Sonnengang, der Witz beim Tee.

**Die anderen Gäste (`extras/gaeste.ts`).** Akt 1 bleibt hell und freundlich, und die Leute sehen normal aus. Nur ihr Verhalten stimmt nicht. Fünf Stellen, jede einmal, ohne Schreckton:

| Wo | Was |
|---|---|
| Empfang | Neben der Kamera lächelt eine Frau beim Lächelfoto mit. Sie hört nicht mehr auf, auch nicht, wenn man später wieder vorbeikommt. |
| Wartezimmer | Fünf Leute beachten einen nicht. Beim Aufruf „vier-eins-sieben“ drehen sich alle im selben Augenblick um und lächeln. Aus dem Lautsprecher sagt die eigene Stimme den eigenen Namen. Dann sehen alle im selben Augenblick wieder weg. |
| Stimmkabine | Zum Flüstern vor dem siebten Satz geht die rote Lampe aus. Margit steht hinter der Scheibe, klopft und schüttelt den Kopf. Bei „altes Band“ ist sie fort. |
| Sonnengang | Man ruft „Hallo?“. Am anderen Ende dreht sich ein Mann um, antwortet mit der eigenen Stimme des Spielers und winkt, ohne aufzuhören. Er ist der Gast, der ab Akt 2 leer wiederkommt. |
| Sonnengang vor dem Abgleich | Alle stehen Spalier und klatschen im Takt. Ist man vorbei, hören sie im selben Augenblick auf und starren an die Wand gegenüber. |

## 32. Drei Momente mit eigener Stimme und eigenem Gesicht

Anlass: Tim, 23.12.: 8,5 von 10, und Szenen, über die man redet. Drei vorhandene Szenen sind ausgebaut oder ersetzt. Alle drei gehen nur mit dem, was der Spieler selbst gerade gegeben hat, und sind ohne Erklärung zu verstehen. Keine neuen Räume, keine neuen Aufnahmen, kein Regelkasten, niemand sagt sie an.

| Abschnitt | Vorher | Jetzt |
|---|---|---|
| `act2.foley`, zweite Hälfte | Reihenfolge lesen, still bleiben | **Vertonung** |
| `act3.blindwalk` | Augen zu bis zum Gong | **Eins, zwei, drei** |
| `act3.smilegate` | lächeln, Ablenkungen von außen | **Es lächelt nicht mehr** |

**Vertonung (Geräuschkammer).** Eine Leinwand rollt herunter. Der Film zeigt den Raum, in dem man steht, und einen selbst, von vorn. Unten läuft der Text auf einen Strich zu wie beim echten Synchronsprechen: „Hallo?“ Man spricht es. „Wer ist da?“ Im Film geht hinter einem die Tür auf, im Raum ist sie zu. „(SCHREI)“ Im Film steht jemand hinter einem. Man dreht sich um: niemand. Dann die Vorführung, derselbe Film mit Ton. Die eigene Stimme fragt, wer da ist, und diesmal knarrt die echte Tür. Schwarz, der eigene Schrei kommt von hinten, und mit der Lampe steht er wirklich da.

**Eins, zwei, drei (Sonnengang).** Ein Zettel in Kinderschrift: Zähl laut bis fünf, dann bin ich dran. Mit jeder Zahl geht eine Lampe aus. Dann zählt es vom anderen Ende des Gangs, mit genau diesen Aufnahmen, und mit jeder Zahl geht eine Lampe an, unter der es steht, eine Lampe näher. Vor „Fünf“ muss man im Schneideraum sein. Draußen fragt es mit der eigenen Stimme aus der Geräuschkammer: „Hallo? Wer ist da?“ Es wird still. Dann sagt es hinter einem, im selben Raum: „Eins.“

**Es lächelt nicht mehr (Schleuse).** Der Monitor zeigt den Spieler live, das Licht bleibt an. Er lächelt. Nach zehn Sekunden hört sein Bild damit auf und sieht ihn nur noch an. Es sind echte Bilder, aus den Sekunden davor, als er der Durchsage zugehört hat. Dann steht im Bild jemand hinter ihm. Das Bild schreit, der Spieler muss weiterlächeln. Augen zu. Wer sie wieder aufmacht, sieht den leeren Raum und eine Zeile: DANKE. WIR HABEN ES.

**Abstand.** Der erste liegt in der Mitte von Akt 2, der zweite in der Mitte von Akt 3, der dritte an dessen Ende. Jeder braucht den davor: Der Film liefert die Rufe für das Versteck und den Schrei für das Bild.

**Ohne Kamera, ohne Stimme.** Ohne Kamera und im Streamer-Modus zeigt der Monitor die Spielfigur, wie die Kamera im Haus sie sieht. Wer an einer Marke schweigt, bekommt einen stummen Film, und die Kopie wird leerer. Wer nicht zählt, für den wird geklopft statt gezählt.

## 33. Worum es geht, in Bildern (25.12.)

Anlass: Der erste fremde Spieler wusste nach 17 Minuten nicht sicher, was mit der Kopie ist, und nach 40 Minuten nur, dass man in einem Haus eingesperrt ist. Gesagt wurde es oft genug, aber nur gesagt. Jetzt sieht man es dreimal, ohne neue Sprechzeilen:

1. **Einleitung:** ein Gast und seine Kopie nebeneinander. Er hört auf zu lächeln, sie nicht.
2. **Schautafel im Empfang**, neben der Marke fürs Lächelfoto (`empfang_schautafel`): „So entsteht Ihr Andenken“, vier Bilder. Über dem vierten klebt eine Sonne: „Lassen Sie sich überraschen!“
3. **Dieselbe Tafel im Hinterhaus** (`hinterhaus_schautafel`), Fassung für das Personal, am Ende des Wegs, auf dem Juna die Prozentzahl erklärt. Viertes Bild: „Ihre Kopie geht. Sie bleiben.“

Auf beiden Tafeln ist der Gast petrol und die Kopie orange (`props/schautafel.ts`).
