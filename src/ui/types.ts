// Gemeinsame Typen der UI-Schicht. Der Kern (src/core) spricht NUR über diese Typen mit der UI.
export type Lang = 'de' | 'en';
export type SensorStatus = 'ok' | 'lost' | 'sim';

export interface Consent {
  given: boolean;
  camera: boolean;
  mic: boolean;
  at: number | null;
}

export interface Settings {
  lang: Lang;
  masterVolume: number; // 0..1
  musicVolume: number; // 0..1
  voiceVolume: number; // 0..1
  sfxVolume: number; // 0..1
  micSensitivity: number; // 0..1
  /** Kamera ist freiwillig; das Mikrofon ist immer an. */
  useCamera: boolean;
  /** Stream-Modus: nichts Persönliches auf Bildschirm/Karte, Flash-Reduktion, Untertitel, kontrastreich. */
  streamSafe: boolean;
  reduceFlashes: boolean;
  subtitles: boolean;
  /** Figuren sprechen mit echter Stimme. */
  voiceover: boolean;
  /** Gesprochene Zeilen zusätzlich als Untertitel. */
  dialogSubtitles: boolean;
  /** Größe der Untertitel, 1 = normal (0.5..2). */
  subtitleScale: number;
  /** Deckkraft des Untertitel-Hintergrunds (0.4..1). */
  subtitleBackdrop: number;
  /** Lesezeit-Faktor (1..1.8). */
  subtitlePace: number;
  uiScale: number; // 0.8..1.4
  /** Kleiner Punkt in der Bildmitte. */
  crosshair: boolean;
  /** Ziel und Prozentzahl immer zeigen, statt nur bei Änderungen und auf Q. */
  hudPinned: boolean;
  /** Schlichte Schrift statt der Bildschirmschrift. */
  plainFont: boolean;
  graphics: 'auto' | 'low' | 'medium' | 'high' | 'ultra';
  /** Gehört zum Spielstand (core/save.ts), hier nur gespiegelt. */
  difficulty: 'visit' | 'donation' | 'full';
  /** Störimpuls-Regler (0..1): skaliert Intensität der Schocks, z. B. durch Chat gesteuert. */
  dreadScale: number;
  /** Lizenzfreie Musik erzwingen (Audio-Bereich liest dieses Flag). */
  dmcaSafeAudio: boolean;
  /** Optionales Overlay-Fenster mit Pegeln, zum Einbinden in OBS. */
  showStreamOverlay: boolean;
  consent: Consent;
}

export type TaskState = 'open' | 'done' | 'corrupted';
export interface HudTask {
  id: string;
  /** Schlüssel in i18n, ODER literaler Text, wenn `literal` true ist (nach Korruption). */
  textKey: string;
  state: TaskState;
}

export interface HudState {
  act: 1 | 2 | 3 | 4;
  /** Gleicher Wert wie `style.setDecay`: 0 = heile Welt, 1 = völlig gekippt. Treibt das Aussehen der UI. */
  decay: number;
  tasks: HudTask[];
  /** „Andenken 0417: N % vollständig“, 0..100. Bei 100 ist der Abgleich abgeschlossen. */
  completeness: number;
  sensors: {
    cam: SensorStatus;
    mic: SensorStatus;
    micLevel: number; // 0..1
    eyesClosed: boolean;
    smiling?: boolean;
    faceInFrame?: boolean;
  };
  /** Kurzer Hinweis am unteren Rand (i18n-Schlüssel). */
  promptKey?: string;
  timer?: { labelKey: string; remainingMs: number; totalMs: number };
  /** Warnband oben (i18n-Schlüssel), z. B. 'warn.dark' bei abgedeckter Kamera. */
  warningKey?: string;
  /** Was der Spieler jetzt tun soll (src/guide). Klartext, kein i18n-Schlüssel. */
  objective?: HudObjective | null;
  /** Warum sich die Prozentzahl gerade geändert hat (src/guide/cause.ts). n = 0: nur Text. */
  change?: { n: number; text: string } | null;
  /** Gerade ist etwas Schlimmes passiert: Das Bild bleibt kurz leer. */
  hush?: boolean;
  /** Tagesplan zeigen. */
  planOn?: boolean;
  /** Prozentzahl zeigen. Fehlt der Wert, ist sie zu sehen. */
  percentOn?: boolean;
  /** Die Sensor-Anzeige (src/sensor/coach) zeigt den Mikrofonpegel schon. */
  coached?: boolean;
}

