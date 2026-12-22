# Fassung 2: neue Zeilen-IDs

Für die Threads Stimmen und Englisch. Quelle bleibt `story-skript.md`; `story-lines.json` wird daraus erzeugt (`node tools/build-story-lines.mjs`, mit `--check` nur prüfen). Englisch steht in `story-lines.en.json`.

Neu: 218 Zeilen. Geändert: `A1_EMP_02` (417 ist keine Primzahl).

## Neue Sprecher

| Sprecher | Wer | Anzeige | Stimme |
|---|---|---|---|
| `FILM` | Sprecher des Begrüßungsfilms, kommt aus dem Fernseher im Wartezimmer | Werbefilm | Werbesprecher der Siebziger, gut gelaunt, glatt (`tools/voice/voices.json`) |
| `VORGAENGER` | Margit Sander, Nummer 0416, spricht in ihr eigenes Diktiergerät | Margit (0416) | Frau um die fünfzig, leise, nüchtern, von Notiz zu Notiz ängstlicher. `M416_6` klingt gelöst und falsch |

`DU_CLIP`-Zeilen (`A3_TV_02`, `A3_TV_04`) sind Aufnahmen des Spielers und werden nicht eingesprochen.

## Zu sprechende Zeilen je Sprecher

| Sprecher | Zeilen |
|---|---|
| `JUNA` | 44 |
| `HAUS` | 12 |
| `FILM` | 11 |
| `VORGAENGER` | 7 |
| `ANDENKEN` | 4 |
| `FALSCHE_JUNA` | 2 |
| `NACHHALL` | 2 |

Zusammen 82 gesprochene Zeilen. Der Rest sind Tafeln, Ziele, Notizen und Untertitel für Geräusche.

## IDs je Abschnitt

| Abschnitt im Skript | IDs | davon gesprochen |
|---|---|---|
| A1.3b Begrüßungsfilm (R03) | `A1_FILM_01` bis `A1_FILM_09` (14) | 9 |
| A2.5b Wiederholung in der Kabine (R05) | `A2_KAB_R1` bis `A2_KAB_R1` (1) | 1 |
| A2.6b Teeküche bei Nacht (R08) | `A2_KUE_01` bis `A2_KUE_09` (9) | 7 |
| A2.7b Zwischenabgleich an der Tür (R02) | `A2_ZWI_01` bis `A2_ZWI_11` (11) | 10 |
| A3.0 Sendeschluss (R03) | `A3_TV_01` bis `A3_TV_09` (9) | 6 |
| A3.3b Der Blick im Sonnengang (R04) | `A3_BLG_01` bis `A3_BLG_10` (8) | 7 |
| A3.4b Stromausfall (R04, R11) | `A3_STR_01` bis `A3_STR_09` (13) | 12 |
| A4.2b Die Regale (R16) | `A4_REG_01` bis `A4_REG_07` (7) | 6 |
| Ende A, Zusatz Fassung 2 | `EA_07` bis `EA_07` (1) | 0 |
| Margits Sprachnotizen (Spenderin 0416) | `M416_1A` bis `M416_6J` (8) | 8 |
| Fundstücke | `FUND_01_T` bis `FUND_B5_N` (60) | 11 |
| Mappe 0417: Notizen | `MAPPE_01` bis `NOTIZ_TUER` (34) | 0 |
| Ziele der neuen Abschnitte (Zielanzeige oben links) | `ZIEL_GANG` bis `ZIEL_REG_1H` (23) | 0 |
| Untertitel für Geräusche, Fassung 2 | `SUB_30` bis `SUB_43` (14) | 0 |

## Regieanweisungen, die für die Aufnahme wichtig sind

- `A3_STR_01` bricht mitten im Satz ab („bis zur“). Bitte ohne Satzende sprechen, nicht ausklingen lassen.
- `A3_BLG_05` und `A4_REG_04` (falsche Juna) klingen genau wie Juna.
- `A3_BLG_08`, `A4_REG_06` (Nachhall) sind Silben mit Pausen, wie die bisherigen Nachhall-Zeilen.
- `A3_STR_03` bis `A3_STR_07` spricht das Andenken zum ersten Mal länger und freundlich. Es will helfen.
- Fundstücke: `FUND_<id>_J1` sagt Juna am Tag (fröhlich), `FUND_<id>_J2` in der Nacht (leise, ehrlich).
