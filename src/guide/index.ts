/**
 * Zielanzeige: sagt dem Spieler jederzeit, was er als Nächstes tun soll.
 *
 * - Die Story meldet Ziele als Bus-Ereignis `story:goal` (src/story/script.ts: goal, reach, interact, speech).
 * - Oben links das Ziel, im Trockenlauf mit der passenden Taste, darunter höchstens eine weitere Zeile. In Akt 1 bleibt
 *   es stehen, nachts geht es nach dem Lesen weg (Attention in logic.ts) und kommt auf Q oder beim Feststecken wieder.
 * - Im Bild eine Markierung in Camcorder-Schrift, die durch die richtigen Türen zum Ziel führt
 *   (world.waypoint). Akt 1 zeigt sie sofort, später erst, wenn man feststeckt oder Q/Tab drückt.
 * - Wer lange nicht weiterkommt, bekommt einen Tipp.
 * - Jede Situation hat eine Regelkarte (rules.ts), jeder Abschnitt der Nacht ein „Wozu“ (why.ts), und jede Änderung der
 *   Prozentzahl einen Grund (cause.ts).
 */
import * as THREE from 'three';
import { defineModule, rulesFor, type GameContext } from '@core';
import type { GoalSense, StoryGoal } from '../story/script';
import { CAMERA_SENSES, WHERE, dryKey, headKeys, goText } from './places';
import { Attention, hintFor, HUSH_FROM, HUSH_S, PERCENT_STAYS, pickExtras, readFor, showWay, staysOpen, StuckMeter } from './logic';
import { agendaFor } from './agenda';
import { Lessons, type LessonId } from './lessons';
import { tr } from '../i18n/lang';
import { ruleText, signText, SIGNS_TOLD, type RuleId, type Sign } from './rules';
import { whyFor } from './why';
import { causeText, ChangeLog, JUDGED, verdict } from './cause';

const ACT_NUM: Record<string, number> = { boot: 0, act1: 1, act2: 2, act3: 3, act4: 4, ending: 5 };
const ASK_SECONDS = 8;
/** So lange steht eine neue Regelkarte im Kasten, und so lange das Wozu zu Beginn eines Abschnitts (s). */
const RULE_SECONDS = 14, WHY_SECONDS = 9;
/** So lange steht der Tagesplan, wenn etwas abgehakt wurde (s). */
const PLAN_SECONDS = 6;
/** War die Karte schon während der Erklärung zu sehen, bleibt sie nach Beginn nur noch so lange (s). */
const REMIND_SECONDS = 9;
/** So lange geht zu Beginn das Wozu vor, auch wenn schon eine Regel angekündigt ist (s). */
const WHY_FIRST_SECONDS = 7;
/** Ein erklärter Lampen- oder Augenwechsel bleibt höchstens so lange stehen (s). */
const SIGN_SECONDS = 7;

let lateTick: ((dt: number) => void) | null = null;