export interface HudObjective {
  /** Laufende Nummer: ändert sie sich, blinkt der Kasten kurz auf. */
  id: number;
  text: string;
  /** Zweite Zeile: wo, wie (z. B. „am Empfangstresen · E drücken“). */
  detail?: string;
  /** Tastatur-Ersatz im Trockenlauf, z. B. „N halten“. */
  key?: string;
  /** Tipp, wenn der Spieler feststeckt. */
  hint?: string;
  /** Zähler innerhalb des Ziels („2 von 3“). */
  count?: string;
  /** Lampe oder Auge ist gerade umgeschlagen, und das heißt für den Spieler dies. */
  sign?: string;
  /** Regelkarte der Situation (src/guide/rules.ts). Im Kasten nur bei `ruleOn`, in der Pause immer. */
  rule?: { yes: string; no: string; short?: boolean };
  ruleOn?: boolean;
  /** Wozu dieser Abschnitt (src/guide/why.ts). Im Kasten nur bei `whyOn`, in der Pause immer. */
  why?: string;
  whyOn?: boolean;
  /** Gerade ist nichts zu tun („Hör zu“): ruhig anzeigen, ohne Blinken. */
  quiet?: boolean;
  /** false: Der Text ist gelesen und blendet aus. In der Pause steht er trotzdem. */
  on?: boolean;
  /** Der Spieler hat Q gedrückt. */
  asked?: boolean;
  /** Welche Zusätze gerade darunter stehen (src/guide/logic.ts: pickExtras). */
  extras?: ('sign' | 'rule' | 'hint' | 'why' | 'detail')[];
}

/** Ein Messpunkt für die Fail-Replay-Karte. Der Kern liefert ca. 10 pro Sekunde. */
export interface ReplaySample {
  t: number; // ms relativ zum Scheitern, negativ = davor
  micLevel: number; // 0..1
  eyesClosed: boolean;
  gazeOnTarget: boolean;
  eventKey?: string; // z. B. 'fakeAllClear'
}

/** Eine Zeile im Abgleichsprotokoll: was dem Nachhall gegeben wurde. */
export interface ProtocolEntry {
  tMs: number; // Zeit seit Spielstart
  kindKey: string; // i18n 'give.*'
  gave: number; // Prozentpunkte Vollständigkeit
}

export interface FailReport {
  causeKey: string; // i18n: Hauptgrund ('cause.*'); fehlt der Schlüssel, wird der Text selbst gezeigt
  detail?: string; // erklärender Zusatz unter der Ursache
  protocol: ProtocolEntry[];
  completeness?: number; // Endstand 0..100, falls das Spiel die Zahl führt
  act: 1 | 2 | 3 | 4;
  sectorKey?: string; // i18n 'room.*'
  runMs: number;
  deaths: number;
  samples: ReplaySample[];
}

export type DamageKind = 'flicker' | 'distort' | 'tapeTear' | 'completenessUp' | 'blackout' | 'taskCorrupt';

/** Bausteine einer Einstellungsseite, damit Reiter aus anderen Dateien gleich aussehen. */
export interface Widgets {
  slider(label: string, value: number, min: number, max: number, step: number, on: (v: number) => void, hint?: string, show?: (v: number) => string): Node[];
  check(label: string, value: boolean, on: (v: boolean) => void, hint?: string): Node[];
  select(label: string, value: string, opts: [string, string][], on: (v: string) => void): Node;
  /** Seite neu aufbauen; keep = data-keep oder aria-label des Elements, das die Auswahl behält. */
  redraw(keep?: string, note?: string): void;
}
export interface SettingsTab {
  id: string;
  label(): string;
  build(w: Widgets): Node[];
  /** Alles auf dieser Seite auf den Ausgangswert. */
  reset?(): void;
  /** Reiter oder Einstellungen werden verlassen. */
  leave?(): void;
}
export interface SlotView { slot: number; used: boolean; active: boolean; where: string; percent: number; time: string; date: string; difficulty: Settings['difficulty'] }

