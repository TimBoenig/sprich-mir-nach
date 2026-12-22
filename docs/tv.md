# Fernsehen (src/tv, public/tv)

Auf den Röhrenfernsehern laufen kurze Videos statt nur Texttafeln (Tims Wunsch, 22.12.2026).

| Wo | Wann | Sendung |
|---|---|---|
| Wartezimmer | Akt 1, Begrüßungsfilm | Werbefilm „Ihr Andenken“: `sonnenaufgang`, `fruehstueck`, `aufnahme`, `fernsehabend`, `schlafbild`, `zeiger`, `abgleich` |
| Wartezimmer | Akt 3, Sendeschluss | derselbe Film, falsch: `sonnenuntergang`, `fruehstueck_417` (auf dem leeren Stuhl sitzt ein Rohling), `aufnahme_417`, dann dein Lächelfoto, dann `unterwegs` (ein Rohling geht zu einem Haus) |
| Wartezimmer | sonst in Akt 1, einmal je Abschnitt | Kindersendung `sonni` |
| Wartezimmer | sonst ab Akt 2, einmal je Abschnitt | `sonni_417`, geht aus, sobald man näher als 1,7 m kommt |
| Hinterhaus | ab Akt 2, alle 35 bis 75 Sekunden im Raum | `schlafbild_417` (die Augen gehen auf) oder `abgleich_417` bricht für 5 Sekunden in eine Prozentanzeige ein |

## Technik

- Story-Signal `tv.play:<Requisite>` mit `{ clip, caption?, speed? }`, zurück mit `tv.stop:<Requisite>`. Sendungen: `src/tv/programme.ts`.
- Die Texttafel liegt immer darunter. Lädt ein Video nicht, sieht man die Tafel wie früher; die Story wartet nie auf ein Video.
- Schrift steht nicht im Video, sondern kommt als Bauchbinde dazu (deutsch und englisch).
- Je Sendung WebM (VP9) und MP4 (H.264), stumm, 416×320. Geladen wird erst, wenn die Sendung läuft.
- E am Fernseher (`src/world/props/screenView.ts`): Die Kamera fährt gerade vor das Gerät (`player.view`), kein Vollbild. Das Spiel läuft weiter, sonst käme die nächste Szene erst nach dem Weggehen. Zurück mit E oder einer Lauftaste; von selbst, wenn eine Situation beginnt, die Story die Kamera braucht oder das Gerät ausgeht.
- Prüfen: `?debug=1&mock=1&fresh=1&phase=act3.tv`, Konsole `__tv.play('warte_fernseher', 'unterwegs')`.

## Neu bauen

Rohvideos liegen nicht im Repo, sondern im gemeinsamen Projektordner unter `tv-roh/` (und in Tims ElevenLabs-Konto, Flow
„Sprich mir nach - Fernsehen“). `tools/tv/build.sh <Ordner> [Sendung ...]` macht daraus public/tv.
Erzeugt mit LTX 2 Fast, 6 Sekunden, ohne Ton.

# Filmsequenzen (src/film, public/film)

Neun kurze Filme und drei gemalte im Vollbild, nur dort, wo der Spieler etwas sieht, das er im Haus nicht sehen kann (Tims Wunsch, 22.12.2026).
Kipp-Moment, Stromausfälle und `act4.place` haben bewusst keinen Film: Dort muss alles live bleiben.

