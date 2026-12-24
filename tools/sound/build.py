#!/usr/bin/env python3
"""Baut public/sound/ aus den Rohaufnahmen (docs/audio.md, Abschnitt "Aufnahmen").

    python3 tools/sound/build.py <ordner-mit-rohaufnahmen>
    python3 tools/sound/build.py --nur mus_pause      (nur diese gerechneten Klänge neu, mit Komma getrennt, ohne Rohaufnahmen)
    python3 tools/sound/build.py --dazu bed_rain,thunder_far  (nur diese Aufnahmen neu, der Rest bleibt, wie er ist)

Rohaufnahmen heißen <klang>-<nummer>.mp3. Braucht ffmpeg, numpy und scipy.
Ergebnis: je Klang eine Datei mit allen Varianten hintereinander, dazu manifest.json
mit [Beginn, Dauer] je Variante. Schleifen sind schon nahtlos: der Anfang wiederholt sich
am Ende, deshalb darf die Schleife an beliebiger Stelle im Vorlauf beginnen.
"""
import glob, json, os, re, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from figuren import FIGUREN
from musik import OWN
from nachsprechen import SCHLUSS
from raeume import ROOMS
from stuecke import SCORES

OWN = {**OWN, **ROOMS}
SCORES = {**SCORES, **SCHLUSS}

SR = 44100
RAW = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else '/mnt/project-files/sound-roh'
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'sound')

# Beim Prüfen aussortiert: fast stumm oder nur ein Pfeifton.
SKIP = {'flicker-1', 'flicker-2', 'switch-2', 'sobbing-1', 'sobbing-2'}
STEPS = {'tile', 'wood', 'carpet', 'concrete', 'gravel', 'barefoot'}
# Schleifen: (Beginn, Ende, Überblendung in Sekunden)
LOOPS = {
    'bed_archive': (0, 25, 3), 'bed_boiler': (0, 20, 3), 'bed_cellar': (0.2, 25, 2), 'bed_corridor': (0, 25, 3),
    'bed_dorm': (0, 25, 2.5), 'bed_hall': (0, 20, 3), 'bed_morning': (0, 25, 3), 'bed_night': (0, 25, 3), 'bed_office': (0, 20, 3),
    'bed_rain': (0, 20, 3), 'bed_rain_in': (0, 20, 3),
    'src_fridge': (0, 12, 2), 'src_reels': (0, 12, 1.5),
    'lay_dread': (0, 30, 4), 'lay_terror': (0, 30, 4),
}
PHRASE_LOOPS = {'src_clock': (1, 9)}  # Periode wird gemessen: (ungefähre Periode, Länge)
KEEP_HEAD = {'riser'}  # Anlauf gehört dazu
STEREO = ('bed_', 'lay_', 'mus_')
LEAD, GAP, LOOP_PAD = 0.05, 0.12, 0.25


def load(path, ch):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, ch).astype(np.float64)


def highpass(x, f):
    return sosfilt(butter(2, f, 'highpass', fs=SR, output='sos'), x, axis=0)


def env(x, h=441):
    m = x.mean(1)
    n = len(m) // h
    return np.sqrt(np.mean(m[:n * h].reshape(n, h) ** 2, 1)) + 1e-9


def limit(x):
    """Weiche Begrenzung: unter 0,7 unverändert, darüber sanft gestaucht."""
    a = np.abs(x)
    return np.where(a <= 0.7, x, np.sign(x) * (0.7 + 0.25 * np.tanh((a - 0.7) / 0.25)))


def level(x, target_db):
    """Lauteste 50 ms auf target_db, damit alle Klänge vergleichbar ankommen."""
    e = env(x, 2205)
    return limit(x * min(10 ** (target_db / 20) / e.max(), 60))