export interface UiCallbacks {
  /** Zusätzliche Reiter in den Einstellungen (nach „Allgemein“). */
  extraTabs?: SettingsTab[];
  /** Zusätzliche Zeilen unter „Grusel“. */
  comfortRows?(w: Widgets): Node[];
  resetComfort?(): void;
  /** Ausgangswerte für „Zurücksetzen“ (Standard: settings.ts). */
  defaults?(): Settings;
  /** Geräusch zu einer Menübewegung. */
  sound?(kind: import('./menu-sound').MenuSound): void;
  /** Zusätzliche Zeilen unter „Kamera & Mikro“. */
  sensorRows?(w: Widgets): Node[];
  /** Spielstände; ohne sie gibt es nur einen. */
  slots?: { list(): SlotView[]; play(slot: number, how: 'continue' | 'new', difficulty?: Settings['difficulty']): void; remove(slot: number): void };
  /** Tastenübersicht für die Pause: Tasten und was sie tun, in der aktuellen Belegung. */
  controls?(): { keys: string[]; text: string }[];
  /** Womit gerade gespielt wird und wie die Taste einer Aktion heißt. */
  input?: { device(): 'keyboard' | 'pad'; label(action: string): string };
  onStart(difficulty?: Settings['difficulty']): void; // Neues Spiel nach erfolgter Einwilligung
  onContinue?(): void;
  onResume(): void;
  onRestart(): void;
  onQuitToMenu(): void;
  onSettingsChange(s: Settings): void;
  /** Zurück auf der Einwilligungsseite. */
  onConsentBack?: () => void;
  /** false: Gerät ohne Tastatur, Maus und Gamepad (Handy, Tablet). */
  playable?: () => boolean;
  /** Wird nach der Einwilligung aufgerufen, damit der Sensor-Bereich getUserMedia startet. */
  onConsent(c: Consent): void;
  /** Spieler markiert einen Clip-Moment (F9). */
  onClipMarker?(tMs: number): void;
  /** true: Hauptmenü-Start geht ohne Einwilligungsseite durch (der Kern ruft 'optin' selbst auf). */
  skipConsentGate?: boolean;
  /** Wenn gesetzt, zeigt die Pause „Technik-Bericht kopieren“. */
  copyReport?(): Promise<boolean>;
  /** Wenn gesetzt und `canRestart` nichts dagegen hat, zeigt die Pause „Zum letzten Speicherpunkt“. */
  onPauseRestart?(): void;
  canRestart?(): boolean;
  /** Wenn gesetzt, öffnet Einstellungen von außen und „Zurück“ ruft dies auf. */
  onSettingsBack?(): void;
  /** Kurze Zusatzangaben an Menüeinträgen: Spielstand, Erfolge-Zähler, Bandzeit in der Pause. */
  menuInfo?(): { continue?: string; achievements?: string; pause?: string; choices?: string };
  /** Wenn gesetzt (Desktop-App), zeigt das Hauptmenü „Beenden“. */
  onExit?(): void;
  /** Browser: Vollbild umschalten. Fehlt in der Desktop-App. */
  onFullscreen?(): void;
  /** Wenn gesetzt, zeigen Hauptmenü und Pause „Erfolge“; die Übersicht baut src/achievements. */
  /** Zeigt unter dem Spielnamen im Hauptmenü, dass es die Demo ist. */
  demo?: boolean;
  buildAchievements?(onBack: () => void): HTMLElement;
  /** „Entscheidungen“ im Hauptmenü (src/weichen), sichtbar ab dem ersten Ende (`menuInfo().choices`). `onPlay`: zurückgespult, jetzt weiterspielen. */
  buildChoices?(onBack: () => void, onPlay: () => void): HTMLElement;
  /** Esc schaltet Pause um (Standard true; false, wenn der Kern Esc selbst behandelt). */
  handleEscape?: boolean;
  /** Taste für Clip-Marker (event.code), Standard 'Insert'. */
  clipKey?: string;
}

export interface Ui {
  showMainMenu(): void;
  showPause(): void;
  hidePause(): void;
  showSettings(external?: boolean): void;
  showConsent(): void;
  showGeneric(title: string, body: string, buttons: { label: string; value: string }[], onPick: (v: string) => void): void;
  hideAll(): void;
  achievement(title: string, text: string): void;
  showCustom(node: HTMLElement): void;
  setHasSave(v: boolean): void;
  showPrompt(text: string | null): void;
  /** Punkt in der Bildmitte zeigen (der Spieler sieht sich frei um). */
  setAiming(on: boolean): void;
  /** Ring um den Punkt, 0..1, solange man etwas gedrückt hält. null: weg. */
  holdRing(progress: number | null): void;
  /** Kurz zeigen, dass gespeichert wurde. */
  savedHint(): void;
  subtitle(text: string, opts?: { duration?: number; speaker?: string }): void;
  /** Woher die laufende Zeile kommt (Bus 'voice:source'); erscheint im Namensschild des Untertitels. */
  voiceSource(v: { line: string; kind: string; dir: string | null; update?: boolean }): void;
  notice(text: string, kind?: 'info' | 'warn' | 'system'): void;
  fade(to: number, seconds: number, color?: string): Promise<void>;
  isMenuOpen(): boolean;
  /** Das Spiel steht (Pause, Mappe, Mikrofon weg): Der laufende Untertitel wartet mit. */
  setPaused(v: boolean): void;
  startHud(): void;
  updateHud(s: HudState): void;
  applyDamage(kind: DamageKind, intensity: number): void;
  clearDamage(): void;
  showFail(r: FailReport): void;
  hideFail(): void;
  setSettings(s: Partial<Settings>): void;
  getSettings(): Settings;
  /** Tastenhinweise neu schreiben (Wechsel Tastatur/Gamepad). */
  refreshHints(): void;
  destroy(): void;
}
