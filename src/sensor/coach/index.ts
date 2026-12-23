/**
 * Sensor-Anzeige („Coach“): zeigt bei jeder Kamera- oder Mikro-Aufgabe, WAS das Spiel gerade erwartet
 * und OB es das schon sieht oder hört. Tims Rückmeldung (21.12.): Lächeln/Spiegel unverständlich,
 * Aufnahme erkennt oft nicht, Summen nicht zu merken. Die Ursache war fast immer: man sah nicht,
 * was das Spiel misst.
 *
 * - Aktiv bei Story-Zielen mit `sense` (story:goal kind 'do'), z. B. smile, speak, hum, eyes.
 * - Live-Balken mit Schwellen-Strich (Lächeln, Lautstärke), Häkchen „erkannt“, kurzer Tipp, wenn nicht.
 * - Kleines Webcam-Bild bei Gesichts-Aufgaben (nur lokal, nie im Streamer-Modus).
 * - Kurzanleitung: beim ersten Mal steht in zwei, drei Schritten da, wie die Aufgabe geht (Lächeln, Kopf, Augen,
 *   Summen). Wer hängt, bekommt nach 6 s weitere Tipps und, wo erlaubt, „Enter: überspringen“.
 * - Fortschritt beim Halten: Bus `coach:progress` {value 0..1 | null} oder Horror-Meter `smile`.
 * - Morgenlied: Bus `coach:melody` zeigt die drei Töne als Treppe („Mor-gen-rot“), leuchtet beim
 *   Vorsummen mit und danach Ton für Ton, wenn der Spieler sie trifft. Ein Punkt zeigt die eigene Tonhöhe.
 */
import { getLang } from '../../i18n/lang';
import { defineModule, type GameContext } from '@core';
import type { GoalSense, StoryGoal } from '../../story/script';
import { cameraBlind } from '../../story/extras/blindcam';
import { MORGENLIED } from '../mic/melody';
import { CAMERA_SENSES } from '../../guide/places';

declare module '@core/events' {
  interface GameEvents {
    /** Progress of the current sensor task (hold time), 0..1; null hides the bar. */
    'coach:progress': { value: number | null };
    /** Morgenlied display: 'demo' lights the notes in time with Juna's hum, 'you' follows the player. */
    'coach:melody': { mode: 'demo' | 'you' | 'off'; toneS?: number };
  }
}

