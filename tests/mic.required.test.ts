import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EventBus } from '../src/core/events';
import { Input } from '../src/core/input';
import { runOptIn } from '../src/core/boot';
import { defaultCameraState, defaultMicState, SensorHub } from '../src/core/sensors';
import type { CameraSource, MicFailure, MicSource } from '../src/core/types';
import { micFailure } from '../src/sensor/mic/sources';
import { browserKind, buildMicGate, helpKey } from '../src/ui/mic-gate';
import { camState, micTip } from '../src/ui/device-check';
import { splitAfter } from '../src/ui/captions';
import { setLang } from '../src/ui/i18n';

function devices(works: { mic?: boolean; camera?: boolean; failure?: MicFailure } = {}) {
  const w = { mic: true, camera: true, failure: 'denied' as MicFailure, ...works };
  const order: string[] = [];
  const micState = defaultMicState(), camState = defaultCameraState();
  const mic = {
    kind: 'mic', state: micState, failure: null as MicFailure | null,
    async start() { order.push('mic'); this.failure = w.mic ? null : w.failure; micState.status = w.mic ? 'live' : 'denied'; return w.mic; },
    stop() { micState.status = 'off'; }, update() {},
  };
  const camera = {
    kind: 'camera', state: camState,
    async start() { order.push('camera'); camState.status = w.camera ? 'live' : 'error'; camState.faceVisible = w.camera; return w.camera; },
    stop() { camState.status = 'off'; }, update() {},
  };
  return { w, order, micState, camState, mic: mic as MicSource & typeof mic, camera: camera as CameraSource & typeof camera };
}

function world(works?: Parameters<typeof devices>[0], settings: Record<string, unknown> = {}) {
  const bus = new EventBus();
  const input = new Input();
  const keys = new EventTarget();
  input.attach(keys);
  const d = devices(works);
  const sensors = new SensorHub(bus, input);
  sensors.setMicSource(d.mic);
  sensors.setCameraSource(d.camera);
  const ctx: any = {
    bus, sensors, services: { tryGet: () => null }, settings: { useCamera: true, micChecked: false, micId: '', streamerMode: false, sensorConsent: true, sensorMode: 'live', ...settings },
    save: { updateSettings: (p: object) => Object.assign(ctx.settings, p) },
  };
  const press = (code: string) => keys.dispatchEvent(Object.assign(new Event('keydown'), { code, repeat: false }));
  return { ...d, bus, sensors, ctx, press };
}

describe('Kamera freiwillig (SensorHub)', () => {
  it('fragt erst das Mikrofon, dann die Kamera', async () => {
    const { sensors, order } = world();
    expect(await sensors.startLive()).toEqual({ camera: true, mic: true });
    expect(order).toEqual(['mic', 'camera']);
  });
  it('ohne Kamera kommen Augen von der Taste und die Stimme vom echten Mikrofon', async () => {
    const { sensors, micState, press } = world({ camera: false });
    await sensors.startLive();
    expect(sensors.cameraLive).toBe(false);
    press('KeyC'); press('KeyV'); press('F6');
    micState.level = 0.33;
    sensors.update(0.1);
    expect(sensors.camera.eyesClosed).toBe(true);
    expect(sensors.camera.covered).toBe(false);
    expect(sensors.mic.level).toBe(0.33);
    expect(sensors.mic.speaking).toBe(false);
  });
  it('Kamera fällt im Spiel aus: Tasten übernehmen ohne Strafe, danach kommt sie zurück', async () => {
    const { sensors, camState, bus } = world();
    await sensors.startLive();
    const log: string[] = [];
    bus.on('sensor:camera', (e) => log.push(`${e.reason}:${e.live}`));
    camState.status = 'error';
    for (let i = 0; i < 80; i++) sensors.update(0.1);
    expect(log).toEqual(['failed:false']);
    expect(sensors.isLost('camera')).toBe(false);
    camState.status = 'live';
    sensors.update(0.1);
    expect(log).toEqual(['failed:false', 'back:true']);
    sensors.dropCamera();
    expect(sensors.cameraLive).toBe(false);
  });
});

