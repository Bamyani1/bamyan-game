"""Steps in snow, made from noise only (own work, no recording). Usage: python tools/audio/snow.py
Cold snow squeaks: hundreds of small grains break while the foot sinks in, first the heel, then the ball of the foot."""
import json, os, subprocess
import numpy as np
SR = 44100; ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); TAKES, SLOT = 6, .5


def band(x, lo, hi):
    F = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(F / np.sqrt(1 + (lo / np.maximum(f, 1)) ** 4) / np.sqrt(1 + (f / hi) ** 4), len(x))


def step(r):
    L = int(SR * .4); t = np.arange(L) / SR; y = np.zeros(L); heel, ball = .02, .15 + r.uniform(-.02, .02)
    load = np.exp(-((t - heel - .04) / .035) ** 2) + .75 * np.exp(-((t - ball - .05) / .05) ** 2)
    for _ in range(420):  # single grains
        a = r.uniform(.01, .33); i = int(a * SR); g = load[i]
        if r.random() > g: continue
        k = int(SR * r.uniform(.002, .007)); f = r.uniform(900, 3600); q = np.arange(k) / SR; y[i:i + k] += (np.sin(2 * np.pi * f * q + r.uniform(0, 6)) * .5 + r.standard_normal(k) * .5) * np.exp(-q * r.uniform(500, 1100))[:len(y[i:i + k])] * r.uniform(.2, 1) * g
    y += band(r.standard_normal(L), 350, 2600) * load ** 1.5 * .22 + band(r.standard_normal(L), 45, 150) * np.exp(-((t - heel - .03) / .03) ** 2) * 1.6
    return band(y, 90, 5200) * np.minimum(1, (.4 - t) / .05)


rng = np.random.default_rng(41); out = np.zeros(int(SR * SLOT) * TAKES)
for i in range(TAKES):
    s = step(rng); s *= .1 / np.sqrt((s[:int(.3 * SR)] ** 2).mean()) * .62; a = int(SR * (SLOT * i + .045)); out[a:a + len(s)] = s
out = np.tanh(out * 1.05); f = f'{ROOT}/public/assets/audio/step_snow.m4a'
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'aac', '-aac_coder', 'twoloop', '-b:a', '56k', '-map_metadata', '-1', '-movflags', '+faststart', f], input=out.astype('<f4').tobytes(), check=True)
p = f'{ROOT}/public/assets/audio/manifest.json'; m = json.load(open(p)); m['step_snow'] = {'slot': SLOT, 'takes': TAKES}; json.dump(dict(sorted(m.items())), open(p, 'w'), separators=(',', ':')); print('peak', abs(out).max(), 'rms', float(np.sqrt((out ** 2).mean())))