type Lang = 'de' | 'en';
const TXT: Record<Lang, Record<string, string>> = {
  de: {
    smile: 'LÄCHELN', stopSmile: 'NEUTRAL', speak: 'SPRECHEN', whisper: 'FLÜSTERN', shout: 'RUFEN', hum: 'SUMMEN',
    silent: 'STILLE', eyes: 'AUGEN ZU', blink: 'BLINZELN', noBlink: 'NICHT BLINZELN', head: 'KOPF DREHEN', face: 'GESICHT', grimace: 'GRIMASSE', cover: 'HAND VOR DIE KAMERA',
    ok: 'erkannt', noFace: 'Gesicht nicht im Bild. Näher ran oder mehr Licht?', camOff: 'Ohne Kamera: Die Taste steht beim Ziel ({key} zeigt alle)', assist: 'Die Kamera tut sich schwer. Ab jetzt gilt auch die Taste beim Ziel.',
    smileMore: 'Breiter lächeln, ruhig mit Zähnen', smileOk: 'Lächeln erkannt', smileOff: 'Lächeln lockerlassen', neutralOk: 'Neutral',
    louder: 'Etwas lauter, normal sprechen', hear: 'Ich höre dich', muted: 'Mikro stumm oder aus?',
    whisperOk: 'Flüstern gehört', whisperTip: 'Leise ins Mikro flüstern',
    shoutOk: 'Laut genug!', shoutTip: 'Richtig laut rufen',
    humTip: 'Mund zu, „Mmm“ summen, Ton halten', humOk: 'Summen gehört',
    quietOk: 'Still', quietTip: 'Zu laut. Ganz still sein',
    eyesOk: 'Augen zu erkannt', eyesTip: 'Augen ganz schließen',
    blinkNow: 'Einmal kurz blinzeln', blinkTip: 'Augen offen halten', headTip: 'Den echten Kopf drehen', headOk: 'Kopfdrehung erkannt',
    faceOk: 'Gesicht erkannt', coverOk: 'Kamera sieht nichts', coverTip: 'Die Kamera sieht dich noch', listen: 'Hör zu …', yourTurn: 'Jetzt du: summ nach', lampWait: 'Lampe an: warten', grimaceTip: 'Deutlich übertreiben und kurz halten',
  },
  en: {
    smile: 'SMILE', stopSmile: 'NEUTRAL', speak: 'SPEAK', whisper: 'WHISPER', shout: 'SHOUT', hum: 'HUM',
    silent: 'SILENCE', eyes: 'EYES CLOSED', blink: 'BLINK', noBlink: "DON'T BLINK", head: 'TURN HEAD', face: 'FACE', grimace: 'GRIMACE', cover: 'HAND OVER CAMERA',
    ok: 'detected', noFace: 'Face not in view. Move closer or add light?', camOff: 'No camera: the key is shown next to the goal ({key} lists all)', assist: 'The camera is struggling. From now on the key next to the goal counts too.',
    smileMore: 'Smile wider, teeth are fine', smileOk: 'Smile detected', smileOff: 'Let the smile go', neutralOk: 'Neutral',
    louder: 'A bit louder, normal voice', hear: 'I can hear you', muted: 'Mic muted or off?',
    whisperOk: 'Whisper heard', whisperTip: 'Whisper softly into the mic',
    shoutOk: 'Loud enough!', shoutTip: 'Call out loud',
    humTip: 'Mouth closed, hum "mmm", hold the tone', humOk: 'Humming heard',
    quietOk: 'Quiet', quietTip: 'Too loud. Be completely still',
    eyesOk: 'Eyes closed detected', eyesTip: 'Close your eyes fully',
    blinkNow: 'Blink once', blinkTip: 'Keep your eyes open', headTip: 'Turn your real head', headOk: 'Head turn detected',
    faceOk: 'Face detected', coverOk: 'Camera sees nothing', coverTip: 'The camera can still see you', listen: 'Listen …', yourTurn: 'Your turn: hum it back', lampWait: 'Lamp is on: wait', grimaceTip: 'Overdo it and hold it briefly',
  },
};
/** Kurzanleitung je Aufgabe: `how` beim ersten Mal, `stuck` nach ein paar Sekunden ohne Erfolg. */
const HOWTO: Record<Lang, Partial<Record<GoalSense, { how: string[]; stuck: string }>>> = {
  de: {
    smile: { how: ['Schau in die Webcam', 'Mundwinkel hoch, Zähne zeigen', 'Halten, bis der Balken voll ist'], stuck: 'Übertreib ruhig. Licht von vorn hilft, eine Hand vor dem Mund stört.' },
    stopSmile: { how: ['Mund entspannen, ganz neutral schauen'], stuck: 'Lippen locker schließen und kurz so bleiben.' },
    head: { how: ['Beweg deinen echten Kopf, nicht die Maus'], stuck: 'Dreh ihn deutlich zur Seite, etwa zur Schulter.' },
    cover: { how: ['Hand flach vor die Webcam halten', 'Dort lassen, bis der Balken voll ist'], stuck: 'Ganz abdecken, auch ein Zettel oder die Kameraklappe geht.' },
    eyes: { how: ['Augen schließen und zu lassen', 'Hör auf Juna: Sie sagt, wann du sie öffnest'], stuck: 'Kopf gerade halten. Spiegelt die Brille? Bildschirm etwas dunkler stellen.' },
    speak: { how: ['Sprich es einfach laut aus', 'Normale Lautstärke reicht'], stuck: 'Näher ans Mikrofon. Ist im Browser das richtige gewählt?' },
    hum: { how: ['Mund zu, „Mmm“', 'Drei Töne, jeder tiefer als der davor', 'Wie hoch du anfängst, ist egal'], stuck: 'Jeden Ton etwa eine Sekunde halten, dann deutlich tiefer.' },
  },
  en: {
    smile: { how: ['Look into the webcam', 'Corners of the mouth up, show your teeth', 'Hold it until the bar is full'], stuck: 'Feel free to overdo it. Light from the front helps, a hand near your mouth does not.' },
    stopSmile: { how: ['Relax your mouth, neutral face'], stuck: 'Close your lips loosely and stay like that for a moment.' },
    head: { how: ['Move your real head, not the mouse'], stuck: 'Turn it clearly to the side, towards your shoulder.' },
    cover: { how: ['Hold your hand flat over the webcam', 'Keep it there until the bar is full'], stuck: 'Cover it completely. A piece of paper or the camera shutter works too.' },
    eyes: { how: ['Close your eyes and keep them closed', 'Listen to Juna: she says when to open them'], stuck: 'Keep your head straight. Glasses reflecting? Dim the screen a little.' },
    speak: { how: ['Just say it out loud', 'Your normal voice is enough'], stuck: 'Move closer to the microphone. Is the right one selected in the browser?' },
    hum: { how: ['Mouth closed, "mmm"', 'Three notes, each lower than the last', 'Start as high as you like'], stuck: 'Hold each note for about a second, then go clearly lower.' },
  },
};
const KEYS: Record<Lang, { skip: string; replay: string }> = {
  de: { skip: '{key}: überspringen', replay: '{key}: noch mal vorsummen' },
  en: { skip: '{key}: skip', replay: '{key}: hear it again' },
};
/** So lange ohne Erfolg, dann kommen Tipp und Überspringen. */
const STUCK_S = 6;
/** So lange klappt eine Gesichts-Aufgabe insgesamt nicht, dann gelten zusätzlich die Tasten. Nur die Webcam darf nie aufhalten. */
const ASSIST_S = 14;
/** Aufgaben, bei denen eine Taste das Gesicht ersetzen kann. */
const ASSISTED: GoalSense[] = ['smile', 'eyes', 'blink', 'head', 'grimace', 'face', 'cover'];
const SYLL: Record<Lang, string[]> = { de: ['Mor', 'gen', 'rot'], en: ['Mor', 'ning', 'red'] };

