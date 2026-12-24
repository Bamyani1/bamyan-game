"""Sounds cut from free recordings, in place of the first computer-made ones.
Usage: python real.py <folder with the recordings> [names]
The folder holds one wav per recording and info.json (where each came from); fetch_real.py fills it."""
import sys, json, os
import dsp
from dsp import *
from scipy.signal import stft, istft, find_peaks, butter, sosfiltfilt
from scipy.ndimage import uniform_filter

D = sys.argv[1]; ONLY = sys.argv[2:]; INFO = json.load(open(D + '/info.json')); USED = {}


def rd(key, a=0.0, b=None, ch=1):
    r = subprocess.run([FF, '-v', 'error', '-ss', str(a), *(['-t', str(b - a)] if b else []), '-i', f'{D}/{key}.wav', '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(r, '<f4').astype(float); return x if ch == 1 else x.reshape(-1, ch)


def band(x, lo, hi, o=2): return sosfiltfilt(butter(o, (lo, hi), 'band', fs=SR, output='sos'), x, axis=0)


def gate(x, k=1.8, floor=.05, pct=20):
    """Takes the steady hiss of the tape out: the noise is the quiet part of each band."""
    N = 1024; F, T, Z = stft(x, SR, nperseg=N, noverlap=N * 3 // 4); M = np.abs(Z); q = np.percentile(M, pct, axis=1, keepdims=True); G = np.clip(1 - (k * q / (M + 1e-9)) ** 2, floor, 1); G = uniform_filter(G, (3, 3)); return istft(Z * G, SR, nperseg=N, noverlap=N * 3 // 4)[1][:len(x)]


def pack(name, takes, lu, ceil=-2.0, gap=.05, kbps=None):
    """Takes of one sound behind each other in one file, all equally loud."""
    top = max(np.sqrt(np.convolve(t ** 2, np.ones(n(.06)) / n(.06), 'same').max()) for t in takes); L = max(len(t) for t in takes) + n(gap); out = np.zeros(L * len(takes) + n(.03))
    for i, t in enumerate(takes): out[i * L:i * L + len(t)] = t * top / np.sqrt(np.convolve(t ** 2, np.ones(n(.06)) / n(.06), 'same').max())
    save(name, level(out, lu, ceil), slot=round(L / SR, 6), takes=len(takes), kbps=kbps)


def use(name, *keys): USED[name] = list(dict.fromkeys(keys))


# ---------- steps ----------
def hits(x, apart, lo=120, hi=9000):
    """Single blows: a peak that is loud against the quiet before it. (start sample, dB, clearness dB)"""
    y = band(x, lo, hi); h = n(.004); k = len(y) // h; e = np.sqrt((y[:k * h].reshape(k, h) ** 2).mean(1)); s = np.convolve(e, np.hanning(9) / 4, 'same'); f = np.percentile(s, 15) + 1e-6; out = []
    for i in find_peaks(s, distance=max(1, int(apart / .004)), height=f * 3)[0]:
        a = i
        while a > 0 and (i - a) * .004 < .12 and s[a] > s[i] * .12: a -= 1
        out.append((a * h, 20 * np.log10(s[i]), 20 * np.log10(s[i] / (s[max(0, a - 12):a + 1].mean() + 1e-9))))
    return out


def steps(name, parts, count, lu, sec=.36, apart=.28, soft=None):
    """parts: (recording, from, to, low cut, high cut). Takes the clearest steps near the usual loudness."""
    c = []
    for key, a, b, lo, hi in parts:
        x = gate(band(rd(key, a, b), lo, hi), 1.4, .12); ev = hits(x, apart); med = np.median([q[1] for q in ev])
        for i, (s, l, q) in enumerate(ev):
            room = (ev[i + 1][0] - s) / SR if i + 1 < len(ev) else (len(x) - s) / SR
            if room < .2 or s < n(.05): continue
            c.append((q - 1.2 * abs(l - med) + 8 * min(room, sec), x[s - n(.012):s + n(min(sec, room - .02))]))
    c.sort(key=lambda q: -q[0]); assert len(c) >= count, (name, len(c)); out = [fade(t, .004, len(t) / SR * .6) for _, t in c[:count]]
    if soft: out = [filt(t, 'low', soft, 1) for t in out]
    pack(name, out, lu); use(name, *[p[0] for p in parts])


def step_gravel(): steps('step_gravel', [('gravel1', 14, 64, 130, 12000), ('gravel3', 1, 41, 130, 12000)], 14, -26)
def step_dirt(): steps('step_dirt', [('dirt1', .5, 24, 95, 9000), ('dirt3', .3, 10, 95, 9000), ('dirtjog', .5, 17, 95, 9000)], 14, -25.5)
def step_grass(): steps('step_grass', [('leaves', 3, 66, 200, 9000)], 14, -26, soft=6500)
def step_asphalt(): steps('step_asphalt', [('pave1', .5, 16.5, 120, 9000), ('outside2', .5, 32, 120, 10000)], 12, -25.5, .3)
def step_rock(): steps('step_rock', [('stone', .5, 34.5, 120, 10000)], 12, -25.7, .32)
def step_wood(): steps('step_wood', [('wood1', .2, 7.8, 60, 8000), ('wood3', .5, 25.5, 60, 8000)], 12, -25.5, .36)
def step_snow(): steps('step_snow', [('snow1', 3, 63, 140, 9000)], 12, -24, .42)
def step_water(): steps('step_water', [('water1', .5, 28.5, 90, 11000)], 12, -25, .48, .32)
def step_carpet(): steps('step_carpet', [('muffled', .5, 21, 45, 2600)], 12, -32, .26, soft=1500)


# ---------- birds: cut to the calls that BirdNET names with near certainty ----------
def calls(name, parts, lu, lo, hi, sec, k=1.6, order=3):
    """parts: (recording, start of the clip in seconds)."""
    out = []
    for key, at in parts:
        a = max(0, at - 1); x = gate(band(rd(key, a, at + sec + 1), lo, hi, order), k, .04, 25); e = np.sqrt(np.convolve(x ** 2, np.hanning(n(.08)), 'same'))
        low = lambda p, q: (lambda i, j: i + int(e[i:j].argmin()))(n(min(max(0, p - a), len(x) / SR - .3)), n(min(q - a, len(x) / SR - .02)))  # cut between two calls, never through one
        s, z = low(at - .6, at + .6), low(at + sec - 1, at + sec + .4); g = np.clip((e / np.percentile(e, 97) / .12) ** 1.5, .06, 1); x = x * np.convolve(g, np.hanning(n(.05)) / np.hanning(n(.05)).sum(), 'same'); out.append(fade(x[s:z], .03, .12))
    pack(name, out, lu, kbps=56); use(name, *[p[0] for p in parts])


def bird_sparrow(): calls('bird_sparrow', [('pass_dome_05', t) for t in (0, 9, 15, 18, 21)] + [('pass_dome_07', 6)], -26.2, 1700, 10000, 2.6)
def bird_lark(): calls('bird_lark', [('gale_cris_09', 3), ('gale_cris_09', 0), ('alau_arve_02', 9), ('alau_arve_02', 21), ('alau_arve_02', 48)], -26.2, 1600, 9500, 2.9)
def bird_magpie(): calls('bird_magpie', [('mag1', 9), ('mag1', 72), ('mag1', 27), ('mag4', 33), ('mag4', 12)], -26.6, 1300, 9000, 2.2)
def hoopoe(): calls('hoopoe', [('upup_epop_07', t) for t in (36, 12, 18, 27)], -28, 380, 1500, 2.8)
def swifts(): calls('swifts', [('apus_apus_03', 3), ('apus_apus_10', 30), ('apus_apus_10', 6), ('apus_apus_10', 15), ('apus_apus_03', 6)], -28.2, 2800, 10000, 2.9)
def owl(): calls('owl', [('athe_noct_10', 12), ('athe_noct_09', 0), ('athe_noct_10', 27), ('athe_noct_10', 48)], -28.9, 600, 5000, 2.8)
def chough(): calls('chough', [('pyrr_pyrr_06', 3), ('pyrr_pyrr_06', 6), ('pyrr_pyrr_12', 21), ('pyrr_pyrr_06', 0)], -26, 1100, 8000, 2.7)
def crow(): calls('crow', [('corv_corn_13', 0), ('corv_corn_13', 3), ('corv_corn_08', 0)], -25, 500, 5500, 2.7)
def pigeon(): calls('pigeon', [('colu_livi_11', t) for t in (0, 12, 3)] + [('colu_livi_12', t) for t in (9, 3)], -28, 170, 1600, 2.9)
def chukar(): calls('chukar', [('alec_chuk_13', 3), ('alec_chuk_02', 12), ('alec_chuk_02', 15)], -26, 500, 6000, 2.9)


# ---------- beds ----------
def seamless(x, L, xf):
    a, k = n(L), n(xf); y = x[:a].copy(); w = np.linspace(0, np.pi / 2, k); w = w[:, None] if x.ndim == 2 else w; y[:k] = x[:k] * np.sin(w) + x[a:a + k] * np.cos(w); return y


def even(x, amount=.7, win=1.5):
    """Holds slow swells down: the game makes its own gusts."""
    m = x if x.ndim == 1 else x.mean(1); e = np.sqrt(np.convolve(m ** 2, np.hanning(n(win)) / np.hanning(n(win)).sum(), 'same')) + 1e-6; g = (np.median(e) / e) ** amount; return x * (g if x.ndim == 1 else g[:, None])


def bed(name, key, a, L, lu, lo=80, hi=14000, ch=1, xf=2.0, kbps=64, flat=.7):
    x = rd(key, a, a + L + xf + .5, ch); x = band(even(x, flat), lo, hi, 1); save(name, level(seamless(x, L, xf), lu, -4), loop=True, kbps=kbps); use(name, key)


def leaves(): bed('leaves', 'pop5', 2, 28, -27.8, 300, 13000, 2, 3, 96, .5)
def rain_ground(): bed('rain_ground', 'rainwet', 1.2, 11.5, -26, 90, 12000, xf=1.8)
def rain_leaves(): bed('rain_leaves', 'rleaf1', 12, 20, -28, 250, 13000, kbps=64)
def rain_roof(): bed('rain_roof', 'rainhard2', 2, 18, -26, 90, 11000)
def fall_near(): bed('fall_near', 'fall2', 5, 18, -24, 90, 13000)
def fall_far(): bed('fall_far', 'roar1', 20, 18, -25, 50, 5000, kbps=56)
def lap(): bed('lap', 'lap1', 24, 24, -28, 120, 9000, flat=.35)


# ---------- herds, doors, blows ----------
def cut(name, parts, lu, lo, hi, k=1.2, fades=(.01, .15), kbps=None):
    out = []
    for key, a, b in parts: s = max(0, a - .5); x = gate(band(rd(key, s, b + .5), lo, hi), k); out.append(fade(x[n(a - s):n(b - s)], *fades))
    pack(name, out, lu, kbps=kbps); use(name, *[p[0] for p in parts])


def auto(name, key, count, lu, sec, lo, hi, a=0., b=None, apart=1.0, k=1.2):
    """Finds the blows by itself."""
    x = gate(band(rd(key, a, b), lo, hi), k); ev = sorted(hits(x, apart, lo, hi), key=lambda q: -(q[2] + .5 * q[1]))[:count]; assert len(ev) == count, (name, len(ev)); pack(name, [fade(np.pad(x[max(0, s - n(.015)):s + n(sec)], (0, max(0, n(sec) - (len(x) - s)))), .004, sec * .35) for s, _, _ in ev], lu); use(name, key)


def blows(name, parts, lu, sec, lo, hi, apart=.5, k=1.2, lead=.015):
    """The clearest blows of several recordings: (recording, from, to, how many)."""
    out = []
    for key, a, b, c in parts:
        x = gate(band(rd(key, a, b), lo, hi), k); ev = sorted(hits(x, apart, lo, hi), key=lambda q: -(q[2] + .5 * q[1]))[:c]; assert len(ev) == c, (name, key, len(ev)); out += [fade(np.pad(x[max(0, s - n(lead)):s + n(sec)], (0, max(0, n(sec) - (len(x) - s)))), .006, sec * .4) for s, _, _ in ev]
    pack(name, out, lu); use(name, *[p[0] for p in parts])


def swing(): blows('swing', [('swordwh', 2, 21.5, 8)], -26, .26, 160, 2400, .5, lead=.09)
def block(): blows('block', [('softpunch', .3, 11, 4), ('padhits', 2, 14, 4)], -22, .26, 70, 2600, .4)
def parry(): blows('parry', [('slapsoft', 1.5, 11.7, 4), ('slapsmack', .3, 37, 4)], -21, .22, 180, 8000, .4)
def body_fall(): blows('body_fall', [('fallone', 0, 5.1, 1), ('falldirt', 0, 12.4, 3), ('fallmuf', 4.5, 9.7, 1), ('fallgravel', 0, 3.9, 1)], -21, .75, 50, 7000, .8)


# rooms: a small stove, a samovar, guests who talk low (no word can be made out), glasses and plates
def stove(): bed('stove', 'firesmall', 1, 22, -30, 90, 9000, flat=.3)
def samovar(): bed('samovar', 'bubbling', 12.3, 12, -32, 120, 1500, kbps=48, flat=.8)
def guests(): bed('guests', 'murmconst', 3, 30, -29, 130, 1900, kbps=48, flat=.6)
def dishes(): blows('dishes', [('dishes2', 1, 28, 6), ('dishes1', 1, 17.5, 2)], -27, .5, 300, 9000, 1.2)


def flock_bells(): bed('flock_bells', 'sheepbells', 2, 24, -26, 200, 9000, kbps=56, flat=.5)
def goat(): auto('goat', 'goats', 5, -24, 1.6, 250, 8000, apart=1.8)
def knock(): auto('knock', 'knock4', 8, -23, .27, 80, 7000, apart=.18)
def paddle(): steps('paddle', [('water1', .5, 28.5, 120, 4200)], 8, -27, .5, .32, soft=2600)
def boat_bump(): auto('boat_bump', 'knock3', 4, -23, .4, 60, 900, apart=.25)
def hit(): auto('hit', 'punchhits', 8, -18.5, .34, 60, 8000, apart=.4)


def crash_heavy(): cut('crash_heavy', [('crashrail', 6.85, 8.7), ('crashgate', .5, 2.7), ('crashtruck', 13.74, 15.85)], -15, 45, 12000, .8, (.004, .6))
def starter(): cut('starter', [('starter', 15.67, 16.95), ('starter', 11.8, 13.08)], -21.9, 90, 9000, 1, (.004, .12))
def skid_dirt(): bed('skid_dirt', 'dirtskids', 8.75, 1.9, -21, 150, 11000, xf=.6, flat=.9)


# ---------- engines: a steady stretch of a real motor, brought to one exact speed ----------
def motor(name, key, a, b, f0, rpm, lu, lu_off, lo=28, hi=9000, L=3.4, k=.9):
    """f0: cycles a second in the recording near a..b. The drift is taken out, so that the loop holds whole cycles and the game can set the speed."""
    x = gate(band(even(rd(key, a, b), .4), lo, hi), k, .25); y = band(x, 12, 1500)[::4]; q = SR / 4; W, H = int(max(.3, 9 / f0) * q), int(.08 * q); T, F, last = [], [], f0
    for i in range(0, len(y) - W, H):
        s = y[i:i + W] - y[i:i + W].mean(); c = np.fft.irfft(abs(np.fft.rfft(s, 2 * W)) ** 2)[:W]; p, r = int(q / last / 1.07), int(q / last / .93) + 2; j = p + int(c[p:r].argmax()); u, v, w = c[j - 1:j + 2]; j += .5 * (u - w) / (u - 2 * v + w - 1e-12); last += .5 * (q / j - last); T.append((i + W / 2) / q); F.append(last)
    t = np.arange(len(x)) / SR; f = np.convolve(np.pad(np.interp(t, T, F), n(.12), 'edge'), np.hanning(2 * n(.12) + 1) / n(.12), 'valid')[:len(x)]; ph = np.cumsum(f) / SR; m = float(np.median(F)); x = np.interp(np.arange(0, ph[-1] / m, 1 / SR), ph / m, x)
    xf = n(.5); N = round(L * m); room = len(x) - n(N / m) - xf; assert room > 0, (name, len(x) / SR); best = (-9, 0, 0)
    for s in range(0, room, n(.11)):  # the place where the end runs into the start best
        for d in range(-n(.2 / m), n(.2 / m), 6):
            z = s + n(N / m) + d
            if z + xf <= len(x): c = np.corrcoef(x[s:s + xf:4], x[z:z + xf:4])[0, 1]; best = max(best, (c, s, z))
    c, s, z = best; w = np.linspace(0, 1, xf); g = 1 / np.sqrt(w ** 2 + (1 - w) ** 2 + 2 * max(0, c) * w * (1 - w)); o = x[s:z].copy(); o[:xf] = (x[s:s + xf] * w + x[z:z + xf] * (1 - w)) * g
    print(f'  {name} {m:.1f} Hz, drift {min(F):.1f}..{max(F):.1f}, seam {c:.2f}')
    # the fast coder keeps deep notes exact; the other one left a bump where the loop closes
    save(name + 'on', level(o, lu, -2), loop=True, rpm=rpm, kbps=64, coder='fast'); save(name + 'off', level(filt(np.tile(o, 3), 'low', 1100, 1)[len(o):2 * len(o)], lu_off, -2), loop=True, rpm=rpm, kbps=56, coder='fast'); use(name + 'on', key); use(name + 'off', key)


LU = {'petrol_0': (-20.1, -22.1), 'petrol_1': (-20.0, -22.1), 'petrol_2': (-20.1, -22.0), 'diesel_0': (-20.1, -22.1), 'diesel_1': (-20.1, -22.1), 'diesel_2': (-20.1, -22.1), 'single_1': (-20.1, -22.1)}  # as loud as the motors they replace, with the foot down and off
def eng_petrol_0(): motor('eng_petrol_0', 'caridle', 2.5, 13.5, 28.95, 870, *LU['petrol_0'])
def eng_petrol_1(): motor('eng_petrol_1', 'car30', 19, 31, 30.2, 1812, *LU['petrol_1'])
def eng_petrol_2(): motor('eng_petrol_2', 'landrover', 33, 38.5, 86, 2580, *LU['petrol_2'], hi=3800, L=2.4)
def eng_diesel_0(): motor('eng_diesel_0', 'diesel2', 30, 47, 21.8, 654, *LU['diesel_0'])
def eng_diesel_1(): motor('eng_diesel_1', 'truckidle', 10.5, 16.5, 13.8, 1512, *LU['diesel_1'], L=2.9)
def eng_diesel_2(): motor('eng_diesel_2', 'trucklow', 12.5, 18.5, 84, 2520, *LU['diesel_2'], L=3)
def eng_single_1(): motor('eng_single_1', 'smallmoto', 70, 95, 36, 4320, *LU['single_1'])


ALL = {f.__name__: f for f in (step_gravel, step_dirt, step_grass, step_asphalt, step_rock, step_wood, step_snow, step_water, step_carpet, bird_sparrow, bird_lark, bird_magpie, hoopoe, swifts, owl, chough, crow, pigeon, chukar, leaves, rain_ground, rain_leaves, rain_roof, fall_near, fall_far, lap, flock_bells, goat, knock, paddle, boat_bump, hit, swing, block, parry, body_fall, stove, samovar, guests, dishes, crash_heavy, starter, skid_dirt, eng_petrol_0, eng_petrol_1, eng_petrol_2, eng_diesel_0, eng_diesel_1, eng_diesel_2, eng_single_1)}
def finish():
    """manifest and credits"""
    mp = ROOT + '/public/assets/audio/manifest.json'; man = json.load(open(mp)); man.update({k: v for k, v in dsp.INDEX.items()}); json.dump(dict(sorted(man.items())), open(mp, 'w'), separators=(',', ':'))
    cp = ROOT + '/docs/credits/real_sound.json'; old = json.load(open(cp)) if os.path.exists(cp) else []; names = {f'audio/{q}.m4a' for q in USED}
    rec = [r for r in old if r['what'] not in names] + [dict(what=f'audio/{q}.m4a', **{a: INFO[k][a] for a in ('title', 'author', 'link', 'licence')}, changes='cut, filtered, denoised, looped or put behind each other, loudness matched') for q, ks in USED.items() for k in ks]
    json.dump(sorted(rec, key=lambda r: r['what']), open(cp, 'w'), indent=1, ensure_ascii=False)


if ONLY != ['-']:
    bad = [q for q in ONLY if q not in ALL]; assert not bad, bad
    for q, f in ALL.items():
        if not ONLY or q in ONLY: f()
    finish()