describe('Ohne Mikrofon kein Start (runOptIn)', () => {
  const boot = (menus: Record<string, string>, settings = {}) => {
    const { ctx } = world({}, settings);
    const asked: string[] = [];
    const services: Record<string, unknown> = { ui: { openMenu: async (id: string) => { asked.push(id); return menus[id]; } }, audio: { resume: async () => {} } };
    ctx.services = { get: (n: string) => services[n] };
    return { ctx, asked };
  };
  it('startet nur nach bestandener Tonprobe', async () => {
    expect(await runOptIn(boot({ micgate: 'ok' }).ctx)).toBe(true);
    expect(await runOptIn(boot({ micgate: 'back' }).ctx)).toBe(false);
  });
  it('fragt alte Trockenlauf-Spielstände neu und lässt „zurück“ zu', async () => {
    const a = boot({ optin: 'mic', micgate: 'ok' }, { sensorMode: 'mock' });
    expect(await runOptIn(a.ctx)).toBe(true);
    expect(a.asked).toEqual(['optin', 'micgate']);
    expect(a.ctx.settings).toMatchObject({ sensorMode: 'live', useCamera: false });
    const b = boot({ optin: 'back' }, { sensorConsent: false });
    expect(await runOptIn(b.ctx)).toBe(false);
    expect(b.asked).toEqual(['optin']);
  });
});

describe('Tonprobe', () => {
  beforeEach(() => { vi.useFakeTimers(); setLang('de'); document.body.innerHTML = ''; });
  afterEach(() => vi.useRealTimers());
  const open = (w: ReturnType<typeof world>, lost = false) => {
    const done: string[] = [];
    const box = buildMicGate(w.ctx, { lost }, (v) => done.push(v));
    document.body.append(box);
    const wait = async (s: number) => { for (let i = 0; i < s * 10; i++) { w.sensors.update(0.1); await vi.advanceTimersByTimeAsync(100); } };
    const button = (id: string) => box.querySelector<HTMLButtonElement>(`[data-id=${id}]`);
    return { done, box, wait, button };
  };
  const talk = (w: ReturnType<typeof world>, on = true) => { w.micState.db = on ? -30 : -60; w.micState.speaking = on; w.micState.level = on ? 0.5 : 0.05; };

  it('gibt den Start erst frei, wenn die Stimme zu hören war', async () => {
    const w = world(); talk(w, false);
    const g = open(w);
    await g.wait(1);
    expect(g.button('go')!.disabled).toBe(true);
    talk(w);
    await g.wait(0.6);
    expect(g.button('go')!.disabled).toBe(false);
    g.button('go')!.click();
    expect(g.done).toEqual(['ok']);
    expect(w.ctx.settings.micChecked).toBe(true);
  });
  it('gesperrtes Mikrofon: kein Weg ins Spiel, aber Hilfe und neuer Versuch', async () => {
    const w = world({ mic: false }); const g = open(w);
    await g.wait(1);
    expect(g.button('go')).toBeNull();
    expect(g.box.textContent).toContain('gesperrt');
    expect(w.order).toEqual(['mic']);
    w.w.mic = true; talk(w);
    g.button('retry')!.click();
    await g.wait(1);
    expect(g.button('go')!.disabled).toBe(false);
  });
  it('stummes Gerät lässt niemanden durch, leise Stimme nach acht Sekunden schon', async () => {
    const w = world(); w.micState.db = -100;
    const g = open(w);
    await g.wait(12);
    expect(g.button('go')!.disabled).toBe(true);
    expect(g.box.textContent).toContain('gar kein Ton');
    w.micState.db = -58;
    await g.wait(1);
    expect(g.button('go')!.textContent).toBe('Trotzdem beginnen');
    expect(g.button('go')!.disabled).toBe(false);
  });
  it('wer schon einmal gehört wurde, kommt ohne Nachfrage durch; fehlende Kamera hält nicht auf', async () => {
    const w = world({ camera: false }, { micChecked: true }); talk(w, false);
    const g = open(w);
    await g.wait(1);
    expect(g.done).toEqual(['ok']);
    expect(w.sensors.cameraLive).toBe(false);
  });
});