const MIC_SENSES: GoalSense[] = ['speak', 'whisper', 'shout', 'hum', 'silent'];

const CSS = `
.coach { position: absolute; right: 22px; top: 34%; width: min(340px, 32vw); padding: 10px 12px 12px; display: none;
  font: 700 max(16px, 1.75vh) 'Courier New', ui-monospace, monospace; color: #f4f0e0; background: rgba(18,16,14,.78);
  border: 2px solid rgba(244,240,224,.55); border-radius: 6px; box-shadow: 0 0 0 1px rgba(0,0,0,.6), 0 6px 18px rgba(0,0,0,.45);
  text-shadow: 0 0 3px rgba(0,0,0,.8); pointer-events: none; }
.coach.on { display: block; }
body.menu-open .coach { visibility: hidden !important; }
.coach .c-how { margin: 8px 0 0; padding: 0 0 0 1.5em; font-weight: 400; font-size: .92em; line-height: 1.3; }
.coach .c-how:empty, .coach .c-tip:empty, .coach .c-keys:empty { display: none; }
.coach .c-tip { margin-top: 8px; padding: 5px 8px; font-size: .88em; font-weight: 400; line-height: 1.3; background: rgba(255,178,74,.18); border-left: 3px solid #ffb24a; }
.coach .c-keys { margin-top: 8px; font-size: .88em; color: #ffd166; }
.coach .c-dot2 { position: absolute; width: 12px; height: 12px; margin: 2px 0 0 -6px; border-radius: 50%; background: #fff; box-shadow: 0 0 6px #fff; display: none; transition: top .08s linear, left .15s linear; }
.coach .c-head { display: flex; align-items: center; gap: 10px; }
.coach .c-cam { width: 64px; height: 48px; object-fit: cover; border-radius: 4px; border: 2px solid rgba(244,240,224,.5); display: none; transform: scaleX(-1); filter: saturate(.6) contrast(1.1); }
.coach.cam .c-cam { display: block; }
.coach.cam.ok .c-cam { border-color: #8fe3a8; }
.coach .c-title { font-size: 1.05em; letter-spacing: .16em; }
.coach .c-dot { display: inline-block; width: 9px; height: 9px; border-radius: 50%; background: #e44; margin-right: 6px; vertical-align: 1px; box-shadow: 0 0 6px #e44; }
.coach.ok .c-dot { background: #8fe3a8; box-shadow: 0 0 6px #8fe3a8; }
.coach .c-bar { position: relative; height: 12px; margin-top: 9px; background: rgba(244,240,224,.14); border: 1px solid rgba(244,240,224,.4); }
.coach .c-fill { position: absolute; left: 0; top: 0; bottom: 0; width: 0; background: #e9c46a; transition: width .08s linear; }
.coach.ok .c-fill { background: #8fe3a8; }
.coach .c-mark { position: absolute; top: -4px; bottom: -4px; width: 3px; background: #fff; box-shadow: 0 0 4px #000; }
.coach .c-status { margin-top: 7px; font-size: .9em; line-height: 1.25; }
.coach.ok .c-status { color: #8fe3a8; }
.coach .c-status::before { content: '✗ '; color: #ff8a7a; }
.coach.ok .c-status::before { content: '✓ '; color: #8fe3a8; }
.coach .c-prog { height: 6px; margin-top: 8px; background: rgba(244,240,224,.14); display: none; }
.coach .c-prog.on { display: block; }
.coach .c-prog i { display: block; height: 100%; width: 0; background: #f4f0e0; }
.coach .c-mel { display: none; height: 70px; margin-top: 10px; position: relative; }
.coach .c-mel.on { display: block; }
.coach .c-note { position: absolute; width: 30%; text-align: center; transition: color .12s, transform .12s; color: rgba(244,240,224,.35); }
.coach .c-note b { display: block; margin: 0 auto 2px; width: 22px; height: 16px; border-radius: 50%; background: currentColor; transform: rotate(-18deg); }
.coach .c-note.lit { color: #ffd166; transform: scale(1.15); }
.coach .c-note.hit { color: #8fe3a8; }
.coach .c-mel-cap { position: absolute; left: 0; right: 0; bottom: -2px; font-size: .78em; text-align: center; opacity: .85; display: none; }
`;

