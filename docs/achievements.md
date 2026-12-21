# Erfolge (src/achievements)

35 Erfolge, DE + EN, Definitionen in `src/achievements/defs.ts` (Id nie umbenennen). Speicher: localStorage `horrorgame.achievements.v1`, getrennt vom Spielstand (überlebt „Neu beginnen“).

## Auslöser
- Story: `story:achievement { id: 'ERF_xx' }` (22 Stück, in den Phasen) → Zuordnung in `defs.ts` (`story:`).
- Selbst erkannt (`system.ts`): `sensor:lost` (Kamera/Mikro), `completeness:threshold`, `player:death`, `game:pause`, `story:ending`, `game:start` (Uhrzeit, zweiter Durchgang), `sensor:blink`.
- Neue Erfolge: Eintrag in `ACHIEVEMENTS`, dann `ctx.services.get('achievements').unlock('id')` oder Zählung `addStat('name')` mit `progress: { stat, goal }`.

## Für andere Bereiche
- Ereignis `achievement:unlocked { id, title, text }`.
- Service `achievements`: `unlock`, `isUnlocked`, `stat(name)` (Lebenszeit-Zählungen: blinks, fails, pauses, starts, endings), `list`, `counts`, `openOverview`.
- Anzeige: Kassettenrecorder-Einblendung unten rechts (`view.ts`), Übersicht im Hauptmenü und in der Pause („Erfolge“). Versteckte Erfolge zeigen `???`.

## Steam später
Die Schicht dafür steht in `desktop/steam.cjs`, Einschalten siehe `docs/desktop.md`. Der Desktop-Rahmen setzt vor dem Spielstart `window.steamBridge` (Typ `SteamBridge` in `backend.ts`):
`activateAchievement(apiName)`, optional `setStat(apiName, wert)`, `storeStats()`. Mit steamworks.js: `client.achievement.activate(name)`.
- Steam-API-Name = `ACH_<ID>` (Großbuchstaben), Zählungen `STAT_<NAME>`.
- Beim Start werden alle lokal freigeschalteten Erfolge nachgemeldet (idempotent).
- Für das Steamworks-Partnerportal: `steamworksExport()` liefert Name, versteckt, Titel/Text DE+EN.
- Ohne Bridge läuft alles nur lokal.