| Film | Wo | Was |
|---|---|---|
| `vorspann` (18 s, im Spiel nach 13,4 s abgeschnitten) | `act1.start`, vor der Einverständniserklärung, nur beim neuen Spiel | Fahrt durch den Wald, Umschlag und Kassette auf dem Beifahrersitz, Mikrofon unter roter Lampe. Danach übernehmen die Kamerafahrten der Einleitung (`docs/kino.md`), dort kommt auch der Spieltitel |
| `juna` (19 s) | `act4.room`, unter Junas Zeile `A4_JUN_02` | November 1979: Sie winkt und geht, der Wagen verschwindet im Nebel, der Vater wartet am Mischpult. Kein Unfall |
| `klingel` (7 s) | `ending.b`, vor `EB_09` | Die Kopie klingelt. Schwarz, bevor man ein Gesicht erkennt |
| `brief` (6 s) | `ending.a` ohne `letter_taken`, vor `EA_13` | Der Umschlag fällt durch den Briefschlitz |
| `heimweg` (6 s) | `ending.a` mit `letter_taken`, vor `EA_12` | dieselbe Straße, heller, bis ins Weiß |
| `scheibe` (6 s) | `ending.a`, nach dem Abschied | Hinter der Glastür bleibt jemand stehen, die Hand an der Scheibe |
| `fortgehen` (7 s) | `ending.b`, nach `EB_03` | Von innen: Die Kopie geht in den Sonnenaufgang, draußen läuft der Motor des Wagens |
| `ankunft` (7 s) | `ending.c`, vor `EC_05` | Das „Gleich“ aus „Bis gleich“: Juna kommt zu Hause an |
| `sessel` (7 s) | `ending.d`, vor `ED_04` | Hunderte sitzen mit Kopfhörern, vorn ist ein Platz frei |
| `wand`, `wand_still` (31 s) | nach jedem Ende, vor dem Abspann | Finale, gemalt: siehe unten |
| `nachspiel` (14 s) | nach jedem Abspann, vor dem Hauptmenü | gemalt: ein Monitor geht noch einmal an |

- Story: `await film(s, '<id>')` (`src/story/extras/film.ts`). Liste, Längen, Vorladen: `src/film/list.ts`.
- Überspringen: Leertaste, Enter, Klick, A am Gamepad. Das Pausenmenü hält den Film an.
- Lädt ein Film nicht, geht die Story nach 4 Sekunden ohne ihn weiter.
- Schrift steht nie im Video. Titel (deutsch und englisch), Korn, Bildzeilen und Rand legt `src/film/index.ts` darüber.
- Je Film WebM (VP9, Opus) und MP4 (H.264, AAC), 960×408, mit Ton. Lautstärke folgt Gesamt- und Musikregler.
- Prüfen: `?debug=1&mock=1&fresh=1&phase=act4.room`, Konsole `__game.services.get('film').play('klingel')`.
- Musik (`vorspann`, `juna`, `wand`, `wand_still`, `nachspiel`, unter `ankunft`) ist selbst gerechnet und auf die Schnitte komponiert: `python3 tools/sound/musik.py <Ordner>`, danach schneiden. ElevenLabs-Musik darf im jetzigen Tarif nicht in Spiele (`docs/audio.md`). Die übrigen Filme haben keine Musik, nur Geräusche und Originalton der Videos.
- **Gemalte Filme** (`paint` in `list.ts`, Bild in `src/film/wand.ts`): Der Spieler kommt selbst darin vor, deshalb zeichnet das Spiel das Bild auf eine Leinwand. Die Dateien enthalten nur den Ton, seine Uhr treibt das Bild. Zeitpunkte stehen in `CUT` und in `film_wand` (`tools/sound/musik.py`), beides zusammen ändern.
- „Die Wand“: erst der eigene Monitor mit den heimlichen Standbildern (Dienst `andenken`, ohne Kamera ein Umriss) und den eigenen Sätzen, dann Rückfahrt auf 417 Monitore. Danach je Ende anders: A alle gehen aus und 0418 geht an (mit der Einladung in der Tasche nicht), B alle zeigen das Gesicht des Spielers, C alle werden Licht, D die Wand hört nicht auf. Gesichter der Gäste: `public/bilder/gaeste_wand.webp`, erfundene Personen.
- Sprache und Clips zu einem Film an `film.clock` hängen, nicht an `s.wait`: Auf langsamen Rechnern läuft die Spieluhr nach.
- Neu schneiden: `tools/tv/filme.sh <Ordner> [Film ...]`, Rohaufnahmen, Musik und Geräusche liegen im Projektordner unter `tv-roh/film/`.