let ctxRef: GameContext | null = null;
let frame: ((dt: number) => void) | null = null;

export default defineModule({
  id: 'sensor.coach',
  priority: 66,
  init(ctx: GameContext) {
    ctxRef = ctx;
    if (typeof document === 'undefined') return;
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);
    const host = document.getElementById('ui-root') ?? document.querySelector('.ui-root') ?? document.body;
    const box = div('coach');
    const head = div('c-head');
    const video = document.createElement('video');
    video.className = 'c-cam'; video.muted = true; video.playsInline = true;
    const title = div('c-title');
    head.append(video, title);
    const bar = div('c-bar'); const fill = div('c-fill'); const mark = div('c-mark'); bar.append(fill, mark);
    const status = div('c-status');
    const prog = div('c-prog'); const progI = document.createElement('i'); prog.append(progI);
    const mel = div('c-mel');
    const notes = MORGENLIED.map((st, i) => {
      const n = div('c-note');
      n.style.left = `${i * 35}%`;
      n.style.top = `${(-st / 7) * 34}px`;
      n.append(document.createElement('b'), document.createTextNode(''));
      mel.append(n);
      return n;
    });
    const melCap = div('c-mel-cap'); mel.append(melCap);
    const pitch = div('c-dot2'); mel.append(pitch);
    const how = document.createElement('ol'); how.className = 'c-how';
    const tip = div('c-tip'); const keys = div('c-keys');
    box.append(head, how, bar, status, prog, mel, tip, keys);
    host.append(box);

    let sense: GoalSense | null = null;
    let goalId = 0;
    /** Ziel, bei dem die Tasten dazukamen: Dort steht der Hinweis. */
    let assistedAt = -1;
    let progress: number | null = null;
    /** Fortschritt ist gerade gestiegen: Das Spiel nimmt an, was kommt, auch mit Nachsicht unter der Schwelle. */
    let roseAt = -Infinity;
    let skip = false;
    /** Stimmschloss: Solange die Lampe brennt, wäre „lauter sprechen“ genau das Falsche. */
    let lock = false, lampOn = false;
    let struggle = 0;
    /** Wie `struggle`, aber ein kurzer Treffer löscht es nicht: Ein flackerndes Erkennen hilft niemandem. */
    let failing = 0;
    const taught = new Set<GoalSense>();
    let melody: { mode: 'demo' | 'you'; t0: number; toneS: number } | null = null;
    const lang = (): Lang => getLang();
    const T = (k: string) => TXT[lang()][k] ?? k;
    /** Kamera-Aufgabe, die gerade eine Taste löst (steht neben dem Ziel). Dann helfen Gesichts-Tipps nicht. */
    const byKey = (s: GoalSense) => CAMERA_SENSES.includes(s) && !ctx.sensors.cameraLive;

    const attachVideo = () => {
      const want = !!sense && CAMERA_SENSES.includes(sense) && !ctx.settings.streamerMode && ctx.sensors.cameraLive;
      const v = want ? ctx.services.tryGet('camera')?.getVideo?.() ?? null : null;
      const stream = v ? (v.srcObject as MediaStream | null) : null;
      if (stream && video.srcObject !== stream) { video.srcObject = stream; void video.play().catch(() => {}); }
      if (!stream && video.srcObject) video.srcObject = null;
      box.classList.toggle('cam', !!stream);
    };

    const show = (s: GoalSense | null) => {
      sense = s;
      progress = null;
      box.classList.toggle('on', !!s || !!melody);
      if (s) title.textContent = T(s);
      struggle = failing = 0;
      const guide = s && !byKey(s) ? HOWTO[lang()][s] : undefined;
      // Anleitung beim ersten Mal; das Spiegelzimmer zeigt sie noch einmal, dort zählt jeder Schritt.
      const first = !!s && (!taught.has(s) || ctx.director.current === 'act1.mirror');
      how.replaceChildren(...(guide && first ? guide.how.map((x) => { const li = document.createElement('li'); li.textContent = x; return li; }) : []));
      if (s) taught.add(s);
      tip.textContent = ''; keys.textContent = '';
      attachVideo();
    };

    ctx.bus.on('story:goal', (g: StoryGoal) => {
      if (g.clear) { if (g.id === goalId) { goalId = 0; show(null); } return; }
      goalId = g.id;
      skip = g.skip === true;
      lock = g.rule === 'voiceLock';
      // „Ein Wort“ zählt selbst und sichtbar mit. Der Pegel hier hielte ein kurzes Wort für zu leise.
      show(g.kind === 'do' && g.rule !== 'word' && g.sense && (CAMERA_SENSES.includes(g.sense) || MIC_SENSES.includes(g.sense)) ? g.sense : null);
    });
    ctx.bus.on('coach:progress', (p) => { if (p.value !== null && p.value > (progress ?? 0)) roseAt = ctx.time.realNow; progress = p.value; });
    ctx.bus.on('coach:melody', (m) => {
      melody = m.mode === 'off' ? null : { mode: m.mode, t0: ctx.time.realNow, toneS: m.toneS ?? 0.7 };
      if (m.mode === 'you') ctx.services.tryGet('mic')?.live.sys.melody.reset();
      SYLL[lang()].forEach((t, i) => { notes[i].lastChild!.textContent = t; });
      if (melody && !sense) title.textContent = T('hum');
      box.classList.toggle('on', !!sense || !!melody);
    });
    ctx.bus.on('horror:event' as never, (e: { type: string; id?: string; value?: number; visible?: boolean; on?: boolean }) => {
      if (e.type === 'lamp') lampOn = e.on === true;
      if (e.type === 'meter' && e.id === 'smile') progress = e.visible ? e.value ?? 0 : null;
    });
    const hide = () => { goalId = 0; melody = null; lampOn = false; show(null); };
    ctx.bus.on('phase:change', hide);
    ctx.bus.on('game:start', ({ newGame }) => { if (newGame) taught.clear(); hide(); });

    let acc = 0;
    frame = (dt: number) => {
      if (!sense && !melody) return;
      acc += dt;
      if (acc < 1 / 30) return;
      const step = acc;
      acc = 0;
      const menu = ctx.services.tryGet('ui')?.isMenuOpen?.() ?? false;
      box.style.visibility = menu ? 'hidden' : '';
      const v = read(ctx, sense, T), hush = lock && lampOn;
      if (hush) { v.ok = false; v.text = T('lampWait'); }
      if (!hush && !v.ok && sense && ctx.time.realNow - roseAt < 0.25) {
        if (sense === 'smile') { v.ok = true; v.text = T('smileOk'); }
        if (sense === 'speak' || sense === 'whisper') { v.ok = true; v.text = T('hear'); }
      }
      if (sense && !menu && melody?.mode !== 'demo') {
        // Beim Summen zählt das Lied, nicht der einzelne Ton: Zeit läuft weiter, bis das Ziel weg ist.
        struggle = hush || v.ok && sense !== 'hum' ? 0 : struggle + step;
        failing = hush || v.ok ? Math.max(0, failing - step * 2) : failing + step;
        if (failing > ASSIST_S && !byKey(sense)) {
          failing = 0;
          if (sense === 'stopSmile') ctx.services.tryGet('camera')?.learnNeutral();
          else if (ASSISTED.includes(sense) && !ctx.sensors.cameraAssist) { ctx.sensors.setCameraAssist(true); assistedAt = goalId; }
        }
        const stuck = assistedAt === goalId || struggle > (sense === 'hum' ? STUCK_S * 1.5 : STUCK_S);
        setText(tip, stuck ? (byKey(sense) ? T('camOff').replace('{key}', ctx.input.label('help')) : assistedAt === goalId ? T('assist') : HOWTO[lang()][sense]?.stuck ?? '') : tip.textContent ?? '');
        const pad = ctx.input.device === 'pad';
        const k = [melody?.mode === 'you' ? KEYS[lang()].replay.replace('{key}', pad ? ctx.input.label('replay') : 'R') : '', (stuck || keys.dataset.skip === String(goalId)) && skip ? KEYS[lang()].skip.replace('{key}', pad ? ctx.input.label('skip') : 'ENTER') : ''].filter(Boolean).join('   ');
        if (stuck && skip) keys.dataset.skip = String(goalId);
        setText(keys, k);
      } else setText(keys, '');
      box.classList.toggle('ok', v.ok);
      if (v.bar === null) bar.style.display = 'none';
      else {
        bar.style.display = '';
        fill.style.width = `${Math.round(v.bar * 100)}%`;
        mark.style.display = v.mark === null ? 'none' : '';
        if (v.mark !== null) mark.style.left = `calc(${(v.mark * 100).toFixed(1)}% - 1px)`;
      }
      status.textContent = v.text;
      prog.classList.toggle('on', progress !== null);
      if (progress !== null) progI.style.width = `${Math.round(Math.min(1, Math.max(0, progress)) * 100)}%`;
      // melody
      mel.classList.toggle('on', !!melody);
      if (melody) {
        let lit = -1, hit = 0;
        if (melody.mode === 'demo') {
          pitch.style.display = 'none';
          const el = (ctx.time.realNow - melody.t0) / melody.toneS;
          lit = el < MORGENLIED.length + 1 ? Math.min(MORGENLIED.length - 1, Math.floor(el)) : -1;
          melCap.style.display = 'block'; melCap.textContent = '';
          if (!sense) status.textContent = T('listen');
          if (!sense) box.classList.remove('ok');
        } else {
          const tr = ctx.services.tryGet('mic')?.live.sys.melody;
          hit = tr?.contour(MORGENLIED) ?? 0;
          // Eigene Tonhöhe als Punkt neben der Treppe, damit man hört und sieht, wohin es geht.
          const cur = ctx.sensors.mic.humming ? tr?.current(MORGENLIED) ?? null : null;
          pitch.style.display = cur === null ? 'none' : 'block';
          if (cur !== null) {
            pitch.style.top = `${Math.max(-6, Math.min(48, (-cur / 7) * 34))}px`;
            pitch.style.left = `${(Math.max(1, hit) - 1) * 35 + 26}%`;
          }
          if (!sense) status.textContent = T('yourTurn');
        }
        notes.forEach((n, i) => { n.classList.toggle('lit', i === lit); n.classList.toggle('hit', i < hit); });
      }
    };
  },
  lateUpdate(dt: number) { frame?.(dt); },
  dispose() { frame = null; ctxRef = null; },
});