describe('Tonprobe auf fremden Rechnern', () => {
  beforeEach(() => { vi.useFakeTimers(); setLang('de'); document.body.innerHTML = ''; });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  const run = async (opts: { lost: boolean; muted?: boolean }, alive: string | null) => {
    const old = Object.getOwnPropertyDescriptor(navigator, 'mediaDevices');
    const list = ['a', 'b', 'c'].map((id) => ({ kind: 'audioinput', deviceId: id, label: `Mikro ${id}` }));
    Object.defineProperty(navigator, 'mediaDevices', { value: { enumerateDevices: async () => list, addEventListener() {}, removeEventListener() {} }, configurable: true });
    const w = world({ camera: false });
    const box = buildMicGate(w.ctx, opts, () => {});
    document.body.append(box);
    const seen: string[] = [];
    ears.voiceAt = alive;
    for (let i = 0; i < 150; i++) {
      w.micState.db = alive !== null && w.ctx.settings.micId === alive ? -55 : -100;
      w.sensors.update(0.1); await vi.advanceTimersByTimeAsync(100);
      if (seen.at(-1) !== w.ctx.settings.micId) seen.push(w.ctx.settings.micId);
    }
    if (old) Object.defineProperty(navigator, 'mediaDevices', old); else delete (navigator as { mediaDevices?: unknown }).mediaDevices;
    return { seen, text: box.textContent ?? '', micId: w.ctx.settings.micId };
  };
  it('das Standard-Mikrofon ist ein stummes virtuelles Gerät: findet von selbst das echte', async () => {
    const r = await run({ lost: false }, 'b');
    expect(r.micId).toBe('b');
    expect(r.text).toContain('Mikro b');
  });
  it('keins hört eine Stimme: bleibt bei der eigenen Wahl', async () => {
    const r = await run({ lost: false }, null);
    expect(r.seen).toEqual(['']);
    expect(r.text).toContain('Jetzt hören alle anderen mit');
  });
  it('stumm am Headset: wechselt nur, wenn woanders wirklich gesprochen wird', async () => {
    expect((await run({ lost: true, muted: true }, null)).seen).toEqual(['']);
    expect((await run({ lost: true, muted: true }, 'b')).micId).toBe('b');
  });
  it('rät je nach Lage zu einer Sache', () => {
    const ok = { live: true, clippedFor: 0, voiceDb: -30, floorDb: -60, speakers: false };
    expect([ok, { ...ok, clippedFor: 1 }, { ...ok, floorDb: -40 }, { ...ok, voiceDb: -56, floorDb: -80 }, { ...ok, speakers: true }, { ...ok, voiceDb: null }].map(micTip)).toEqual([null, 'clip', 'noisy', 'faint', 'speakers', null]);
    const see = { live: true, covered: false, face: true, brightness: 0.4, size: 0.3 };
    expect([see, { ...see, face: false }, { ...see, face: false, brightness: 0.05 }, { ...see, brightness: 0.06 }, { ...see, size: 0.05 }, { ...see, covered: true }, { ...see, unblinked: 13 }].map(camState)).toEqual(['ok', 'none', 'dark', 'dim', 'far', 'covered', 'noblink']);
  });
});

/** Die anderen Mikrofone im Test: Nach einer Sekunde ist in `voiceAt` eine Stimme zu hören. */
const ears = vi.hoisted(() => ({ voiceAt: null as string | null }));
vi.mock('../src/sensor/mic/finder', async (real) => ({ ...(await real<object>()), MicFinder: class {
  private timer: ReturnType<typeof setTimeout> | undefined;
  constructor(private found: (id: string) => void) {}
  async start(ids: string[]) { this.timer = setTimeout(() => { if (ears.voiceAt && ids.includes(ears.voiceAt)) this.found(ears.voiceAt); }, 1000); }
  stop() { clearTimeout(this.timer); }
} }));

