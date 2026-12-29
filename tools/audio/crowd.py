"""The hum of many people, laid together from the game's own Dari recordings (public/assets/audio/voice/free), so that a crowd sounds like the valley and no word stands out. python3 tools/audio/crowd.py
Writes crowd.m4a (men, a few women: the bazaar) and crowd_kids.m4a (boys and girls at play) and their lines in manifest.json. Everything runs round in a circle, so the loop has no seam."""
import json, re, subprocess
import numpy as np
SR, SECS, PRE, HERE = 22050, 36, 0.12, 'public/assets/audio/'
FREE = HERE + 'voice/free/'
files = json.load(open(FREE + 'list.json'))
text = {l[2]: l[1] for l in json.load(open(FREE + 'lines.json'))}
KIN = re.compile(r'\b(my|your) (brother|cousin|father|son|old friend|neighbour) [A-Z]', re.I)
fits = lambda f, who: re.match(who, f) and not KIN.search(text.get(re.sub(r'-[owbg]$', '', f), '')) and 'hit' not in text.get(re.sub(r'-[owbg]$', '', f), '')
grown = [f for f in files if fits(f, r'(passerby-man|passerby-woman|shopkeeper|chatter-[ab]|field-worker|load-carrier|teahouse-host)-') and not re.search(r'-[bg]$', f)]
young = [f for f in files if fits(f, r'passerby-(man|boy)-') and (re.search(r'-[bg]$', f) or f.startswith('passerby-boy'))]
def read(f, rate):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{FREE}{f}.m4a', '-ac', '1', '-ar', str(int(SR / rate)), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, '<f4').astype(float)
def crowd(name, pool, chairs, gap, near, loud, seed):
    """`chairs` voices, each at its own place: the farther off, the duller, softer and more in the walls."""
    R, n = np.random.default_rng(seed), SR * SECS; out = np.zeros((2, n)); f = np.fft.rfftfreq(n, 1 / SR); used = 0
    for c in range(chairs):
        d, pan, rate, x, t = near + (1 - near) * R.random(), R.random() * 0.8 + 0.1, 0.92 + 0.17 * R.random(), np.zeros(n), R.random() * SECS
        end = t + SECS - 1
        while t < end:
            v = read(pool[R.integers(len(pool))], rate); used += 1
            np.add.at(x, (int(t * SR) + np.arange(len(v))) % n, v * (0.7 + 0.5 * R.random())); t += len(v) / SR + gap * (0.3 + 1.4 * R.random())
        X = np.fft.rfft(x) / np.sqrt(1 + (f / (5200 - 4000 * d)) ** 4) / np.sqrt(1 + (170 / np.maximum(f, 1)) ** 4)
        for ch in range(2):
            t60 = 0.35 + 0.8 * d; m = int(SR * t60); tail = R.standard_normal(m) * 10 ** (-3 * np.arange(m) / m); tail /= np.sqrt((tail ** 2).sum())
            out[ch] += np.fft.irfft(X * ((1 - 0.65 * d) + 0.75 * d * np.fft.rfft(tail, n)), n) * (1 - 0.55 * d) * np.sqrt(pan if ch else 1 - pan)
    out *= 10 ** (loud / 20) / np.sqrt((out ** 2).mean()); out = np.tanh(out * 1.2) / 1.2
    lap = np.concatenate([out[:, -int(PRE * SR):], out, out[:, : SR // 4]], axis=1)
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'aac', '-b:a', '64k', '-map_metadata', '-1', '-movflags', '+faststart', '-f', 'ipod', f'{HERE}{name}.m4a'], input=lap.T.astype('<f4').tobytes(), check=True)
    e = np.sqrt((out[:, : n // 1102 * 1102].reshape(2, -1, 1102) ** 2).mean(axis=(0, 2))); print(name, used, 'lines, level', round(20 * np.log10(np.sqrt((out ** 2).mean())), 1), 'dB, loud over quiet', round(20 * np.log10(np.percentile(e, 95) / np.percentile(e, 5)), 1), 'dB')
crowd('crowd', grown, 26, 0.9, 0.3, -21, 5)
crowd('crowd_kids', young, 7, 2.2, 0.25, -23, 8)
p = HERE + 'manifest.json'; rows = open(p).read(); q = json.loads(rows)
for k in ('crowd', 'crowd_kids'):
    if k not in q: rows = rows.replace('"crickets"', f'"{k}":{{"loop":[{PRE},{SECS}.0],"half":1}},\n"crickets"', 1)
json.loads(rows); open(p, 'w').write(rows)