interface Reading { ok: boolean; bar: number | null; mark: number | null; text: string }

function read(ctx: GameContext, sense: GoalSense | null, T: (k: string) => string): Reading {
  const cam = ctx.sensors.camera;
  const mic = ctx.sensors.mic;
  const mock = !ctx.sensors.cameraLive; // Tasten statt Kamera
  if (!sense) return { ok: false, bar: null, mark: null, text: '' };
  if (CAMERA_SENSES.includes(sense) && !mock && !cam.faceVisible && sense !== 'eyes' && sense !== 'cover') return { ok: false, bar: null, mark: null, text: T('noFace') };
  switch (sense) {
    case 'smile':
    case 'stopSmile': {
      const thr = ctx.services.tryGet('camera')?.signals.expression.smileThreshold ?? 0.3;
      // Bar: threshold sits at 45 %, so "how far am I" is visible.
      const barV = Math.min(1, cam.smile / (thr / 0.45));
      if (sense === 'smile') return { ok: cam.smiling, bar: barV, mark: 0.45, text: cam.smiling ? T('smileOk') : T('smileMore') };
      return { ok: !cam.smiling, bar: barV, mark: 0.45, text: cam.smiling ? T('smileOff') : T('neutralOk') };
    }
    case 'eyes': return { ok: cam.eyesClosed, bar: null, mark: null, text: cam.eyesClosed ? T('eyesOk') : cam.faceVisible || mock ? T('eyesTip') : T('noFace') };
    case 'cover': { const ok = cameraBlind(ctx); return { ok, bar: null, mark: null, text: ok ? T('coverOk') : T('coverTip') }; }
    case 'blink': return { ok: cam.eyesClosed, bar: null, mark: null, text: T('blinkNow') };
    case 'noBlink': return { ok: !cam.eyesClosed, bar: null, mark: null, text: T('blinkTip') };
    case 'head': {
      const y = Math.max(-1, Math.min(1, cam.head.yaw / 0.6));
      const ok = Math.abs(cam.head.yaw) > 0.3 || cam.lookingAway;
      return { ok, bar: (y + 1) / 2, mark: null, text: ok ? T('headOk') : T('headTip') };
    }
    case 'face': return { ok: cam.faceVisible, bar: null, mark: null, text: cam.faceVisible ? T('faceOk') : T('noFace') };
    case 'grimace': return { ok: !!cam.grimace, bar: null, mark: null, text: cam.grimace ? T('ok') : T('grimaceTip') };
    default: break;
  }
  // microphone
  if (mic.muted || mic.status === 'denied' || mic.status === 'error') return { ok: false, bar: 0, mark: null, text: T('muted') };
  const sig = ctx.services.tryGet('mic')?.signals();
  const an = ctx.services.tryGet('mic')?.live.sys.analyzer;
  // Bar in dB over the room floor; 0..40 dB.
  const rel = sig ? Math.max(0, sense === 'silent' ? sig.overRoom : sig.relDb) : mic.level * 40;
  const barV = Math.min(1, rel / 40);
  const at = (db: number) => Math.min(1, db / 40);
  const vc = mic.voiceClass;
  switch (sense) {
    case 'speak': { const ok = vc === 'speech' || vc === 'shout' || vc === 'whisper' || mic.speaking; return { ok, bar: barV, mark: an ? at(an.th.breathMaxRel) : null, text: ok ? T('hear') : T('louder') }; }
    case 'whisper': { const ok = vc === 'whisper' || vc === 'speech' || mic.speaking; return { ok, bar: barV, mark: an ? at(an.th.breathMaxRel) : null, text: ok ? T('whisperOk') : T('whisperTip') }; }
    case 'shout': { const ok = vc === 'shout' || mic.level > 0.7; return { ok, bar: barV, mark: an ? at(an.shoutRel) : null, text: ok ? T('shoutOk') : T('shoutTip') }; }
    case 'hum': return { ok: mic.humming, bar: barV, mark: null, text: mic.humming ? T('humOk') : T('humTip') };
    case 'silent': { const ok = vc === 'silent' || vc === 'breath'; return { ok, bar: barV, mark: an ? at(an.th.quietRel) : null, text: ok ? T('quietOk') : T('quietTip') }; }
    default: return { ok: false, bar: null, mark: null, text: '' };
  }
}

function setText(n: HTMLElement, s: string): void { if (n.textContent !== s) n.textContent = s; }
function div(cls: string): HTMLDivElement { const d = document.createElement('div'); d.className = cls; return d; }

/** For tests. */
export function _coachContext(): GameContext | null { return ctxRef; }
