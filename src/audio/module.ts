import { defineModule } from '@core';
import { AudioService } from './service';
import { Babble, BABBLE_BY_SPEAKER } from './babble';
import { Speech, speakable } from './speech';
import { attachHouse } from './house';
import { attachFiguren } from './figuren';
import { STILL_AFTER, VOR_DEM_SCHLAG } from './score';

/** Gründe für eine Pause, in der auch der Ton steht (Pausenmenü, Mikrofon weg, Grafik weg, Absturz-Tafel). */
const HOLDS = new Set(['menu', 'mic', 'graphics', 'crash']);

const svc = new AudioService();
let lastStep = 0;
let wasMoving = false;
let house: ReturnType<typeof attachHouse> | null = null;
let figuren: ReturnType<typeof attachFiguren> | null = null;

export const audioService = svc;

export default defineModule({
  id: 'audio',
  priority: 30,

  init(ctx) {
    svc.base = import.meta.env?.BASE_URL ?? './';
    ctx.services.provide('audio', svc);
    house = attachHouse(ctx, svc);
    figuren = attachFiguren(ctx, svc);

    const applySettings = () => {
      const s = ctx.save.settings;
      svc.engine?.applySettings({ masterVolume: s.masterVolume, musicVolume: s.musicVolume, sfxVolume: s.sfxVolume, voiceVolume: s.voiceVolume });
      svc.setPauseVolume(s.masterVolume * s.musicVolume);
      svc.setSoftShocks(!!s.softShocks);
    };
    applySettings();
    svc.onReady = (e) => { applySettings(); e.music.setPhase(ctx.director.current); };
    ctx.bus.on('settings:change', applySettings);

    // Safari hält den Ton nach Anruf, Kopfhörerwechsel oder Ruhezustand an ('interrupted'), Chrome ohne Klick ('suspended').
    const revive = () => { const ac = svc.context; if (ac && !svc.held && ac.state !== 'running' && ac.state !== 'closed' && !document.hidden) void ac.resume().catch(() => {}); };
    for (const type of ['pointerdown', 'keydown', 'visibilitychange']) document.addEventListener(type, revive, true);

    // Spannung folgt dem Akt, solange Story/Horror nichts anderes setzen.
    ctx.bus.on('act:change', ({ to }) => svc.setTension(AudioService.actTension(to), 8));

    // Anti-Mute-Kaskade bekommt ihren Ton (Reaktion selbst gehört dem Horror-Thread).
    ctx.bus.on('sensor:lost', () => {
      if (ctx.flags.get('camera_free')) return; // Hand vor der Kamera ist gerade die Aufgabe
      svc.play('sensor_fail');
      svc.engine?.sfx.play('lockdown', { delay: 0.9 });
    });
    ctx.bus.on('sensor:restored', () => svc.play('gesture_ok'));

    // Story-Cues. Das Summen spielt die Story selbst (src/story/hum.ts), hier käme es doppelt.
    ctx.bus.onAny((type, payload) => {
      const p = payload as { id?: string; cue?: string };
      if (type === ('story:cue' as never)) svc.cue(String(p.id ?? p.cue ?? ''));
    });

    // Vor den großen Schlägen wird es wirklich still, und danach kommt der Raum nur langsam wieder (score.ts)
    let warten: string | null = null;
    const vorDemSchlag = (ab: string): void => {
      for (const [id, s] of Object.entries(VOR_DEM_SCHLAG)) if (s.ab === ab && s.phase === ctx.director.current) { warten = id; svc.engine?.still(s.max, 1, true); }
    };
    ctx.bus.on('story:cue', ({ id }) => vorDemSchlag(id));
    ctx.bus.on('voice:source', (v) => { if (!v.update) vorDemSchlag(v.line); });
    ctx.bus.on('horror:event', (ev) => {
      const m = ev as { type: string; id?: string };
      if (m.type !== 'shock' || m.id !== warten) return;
      warten = null;
      const e = svc.engine;
      if (!e) return;
      e.tief = false; // Das Herz schlägt als Erstes wieder, allein
      e.clock.after(5500, () => e.endStill(6));
    });
    ctx.bus.on('phase:change', () => { if (warten) { warten = null; svc.engine?.endStill(2); } });

    // Sprechstimmen: die Welt sagt, wo die Quelle ist; dort murmelt die Stimme des Sprechers.
    // Nur eigene Aufnahmen, nie die Stimme des Betriebssystems. Ohne Aufnahme bleibt das Silben-Gemurmel.
    let babble: Babble | null = null;
    const speech = new Speech(() => svc.engine, import.meta.env?.BASE_URL ?? './');
    svc.speech = speech;
    speech.onSpoken = (id) => { const s = STILL_AFTER[id]; if (s) svc.engine?.still(s); };
    ctx.bus.on('voice:source', (v) => {
      if (v.update) return;
      const e = svc.engine;
      if (!speakable(v.text)) return; // „…“ und „(summt)“ spricht niemand
      speech.enabled = ctx.settings.voiceover !== false;
      const spoken = speech.speak({
        id: v.line, speaker: v.speaker, text: v.text, seconds: v.seconds, lang: ctx.settings.language,
        at: v.at, volume: 1,
        // Moderator im Sendesaal: Die Saalanlage trägt bis auf die Bühne.
        carry: v.speaker === 'FILM' && v.kind === 'all' ? 5 : undefined,
      });
      if (spoken) { babble?.stop(); return; }
      const voice = BABBLE_BY_SPEAKER[v.speaker];
      if (!e || !voice) return;
      babble ??= new Babble(e);
      babble.speak(voice, v.text, v.seconds, v.at);
    });
    ctx.bus.on('phase:change', () => { babble?.stop(); speech.stop(); if (svc.engine?.score.name === 'mus_lied') svc.engine.score.stop(0.8); });
    // Mappe, Album und Minispiele halten nur das Spiel an, nicht den Ton: Dort hört man Bänder ab.
    ctx.bus.on('game:pause', ({ reason }) => { if (HOLDS.has(reason)) svc.hold(true, reason === 'menu' || reason === 'mic'); });
    ctx.bus.on('game:resume', () => { if (svc.held) svc.hold(false); });

    ctx.bus.on('game:start', () => {
      lastStep = ctx.player.steps;
    });
  },

  update(dt, ctx) {
    const e = svc.engine;
    if (!e) return;
    house?.update(dt);
    figuren?.update(dt);
    // Hörer = Kamera
    const m = ctx.player.camera.matrixWorld.elements;
    e.setListener({ x: m[12], y: m[13], z: m[14] }, { x: -m[8], y: -m[9], z: -m[10] }, { x: m[4], y: m[5], z: m[6] });

    // Schritte des Spielers
    const p = ctx.player;
    if (p.steps !== lastStep) {
      lastStep = p.steps;
      const gain = p.isCrouching ? 0.45 : p.isRunning ? 1.15 : 0.8;
      e.sfx.play('footstep', { surface: svc.surface, gain });
      figuren?.schritt(gain);
    }
    if (p.isMoving !== wasMoving) {
      wasMoving = p.isMoving;
      e.stalker.setPlayerMoving(p.isMoving);
    }
  },

  dispose() {
    house?.dispose();
    house = null;
    figuren = null;
    svc.dispose();
  },
});