describe('Kamera erkennt den Spieler nicht (SensorHub)', () => {
  const ready = async () => { const w = world(); await w.sensors.startLive(); const log: string[] = []; w.bus.on('sensor:camera', (e) => log.push(`${e.reason}:${e.live}`)); return { ...w, log }; };
  const tick = (w: { sensors: SensorHub }, s: number) => { for (let i = 0; i < s * 10; i++) w.sensors.update(0.1); };
  it('Brille spiegelt, 45 Sekunden kein Lidschlag: Die Tasten gelten schon vor der ersten Augen-zu-Szene dazu', async () => {
    const w = await ready(); w.press('KeyW');
    tick(w, 30); w.camState.blinkCount++; tick(w, 30);
    expect(w.sensors.cameraAssist).toBe(false);
    tick(w, 20);
    expect(w.sensors.cameraAssist).toBe(true); expect(w.sensors.cameraLive).toBe(true);
  });
  it('wer spielt, aber nicht gefunden wird, bekommt die Tasten und später die Kamera zurück', async () => {
    const w = await ready();
    w.camState.faceVisible = false;
    w.press('KeyW'); // gedrückt gehalten: Da sitzt jemand
    tick(w, 11);
    expect(w.log).toEqual(['unseen:false']);
    w.camState.faceVisible = true;
    tick(w, 1); expect(w.sensors.cameraLive).toBe(false);
    tick(w, 2); expect(w.log).toEqual(['unseen:false', 'back:true']);
  });
  it('wer wirklich aufsteht, bekommt keine Tasten; eine zugehaltene Linse auch nicht', async () => {
    const w = await ready();
    w.camState.faceVisible = false;
    tick(w, 30);
    expect(w.log).toEqual([]);
    w.press('KeyW'); w.camState.covered = true;
    tick(w, 30);
    expect(w.log).toEqual([]);
  });
  it('sehr dunkles Bild ist kein Ausfall, solange das Gesicht zu sehen ist oder das Zimmer einfach finster ist', async () => {
    const w = await ready();
    w.camState.brightness = 0.02;
    tick(w, 3); expect(w.sensors.isLost('camera')).toBe(false);
    w.camState.faceVisible = false; w.camState.blind = true;
    tick(w, 3); expect(w.sensors.isLost('camera')).toBe(false);
    w.camState.blind = false;
    tick(w, 3); expect(w.sensors.isLost('camera')).toBe(true);
  });
  it('Hilfe an: Die Taste gilt zusätzlich, das echte Gesicht weiter', async () => {
    const w = await ready();
    w.camState.smiling = true;
    w.press('KeyC');
    w.sensors.update(0.1); expect(w.sensors.camera.eyesClosed).toBe(false);
    w.sensors.setCameraAssist(true);
    w.sensors.update(0.1);
    expect([w.sensors.camera.eyesClosed, w.sensors.camera.smiling, w.sensors.cameraLive, w.sensors.faceKeys]).toEqual([true, true, true, true]);
  });
});

describe('Browser-Unterschiede', () => {
  it('nennt den Grund und die passende Hilfe', () => {
    const nav = navigator as unknown as { mediaDevices?: unknown };
    const old = nav.mediaDevices;
    vi.stubGlobal('isSecureContext', true);
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia() {} }, configurable: true });
    const f = (name: string, message = '') => micFailure({ name, message });
    expect([f('NotAllowedError'), f('NotAllowedError', 'Permission denied by system'), f('NotFoundError'), f('NotReadableError'), f('X')]).toEqual(['denied', 'system', 'missing', 'busy', 'error']);
    vi.stubGlobal('isSecureContext', false);
    expect(f('TypeError')).toBe('insecure');
    vi.unstubAllGlobals();
    Object.defineProperty(navigator, 'mediaDevices', { value: old, configurable: true });
    expect(helpKey('denied', browserKind('Mozilla/5.0 (Macintosh) AppleWebKit/605 Version/18.0 Safari/605.1'), false)).toBe('mic.help.denied.safari');
    expect(helpKey('denied', browserKind('Mozilla/5.0 (Windows) AppleWebKit/537 Chrome/140 Safari/537 Edg/140'), false)).toBe('mic.help.denied.chrome');
    expect(helpKey('denied', 'firefox', true)).toBe('mic.help.frame');
  });
  it('teilt Sätze wie das Suchmuster mit Zurückschauen', () => {
    for (const s of ['Hallo. Wie geht es? Gut!', 'Ein Satz', 'Er sagt: „Ja.“ Dann nichts …  Ende.', 'Schluss. ']) {
      expect(splitAfter(s, /[.!?…:]["“”’»]?\s+/g)).toEqual(s.split(/(?<=[.!?…:]["“”’»]?)\s+/));
    }
  });
});