export default defineModule({
  id: 'guide',
  priority: 65,
  init(ctx: GameContext) {
    let goal: (StoryGoal & { phase: string | null; at: number }) | null = null;
    let askedAt = -Infinity;
    let lastAgenda = '';
    /** Bis dahin spricht gerade jemand (Spielzeit). */
    let talkUntil = 0;
    let torch = false;
    const stuck = new StuckMeter();
    const eye = new Attention();
    /** Regelkarte: angekündigt oder vom laufenden Ziel. `ruleAt` = wann sie zum ersten Mal zu sehen war. */
    let briefed: RuleId | null = null;
    let ruleAt = new Map<RuleId, number>();
    let briefedAt = 0;
    let phaseAt = 0;
    let count: string | undefined;
    let sign: { text: string; at: number } | null = null;
    let signs = 0;
    const changes = new ChangeLog();
    /** Laufende Mechaniken und der Stand der Prozente vor der ersten. */
    const running = new Set<string>();
    let before = 0;
    const ui = () => ctx.services.tryGet('ui');

    // ---------------------------------------------------------------- Ziele von der Story
    ctx.bus.on('story:goal', (g) => {
      if (g.clear) { if (goal?.id === g.id) { goal = null; count = undefined; sign = null; } return; }
      if (g.rule !== goal?.rule) signs = 0;
      if (g.rule && briefed === g.rule) ruleAt.set(g.rule, ctx.time.now - RULE_SECONDS + REMIND_SECONDS);
      count = undefined; sign = null; briefed = null;
      goal = { ...g, phase: ctx.director.current, at: ctx.time.now };
      stuck.reset(ctx.time.now);
    });
    ctx.bus.on('story:line', (l) => { talkUntil = ctx.time.now + l.seconds + 1.5; });
    ctx.bus.on('world:flashlight', ({ on }) => { torch = on; });
    ctx.bus.on('guide:brief', ({ rule }) => { briefed = rule; briefedAt = ctx.time.now; });
    ctx.bus.on('horror:scare', ({ intensity }) => {
      if (intensity < HUSH_FROM) return;
      eye.hush(ctx.time.now);
      changes.hold(HUSH_S, ctx.time.now);
    });
    ctx.bus.on('guide:count', ({ text }) => { count = text; });
    ctx.bus.on('completeness:change', ({ from, to, kind }) => {
      if (ctx.director.act === 'boot' || (kind === null && !(to > from && to === ctx.completeness.floor))) return;
      // Dass die Untergrenze mit der Zeit steigt, muss man einmal gesagt bekommen, nicht in jedem Abschnitt.
      if (kind === null) { if (ctx.flags.get('ui_floor_told')) return; ctx.flags.set('ui_floor_told', true); }
      changes.add(to - from, causeText(kind, ctx.director.current), ctx.time.now);
    });
    ctx.bus.on('horror:event', (e) => {
      if (e.type === 'lamp' || e.type === 'eye_sign') {
        const s: Sign = e.type === 'lamp' ? (e.on ? 'lampOn' : 'lampOff') : e.open ? 'eyeOpen' : 'eyeShut';
        const text = signText(goal?.rule, s);
        sign = text && signs++ < SIGNS_TOLD ? { text, at: ctx.time.now } : null;
      } else if (e.type === 'mechanic' && JUDGED.has(e.id)) {
        if (e.state === 'started') { if (!running.size) before = ctx.completeness.value; running.add(e.id); return; }
        running.delete(e.id);
        if (e.state === 'passed' && !running.size) changes.note(verdict(ctx.completeness.value - before), ctx.time.now);
      }
    });
    const reset = () => {
      briefed = null; ruleAt = new Map(); count = undefined; sign = null; signs = 0; changes.reset(); running.clear(); phaseAt = ctx.time.now;
      goal = null; askedAt = -Infinity; talkUntil = 0; lessons.reset(); eye.reset();
    };
    ctx.bus.on('game:start', reset);
    ctx.bus.on('player:respawn', reset);
    ctx.bus.on('phase:change', () => {
      // Ziele gehören ihrem Abschnitt. Der neue Abschnitt meldet sein Ziel selbst.
      if (goal && goal.phase !== ctx.director.current) goal = null;
      briefed = null; ruleAt = new Map(); signs = 0; running.clear(); phaseAt = ctx.time.now;
      const agenda = agendaFor(ctx.director.current ?? '');
      const key = JSON.stringify(agenda);
      if (key !== lastAgenda) { lastAgenda = key; ui()?.setTasks?.(agenda); }
    });

    // ---------------------------------------------------------------- Markierung im Bild
    const host = document.getElementById('ui-root') ?? document.body;
    const mark = document.createElement('div');
    mark.className = 'guide-mark';
    const icon = document.createElement('span'); icon.className = 'gm-icon';
    const label = document.createElement('span'); label.className = 'gm-label';
    mark.append(icon, label);
    host.append(mark);
    const hideMark = () => mark.classList.remove('on');

    // ---------------------------------------------------------------- Einweisung: eine Taste, wenn sie gebraucht wird
    const lessons = new Lessons((id) => ctx.flags.get(`lesson_${id}`) === true, (id) => ctx.flags.set(`lesson_${id}`, true));
    const card = document.createElement('div');
    card.className = 'lesson';
    host.append(card);
    let cardKey = '';
    const lessonText = (id: LessonId): { keys: string[]; text: string } => {
      const pad = ctx.input.device === 'pad', k = (a: string) => ctx.input.label(a);
      switch (id) {
        case 'look': return { keys: [pad ? tr('Rechter Stick') : tr('Maus')], text: tr('Sieh dich um') };
        case 'move': return { keys: pad ? [tr('Linker Stick')] : ['forward', 'left', 'back', 'right'].map(k), text: tr('Geh zur Markierung') };
        case 'run': return { keys: [k('run')], text: pad ? tr('Rennen') : tr('Halten: rennen') };
        case 'hint': return { keys: [k('hint')], text: tr('Zeigt Ziel, Weg und Regeln') };
        case 'torch': return { keys: [k('flashlight')], text: tr('Taschenlampe an und aus') };
      }
    };
    const drawLesson = (id: LessonId | null): void => {
      const l = id && lessonText(id);
      const key = l ? `${id}|${l.keys.join()}` : '';
      if (key === cardKey) return;
      cardKey = key;
      card.classList.toggle('on', !!l);
      if (!l) return;
      card.replaceChildren(...l.keys.map((t) => Object.assign(document.createElement('kbd'), { textContent: t })), Object.assign(document.createElement('span'), { textContent: l.text }));
    };

    const v = new THREE.Vector3();
    const camSpace = new THREE.Vector3();
    const lifted = new THREE.Vector3();
    let acc = 0;
    let lastPushed = '';

    lateTick = (dt: number) => {
      const now = ctx.time.now;
      const u = ui();
      const g = goal && goal.phase === ctx.director.current ? goal : null;
      if (ctx.input.wasPressed('hint')) askedAt = now;
      const asked = now - askedAt < ASK_SECONDS;

      // Wegpunkt und Abstand
      const world = ctx.services.tryGet('world');
      const wp = g?.target ? world?.waypoint?.(g.target) ?? fallbackPoint(ctx, g.target) : null;
      const feet = ctx.player.position;
      const dist = wp ? Math.hypot(wp.point.x - feet.x, wp.point.z - feet.z) : null;
      const stuckFor = g ? stuck.update(now, dist) : 0;
      const act = ACT_NUM[ctx.director.act] ?? 1;
      const timing = { act, age: g ? now - g.at : 0, stuck: stuckFor / rulesFor(ctx.settings.difficulty).hintAfter, asked, eyesClosed: ctx.sensors.camera.eyesClosed };

      // Kasten oben links (alle 0,1 s reicht)
      acc += dt;
      if (acc >= 0.1) {
        acc = 0;
        const night = act >= 2 && act <= 4;
        const rule = g?.rule ?? briefed ?? undefined;
        if (g?.rule && !ruleAt.has(g.rule)) ruleAt.set(g.rule, now);
        // Mit geschlossenen Augen liest niemand: Die Frist der Karte läuft erst weiter, wenn sie zu sehen ist.
        else if (g?.rule && ctx.sensors.camera.eyesClosed) ruleAt.set(g.rule, ruleAt.get(g.rule)! + 0.1);
        const why = night ? whyFor(ctx.director.current, !ctx.flags.get('morning_seen')) : undefined;
        const young = now - phaseAt;
        // Eine angekündigte Regel steht schon während der Erklärung da und kommt zu Beginn noch einmal kurz.
        const announced = !g && !!briefed && now - briefedAt < RULE_SECONDS + (why ? WHY_FIRST_SECONDS : 0) && !(why && young < WHY_FIRST_SECONDS);
        const ruleOn = !!rule && (asked || announced || (!!g?.rule && now - ruleAt.get(g.rule)! < RULE_SECONDS));
        const whyOn = !!why && (asked || (!ruleOn && young < WHY_SECONDS));
        // Zwischen zwei Aufgaben sagt der Kasten, dass gerade nur zugehört wird. Sonst sucht man in der Nacht nach einer Aufgabe, die es noch nicht gibt.
        const quiet = act >= 1 && act <= 4 && now < talkUntil;
        const base = g ? describe(ctx, g, timing) : quiet ? { id: -1, text: tr('Hör zu'), quiet: true } : null;
        const signOn = sign && now - sign.at < SIGN_SECONDS ? sign.text : undefined;
        const hint = (base as { hint?: string } | null)?.hint;
        const pinned = ctx.settings.hudPinned;
        eye.watch('goal', g?.id, readFor(g ? base!.text : ''), now);
        eye.watch('text', g ? base!.text : undefined, readFor(g ? base!.text : ''), now);
        eye.watch('count', count, 2.5, now);
        eye.watch('way', g && act >= 2 && showWay(g, timing) ? g.id : undefined, 5, now);
        const extras = pickExtras({ sign: !!signOn, rule: ruleOn, hint: eye.tip(hint, now) || (asked && !!hint), why: whyOn, detail: !!(base as { detail?: string } | null)?.detail }, asked);
        const urgent = !!g && staysOpen(g);
        const on = !!base && (urgent || (!eye.quiet(now) && (asked || eye.open(now) || extras.some((x) => x !== 'detail') || (!!g && (pinned || act <= 1)))));
        const view = base && { ...base, count, sign: signOn, rule: rule && ruleText(rule), ruleOn, why, whyOn, extras, on, asked };
        const change = changes.view(now);
        u?.setHud?.({
          change,
          hush: eye.quiet(now),
          planOn: act === 1 && (asked || young < PLAN_SECONDS),
          percentOn: !!change || asked || pinned || ctx.completeness.value >= PERCENT_STAYS,
          coached: !!g?.sense,
        });
        const key = JSON.stringify(view);
        if (key !== lastPushed) { lastPushed = key; u?.setObjective?.(view); }
      }

      // Markierung
      const menu = u?.isMenuOpen?.() ?? false;
      const way = !!g && showWay(g, timing);
      const me = ctx.player;
      drawLesson(lessons.update({
        dt, act, dist, torch, yaw: me.yaw, pitch: me.pitch, x: feet.x, z: feet.z,
        free: !menu && act >= 1 && act <= 4 && ctx.input.enabled && !me.movementLocked && !g?.sense && !ctx.time.paused && !document.body.classList.contains('film-on'),
        wayHidden: !!g?.target && g.kind !== 'do' && !g.hiddenWay && !way,
        pressed: (a) => ctx.input.wasPressed(a),
      }));
      if (!g || !wp || menu || ctx.player.movementLocked || !way || (wp.final && dist !== null && dist < 1.1)) { hideMark(); return; }
      const cam = ctx.render.camera;
      const p = wp.final && !g.target!.startsWith('zone.') ? lifted.copy(wp.point).setY(wp.point.y + 0.35) : wp.point;
      v.copy(p).project(cam);
      camSpace.copy(p).applyMatrix4(cam.matrixWorldInverse);
      const behind = camSpace.z > 0;
      let x = v.x, y = v.y;
      if (behind) { x = -x; y = -y; }
      const W = host.clientWidth || window.innerWidth, H = host.clientHeight || window.innerHeight;
      const edge = behind || Math.abs(x) > 0.92 || y > 0.85 || y < -0.92;
      const m = wp.final ? Math.round(dist ?? 0) : null;
      label.textContent = wp.final ? `${m} m` : tr('hier entlang');
      if (edge) {
        // An den Bildrand schieben, Pfeil zeigt hin.
        if (behind) {
          // Hinter dir: Pfeil links oder rechts auf halber Höhe, „umdrehen“.
          x = (x < 0 ? -1 : 1) * 0.88; y = 0;
        } else {
          const k = Math.min(0.88 / Math.max(1e-3, Math.abs(x)), 0.8 / Math.max(1e-3, Math.abs(y)));
          x *= k; y *= k;
        }
        y = Math.max(-0.55, Math.min(0.7, y)); // nicht unter die Kästen in den Ecken
        const ang = Math.atan2(-y, x); // Bildschirm: y nach unten
        icon.textContent = '➤';
        icon.style.transform = `rotate(${ang}rad)`;
        mark.classList.add('edge');
      } else {
        icon.textContent = '▼';
        icon.style.transform = '';
        mark.classList.remove('edge');
      }
      mark.style.left = `${((x + 1) / 2) * W}px`;
      mark.style.top = `${((1 - y) / 2) * H - (edge ? 0 : 18)}px`;
      mark.classList.add('on');
    };
  },
  lateUpdate(dt: number) { lateTick?.(dt); },
});

