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
- E am Fernseher (`screenView.ts`) zeigt die laufende Sendung im Vollbild.
- Prüfen: `?debug=1&mock=1&fresh=1&phase=act3.tv`, Konsole `__tv.play('warte_fernseher', 'unterwegs')`.

## Neu bauen

Rohvideos liegen nicht im Repo, sondern im gemeinsamen Projektordner unter `tv-roh/` (und in Tims ElevenLabs-Konto, Flow
„Sprich mir nach - Fernsehen“). `tools/tv/build.sh <Ordner> [Sendung ...]` macht daraus public/tv.
Erzeugt mit LTX 2 Fast, 6 Sekunden, ohne Ton.
