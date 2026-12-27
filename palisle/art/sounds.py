"""Cut the island's recordings into loops: python3 -I art/sounds.py <blanket> <moodist> <out> [name…]

<blanket> is a clone of rafaelmardojai/blanket, <moodist> one of remvze/moodist (commits in docs/AUDIO-LICENSES.md).
Needs ffmpeg and numpy. Every loop is a real recording: a stretch of it whose end is faded into what comes just before
its start. The file holds one more second of the loop on both sides, so src/sound.ts can go round inside it and the
silence that MP3 adds at the edges is never heard.
"""
import json, subprocess, sys
from pathlib import Path
import numpy as np

RATE, EDGE, FADE = 32_000, 1, 4
blanket, moodist, out = (Path(p) for p in sys.argv[1:4])
B, M = blanket / 'data/resources/sounds', moodist / 'public/sounds'
# name: (seconds, loudness in LUFS, [(file, filter, gain in dB)])
LOOPS = {
    'waves': (90, -24, [(B / 'waves.ogg', 'highpass=f=60', 0)]),
    'rain': (75, -27, [(B / 'rain.ogg', 'highpass=f=240,lowpass=f=7500', 0)]),
    'window': (26, -28, [(M / 'rain/rain-on-window.mp3', 'highpass=f=120', 0)]),
    'garden': (36, -28, [(M / 'rain/rain-on-leaves.mp3', 'highpass=f=160', 0)]),
    'far': (60, -29, [(M / 'rain/light-rain.mp3', 'highpass=f=100,lowpass=f=1500:p=1,lowpass=f=2600', 0)]),
    'forest': (50, -26, [(M / 'nature/wind-in-trees.mp3', 'highpass=f=260', 0), (B / 'birds.ogg', 'highpass=f=700', 4)]),
    'river': (60, -26, [(B / 'stream.ogg', 'highpass=f=130', 0)]),
    'wind': (60, -26, [(M / 'nature/wind.mp3', 'highpass=f=70', 0)]),
    'fire': (75, -27, [(M / 'nature/campfire.mp3', 'highpass=f=60', 0)]),
    'cafe': (75, -26, [(M / 'places/cafe.mp3', 'highpass=f=110', 0)]),
    'library': (75, -30, [(M / 'places/library.mp3', 'highpass=f=150', 0)]),
    'night': (42, -29, [(B / 'summer-night.ogg', 'highpass=f=200', 0)]),
    'birds': (75, -28, [(M / 'animals/birds.mp3', 'highpass=f=300', 0)]),
    'snow': (30, -27, [(M / 'nature/walk-in-snow.mp3', 'highpass=f=90', 0)]),
    'aqua': (38, -26, [(M / 'places/underwater.mp3', 'highpass=f=90', 0)]),
}


def read(path, chain):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-af', chain, '-ac', '2', '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)


def level(x):
    return 10 * np.log10(np.mean(x ** 2) + 1e-12)


def loop(x, seconds):
    """The stretch whose two ends sound most alike, with its end faded into the lead-in of its start."""
    n, f = int(seconds * RATE), FADE * RATE
    if len(x) < n + f: raise SystemExit(f'too short: {len(x) / RATE:.1f} s for {seconds}')
    best = min(range(0, len(x) - n - f + 1, RATE // 2), key=lambda s: abs(level(x[s:s + f]) - level(x[s + n:s + n + f])) + 0.1 * abs(level(x[s:s + n]) - level(x)))
    y = x[best + f:best + f + n].copy()
    t = np.linspace(0, np.pi / 2, f)[:, None]
    y[-f:] = y[-f:] * np.cos(t) + x[best:best + f] * np.sin(t)
    return y, best / RATE


def loudness(x):
    text = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', '-', '-af', 'ebur128', '-f', 'null', '-'], input=x.astype(np.float32).tobytes(), capture_output=True).stderr.decode()
    return float(text.rsplit('I:', 1)[1].split('LUFS')[0])


only = sys.argv[4:] or list(LOOPS)
for name in only:
    seconds, want, parts = LOOPS[name]
    y, starts = 0, []
    for path, chain, gain in parts:
        one, at = loop(read(path, chain), seconds)
        y = y + one * 10 ** ((-30 - level(one) + gain) / 20) if len(parts) > 1 else one
        starts.append(at)
    y = y * 10 ** ((want - loudness(np.concatenate([y, y]))) / 20)
    # Only the few loudest moments are rounded off, and without a kink.
    top = 0.5
    over = np.abs(y) > top
    y[over] = np.sign(y[over]) * (top + (0.72 - top) * np.tanh((np.abs(y[over]) - top) / (0.72 - top)))
    e = EDGE * RATE
    whole = np.concatenate([y[-e:], y, y[:e]]).astype(np.float32)
    file = out / f'{name}.mp3'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-q:a', '6', '-map_metadata', '-1', '-id3v2_version', '0', file], input=whole.tobytes(), check=True)
    print(json.dumps({'name': name, 'seconds': seconds, 'from': starts, 'lufs': want, 'peak': round(float(np.abs(y).max()), 3), 'rounded': int(over.sum()), 'bytes': file.stat().st_size}))
