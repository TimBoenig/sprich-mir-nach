import { defineModule } from '@core';
import { AudioService } from './service';
import { Babble, BABBLE_BY_SPEAKER } from './babble';
import { Speech } from './speech';
import { attachHouse } from './house';

const STRIDE = { walk: 1.7, run: 2.3, crouch: 1.2 };

const svc = new AudioService();
let nextStep = 0;
let wasMoving = false;
let house: ReturnType<typeof attachHouse> | null = null;

export const audioService = svc;

export default defineModule({
  id: 'audio',
  priority: 30,

  init(ctx) {
    svc.base = import.meta.env?.BASE_URL ?? './';
    ctx.services.provide('audio', svc);
    house = attachHouse(ctx, svc);

    const applySettings = () => {
      const s = ctx.save.settings;
      svc.engine?.applySettings({ masterVolume: s.masterVolume, musicVolume: s.musicVolume, sfxVolume: s.sfxVolume, voiceVolume: s.voiceVolume });
      svc.setSoftShocks(!!s.softShocks);
    };
    applySettings();
    svc.onReady = applySettings;
    ctx.bus.on('settings:change', applySettings);

    // Safari hält den Ton nach Anruf, Kopfhörerwechsel oder Ruhezustand an ('interrupted'), Chrome ohne Klick ('suspended').
    const revive = () => { const ac = svc.context; if (ac && ac.state !== 'running' && ac.state !== 'closed' && !document.hidden) void ac.resume().catch(() => {}); };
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

    // Story-Cues und Summen
    ctx.bus.onAny((type, payload) => {
      const p = payload as { id?: string; cue?: string; kind?: string; fake?: boolean };
      if (type === ('story:cue' as never)) svc.cue(String(p.id ?? p.cue ?? ''));
      else if (type === ('story:hum' as never)) svc.play(`hum.${p.fake && p.kind === 'full' ? 'wrong' : (p.kind ?? 'full')}`);
    });

    // Sprechstimmen: die Welt sagt, wo die Quelle ist; dort murmelt die Stimme des Sprechers.
    // Echte Stimme (Aufnahme oder System-Stimme); wo es keine gibt, bleibt das Silben-Gemurmel.
    let babble: Babble | null = null;
    const speech = new Speech(() => svc.engine, import.meta.env?.BASE_URL ?? './');
    svc.speech = speech;
    // Windows-/System-Stimmen erst, wenn das Einverständnisformular unterschrieben ist.
    speech.canUseSystemVoice = () => !!ctx.flags.get('form_signed');
    ctx.bus.on('voice:source', (v) => {
      if (v.update) return;
      const e = svc.engine;
      if (!v.text) return;
      speech.enabled = ctx.settings.voiceover !== false;
      const spoken = speech.speak({
        id: v.line, speaker: v.speaker, text: v.text, seconds: v.seconds, lang: ctx.settings.language,
        at: v.at, volume: ctx.settings.masterVolume, systemVolume: ctx.settings.voiceVolume ?? 1,
      });
      if (spoken) { babble?.stop(); return; }
      const voice = BABBLE_BY_SPEAKER[v.speaker];
      if (!e || !voice) return;
      babble ??= new Babble(e);
      babble.speak(voice, v.text, v.seconds, v.at);
    });
    ctx.bus.on('phase:change', () => { babble?.stop(); speech.stop(); });
    ctx.bus.on('game:pause', () => speech.pause());
    ctx.bus.on('game:resume', () => speech.resume());

    ctx.bus.on('game:start', () => {
      nextStep = ctx.player.stepDistance;
    });
  },

  update(dt, ctx) {
    const e = svc.engine;
    if (!e) return;
    house?.update(dt);
    // Hörer = Kamera
    const m = ctx.player.camera.matrixWorld.elements;
    e.setListener({ x: m[12], y: m[13], z: m[14] }, { x: -m[8], y: -m[9], z: -m[10] }, { x: m[4], y: m[5], z: m[6] });

    // Schritte des Spielers
    const p = ctx.player;
    const stride = p.isCrouching ? STRIDE.crouch : p.isRunning ? STRIDE.run : STRIDE.walk;
    if (p.isMoving && p.stepDistance >= nextStep) {
      e.sfx.play('footstep', { surface: svc.surface, gain: p.isCrouching ? 0.45 : p.isRunning ? 1.15 : 0.8 });
      nextStep = p.stepDistance + stride;
    }
    if (!p.isMoving) nextStep = p.stepDistance + stride * 0.5;
    if (p.isMoving !== wasMoving) {
      wasMoving = p.isMoving;
      e.stalker.setPlayerMoving(p.isMoving);
    }
  },

  dispose() {
    house?.dispose();
    house = null;
    svc.speech?.stop();
    svc.engine?.dispose();
  },
});
