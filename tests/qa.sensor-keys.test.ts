// QA: Tastatur-Ersatz für Kamera und Mikro, und Spiel-Tasten dürfen sich nicht überschneiden.
import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/events';
import { Input, DEFAULT_BINDINGS } from '../src/core/input';
import { SensorHub, MOCK_KEYS } from '../src/core/sensors';

class FakeKeys extends EventTarget {
  key(type: 'keydown' | 'keyup', code: string) {
    const e = new Event(type) as Event & { code: string; repeat: boolean };
    e.code = code;
    e.repeat = false;
    this.dispatchEvent(e);
  }
}

function setup() {
  const keys = new FakeKeys();
  const input = new Input();
  input.attach(keys);
  const bus = new EventBus();
  const hub = new SensorHub(bus, input);
  const events: string[] = [];
  bus.on('sensor:lost', (p) => events.push(`lost:${p.kind}:${p.reason}`));
  bus.on('sensor:restored', (p) => events.push(`ok:${p.kind}`));
  hub.setMode('mock');
  const frame = (dt = 0.05, n = 1) => {
    for (let i = 0; i < n; i++) { hub.update(dt); input.endFrame(); }
  };
  return { keys, input, bus, hub, events, frame };
}

describe('QA: Tastenbelegung', () => {
  it('Ersatz-Tasten kollidieren nicht mit Spiel-Tasten', () => {
    const gameCodes = new Set(Object.values(DEFAULT_BINDINGS).flat());
    const mockCodes = Object.values(MOCK_KEYS);
    expect(new Set(mockCodes).size).toBe(mockCodes.length);
    for (const code of mockCodes) expect(gameCodes.has(code), `Kollision mit Spiel-Taste ${code}`).toBe(false);
  });
});

describe('QA: Tastatur-Ersatz wirkt auf die Sensoren', () => {
  it('Augen zu (C) schließt die Augen, nur solange gehalten', () => {
    const { keys, hub, frame } = setup();
    keys.key('keydown', MOCK_KEYS.eyesClosed);
    frame(0.05, 5);
    expect(hub.camera.eyesClosed).toBe(true);
    keys.key('keyup', MOCK_KEYS.eyesClosed);
    frame(0.05, 5);
    expect(hub.camera.eyesClosed).toBe(false);
  });

  it('Sprechen (V) ist laut, Flüstern (B) leise, Stille nahe 0', () => {
    const { keys, hub, frame } = setup();
    keys.key('keydown', MOCK_KEYS.voice);
    frame(0.05, 10);
    const loud = hub.mic.level;
    keys.key('keyup', MOCK_KEYS.voice);
    keys.key('keydown', MOCK_KEYS.whisper);
    frame(0.05, 10);
    const quiet = hub.mic.level;
    keys.key('keyup', MOCK_KEYS.whisper);
    frame(0.05, 10);
    const silent = hub.mic.level;
    expect(loud).toBeGreaterThan(quiet);
    expect(quiet).toBeGreaterThan(silent);
    expect(silent).toBeLessThan(0.1);
  });

  it('Hand heben (G) setzt Geste, Kopf-Neigung (, . H) setzt Roll bzw. Pitch', () => {
    const { keys, hub, frame } = setup();
    keys.key('keydown', MOCK_KEYS.handRaise);
    frame(0.05, 5);
    expect(hub.camera.handRaised).toBe(true);
    expect(hub.camera.gesture).toBe('hand_raise');
    keys.key('keyup', MOCK_KEYS.handRaise);

    keys.key('keydown', MOCK_KEYS.tiltRight);
    frame(0.05, 40);
    expect(hub.camera.head.roll).toBeGreaterThan(0.2);
    keys.key('keyup', MOCK_KEYS.tiltRight);
    frame(0.05, 40);

    keys.key('keydown', MOCK_KEYS.nod);
    frame(0.05, 40);
    expect(hub.camera.head.pitch).toBeLessThan(-0.2);
  });

  it('Gesicht weg (F8) verliert das Gesicht, ist aber kein Sensor-Verlust (Gameplay-Entscheidung)', () => {
    const { keys, hub, events, frame } = setup();
    keys.key('keydown', MOCK_KEYS.noFace);
    frame(0.05, 40);
    expect(hub.camera.faceVisible).toBe(false);
    expect(events.filter((e) => e.startsWith('lost:camera'))).toEqual([]);
  });
});

describe('QA: Anti-Mute und Abdecken', () => {
  it('Kurzes Abdecken unter 1,2 s löst keinen Lockdown aus (kein Fehlalarm)', () => {
    const { keys, events, frame } = setup();
    keys.key('keydown', MOCK_KEYS.coverCam);
    frame(0.05, 10); // 0,5 s
    keys.key('keyup', MOCK_KEYS.coverCam);
    keys.key('keydown', MOCK_KEYS.coverCam); // zurück schalten
    frame(0.05, 40);
    expect(events.filter((e) => e.startsWith('lost:camera'))).toEqual([]);
  });

  it('Abdecken (F6) über die Entprellung hinaus meldet Verlust, Aufdecken meldet Wiederherstellung', () => {
    const { keys, events, frame } = setup();
    keys.key('keydown', MOCK_KEYS.coverCam);
    frame(0.05, 40);
    expect(events).toContain('lost:camera:covered');
    keys.key('keyup', MOCK_KEYS.coverCam);
    keys.key('keydown', MOCK_KEYS.coverCam);
    frame(0.05, 40);
    expect(events).toContain('ok:camera');
  });

  it('Stummschalten (F7) meldet Mikro-Verlust mit Grund muted', () => {
    const { keys, events, frame } = setup();
    keys.key('keydown', MOCK_KEYS.muteMic);
    frame(0.05, 40);
    expect(events).toContain('lost:mic:muted');
  });
});
