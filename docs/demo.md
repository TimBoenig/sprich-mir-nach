# Demo

Kostenlose Demo für Steam aus demselben Code. Sie läuft vom Anfang bis in die Teeküche bei Nacht (`act2.kitchen`) und bricht dort ab, wo man sich zu Margit umdreht.

```bash
npm run build:demo                  # nach dist-demo, eigenes Programm im Browser
npm run desktop:demo -- --win       # Paket in desktop/release, „Sprich mir nach Demo“ (auch --linux, --mac)
npm run playtest -- --demo          # spielt sie vom Anfang bis zur letzten Tafel
npm run fahrt -- ending.demo --demo --nr 2 --at 6.5,14,16   # Bilder aus dem Schluss
```

Zum Ausprobieren ohne Bau: `?demo=1` an die Adresse des Spiels hängen. Spielstand und Einstellungen liegen dann getrennt (Vorsatz `demo.` im Speicher).

## Ablauf des Schlusses (`src/story/extras/demo.ts`)

1. `demoSchnitt`: Statt des Rückzugs aus der Küche geht das Licht noch einmal aus. Wenn es wiederkommt, steht Margit direkt vor einem. Mit „Sanfte Schocks“ bleibt sie weiter weg.
2. `ending.demo`: schwarz, der Türautomat gleicht den Namen des Spielers mit der Kopie ab (eigene Aufnahme, Zeilen `A2_ZWI_05` bis `07`). Nach dem Neuladen fehlt die Aufnahme, dann kommt nur die Ansage.
3. Das Haus bei Nacht auf die ersten Sekunden von `mus_abspann` (Schläge bei 4, 5, 6 und 8): Der Spielname geht an, hinter der Glastür winkt die Kopie.
4. Tafel (`src/ui/demo-end.ts`): eigener Stand in Prozent, Bitte um die Wunschliste, Hauptmenü oder noch einmal.

Bei 100 % kommt derselbe Schluss statt Ende B, mit `EB_01`.

## Was sonst anders ist

- `DEMO` in `src/platform/demo.ts` ist der einzige Schalter. Ohne ihn läuft das ganze Spiel unverändert.
- Der Direktor kennt nur die Abschnitte bis `DEMO_LAST` und den Schluss (`demoPhases`). Wer die Demo länger oder kürzer will, ändert `DEMO_LAST` und die Stelle, an der `demoSchnitt` aufgerufen wird.
- Keine Erfolge im Menü und keine Meldung an Steam: Eine Demo hat dort eine eigene Nummer und keine Erfolge des Hauptspiels.
- `scripts/build-demo.mjs` lässt Stimmen, Filme, Dias und Musik weg, die erst danach kämen (rund 50 MB). Fehlt später etwas, meldet es `npm run playtest -- --demo` als `Datei fehlt`. Code und Texte der späteren Akte stecken weiter in der Skriptdatei, sie sind nur nicht erreichbar.

## Vor der Veröffentlichung

- `STEAM_PAGE` in `src/platform/demo.ts` auf die Seite des ganzen Spiels setzen, dann erscheint „Auf die Wunschliste“. Bis dahin steht dort nur der Satz.
- `steamDemoAppId` in `desktop/package.json` auf die Nummer der Demo setzen.
- Mit echter Kamera, echtem Mikrofon und Ton spielen. Dauer mit einem fremden Spieler messen.