/** Ohne world.waypoint (ältere Welt, Platzhalter): direkt aufs Ziel zeigen. */
function fallbackPoint(ctx: GameContext, name: string): { point: THREE.Vector3; final: boolean } | null {
  const o = ctx.services.tryGet('world')?.getObject?.(name);
  if (!o) return null;
  const point = name.startsWith('zone.') ? new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()) : o.getWorldPosition(new THREE.Vector3());
  return { point, final: true };
}

function describe(ctx: GameContext, g: StoryGoal, t: Parameters<typeof showWay>[1]) {
  const byKey = (s: GoalSense) => ctx.sensors.mode === 'mock' || (CAMERA_SENSES.includes(s) && ctx.sensors.faceKeys);
  let text = g.text ?? '';
  let detail: string | undefined;
  if (g.kind === 'use' && g.hiddenWay) text = g.text ?? text; // ein Rätsel: nicht verraten, wo
  else if (g.kind === 'use') {
    text = g.text ?? g.prompt ?? tr('Benutzen');
    const where = g.target ? WHERE[g.target] : undefined;
    if (where) detail = cap(where); // die Taste steht am Gegenstand, sobald man ihn ansieht
  } else if (g.kind === 'go' && !g.text && g.target) text = goText(g.target);
  return {
    id: g.id,
    text,
    detail,
    key: g.sense && byKey(g.sense) ? (g.rule === 'mirrorCopy' || g.rule === 'mirrorLead' ? headKeys(ctx.input.device) : dryKey(g.sense, ctx.input.device)) : undefined,
    hint: hintFor(g, t, ctx.input.label('interact')),
  };
}

function cap(s: string): string { return s.charAt(0).toUpperCase() + s.slice(1); }
