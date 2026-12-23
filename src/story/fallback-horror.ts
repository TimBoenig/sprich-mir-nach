/**
 * Minimal versions of the six situations (HorrorApi), used only while src/horror does not
 * provide the 'horror' service. Rules and values follow story.md §12; feel/visuals are basic.
 */
import type { BlindFake, GameContext, HorrorApi, SituationResult } from '@core';
import { Script } from './script';
import { line, speakSeconds } from './lines';

const loud = (ctx: GameContext) => {
  const m = ctx.sensors.mic;
  return !['silent', 'breath'].includes(m.voiceClass) || m.speaking || m.humming || m.level > 0.35;
};

export function createFallbackHorror(ctx: GameContext): HorrorApi {
  let gen = 0;
  const run = async (body: (alive: () => boolean, s: Script) => Promise<SituationResult>): Promise<SituationResult> => {
    const my = ++gen;
    const s = new Script(ctx, ctx.director.current ?? '');
    return body(() => my === gen && s.alive, s);
  };
  const gaveSince = (start: number) => Math.max(0, ctx.completeness.value - start);
  const ui = () => ctx.services.get('ui');

  const api: HorrorApi = {
    async blindPhase({ duration, fakes = [], lines = [] }) {
      return run(async (alive, s) => {
        const start = ctx.completeness.value;
        ui().notice(line('A1_LIC_11').text, 'system');
        await ui().fade?.(1, 0.6);
        let opened = false;
        let realNow = false;
        const stop = s.every((dt) => {
          if (realNow) return;
          if (!ctx.sensors.camera.eyesClosed && ctx.sensors.camera.faceVisible) {
            if (!opened) { opened = true; ctx.completeness.give('give.eyesOpen', 5); ctx.bus.emit('horror:scare', { id: 'blind.open', intensity: 1 }); ui().fade?.(0, 0.1); }
            ctx.completeness.giveRate('give.eyesOpen', 3, dt);
          }
        });
        // spread story lines and fakes over the duration
        const beats: (() => Promise<void>)[] = [
          ...lines.map((id) => () => s.say(id)),
          ...fakes.map((f) => () => fake(s, f)),
        ];
        const gap = duration / (beats.length + 1);
        try {
          for (const b of beats) { await s.wait(gap * 0.6); await b(); }
          await s.wait(Math.max(1, duration - (gap * 0.6 + 2) * beats.length));
          await s.hum('full');
          realNow = true;
          await s.say('A2_BLI_04', { hum: false });
        } finally { stop(); await ui().fade?.(0, 0.4); }
        void alive;
        return { ok: !opened, gave: gaveSince(start) };
      });
    },

    async listen({ duration, until, provocations = [] }) {
      return run(async (_alive, s) => {
        const start = ctx.completeness.value;
        s.cue('lamp.on:all'); s.sub('SUB_06');
        let half = 0;
        const stop = s.every((dt) => { if (loud(ctx)) { half += dt; while (half >= 0.5) { half -= 0.5; ctx.completeness.give('give.noise', 2); } } });
        try {
          const gap = duration / (provocations.length + 1);
          let t = 0;
          for (const p of provocations) {
            if (until?.()) break;
            await s.wait(gap * 0.7); t += gap * 0.7;
            if (p.startsWith('clip:')) await s.clip(p.slice(5)); else await s.say(p);
            t += 2;
          }
          await s.until(() => !!until?.(), Math.max(1, duration - t));
        } finally { stop(); s.cue('lamp.off:all'); }
        return { ok: gaveSince(start) === 0, gave: gaveSince(start) };
      });
    },

    async blinkRoom({ id, goal, humAllowed = true, listen = false }) {
      return run(async (_alive, s) => {
        const start = ctx.completeness.value;
        let steps = 0;
        const off = ctx.bus.on('sensor:blink', () => {
          if (humAllowed && ctx.sensors.mic.humming) return;
          steps++;
          ctx.completeness.give('give.blink', 1);
          s.cue(`blanks.advance:${id}`, { steps });
        });
        let half = 0;
        const stop = listen ? s.every((dt) => { if (loud(ctx)) { half += dt; if (half >= 0.5) { half = 0; ctx.completeness.give('give.noise', 2); } } }) : () => {};
        try {
          const ok = await s.until(() => goal() || steps >= 8, ctx.services.isStub('world') ? 25 : null);
          if (steps >= 8 && !goal()) { api.blankReached?.(id); return { ok: false, gave: gaveSince(start) }; }
          void ok;
        } finally { off(); stop(); }
        return { ok: true, gave: gaveSince(start) };
      });
    },

    async voiceLock({ id, door, seconds, listen = false }) {
      return run(async (_alive, s) => {
        const start = ctx.completeness.value;
        let lampOn = false;
        const stopLamp = listen ? s.every(() => { const on = Math.floor(ctx.time.now / 6) % 2 === 0; if (on !== lampOn) { lampOn = on; s.cue(on ? `lamp.on:${id}` : `lamp.off:${id}`); } }) : () => {};
        let acc = 0, half = 0, failedOnce = false;
        const stop = s.every((dt) => {
          const c = ctx.sensors.mic.voiceClass;
          const voiced = c === 'speech' || c === 'shout' || (ctx.sensors.mode === 'mock' && ctx.sensors.mic.speaking && c !== 'whisper');
          if (lampOn && loud(ctx)) { half += dt; if (half >= 0.5) { half = 0; ctx.completeness.give('give.noise', 2); } }
          if (voiced) acc += dt;
          else if (c === 'whisper' && !failedOnce) { failedOnce = true; void s.say('A2_REG_06', { wait: false }); }
        });
        const nag = s.every(() => {});
        try {
          let lastNag = -99;
          await s.until(() => {
            if (ctx.time.now - lastNag > 8 && acc < seconds) { lastNag = ctx.time.now; void s.say('A2_REG_04', { wait: false }).catch(() => {}); }
            return acc >= seconds;
          });
          await s.say('A2_REG_05');
          s.cue(`door.open:${door}`);
        } finally { stop(); stopLamp(); nag(); }
        return { ok: true, gave: gaveSince(start) };
      });
    },

    async dontLook({ goal }) {
      return run(async (_alive, s) => {
        const start = ctx.completeness.value;
        s.cue('eye.open');
        let saidThanks = false;
        const stop = s.every((dt) => {
          const c = ctx.sensors.camera;
          if (c.faceVisible && !c.lookingAway && !c.eyesClosed) {
            ctx.completeness.giveRate('give.looked', 4, dt);
            if (!saidThanks) { saidThanks = true; void s.say('A3_SIE_08', { wait: false }).catch(() => {}); }
          }
        });
        try { await s.until(goal, ctx.services.isStub('world') ? 20 : null); } finally { stop(); s.cue('eye.close'); }
        return { ok: gaveSince(start) === 0, gave: gaveSince(start) };
      });
    },

    async smileGate({ duration, eyesClosedLast = 0, distractions = true }) {
      return run(async (_alive, s) => {
        const start = ctx.completeness.value;
        for (let attempt = 0; ; attempt++) {
          let broke = false;
          let t = 0;
          const beats: [number, string][] = [[5, 'A3_LAE_05'], [12, 'A3_LAE_06'], [18, 'A3_LAE_07'], [duration - eyesClosedLast, 'A3_LAE_08']];
          const said = new Set<number>();
          await s.until(() => ctx.sensors.camera.smiling, 30);
          const stop = s.every((dt) => {
            t += dt;
            const c = ctx.sensors.camera;
            const needEyes = t >= duration - eyesClosedLast;
            if (!c.smiling || (needEyes && t > duration - eyesClosedLast + 1.5 && !c.eyesClosed)) broke = true;
            for (const [at, id] of beats) if (t >= at && !said.has(at)) { said.add(at); void s.say(id, { wait: false }).catch(() => {}); if (at === 5) s.cue('light.off'); if (at === 12 && distractions) s.cue('blank.lens'); }
          });
          await s.until(() => broke || t >= duration);
          stop();
          if (!broke || attempt >= 4) break;
          ctx.completeness.give('give.smile', 5);
          await s.say('A3_LAE_09');
          await s.say('A3_LAE_10');
          s.cue('light.on');
        }
        await s.say('A3_LAE_11');
        return { ok: true, gave: gaveSince(start) };
      });
    },

    async exitDoor() {
      const r = await run(async (_alive, s) => {
        const c = ctx.sensors.camera;
        await s.say('A4_TUE_01');
        await s.say('A4_TUE_02'); await s.until(() => c.smiling, 12); await s.wait(1);
        await s.say('A4_TUE_03'); await s.speech(1, 12); await s.clip('NAME');
        await s.say('A4_TUE_04'); await s.until(() => ctx.sensors.mic.humming, 12); await s.clip('SUMMEN');
        await s.say('A4_TUE_05'); await s.say('A4_TUE_06'); await s.say('A4_TUE_07');
        const v = ctx.completeness.value;
        const needed = v >= 90 ? 3 : v >= 75 ? 2 : 1;
        const used = new Set<string>();
        const pleas = ['A4_TUE_12', 'A4_TUE_13', 'A4_TUE_14'];
        let hinted = false;
        const startT = ctx.time.now;
        while (used.size < needed) {
          const got = await s.hold(() => !!c.grimace && !used.has(c.grimace), 1, 20);
          if (!got) {
            if (!hinted) { hinted = true; await s.say('A4_TUE_08'); continue; }
            if (pleas.length) { await s.say(pleas.shift()!); continue; }
            if (ctx.time.now - startT > 90) return { ok: false, gave: 0 };
            continue;
          }
          used.add(c.grimace ?? 'x');
          ctx.flags.set('grimaces_used', used.size);
          if (used.size < needed) { await s.say('A4_TUE_16'); await s.say('A4_TUE_10'); }
        }
        await s.say('A4_TUE_15');
        await s.say('A4_TUE_09');
        return { ok: true, gave: 0 };
      });
      return r.ok ? 'passed' : 'failed';
    },

    blankReached() {
      ctx.completeness.give('give.reached', 12);
      ctx.bus.emit('horror:scare', { id: 'blank.reached', intensity: 1 });
      ctx.respawn();
    },

    abortAll() { gen++; },
  };
  return api;
}

async function fake(s: Script, f: BlindFake): Promise<void> {
  switch (f) {
    case 'nohum': await s.say('A3_ENT_02'); break;
    case 'playervoice': await s.clip('S4', line('A3_ENT_03').text, 'A3_ENT_03'); break;
    case 'whisper': await s.clip('FLUESTERN', line('A3_ENT_04').text, 'A3_ENT_04', 'whisper-left'); break;
    case 'wronghum': await s.hum('wrong', true); await s.say('A4_RUE_01', { hum: false }); break;
    case 'longsilence': s.sub('SUB_08'); await s.wait(8); break;
  }
  void speakSeconds;
}