def fade(x, a=0.003, b=0.05):
    na, nb = min(int(a * SR), len(x) // 2), min(int(b * SR), len(x) // 2)
    x = x.copy()
    x[:na] *= np.linspace(0, 1, na)[:, None]
    x[-nb:] *= (np.linspace(1, 0, nb) ** 2)[:, None]
    return x


def trim(x, head=True):
    db = 20 * np.log10(env(x))
    top = db.max()
    on = np.argmax(db > top - 26) if head else 0
    off = len(db) - np.argmax(db[::-1] > top - 42)
    return x[max(0, int(on * 441 - 0.012 * SR)):int(off * 441 + 0.06 * SR)]


def onsets(x, apart, below=14):
    e = env(x)
    d = int(apart * 100)
    peaks = [i for i in range(len(e)) if e[i] == e[max(0, i - d):i + d + 1].max() and e[i] > e.max() * 10 ** (-below / 20)]
    starts = []
    for p in peaks:
        i = p
        while i > 0 and p - i < 12 and e[i - 1] > e[p] * 0.08:
            i -= 1
        starts.append(i)
    return starts


def slices(x, apart, longest, below=14):
    s = onsets(x, apart, below)
    out = []
    for i, a in enumerate(s):
        b = min(a + longest * 100, (s[i + 1] - 2) if i + 1 < len(s) else 1e9, len(x) / 441)
        if b - a < 8:
            continue
        out.append(fade(x[max(0, int(a * 441 - 0.006 * SR)):int(b * 441)], 0.002, 0.06))
    return out


def loop(x, a, b, xf):
    x = x[int(a * SR):int(b * SR)]
    n = int(xf * SR)
    w = np.linspace(0, np.pi / 2, n)[:, None]
    body = x[:-n].copy()
    body[:n] = x[:n] * np.sin(w) + x[-n:] * np.cos(w)
    return body


def measured_loop(x, period, length):
    """Findet die genaue Periode (Autokorrelation der Hüllkurve) und schneidet ganze Perioden."""
    e = env(x)
    e = e - e.mean()
    ac = np.correlate(e, e, 'full')[len(e) - 1:]
    k = round(length / period)
    lo, hi = int((length - period * 0.4) * 100), int((length + period * 0.4) * 100)
    lag = lo + int(np.argmax(ac[lo:hi])) if hi < len(ac) else int(length * 100)
    start = max(0.0, (np.argmax(env(x) > env(x).max() * 0.1) - 3) / 100)
    # genau auf Abtastwerte: Kreuzkorrelation rund um die grobe Länge
    m = x.mean(1)
    s0, w = int(start * SR), int(0.5 * SR)
    ref = np.abs(m[s0:s0 + w])
    best = max(range(-441, 442, 9), key=lambda o: float(ref @ np.abs(m[s0 + lag * 441 + o:][:w])))
    n = lag * 441 + best
    print(f'   Schleife: {k} Perioden, {n / SR:.3f} s ab {start:.2f} s')
    xf = 0.02
    return loop(x, start, start + n / SR + xf, xf)


def save(name, x, kbps):
    path = os.path.join(OUT, name + '.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(x.shape[1]), '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', path],
                   input=x.astype(np.float32).tobytes(), check=True)


def keep_loop(man, name, y, kbps):
    # Schleifen nach mittlerem Pegel angleichen, Spitzen begrenzen
    y = limit(y * 10 ** (-26 / 20) / np.sqrt(np.mean(y ** 2)))
    pad = int(LOOP_PAD * SR)
    save(name, np.concatenate([y[-pad:], y, y[:pad]]), kbps)
    man['loops'][name] = [LOOP_PAD, round(len(y) / SR, 6)]
    print(f'{name:16s} Schleife, {len(y) / SR:.1f} s')


def write_manifest(man):
    with open(os.path.join(OUT, 'manifest.json'), 'w') as fh:
        json.dump(man, fh, separators=(',', ':'), sort_keys=True)


def keep_score(man, name):
    """Einmaliges Stück: gleicher mittlerer Pegel wie die Schleifen, etwas mehr Luft für den großen Einsatz."""
    y = SCORES[name]()
    y = y * 10 ** (-21 / 20) / np.sqrt(np.mean(y ** 2))
    y = 0.62 * limit(y / 0.62)  # Schläge kurz stauchen: MP3 schwingt sonst über die Vollaussteuerung hinaus
    save(name, y, 128)
    man.setdefault('scores', {})[name] = round(len(y) / SR, 3)
    print(f'{name:16s} Stück, {len(y) / SR:.1f} s')


def keep_shots(man, name, parts, kbps=72):
    """Einzelklang: alle Varianten hintereinander in eine Datei, Beginn und Dauer ins Verzeichnis."""
    out, marks, at = [np.zeros((int(LEAD * SR), 1))], [], LEAD
    for p in (level(p, -18) for p in parts):
        marks.append([round(at, 4), round(len(p) / SR, 4)])
        gap = np.zeros((int(GAP * SR), 1))
        out += [p, gap]
        at += (len(p) + len(gap)) / SR
    save(name, np.concatenate(out), kbps)
    man['shots'][name] = marks
    print(f'{name:16s} {len(marks)} Varianten, {at:.1f} s')


def only(names):
    with open(os.path.join(OUT, 'manifest.json')) as fh:
        man = json.load(fh)
    for name in names:
        if name in SCORES:
            keep_score(man, name)
        elif name in FIGUREN:
            keep_shots(man, name, [fade(trim(highpass(p[:, None], 60))) for p in FIGUREN[name]()])
        else:
            y = OWN[name]()
            mono = name == 'mus_hausfunk' or name in ROOMS  # kommt von einer Stelle im Raum
            keep_loop(man, name, y[:, :1] if mono else y, 64 if mono else 104)
    write_manifest(man)


def main(chosen=None):
    os.makedirs(OUT, exist_ok=True)
    if not chosen:
        for f in glob.glob(os.path.join(OUT, '*.mp3')):
            os.remove(f)
    groups = {}
    for f in sorted(glob.glob(os.path.join(RAW, '*.mp3'))):
        base = os.path.basename(f)[:-4]
        # Musik von ElevenLabs darf im jetzigen Tarif nicht in Spiele (docs/audio.md): nur eigene.
        if base not in SKIP and not base.startswith('mus_'):
            groups.setdefault(re.sub(r'-\d+$', '', base), []).append(f)
    man = {'shots': {}, 'loops': {}}
    if chosen:
        groups = {n: groups[n] for n in chosen}
        with open(os.path.join(OUT, 'manifest.json')) as fh:
            man = json.load(fh)
    else:
        write_manifest(man)
        only([*OWN, *FIGUREN, *SCORES])
        with open(os.path.join(OUT, 'manifest.json')) as fh:
            man = json.load(fh)
    for name, files in groups.items():
        if name in LOOPS or name in PHRASE_LOOPS:
            ch = 2 if name.startswith(STEREO) else 1
            x = highpass(load(files[0], ch), 28)
            y = loop(x, *LOOPS[name]) if name in LOOPS else measured_loop(x, *PHRASE_LOOPS[name])
            keep_loop(man, name, y, 88 if ch == 2 else 56)
            continue
        parts = []
        step = name.startswith('steps_')
        for f in files:
            x = highpass(load(f, 1), 60 if step else 25)
            if step:
                parts += slices(x, 0.34, 0.42)
            elif name == 'knock':
                parts += slices(x, 0.12, 0.5, 9)
            else:
                parts.append(fade(trim(x, name not in KEEP_HEAD)))
        if step or name == 'knock':
            # Ausreißer raus, die gleichmäßigsten behalten
            lv = np.array([20 * np.log10(env(p).max()) for p in parts])
            order = np.argsort(np.abs(lv - np.median(lv)))[:9 if step else 5]
            parts = [parts[i] for i in sorted(order)]
        keep_shots(man, name, parts)
    write_manifest(man)
    size = sum(os.path.getsize(p) for p in glob.glob(os.path.join(OUT, '*')))
    print(f'{len(man["shots"])} Klänge, {len(man["loops"])} Schleifen, {size / 1e6:.1f} MB')


if len(sys.argv) > 2 and sys.argv[1] == '--nur':
    only(sys.argv[2].split(','))
elif len(sys.argv) > 2 and sys.argv[1] == '--dazu':
    main(sys.argv[2].split(','))
else:
    main()
