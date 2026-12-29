"""Sounds of doors, cars, telephones, tools and the other things people handle, cut from recordings with their full range.
Usage: python things.py <folder for the recordings> [names]. Missing recordings are fetched (things_sources.json).
A name with sets/ in front belongs to src/audio/sets.ts: its cuts are written there, its loudness and distance are kept."""
from field import *
import re
from scipy.signal import hilbert, iirnotch, filtfilt
SRC.update(json.load(open(HERE + '/things_sources.json'))); os.makedirs(AUDIO + 'sets', exist_ok=True); SETS_TS = ROOT + '/src/audio/sets.ts'; SRC['sum'] = dict(title='Ringing ears, computed', author='Bamyan', link='tools/audio/things.py', licence='own work')


# ---------- wooden doors ----------
def door_wood_open():
    """The latch, the leaf that comes free of its frame, the hinge, and a last small knock where it comes to rest."""
    T = [stack((0, cut('cottage', l, .3, 70, a=.0008, b=.18)), (0, cut('spanish', w, .7, 45, 1500, g=.75, b=.5)), (at, cut('cottage', c, s, 200, g=k, a=.03, b=.3, rate=r)), (e, cut('cottage', z, .3, 80, 5000, g=.22, b=.2)))
         for l, w, at, c, s, k, r, e, z in ((8.004, 19.6, .13, 11.806, .95, .5, .94, 1.12, 28.622), (14.048, 22.34, .16, 9.227, .44, .42, .72, .92, 9.688), (18.608, 27.08, .1, 29.438, 1.3, .55, 1.0, 1.3, 27.67), (16.136, 7.95, .2, 6.44, 1.18, .38, .86, 1.3, 27.036))]
    put('sets/door_wood_open', T, -20, [], ceil=-2, kbps=96)
def door_wood_lock():
    """The key or the hand works in the old lock, then the bolt falls and the wood answers."""
    T = [stack((0, cut('keys', k, q, 200, g=.8, a=.004, b=.08)), (q - .04, cut('castle', b, .55, 60, g=1, a=.0008, b=.4)), (q - .04, cut('keys', c, .3, 500, g=.45, a=.0005, b=.2)))
         for k, q, b, c in ((3.023, .36, 40.787, 10.803), (8.715, .3, 43.115, 9.588), (1.235, .3, 45.018, 14.165), (24.305, .3, 38.53, 19.179), (6.892, .26, 48.258, 25.978))]
    put('sets/door_wood_lock', T, -21, [], ceil=-2, kbps=96)
POUND = (2.988, 5.228, 8.284, 10.953, 14.485, 22.15, 24.412, 26.602, 29.134, 32.157, 37.597, 47.118, 52.087, 57.327)
def door_wood_blows():
    """A fist on old planks from inside, each blow with all its wood, and the latch that jumps in its hook."""
    put('sets/door_wood_blows', [stack((0, cut('pound', t, .62, 58, g=1, a=.0008, b=.42)), (0, cut('pound', t, .5, 350, g=.45, a=.0008, b=.35)), (.012, cut('rattle', q, .16, 700, g=.2, a=.002, b=.1))) for t, q in zip(POUND, (.41, .61, .79, .99, 1.75, 1.93, 2.99, 3.15, 3.58, 3.75, 4.95, 5.21, .61, 3.15))], -16, [], ceil=-1.5, kbps=96)


# ---------- the telephone in his hand, the trucks of the night ----------
def phone_ring():
    """His own phone: it buzzes in the hand and rings out of its small speaker, and stops as he answers."""
    ring = cut('huawei', .075, .98, 250, 16000, a=.0015, b=.05); buzz = cut('buzz', 1.86, .98, 90, 9000, g=.55, a=.004, b=.05); put('sets/phone_ring', [stack((0, ring), (.01, buzz))], -16, [], ceil=-3, kbps=112)
PASS = ('army', 14.2, 1), ('convoy', 94.5, 1), ('army', 55.6, 1), ('hill', 8.55, 1), ('convoy', 48.6, .94)

def truck_pass():
    """Seven seconds of a truck that comes, is there after 2.6 and goes: five different ones, for five go by."""
    T = []
    for k, at, r in PASS:
        x = load(get(k), 1, at - 2.6 * r, at + 4.6 * r); x = np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)[:n(6.8)]; x = flt(x, 'high', 38); t = np.arange(len(x)) / SR; near = 5 / np.hypot(5, 7 * (t - 2.6))
        x = x + .5 * flt(x, 'high', 2500, 1); x = x / rms(x, 2.4, 2.8) * .1; T.append(fade(x * near ** .55, .8, 2))
    put('sets/truck_pass', T, -13, [], ceil=-1.5, kbps=96)

def on(a, b, xf):
    """One piece runs into the next."""
    k = n(xf); w = np.sin(np.linspace(0, np.pi / 2, k)); return np.concatenate([a[:-k], a[-k:] * w[::-1] + b[:k] * w, b[k:]])

def truck_stop():
    """A lorry rolls in, its brakes squeal, it stands after two seconds, lets its air out and goes on idling: five different ones."""
    seq = lambda a, b: load(get('truck_seq'), 1, a, b); T = []
    for x in (load(get('bus_in'), 1, 21.25, 25.65), load(get('truck_full'), 1, 25.05, 29.4), load(get('lorry_br'), 1, 9.05, 13.45), on(on(seq(76, 78.1), seq(138.2, 139.7), .3), seq(186, 187.5), .3),
              stack((0, on(seq(178.4, 180.4), seq(181.5, 184.2), .3)), (1.95, fade(flt(load(get('air_loud'), 1, 0, 1.6), 'high', 300) * .12, .004, .3)))):
        x = flt(x, 'high', 38)[:n(4.3)]; x = x / rms(x, .2, 1.8); deep = flt(seq(103, 107.4), 'low', 85)[:len(x)]; x = x + deep / rms(deep, 0, 4) * max(0, .4 - rms(flt(x, 'low', 85), 0, 4))
        e = np.sqrt(np.maximum(flt(x * x, 'low', 16, 1), 1e-9)); T.append(fade(x * np.minimum(1, 1.1 / e) ** .85, .3, 1.1))  # the air does not drown the motor
    put('sets/truck_stop', T, -14, [], ceil=-1.5, kbps=96)

def line_dead():
    """The line clicks off and nobody is there: the click and the empty line after it, off the tape of an old answering machine."""
    f = lambda a, b: (lambda x: x[int(np.argmax(np.abs(x[:n(.06)]) > .25 * np.abs(x[:n(.06)]).max())) - n(.002):])(flt(flt(load(get('phone_line'), 1, a - .02, b), 'high', 300), 'low', 3400)); far = flt(flt(load(get('phone_line'), 1, 5.3, 6.7), 'high', 300), 'low', 3400)
    loud = lambda x, g: x * np.interp(np.arange(len(x)) / SR, (.11, .2), (g, 1))
    put('sets/line_dead', [fade(loud(on(f(a, b), far, .25)[:n(1.62)], g), .001, .45) for a, b, g in ((2.912, 4.2, .5), (8.058, 9.4, .3))], -23, [], ceil=-4, kbps=64)

def trucks_far():
    """The same column long before it is there: motors behind walls, no single one of them."""
    x = load(get('convoy'), 2, 3.4, 44.2); x = flt(flt(x, 'high', 42), 'low', 1700, 1); x = even(x, 1.6, .85); save('sets/trucks_far', level(round_(x, 36, 4).mean(1), -22, -3), loop=True, kbps=80)

def wolf_eat():
    """Gorgak eats bread out of a hand: teeth, crust and a wet mouth."""
    put('sets/wolf_eat', [cut('chew', t, 1.7, 130, 18000, a=.012, b=.35, rate=r) for t, r in ((1.12, .9), (3.68, .88), (5.02, .92))], -22, [], ceil=-3, kbps=96)


# ---------- the beam over Kaka, the rifle in its cloth ----------
def beam_fall():
    """A roof beam comes down on rubble: its weight in the ground, the long wood that jumps once, and stones and splinters that settle after it."""
    T = [stack((0, cut('log', b, 1.0, 38, 3500, g=1.3, a=.0008, b=.7, rate=r)), (0, cut('logs', .526, .8, 60, 1500, g=.5, a=.001, b=.6, rate=r + .1)), (0, cut('plank', p, 1.3, 90, g=.9, a=.0006, b=.7, rate=r + .02)), (.05, cut('fall', f, 1.9, 160, g=.42, a=.01, b=1.1)), (.42, cut('logs', d, 1.5, 250, g=.3, a=.004, b=.9)), (1.15, cut('rubble', q, .9, 300, g=.18, a=.004, b=.5)))
         for b, p, r, f, d, q in ((3.904, 3.849, .8, 6.081, 4.325, 13.055), (11.057, 11.506, .78, 2.923, 6.393, 5.151))]
    put('sets/beam_fall', T, -14, [], ceil=-1.2, kbps=112)

def beam_lift():
    """Hands under the beam: it scrapes over the stones, the wood takes the strain, dust and grit run down."""
    T = [stack((0, cut('rubble', a, 1.2, 160, g=.8, a=.02, b=.5, rate=.9)), (.12, cut('creaks', c, 1.35, 140, g=.45, a=.05, b=.4, rate=.8)), (.1, cut('spanish', s, 1.4, 90, 4000, g=.8, a=.08, b=.5, rate=.75)), (.0, cut('log', l, .7, 45, 700, g=.55, a=.03, b=.5, rate=.8)), (.9, cut('rubble', q, .9, 500, g=.3, a=.03, b=.6)))
         for a, c, s, l, q in ((4.208, 1.4, 17.88, 8.558, 1.828), (.93, 17.0, 34.6, 7.288, 10.853))]
    put('sets/beam_lift', T, -19, [], ceil=-2, kbps=96)

def cloth_gun():
    """An old rifle comes out of a blanket: two folds are thrown back, wood and iron touch the hand."""
    T = [stack((0, cut('blanket', a, 1.1, 120, g=.8, a=.06, b=.4)), (.85, cut('blanket', b, 1.2, 120, g=1, a=.08, b=.5)), (1.25, cut('garand', c, .5, 180, g=.45, a=.001, b=.35))) for a, b, c in ((6.914, 7.75, 2.178), (4.85, 12.55, 5.363))]
    put('sets/cloth_gun', T, -23, [], ceil=-3, kbps=96)


# ---------- switches: the small radio, the lamp, the lights of a whole quarter ----------
def radio_small_off():
    """The knob of a real radio as it cuts its own noise off."""
    put('sets/radio_small_off', [stack((0, cut('radio_a', 2.522, .3, 150, a=.0006, b=.2))), stack((0, cut('radio_b', 2.058, .22, 250, a=.0006, b=.15))), stack((0, cut('radio_b', 5.136, .22, 250, a=.0006, b=.15)))], -23, [], ceil=-4, kbps=80)

def lamp_switch(): put('lamp_switch', [(lambda c: c + 1.6 * flt(c, 'low', 1300, 1))(cut(k, t, s, 90, a=.0006, b=s * .7)) for k, t, s in (('switch_a', .202, .34), ('switch_a', 1.8, .4), ('switch_a', 5.248, .34), ('switch_b', 2.756, .3), ('switch_b', 7.528, .3))], -23, [], ceil=-4, kbps=80)

def power_off():
    """The big switch falls at once, for the lights go with it; what still hums in the lines sinks after it."""
    T = [stack((0, cut(k, t, 1.1, 40, g=1, a=.0008, b=.8, rate=r)), (.0, cut('hum', .1, 2.2, 45, 1800, g=.24, a=.12, b=1.7, rate=q))) for k, t, r, q in (('breaker_a', 1.601, .85, 1), ('breaker_b', 1.364, .9, .94), ('breaker_a', .185, .82, 1.06))]
    put('power_off', T, -13, [], ceil=-2, kbps=80)

def power_on():
    """The switch goes home and the lines begin to hum."""
    h = load(get('breaker_b'), 1, 3, 6.2); h = flt(flt(h, 'high', 45), 'low', 3000, 1); h = h / rms(h, 0, 3) * .1; b = load(get('hum'), 1, .1, 2.3); b = b / rms(b, 0, .5) * .1; w = lambda x, up, end: fade(x, up, end)
    put('power_on', [stack((0, cut('breaker_a', t, 1, 40, g=1, a=.0008, b=.7, rate=r)), (.06, .3 * w(b[:n(2)], .35, 1.3)), (.06, .25 * w(h[:n(2)], .3, 1.1))) for t, r in ((.185, .9), (1.601, .95))], -11, [], ceil=-2, kbps=80)

def radio_small():
    """Our own dambura (tools/audio/dambura.py) out of a real small radio: what its noise sounds like is what its loudspeaker does to everything."""
    m = json.load(open(AUDIO + 'manifest.json'))['dambura']['loop']; x = load(AUDIO + 'dambura.m4a', 1)[n(m[0]):][:n(m[1])]; h = load(get('static'), 1, .6, 6); N = 4096; f = np.arange(0, len(h) - N, N // 2)
    S = np.sqrt((np.abs(np.fft.rfft(np.stack([h[i:i + N] * np.hanning(N) for i in f]), axis=1)) ** 2).mean(0)); S = np.convolve(S, np.hanning(41) / 20, 'same'); S = np.minimum(S / np.percentile(S, 96), 1); q = np.fft.rfftfreq(len(x), 1 / SR)
    x = np.tanh(x / rms(x, 0, 20) * .9); y = np.fft.irfft(np.fft.rfft(x) * np.interp(q, np.fft.rfftfreq(N, 1 / SR), S) * np.where(q > 200, 1, 0), len(x)); w = np.zeros(len(x)); L = n(4.6); k = n(.5); a = np.sin(np.linspace(0, np.pi / 2, k))
    for i in range(int(np.ceil(len(x) / (L - k)))): s = h[n(.1 * (i % 7)):][:L].copy(); s = s[::-1] if i % 2 else s; s[:k] *= a; s[-k:] *= a[::-1]; j = (np.arange(L) + i * (L - k)) % len(x); np.add.at(w, j, s * (i * (L - k) < len(x)))
    save('sets/radio_small', level(y / rms(y, 0, 20) * .1 + w / rms(w, 0, 20) * .1 * db(-23), -24, -3), loop=True, kbps=72)

def ears_ring():
    """No blow at its start: it is there when the rest has gone, and goes slowly."""
    t = t_(5); f = lambda hz_, d: np.sin(2 * np.pi * np.cumsum(hz_ * (1 - .018 * t / 5)) / SR + d); y = (f(3600, 0) + .7 * f(4100, 1) + .25 * f(3607, 2)) * np.exp(-t / 1.7) * (1 - np.exp(-t / .16)); put('sets/ears_ring', [fade(y * .1, .05, 1.2)], -24, [], ceil=-6, kbps=64)


# ---------- horns: one steady toot each, for the mixer holds its middle when he leans on it ----------
def horn_truck():
    """The two-toned air horn of a lorry on a country road."""
    x = gate(flt(load(get('lorry_horn'), 1, 27.3, 28.8), 'high', 150), 1.2, .05); e = edge(x, .37); y = x[max(0, e - n(.004)):][:n(.8)]; y = np.interp(np.arange(0, len(y) - 1, .9), np.arange(len(y)), y); put('horn_truck', [fade(y[:n(.88)], .004, .16)], -11, [], ceil=-2, kbps=96)


# ---------- the car he drives: doors, gear stick, handbrake ----------
def bare(k, at, sec, lo, hi=16000, g=1.0, a=.0008, b=None, rate=1.0, q=1.3, lead=.002):
    """A piece as in cut, but the steady noise of the yard around the car is taken out first."""
    s = max(0, at - 1.5); x = gate(flt(load(get(k), 1, s, at + sec * rate + 1.5), 'high', lo), q, .05); e = edge(x, at - s); y = x[max(0, e - n(lead)):][:n(sec * rate) + 1]
    if hi < 16000: y = flt(y, 'low', hi)
    if rate != 1: y = np.interp(np.arange(0, len(y) - 1, rate), np.arange(len(y)), y)
    w = n(.05); y = y[:n(sec)]; return fade(y / (np.sqrt(np.convolve(y ** 2, np.ones(w) / w, 'same').max()) + 1e-9) * .1 * g, a, b or sec * .5)

def door_open():
    """The handle is pulled, the lock lets go, the leaf swings out on its hinges."""
    put('door_open', [bare(k, t, s, 60, b=.4, rate=r) for k, t, s, r in (('ram', .601, 1.1, 1), ('saloon', 15.482, .7, 1), ('saloon', 21.903, .8, 1), ('saloon', 32.581, .75, .95), ('various', 9.254, .75, 1))], -13.7, [], ceil=-2, kbps=96)

def door_close():
    """A door that is pushed shut: the lock, the sheet metal, the air inside the car."""
    put('door_close', [bare(k, t, .62, 45, b=.4, rate=r) for k, t, r in (('wagon', 1.771, 1), ('wagon', 2.686, 1), ('wagon', 4.849, 1), ('wagon', 6.293, 1), ('wagon', 3.906, 1), ('saloon', 10.032, 1), ('saloon', 18.947, 1), ('saloon', 25.579, .97), ('ram', 6.578, 1), ('pickup', 8.017, 1))], -11, [], ceil=-1.5, kbps=96)

def van_open():
    """The sliding door of a van: the handle, the rollers in their rail, the stop at the end."""
    put('van_open', [bare('various', 3.18, 2.7, 60, b=.5), stack((0, bare('vandoor', 2.731, .4, 90, b=.3, g=.8)), (.05, bare('various', 10.9, 3.4, 60, a=.05, b=.5)))], -17, [], ceil=-2, kbps=96)

def van_close():
    """The same door runs back in its rail and falls into the lock."""
    x = lambda k, at, a, b, w: fade(gate(flt(load(get(k), 1, 0, b + .5), 'high', 45), 1.3, .05)[n(a):n(b)], w, .5)
    put('van_close', [x('sliding', 1.7, .86, 2.7, .25), x('various', 16.07, 15.25, 17.0, .25)], -11, [], ceil=-1.5, kbps=96)

def shift(): put('shift', [bare('lever', t, .62, 70, b=.32, q=1.1) for t in (2.6, 5.35, 7.75, 9.35, 11.7, 17.1, 19.15, 21.35, 23.2, 24.7, 28.15, 29.75)], -19, [], ceil=-4, kbps=80)

def handbrake(): put('handbrake', [bare(k, t, s, 130, b=.12, q=q) for k, t, s, q in (('hb_a', .28, .8, 1), ('hb_b', .11, .42, 1.4), ('hb_c', 6.72, .5, 1.2), ('hb_c', 10.45, .5, 1.2), ('hb_d', .43, .5, 1.3))], -16.6, [], ceil=-4, kbps=80)

def car_handbrake(): put('car_handbrake', [bare(k, t, s, 130, b=.12, q=q) for k, t, s, q in (('hb_b', 2.41, .42, 1.4), ('hb_e', 1.8, .85, 1.3), ('hb_c', 2.65, .6, 1.2), ('hb_f', 7.12, .5, 1.4))], -23, [], ceil=-4, kbps=80)

def wire_cut():
    """The jaws bite through and the wire springs away."""
    put('sets/wire_cut', [stack((0, bare('cutter', t, .55, 180, b=.35, q=1, rate=r)), (.004, bare('cutter', .856, .5, 90, 1400, g=.3, b=.35, q=1, rate=r * s))) for t, r, s in ((.02, 1, 1), (1.641, 1, .93), (2.696, .97, 1.06), (3.692, 1, .97), (5.463, 1, 1.03), (6.448, .95, 1.1))], -20, [], ceil=-2, kbps=96)

def starter():
    """The starter turns the motor over and it catches; the running motor comes up under the end."""
    put('starter', [bare(k, t, 1.5, 45, a=.001, b=.75, q=.5) for k, t in (('chl', 1.08), ('dav', .07), ('land', .56), ('ram_d', 3.2))], -15.9, [], ceil=-2, kbps=96)

def engine_off():
    """The motor is cut: its last strokes, and it shakes itself still."""
    T = [fade(gate(flt(load(get(k), 1, a - 1.5, a + s + 1), 'high', 38), .4, .05)[n(1.5):n(1.5 + s)], .06, f) for k, a, s, f in (('chl', 16.2, 1.15, .5), ('vw', 99.75, 1.3, .4), ('stut', 20.05, 2.2, .7))]; put('engine_off', T, -17.2, [], ceil=-2, kbps=96)


# ---------- motors: real ones held at one speed; every loop holds whole turns, so that the mixer can lay them over each other ----------
HUM = {'gt': (85.8,), 'fast': (110, 220)}  # tones of something else that runs in the background of a recording
def still(k, x):
    for f in HUM.get(k, ()): b, a = iirnotch(f, 12, fs=SR); x = filtfilt(b, a, x)
    return x

def held(k, a, b, f, to, hi=16000, h=1, lo=30, q=0, way=None, w=.12):
    """A stretch of a motor that fires f times a second, brought to exactly `to`: the phase of its firing is followed and drawn straight. `way`: what it fires at which second, where it speeds up or slows down."""
    x = flt(even(flt(still(k, load(get(k), 1, a, b)), 'high', lo)[:, None], .5, .6)[:, 0], 'low', hi, 1); x = gate(x, q, .1) if q else x
    if way: s = np.cumsum(np.interp(a + np.arange(len(x)) / SR, *zip(*way)) / f); x = np.interp(np.interp(np.arange(1, s[-1]), s, np.arange(len(x))), np.arange(len(x)), x)
    p = np.unwrap(np.angle(hilbert(sosfiltfilt(butter(2, (f * h * (1 - w), f * h * (1 + w)), 'band', fs=SR, output='sos'), x)))) / (2 * np.pi * h); v = np.hanning(n(.25) | 1); p = np.convolve(np.pad(p, len(v) // 2, 'edge'), v / v.sum(), 'same')[len(v) // 2:][:len(x)]; p = np.maximum.accumulate(p) + np.arange(len(p)) * 1e-9; e = n(.2)
    return np.interp(np.interp(np.arange(p[e], p[-e], to / SR), p, np.arange(len(x))), np.arange(len(x)), x)

def turns(P, f, L, strokes=4, seed=1, seg=2.0, xf=.22):
    """Pieces of one motor laid behind each other in a ring, always at the same stroke, in no order that comes back."""
    c = strokes * SR / f; N = round(L * f / strokes); m = int(c); g = np.random.default_rng(seed)
    def mean(x): i = np.arange(int(len(x) / c) - 1)[:, None] * c + np.arange(m); return flt(np.tile(np.interp(i, np.arange(len(x)), x).mean(0), 3), 'low', 900)[m:2 * m]
    T = [mean(x) for x in P]; F0 = np.fft.rfft(T[0]); off = [int(np.argmax(np.fft.irfft(np.fft.rfft(t) * np.conj(F0), m))) for t in T]; J = max(1, round(N / max(1, round(seg * f / strokes)))); at = np.round(np.linspace(0, N, J + 1)).astype(int); out = np.zeros(round(N * c)); last = (-1, -9e9); W = n(xf)
    for j in range(J):
        d = int((at[j + 1] - at[j]) * c) + W; best = None
        for _ in range(60):
            i = int(g.choice(len(P), p=np.array([len(x) for x in P]) / sum(len(x) for x in P))); room = int((len(P[i]) - d - off[i] - 2) / c)
            if room < 0: continue
            s = off[i] + int(g.integers(0, room + 1)) * c
            if i != last[0] or abs(s - last[1]) > .4 * SR: best = (i, s); break
            best = (i, s)
        i, s = last = best; y = np.interp(s + np.arange(d), np.arange(len(P[i])), P[i]); w = np.sin(np.linspace(0, np.pi / 2, W)) ** 1.4; y[:W] *= w; y[-W:] *= w[::-1]; np.add.at(out, (round(at[j] * c) + np.arange(d)) % len(out), y)
    return out

def follow(x, lo, hi, near=None):
    """How often a second a motor fires, a hundred times a second: the row of tones that stands out most, without jumps; `near`: what it is known to be, hundred times a second too."""
    y = flt(x, 'low', 2600)[::7]; sr = SR / 7; hop = sr / 100; N = 1500; Z = 8192; at = (np.arange(int(len(y) / hop)) * hop).astype(int); L = np.log(np.abs(np.fft.rfft(np.pad(y, N // 2)[at[:, None] + np.arange(N)] * np.hanning(N), Z, axis=1)) + 1e-5)
    L = np.clip(L - np.apply_along_axis(lambda r: np.convolve(np.pad(r, 30, 'edge'), np.ones(61) / 61, 'valid'), 1, L), -1, 2.5); g = np.geomspace(lo, hi, int(np.log(hi / lo) / .006)); C = sum(L[:, np.minimum((g * h * Z / sr).round().astype(int), Z // 2)] / h ** .3 for h in ((.5, .75, 1, 1.5, 2) if near is not None else (1, 2, 3, 4, 5, 6, 8)))
    if near is not None: C = C - 1e3 * (np.abs(np.log(g[None] / near[:len(C), None])) > .07)
    D = C[0]; B = np.zeros(C.shape, int); R = 6; m = len(g)
    for t in range(1, len(C)): P = np.stack([np.concatenate([np.full(max(0, -d), -1e9), D[max(0, d):m + min(0, d)], np.full(max(0, d), -1e9)]) - abs(d) * .12 for d in range(-R, R + 1)]); b = P.argmax(0); D = P[b, np.arange(m)] + C[t]; B[t] = np.clip(np.arange(m) + b - R, 0, m - 1)
    q = [int(D.argmax())]
    for t in range(len(C) - 1, 0, -1): q.append(B[t, q[-1]])
    v = np.hanning(27); return np.convolve(np.pad(g[np.array(q[::-1])], 13, 'edge'), v / v.sum(), 'valid')

def drawn(P, to, h=1, lo=30, w=.1):
    """Stretches of a motor that speeds up, slows down or holds, all drawn to one firing speed: (recording, from, to, slowest, fastest) each."""
    T = []
    for k, a, b, f0, *f1 in P:
        if not f1: u = np.arange(int((b - a) * 100) + 2) / 100 + a; w0 = np.interp(u, *zip(*f0)); f = follow(flt(load(get(k), 1, a, b), 'high', 20), w0.min() * .9, w0.max() * 1.1, w0)
        else: f = follow(flt(still(k, load(get(k), 1, a, b)), 'high', 20), f0, f1[0])
        T.append(held(k, a, b, to, to, h=h, lo=lo, w=w, way=[(a + i / 100, f[i]) for i in range(0, len(f), 10)]))
    return T

BANDS = (20, 80, 250, 1000, 4000, 16000)
def colour(x, want, most=15):
    """The share of the five bands (dB), brought to what is wanted, with a smooth curve."""
    F = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); mid = np.log(np.sqrt(np.array(BANDS[:-1]) * BANDS[1:])); d = np.zeros(5); g = 1
    for _ in range(6): P = np.abs(F * g) ** 2; d = np.clip(d + want - [10 * np.log10(P[(f >= a) & (f < b)].sum() / P.sum() + 1e-9) for a, b in zip(BANDS, BANDS[1:])], -most, most); g = 10 ** (np.interp(np.log(np.maximum(f, 10)), mid, d) / 20)
    return np.fft.irfft(F * g, len(x))

ON, OFF, IDLE = (-10, -4, -4, -8, -17), (-8, -3, -5, -12, -23), (-7, -4, -5, -10, -20)
# turns a minute for one firing a second; then from idle up: firings a second, seconds, and the stretches with the foot down and with the foot off: recording, from, to, slowest and fastest firing in it
# how often the twelve of the DB9 fires, read off its picture: pulled out through the gears, revved, falling back
UP = [(18.55, 68), (18.7, 100), (18.9, 165), (19.1, 205), (19.4, 253), (19.6, 280), (19.8, 312), (20, 348), (20.2, 395), (20.4, 435), (20.6, 485), (20.8, 535), (20.95, 555), (21.1, 585), (21.25, 605), (21.45, 622), (21.6, 580), (21.7, 540), (21.8, 490), (21.9, 445), (22, 405), (22.1, 388), (22.2, 430), (22.35, 420), (22.6, 445), (23.17, 490), (24.13, 565), (25.08, 620), (25.27, 618), (25.75, 430), (27, 455)]
REV = [(1.25, 75), (1.4, 90), (1.5, 108), (1.6, 150), (1.7, 215), (1.8, 290), (1.9, 342), (2, 358), (6.3, 140), (6.45, 150), (6.55, 200), (6.65, 248), (6.75, 283), (6.95, 285)]
DOWN = [(3.5, 268), (3.6, 264), (4, 232), (4.4, 190), (4.9, 146), (9.2, 240), (9.6, 180), (10, 150), (10.4, 120), (10.8, 104), (11.2, 94), (11.6, 90), (11.9, 84), (12.2, 62)]
MOTORS = {
    'petrol': (30, (38, 14, [('p404', .2, 12, 30, 46)], None),
               (52, 9, [('p404', 271.5, 274.2, 38, 72), ('p404', 59.4, 62.1, 38, 72)], [('p404', 39.6, 53, 46, 60)]),
               (72, 8, [('p404', 273.2, 275.9, 52, 94), ('p404', 60.8, 63.6, 50, 86)], [('p404', 228, 245, 62, 80), ('p404', 280, 296, 66, 82)]),
               (90, 7, [('p404', 62.3, 64.9, 72, 98), ('p404', 274.4, 277, 68, 102), ('p404', 222.8, 226.3, 74, 106)], [('p404', 124, 139, 82, 96)]),
               (110, 6, [('p404', 63.2, 64.9, 82, 98), ('p404', 224, 226.3, 84, 106), ('p404', 275.4, 277.9, 82, 106)], [('p404', 124, 139, 82, 96)])),
    'diesel': (30, (28, 14, [('tdi', 0, 4.9, 20, 34)], None),
               (48, 9, [('tdi', 6, 9.4, 40, 66), ('tdi', 11.2, 13.4, 44, 68)], [('tdi', 5.4, 8.2, 36, 52)]),
               (72, 8, [('tdi', 12.6, 14.8, 56, 94), ('tdi', 16.9, 20.8, 62, 84)], [('tdi', 38, 52, 66, 82)]),
               (100, 7, [('tdi', 14, 16, 78, 108), ('tdi', 20.5, 26.5, 78, 128)], [('tdi', 54.5, 64, 76, 92)])),
    'buggy': (30, (45, 14, [('beetle', a, a + 2.9, 38, 52) for a in (4.9, 7.4, 9.8)], None),
              (75, 8, [('dune', 55.2, 58.2, 62, 110)], [('dune', 15, 17, 86, 126)]),
              (105, 7, [('dune', 56.5, 62.5, 76, 114)], [('dune', 14.3, 17, 88, 132)]),
              (140, 6, [('dune', 62.3, 65, 92, 142), ('dune', 11.6, 13.4, 108, 152)], [('dune', 13.5, 14.8, 110, 142), ('dune', 95.45, 96.8, 110, 158)])),
    'bugatti': (15, (56.3, 14, [('gt', 5, 7.85, 50, 63)], None),
                (110, 9, [('gt', 7.95, 9.35, 58, 200)], [('s63', 3.95, 5.95, 90, 180)]),
                (165, 8, [('gt', 8.45, 10.1, 125, 230), ('gt', 9.8, 12.3, 160, 220)], [('s63', 3.35, 5.1, 120, 195)]),
                (212, 7, [('gt', 8.85, 12.3, 160, 230)], [('fast', 7.02, 8.05, 175, 320), ('s63', 3.35, 4.7, 125, 195)])),
    'utopia': (10, (86, 14, [('db9', 13.6, 18.4, 62, 78)], None),
               (140, 9, [('db9', 18.55, 19.4, UP), ('db9', 1.25, 2, REV)], [('db9', 9.5, 12, DOWN)]),
               (210, 8, [('db9', 18.65, 19.9, UP), ('db9', 6.3, 6.95, REV)], [('db9', 3.5, 4.9, DOWN), ('db9', 9.2, 10.4, DOWN)]),
               (300, 8, [('db9', 19, 20.5, UP)], [('db9', 3.5, 4.5, DOWN), ('db9', 21.6, 22.35, UP)]),
               (400, 7, [('db9', 19.7, 20.9, UP), ('db9', 22.1, 23.6, UP)], [('db9', 21.45, 22.3, UP), ('db9', 25.2, 26, UP)]),
               (510, 7, [('db9', 20.2, 21.35, UP), ('db9', 22.8, 24.4, UP)], [('db9', 21.3, 22.15, UP), ('db9', 25.05, 25.85, UP)]),
               (620, 7, [('db9', 20.75, 21.7, UP), ('db9', 23.8, 25.4, UP)], [('db9', 21.2, 22, UP), ('db9', 24.95, 25.75, UP)])),
    'lorry': (20, (35, 14, [('truck_seq', 110.2, 115.3, 28, 42), ('truck_seq', 120.9, 126, 28, 42)], None),
              (56, 9, [('truck_seq', 24.8, 28.6, 44, 90), ('army', 12.1, 13.9, 44, 82)], None),
              (85, 8, [('army', 14, 17.8, 74, 104), ('army', 18, 21, 74, 102)], [('bus_old', 26, 31, 78, 108)]),
              (115, 7, [('bus_old', 18.5, 23.5, 98, 136)], [('bus_old', 60, 80, 114, 128)])),
    'single': (120, (14.4, 14, [('tenere', .3, 11.8, 12, 17), ('tenere', 12, 24, 12, 17)], None),
               (24, 9, [('tenere', 26, 28.1, 18, 32), ('tenere', 30.9, 32.8, 18, 31)], None),
               (35, 8, [('nsu', 85, 88.7, 29, 42)], None), (48, 7, [('nsu', 85.2, 88.6, 29, 42)], None)),
    'three': (60, (32, 12, [('tuk', 34, 37, 27, 40), ('tuk', 108.5, 112.2, 25, 40)], None),
              (44, 9, [('tuk', 117, 118.7, 40, 66), ('tuk', 45, 54, 32, 50)], [('tuk', 45, 54, 32, 50), ('tuk', 76, 86, 34, 48)]),
              (57, 8, [('tuk', 117.3, 119.5, 44, 70), ('tuk', 66, 70, 48, 74)], [('tuk', 136, 150, 48, 64)]),
              (75, 7, [('tuk', 38, 42.2, 60, 86), ('tuk', .1, 3.4, 60, 92), ('tuk', 69.5, 72, 62, 84)], [('tuk', 22, 30.3, 54, 68)])),
}
def motor(e, name):
    """One motor from idle to the red line in a few steady speeds. Every loop holds whole turns, so that the mixer can lay them over each other."""
    unit, *S = MOTORS[e]
    for i, (f, L, on, off) in enumerate(S):
        for w, P, want in (('on', on, ON), ('off', off or on, OFF))[0 if i else 1:]:
            T = [colour(x, want if i else IDLE) for x in drawn(P, f)]; T = [x / rms(x, 0, len(x) / SR) for x in T]; x = turns(T, f, L, seg=min(1.6, .6 * min(map(len, T)) / SR), xf=.15)
            save(f'{name}_{i}{w}', level(x, -20 if i else -22, -2), loop=True, rpm=f * unit, kbps=80 if w == 'on' else 64, coder='fast')

WILD = dict(on=[None, (-7, -3, -4, -9, -20), (-8, -4, -3, -7, -18), (-10, -5, -3, -6, -16), (-13, -6, -3, -5, -15), (-15, -8, -3, -5, -14), (-17, -9, -3, -4, -13)],
            off=[(-4, -3, -7, -14, -26), (-6, -3, -5, -11, -23), (-7, -3, -5, -11, -23), (-8, -4, -4, -10, -22), (-10, -5, -4, -9, -21), (-12, -6, -3, -9, -20), (-13, -7, -3, -9, -20)], snarl=(0, .25, .4, .6, .7, .65, .5))
def clean(x, f, width, rest):
    """A ring of whole turns: what does not turn with the motor, wind and tyres and the yard, sinks."""
    F = np.fft.rfft(x); q = np.fft.rfftfreq(len(x), 1 / SR); c = f / 12; d = np.abs(q - np.round(q / c) * c); return np.fft.irfft(F * (rest + (1 - rest) * np.exp(-(d / width) ** 2)), len(x))
def eng_utopia():
    """A six-litre twelve, a DB9 pulled out through its gears, with the hard song of an old Ferrari twelve at the same turns laid under it, driven until it roars."""
    unit, *S = MOTORS['utopia']; one = lambda x: x / rms(x, 0, len(x) / SR)
    for i, (f, L, on, off) in enumerate(S):
        for w, P in (('on', on), ('off', off or on))[0 if i else 1:]:
            ring_ = lambda P, f, k, seg: (lambda T: one(clean(turns(T, f, L, strokes=k, seg=min(seg, .6 * min(map(len, T)) / SR), xf=.12), f * 12 / k, 1.6 + f * .004, .3)))([one(x) for x in drawn(P, f)])
            x = ring_(P, f, 12, 1.6)
            if WILD['snarl'][i] and w == 'on': y = ring_([('f340', 2.7, 5.5, 140, 200), ('f340', 1.2, 2.3, 140, 250)], f / 2, 6, 1.3); x = one(x) + WILD['snarl'][i] * y[:len(x)]
            x = one(colour(x, WILD[w][i])); g = (1.5 if w == 'on' else .8) if i else .7; x = np.tanh(g * x + .18) - np.tanh(.18); x = one(colour(x - x.mean(), WILD[w][i])); x = even(np.tile(x, 3)[:, None], .14, .8)[len(x):2 * len(x), 0]
            save(f'eng_utopia_{i}{w}', level(x, (-18.5 if w == 'on' else -20) if i else -20.5, -1.5), loop=True, rpm=f * unit, kbps=96 if w == 'on' else 72, coder='fast')

def boom(t, sec=.5, g=1.0):
    """The blow of the big pipes in the chest: the lowest part of a real bang, an octave down."""
    return cut('r8', t, sec, 25, 160, g=g, a=.002, b=sec * .8, rate=.6)
def utopia_start():
    """The starter turns it over twice, the twelve catches with a boof, flares up and falls back."""
    crank = cut('huracan', .4, .72, 70, g=.5, a=.004, b=.06); T = []
    for a, r, s in ((1.36, 1, 2.3), (6.38, .92, 1.5)):
        x = flt(load(get('db9'), 1, a, a + s * r), 'high', 30); x = np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x); x = np.tanh(1.4 * x / rms(x, .1, .5)); x = fade(x * .12, .03, s * .55); T.append(stack((0, crank), (.68, x), (.69, boom(72.02, .6, g=1.6)), (.7, cut('r8', 61.83, .3, 90, g=.7, b=.2))))
    put('utopia_start', T, -14, [], ceil=-1.2, kbps=112)
POPS = (60.18, 60.33, 61.83, 66.55, 66.63, 68.29, 68.44, 72.02, 73.91, 75.75, 75.84, 77.72, 79.63)
def utopia_pop():
    """Shots out of the pipe when he lifts his foot, one by one: the game fires them."""
    T = [stack((0, cut('r8', t, .34, 55, g=1, a=.0006, b=.26, rate=(1, .92, .85)[i % 3])), (0, boom(t, .3, g=.75))) for i, t in enumerate(POPS)]; put('utopia_pop', [np.tanh(9 * x) / 9 for x in T], -13, [], ceil=-1.2, kbps=96)
def utopia_bang():
    """The gear goes in under full load: one crack, and the tail of it over the road."""
    put('utopia_bang', [stack((0, cut('crackle', 5.22, .9, 60, g=.8, a=.0006, b=.7, rate=r)), (0, cut('r8', t, .3, 60, g=1, a=.0006, b=.2)), (0, boom(t, .45, g=1.3))) for t, r in ((72.02, .85), (61.83, .95), (75.84, .78), (66.63, .9))], -12, [], ceil=-1.2, kbps=96)
def utopia_blow():
    """The turbines let go of their air: a long shwoosh, or chuffs that slow down."""
    T = []
    for r, s, f0, f1, deep in ((1.25, .62, 0, 0, 0), (1.05, .75, 34, 15, .85), (1.4, .55, 0, 0, 0), (1.15, .7, 30, 13, .9), (.95, .85, 26, 12, .8)):
        x = cut('air_loud', .05, s, 700, 12000, a=.012, b=s * .75, rate=r); u = np.arange(len(x)) / SR; p = np.cumsum(f1 + (f0 - f1) * np.exp(-u / .25)) / SR; x = x * (1 - deep * (.5 - .5 * np.cos(2 * np.pi * p)) ** .7)
        T.append(stack((0, x), (0, cut('spool', .95, min(s, .5), 1500, 13000, g=.5, a=.004, b=.3))) if f0 else x)
    put('utopia_blow', T, -20, [], ceil=-3, kbps=96)
def utopia_turbo():
    """The whistle of a big turbo that has just gone by, drawn to one height, in the rush of its air."""
    a, b = 6.0, 8.9; x = load(get('dby4'), 1, a, b); N = 4096; at = np.arange(0, len(x) - N, n(.02)); q = np.fft.rfftfreq(N, 1 / SR); M = np.abs(np.fft.rfft(x[at[:, None] + np.arange(N)] * np.hanning(N), axis=1)); z = (at + N / 2) / SR; k = (q > 2150) & (q < 4000)
    v = np.convolve(np.pad([q[k][int(np.argmax(np.convolve(m[k] * np.exp(-((q[k] - (3600 if s < 1.4 else 3600 - 730 * (s - 1.4))) / 260) ** 2), np.ones(5), 'same')))] for m, s in zip(M, z)], 6, 'edge'), np.ones(13) / 13, 'valid'); f = np.interp(np.arange(len(x)) / SR, z, v)
    p = np.cumsum(f) / 3600; y = np.interp(np.arange(p[0], p[-1]), p, x); y = even(sosfiltfilt(butter(3, (3380, 3820), 'band', fs=SR, output='sos'), y)[:, None], .15, .8)[:, 0]; y = y / rms(y, 0, 2); y = chain([y[n(.1):-n(.1)], y[::-1][n(.3):-n(.1)]], .3)
    h = load(get('air_loud'), 1, .15, .75); h = flt(flt(h, 'high', 900), 'low', 9000); h = even(h[:, None], .08, .9)[:, 0]; h = h / rms(h, 0, .5); h = chain([h, h[::-1]] * 5, .2)[:len(y)]; h = np.pad(h, (0, len(y) - len(h)), 'wrap'); save('utopia_turbo', level(ring(y + .55 * h, 'low', 11000), -23, -3), loop=True, kbps=96)
def utopia_gate():
    """A bare steel lever runs through a bare steel gate."""
    put('utopia_gate', [stack((0, bare('lever', t, .4, 90, g=.6, b=.25, q=1.1)), (.03, cut('lever2', a, .3, 250, 14000, g=1, a=.0008, b=.22, rate=r))) for t, a, r in ((2.6, 4.2, 1), (7.75, 10.58, 1.1), (11.7, 15.05, .94), (19.15, 22.7, 1.05), (23.2, 27.5, 1), (28.15, 32.43, 1.12))], -19, [], ceil=-3, kbps=96)

def eng_petrol(): motor('petrol', 'eng_petrol')
def eng_diesel(): motor('diesel', 'eng_diesel')
def eng_buggy(): motor('buggy', 'eng_buggy')
def eng_bugatti(): motor('bugatti', 'eng_bugatti')
def eng_lorry(): motor('lorry', 'eng_lorry')
def eng_single(): motor('single', 'eng_single')
def eng_three(): motor('three', 'eng_three')


# ---------- motors: real ones held at one speed; every loop holds whole turns, so that the mixer can lay them over each other ----------
def ring(x, *a): m = min(len(x), n(1)); return flt(np.concatenate([x[-m:], x, x[:m]]), *a)[m:-m]

# ---------- wheels: brakes, springs, tyres on the ground ----------
def chain(P, xf):
    """Pieces that run into one another, and the last one into the first."""
    k = n(xf); L = sum(len(p) - k for p in P); out = np.zeros(L); at = 0
    for p in P: y = p.copy(); w = np.sin(np.linspace(0, np.pi / 2, k)); y[:k] *= w; y[-k:] *= w[::-1]; np.add.at(out, (at + np.arange(len(y))) % L, y); at += len(p) - k
    return out

def piece(k, a, b, lo, hi=16000, q=0, flat=.8, win=.25): x = flt(load(get(k), 1, a, b), 'high', lo); x = gate(x, q, .1) if q else x; x = even((flt(x, 'low', hi, 1) if hi < 16000 else x)[:, None], win, flat)[:, 0]; return x / rms(x, 0, len(x) / SR) * .1

def car_brake():
    """Old brakes squeak in a low voice, the car stands, its springs rock once."""
    T = [stack((0, fade(gate(flt(load(get(k), 1, a - 1, a + s + 1), 'high', 110), 1, .06)[n(1):n(1 + s)] * g, .07, .4)), (s - .32, bare('ride', q, .3, 60, 1500, g=.5, b=.2))) for k, a, s, g, q in (('squeak', 4.1, 1.6, 1, 3.243), ('squeak', 7.75, 1.4, 1.6, 353.439), ('lorry_br', 9.75, 1.45, 1, 342.913))]; put('car_brake', T, -21, [], ceil=-3, kbps=96)

def air_off():
    """A lorry stands and lets the air out of its brakes."""
    put('air_off', [bare(k, t, d, 300, 8000, b=.35, q=.5, rate=r) for k, t, d, r in (('truck_seq', 184.45, .75, 1), ('air_loud', .05, 1.0, 1), ('truck_seq', 184.45, .85, .87), ('air_loud', .05, .9, 1.12))], -18, [], ceil=-4, kbps=80)

def suspension():
    """A wheel drops into a hole: the spring knocks, the empty body rattles once."""
    H = (353.439, 342.913, 371.74, 348.628); R = (3.574, 3.243, .998, 204.847, 222.542, 241.84, 245.2, 116.777, 256.572, 342.913, 348.628, 351.129)
    put('suspension', [stack((0, bare('ride', t, .5, 110, b=.32, q=1.2)), (0, bare('ride', H[i % 4], .3, 45, 420, g=.8, b=.2, rate=(1, .92, 1.08)[i // 4]))) for i, t in enumerate(R)], -14.8, [], ceil=-2, kbps=96)

def roll_dirt():
    """Tyres on a gravel road, stones that jump against the metal."""
    x = piece('gravel_b', .9, 19.7, 45, flat=.35); y = piece('gravel_a', .1, 12.7, 200, flat=.3); y = chain([y, y[::-1]], 1)[:len(x)]; z = piece('gravel_c', 5, 23.8, 700, flat=.35); z = z[:len(x)]; y, z = (np.pad(q, (0, len(x) - len(q)), 'wrap') for q in (y, z)); v = x + .5 * y + .5 * z; v = v + .5 * flt(v, 'high', 3500, 1); save('roll_dirt', level(chain([v], 1.8), -23.8, -3), loop=True, kbps=96)

def skid_asphalt():
    """Tyres that slide over dry asphalt, three cars, none longer than a moment."""
    save('skid_asphalt', level(chain([piece('skid_old', 3.05, 5.3, 180, q=.6), piece('skid_volvo', 7.62, 9.35, 400, q=1), piece('skid_maxima', 6.12, 7.15, 400, q=1), piece('skid_old', .1, 1.55, 180, q=.6)], .3), -20, -2), loop=True, kbps=96)

def road_(k, lo):
    """The road without the whine of the motor and of the recorder in it."""
    x = piece(k, 1, 27, lo, flat=.4)
    for f, q in ((83.1, 6), (2388.8, 14)): x = filtfilt(*iirnotch(f, q, SR), x)
    return x

def roll_asphalt():
    """Tyres on a fast dry road, as they are heard from the seat, and a little sand under them."""
    x = flt(road_('tyres', 90), 'high', 90); x = x + 2.4 * flt(x, 'high', 420, 1) + 5 * flt(x, 'high', 1800, 1); s = piece('gravel_b', .9, 19.7, 3000, flat=.8); s = chain([s, s[::-1]], .8)[:len(x)]
    save('roll_asphalt', level(chain([x / rms(x, 0, 9) + .22 * s / rms(s, 0, 9)], 2.5), -24, -3), loop=True, kbps=96)

def cabin():
    """The body of the car booms over the road."""
    save('cabin', level(chain([flt(road_('tyres', 34), 'low', 700, 1)], 2.5), -24, -3), loop=True, kbps=80)


# ---------- sheet metal: what a car does to a wall ----------
def crash_light():
    """A bumper or a wing touches: thin metal, the frame behind it, one thing that rattles on."""
    D = (.379, .965, 3.779, 4.071, 9.254, 15.021, 17.228, 19.244, 20.618, 21.858); B = (1.771, 2.686, 4.849, 6.293, 3.906)
    put('crash_light', [stack((0, cut('duct', t, .62, 120, a=.0008, b=.4, rate=(1.1, 1.25, 1)[i % 3])), (0, bare('wagon', B[i % 5], .35, 45, 700, g=.8, b=.25, rate=1.05)), (.02, cut('duct', 5.707 + .75 * i, .5, 900, g=.25, a=.004, b=.35, rate=1.3))) for i, t in enumerate(D)], -11, [], ceil=-1.5, kbps=96)

def crash_mid():
    """A blow that bends the frame: the thump, the sheet metal that folds, glass, pieces on the road."""
    T = [('smash', .414, 9.0, 1.27, 1.771, .9, 1.0), ('glass_car', .05, 8.6, .866, 2.686, .4, .8), ('smash', .414, 19.2, .509, 4.849, .7, .82), ('metal', 12.626, 17.9, 1.559, 6.293, .9, .9), ('smash', .414, 10.1, .334, 3.906, .8, 1.15), ('metal', 20.8, 9.7, .866, 1.771, 1.0, .85)]
    put('crash_mid', [stack((0, bare('wagon', w, .5, 38, 500, g=1.1, b=.35, rate=r * .8)), (0, cut(k, t, 1.35, 60, a=.0008, b=.8, rate=r)), (.03, cut('metal', m, 1.1, 150, g=.5, a=.01, b=.8, rate=1.1)), (.05, cut('glass_car', q, .5, 1200, g=gl * .4, a=.003, b=.35)), (.0, cut('duct', d, .5, 100, g=.5, a=.0008, b=.35, rate=.8))) for (k, t, m, q, w, gl, r), d in zip(T, (17.228, 15.021, 19.244, 21.858, 4.071, 20.618))], -7.6, [], ceil=-1, kbps=112)

def crash_heavy():
    """The whole front goes: it folds, slides on, and drops what it has lost."""
    T = [('smash', .414, 8.03, .9, .334), ('glass_car', .05, 16.66, .72, .866), ('smash', .414, 17.6, .74, .509), ('metal', 12.626, 9.1, .7, .05)]
    put('crash_heavy', [stack((0, bare('wagon', w, .6, 34, 300, g=1.2, b=.4, rate=.62)), (0, cut(k, t, 1.9, 45, a=.0008, b=1.3, rate=r)), (.02, cut('metal', m, 2.5, 60, g=.9, a=.004, b=1.5, rate=.92)), (.06, cut('glass_car', q, 1.6, 700, g=.4, a=.004, b=1.0)), (0, cut('duct', d, .7, 80, g=.7, a=.0008, b=.5, rate=.62))) for (k, t, m, r, q), w, d in zip(T, (1.771, 2.686, 4.849, 6.293), (17.228, 21.858, 19.244, 15.021))], -7.4, [], ceil=-1, kbps=112)

def wreck():
    """A car that rolls over: again and again metal on stone, until it lies."""
    T = [stack((0, cut(k, t, 1.6, 40, a=.0008, b=1.1, rate=r)), (0, cut('metal', m, 4.1, 50, a=.01, b=1.7)), *((q, stack((0, bare('wagon', w, .5, 34, 400, g=.9, b=.35, rate=.66)), (0, cut('duct', d, .7, 80, g=.8, a=.0008, b=.5, rate=.66)))) for q, w, d in H), (.3, cut('glass_car', .05, 1.9, 900, g=.35, a=.02, b=1.2)))
         for k, t, r, m, H in (('smash', .414, .8, 7.9, ((.02, 1.771, 17.228), (1.05, 2.686, 21.858), (1.9, 4.849, 15.021), (2.75, 6.293, 9.254))), ('glass_car', .334, .7, 16.6, ((.02, 4.849, 19.244), (.9, 6.293, 20.618), (2.0, 1.771, 17.228), (2.6, 3.906, 4.071))))]; put('wreck', T, -6.3, [], ceil=-1, kbps=112)

def beat(x, L, xf, f):
    """A motor that never beats quite evenly keeps its own time; it is closed where its end falls into the beat of its beginning."""
    k = n(xf); a = n(L); z = max(range(a - n(1 / f), min(a + n(1 / f), len(x) - k), 8), key=lambda q: np.corrcoef(flt(x[:k], 'low', 900)[::4], flt(x[q - n(.1):q + k + n(.1)], 'low', 900)[n(.1):n(.1) + k][::4])[0, 1]); y = x[:z].copy(); w = np.linspace(0, 1, k); y[:k] = x[:k] * w ** .7 + x[z:z + k] * (1 - w) ** .7; return y

def horn_car(): x = load(get('fiesta'), 1, 2.02, 2.95); x = flt(x, 'high', 180); e = edge(x, .05); put('horn_car', [fade(x[max(0, e - n(.003)):][:n(.72)], .004, .06)], -12.3, [], ceil=-2, kbps=96)

def kick():
    """The lever goes down and the motor catches on the same push."""
    x = bare('kickstart', 26.78, 1.75, 60, 14000, a=.02, b=.55); k = n(.27); x[:k] *= np.linspace(2.2, 1, k); put('kick', [x], -16.3, [], ceil=-3, kbps=96)

def plane_in():
    """In the seat of a small Cessna that climbs, drawn from 2520 turns to the 2350 that the game counts from."""
    x = flt(load(get('cessna_in'), 1, 100, 150), 'high', 34); x = x - .68 * flt(x, 'low', 170, 1); r = 2350 / 2520; x = np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x); x = even(x[:, None], .8, .6)[:, 0]; save('plane_in', level(beat(x, 30, 1.2, 39.17), -20, -3), loop=True, rpm=2350, kbps=96)

def talk(rows, lu, name): put(name, [fade(flt(load(get(k), 1), 'high', 180)[n(a):n(a + d)], .0015, b) for k, a, d, b in rows], lu, [], ceil=-3, kbps=80)

def radio_on():
    """The key of a hand radio goes down and its channel opens."""
    talk((('talk_a', .062, .165, .02), ('talk_b', .012, .088, .012), ('talk_c', .086, .082, .015), ('talk_d', .266, .06, .02)), -20.8, 'radio_on')

def radio_off():
    """The key is let go: the burst of noise before the channel shuts."""
    talk((('talk_a', .47, .264, .015), ('talk_b', 0, .222, .02), ('talk_c', .06, .33, .05), ('talk_d', 0, .33, .02)), -21, 'radio_off')

def skid_dirt():
    """Locked wheels plough through loose stones, from two places."""
    A = piece('dirt_slide', 1.15, 3.35, 60, win=.35, flat=.75); B = piece('stone_stop', .2, .82, 60, win=.3); C = flt(piece('dirt_slide', 1.0, 3.3, 60, win=.35, flat=.75), 'high', 70); z = lambda x, r: np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)
    x = chain([A, B, z(C[n(.3):n(1.6)], .92), z(B, 1.08), z(A[n(.5):], 1.07)], .22); save('skid_dirt', level(even(x[:, None], .5, .6)[:, 0], -21, -3), loop=True, kbps=96)

def hits(name, k, at, sec, lu, lo=55, up=0, g=1.0, b=.12): T = [cut(k, t - .012, sec, lo, 16000, a=.001, b=b) for t in at]; put(name, [x + up * flt(x, 'high', 1800, 1) for x in T], lu, [], ceil=-2, kbps=80)

def ball_kick(): hits('ball_kick', 'football', (.985, 2.242, 3.943, 5.15, 6.492, 9.505, 11.017, 17.532, 24.701, 25.903, 30.029, 32.543), .3, -16, up=.7)

def ball_shot(): hits('ball_shot', 'football', (8.084, 19.004, 20.53, 22.137, 27.41, 28.777), .36, -11, up=1.2, b=.16)

def ball_bounce():
    """Light touches of the same ball."""
    hits('ball_bounce', 'football', (12.274, 13.032, 13.925, 14.699, 15.482, 16.305, 23.534), .26, -17)

def ball_wall(): hits('ball_wall', 'ball_hall', (1.255, 1.61, 1.86, 2.119, 2.638, 3.132), .21, -14.1, 110, .8, b=.1)

def steam():
    """A valve blows off. The middle can go on without end; played once, it opens and dies away as it did."""
    f = lambda a, b: (lambda x: x - .55 * flt(x, 'high', 4500, 1))(flt(load(get('valve'), 1, a, b), 'high', 250)); on, x = f(6.22, 7.5), f(9.5, 17.3); x /= rms(x, .2, 1); on *= .8 / rms(on, .9, 1.2); a, L, k = n(.8), n(4.6), n(.35); w = np.sin(np.linspace(0, np.pi / 2, k))
    q = [flt(x, 'low', 1500), flt(x, 'band', (1500, 4000), 1), flt(x, 'high', 4000)]; m = sum(even(v[:, None], .4, 1)[:, 0] for v in q); m *= .9 / rms(m, .3, 5); y = m[:a + L].copy(); y[-k:] = y[-k:] * w[::-1] + m[a - k:a] * w; z = x[a + L:a + L + n(1.9)] * .9 / rms(x[a + L:], 0, .3); z[:k] = z[:k] * w + m[a:a + k] * w[::-1]; j = len(on) - k; y = np.concatenate([y, z]); o = np.zeros(j + len(y)); o[:len(on)] = on * np.concatenate([np.ones(j), w[::-1]]); y[:k] *= w; o[j:] += y
    save('steam', level(fade(o, .003, 1.5), -29, -3), kbps=112); INDEX['steam']['loop'] = [round((j + a) / SR, 5), 4.6]

def bike_bell(): put('bike_bell', [cut('bell_thumb', t, 2.1, 300, 16000, a=.001, b=1.1) for t in (.594, 2.876, 7.474, 11.075, 17.9, 22.834, 30.733, 38.588)], -8.5, [], ceil=-2, kbps=96)

def coins(): put('coins', [cut('coin_table', t, s, 160, a=.001, b=.4) for t, s in ((1.497, 1.0), (6.413, .95), (10.372, .75), (11.0, 1.2), (14.647, .75), (19.491, .8), (21.172, .9), (22.856, .85), (24.21, 1.2), (28.1, 1.1))], -15.9, [], ceil=-3, kbps=96)

def plane_low(): x = turns([held('cessna_idle', a, a + 9, 35.2, 39, h=4, w=.06, way=((7, 38), (9, 37.5), (12, 35.75), (15, 35.25), (18, 34.8), (21, 35), (24, 35.5), (33, 35.25), (36, 35), (42, 35.2))) for a in (11, 20, 29)], 39, 22, seg=2.4, xf=.3); x = ring(x, 'low', 700, 1); save('plane_low', level(x, -20, -3), loop=True, rpm=1170, kbps=96)

def plane():
    """A small plane under power, heard from the ground."""
    x = turns([held('cessna_out', a, b, 26.3, 26.3, h=6, w=.07, lo=45, way=((40, 25.5), (41, 25.8), (42.5, 26.2), (44, 26.7), (45, 26.8), (46, 26.7), (47, 26), (48, 24.9), (50, 24.6), (51, 23.7), (52, 22.4), (53, 21.8), (54, 21.7), (57, 21.5), (59, 20.8), (60, 20.8))) for a, b in ((41.4, 46.6), (53, 59.5))], 26.3, 20, strokes=1, seg=2, xf=.5); save('plane', level(x, -26, -3), loop=True, kbps=96)

def generator():
    """One small diesel generator, half a minute of it."""
    x = even(flt(load(get('genset'), 1, 68, 104), 'high', 30)[:, None], .8, .7)[:, 0]; save('generator', level(beat(x[n(16):], 14, 2, 25.9), -27, -3), loop=True, kbps=96)

def shutter(): put('shutter', [cut('slr', t, .42, 170, a=.001, b=.2) for t in (.9, 3.866, 6.1, 10.91, 15.36, 16.06, 18.807, 19.795)], -12.3, [], ceil=-1.2, kbps=80)

def paddle(): put('paddle', [bare('oars', t, .75, 80, a=.004, b=.4, q=.7) for t in (9.03, 17.4, 19.38, 21.9, 25.68, 29.35, 30.35, 32.65, 33.6, 36.37, 38.35, 40.15, 41.54, 41.93, 44.17, 45.15)], -17.8, [], ceil=-3, kbps=80)

def boat_bump():
    """Oar and hull knock together, heard from inside a wooden boat."""
    put('boat_bump', [bare('rowboat', t, .55, 60, a=.001, b=.35, q=.8) for t in (18.151, 18.968, 23.1, 25.568, 32.74, 35.359, 38.561, 45.643, 47.771)], -15.6, [], ceil=-2, kbps=80)

def line_ring():
    """An old desk telephone rings once and its bells die away."""
    x = flt(load(get('bell_w48'), 1), 'high', 250); x = x - .4 * flt(x, 'high', 5000, 1); e = edge(x, .02); put('line_ring', [fade(x[max(0, e - n(.002)):][:n(3.1)], .002, 1.9)], -12.2, [], ceil=-3, kbps=112)

def stamp(): put('stamp', [cut('stamp_a', .488, .45, 50, a=.001, b=.25), cut('stamp_b', 4.57, .6, 50, a=.001, b=.35), *(cut('stamp_c', t, .62, 60, a=.001, b=.25) for t in (1.0, 3.038, 3.818, 4.462))], -13.1, [], ceil=-1.5, kbps=80)

def string_snap(): put('string_snap', [cut('strings', t, .42, 90, a=.0008, b=.3) for t in (6.528, 8.15, 11.572, 13.921, 24.368, 33.487)], -16.1, [], ceil=-1.5, kbps=80)

def shutter_roll():
    """Shop shutters are pushed up or pulled down, four different ones."""
    r = lambda a, b: (lambda x: x + flt(x, 'high', 1200, 1))(flt(load(get('shop_roll'), 1, a, b), 'high', 45)); T = [fade(r(1.38, 4.5), .02, .12), fade(r(5.14, 8.5), .01, .5), *(fade(flt(load(get(k), 1, a, b), 'high', 60), .01, e) for k, a, b, e in (('shop_a', 0, 2.75, .4), ('shop_b', 1.72, 3.93, .5), ('shop_c', .26, 2.94, .5)))]
    put('shutter_roll', T, -16.1, [], ceil=-3, kbps=96)


def door_creak(): put('door_creak', [bare('creaky', t, s, 70, a=.01, b=e, q=.8) for t, s, e in ((.08, 2.1, .25), (4.4, .85, .2), (6.6, 2.55, .3), (11.02, .75, .2), (11.75, .9, .25), (13.2, .85, .25))], -16.1, [], ceil=-3, kbps=80)

def load_down():
    """A heavy bag lands on earth."""
    put('load_down', [*(cut('bag', t, .75, 40, a=.001, b=.45) for t in (1.27, 12.84, 17.94, 21.27, 26.618, 28.867, 34.974, 40.581)), cut('sandbag', 1.968, .65, 40, a=.001, b=.4)], -10.2, [], ceil=-1.5, kbps=80)

def load_up():
    """The same bags are gripped and lifted off the ground."""
    x = lambda k, a, b, f=.05, e=.3: fade(gate(flt(load(get(k), 1, max(0, a - 1.2), b + 1), 'high', 70), .9, .06)[n(min(a, 1.2)):][:n(b - a)], f, e)
    y = x; x = lambda *a: y(*a) + .8 * flt(y(*a), 'low', 500, 1); put('load_up', [x('bag', 9.98, 10.75), x('bag', 15.4, 16.1), x('bag', 22.6, 23.7), x('bag', 31.15, 32.0), x('bag', 36.8, 37.9), x('bag', 37.75, 38.75), x('sandbag', .08, .95)], -16.9, [], ceil=-2, kbps=80)

def winch():
    """The rope winch of the Patrol, wound in under load: the whine of its gears, with some weight below."""
    x = even(flt(load(get('winch'), 1, 16.5, 24.5), 'high', 90)[:, None], .5, .7)[:, 0]; y = x + 1.3 * flt(x, 'low', 420, 1); save('winch', level(round_(y[:, None], 6.4, .8)[:, 0], -22, -3), loop=True, kbps=80)
def handcart():
    """A wooden cart on two wheels rattles over a rough road, half a minute of it."""
    save('handcart', level(round_(even(flt(load(get('oxcart'), 1, 5, 46), 'high', 80)[:, None], .16, .55), 32, 2)[:, 0], -26.5, -3), loop=True, kbps=80)

def knock(): put('knock', [cut('knuckles', t, .27, 60, a=.0008, b=.15) for t in (.386, .76, 2.559, 2.844, 4.217, 4.527, 6.348, 6.657, 6.951, 8.313, 10.119, 10.458, 10.768)], -15.1, [], ceil=-1.5, kbps=80)


USED = {'eng_petrol': ('p404',), 'eng_diesel': ('tdi',), 'eng_buggy': ('beetle', 'dune'), 'eng_bugatti': ('gt', 's63', 'fast'), 'eng_utopia': ('db9', 'f340'), 'eng_lorry': ('truck_seq', 'army', 'bus_old'), 'eng_single': ('tenere', 'nsu'), 'eng_three': ('tuk',),
        'utopia_start': ('huracan', 'db9', 'r8'), 'utopia_pop': ('r8',), 'utopia_bang': ('crackle', 'r8'), 'utopia_blow': ('air_loud', 'spool'), 'utopia_turbo': ('dby4', 'air_loud'), 'utopia_gate': ('lever', 'lever2'),
        'sets/door_wood_open': ('cottage', 'spanish'), 'sets/door_wood_lock': ('keys', 'castle'), 'sets/door_wood_blows': ('pound', 'rattle'),
        'sets/phone_ring': ('huawei', 'buzz'),
        'sets/truck_pass': ('army', 'convoy', 'hill'),
        'sets/trucks_far': ('convoy',),
        'sets/truck_stop': ('bus_in', 'truck_full', 'lorry_br', 'truck_seq', 'air_loud'),
        'sets/line_dead': ('phone_line',),
        'sets/wolf_eat': ('chew',),
        'sets/ears_ring': ('sum',),
        'sets/beam_fall': ('log', 'plank', 'fall', 'logs', 'rubble'),
        'sets/beam_lift': ('rubble', 'creaks', 'spanish', 'log'),
        'sets/cloth_gun': ('blanket', 'garand'),
        'sets/radio_small_off': ('radio_a', 'radio_b'),
        'lamp_switch': ('switch_a', 'switch_b'),
        'power_off': ('breaker_a', 'breaker_b', 'hum'),
        'power_on': ('breaker_a', 'breaker_b', 'hum'),
        'sets/radio_small': ('static',),
        'horn_truck': ('lorry_horn',),
        'door_open': ('ram', 'saloon', 'various'),
        'door_close': ('wagon', 'saloon', 'ram', 'pickup'),
        'van_open': ('various', 'vandoor'),
        'van_close': ('sliding', 'various'),
        'shift': ('lever',),
        'handbrake': ('hb_a', 'hb_b', 'hb_c', 'hb_d'),
        'car_handbrake': ('hb_b', 'hb_c', 'hb_e', 'hb_f'),
        'sets/wire_cut': ('cutter',),
        'starter': ('chl', 'dav', 'land', 'ram_d'),
        'engine_off': ('chl', 'vw', 'stut'),
        'car_brake': ('squeak', 'lorry_br', 'ride'),
        'air_off': ('truck_seq', 'air_loud'),
        'suspension': ('ride',),
        'roll_dirt': ('gravel_a', 'gravel_b', 'gravel_c'),
        'skid_asphalt': ('skid_old', 'skid_volvo', 'skid_maxima'),
        'roll_asphalt': ('tyres', 'gravel_b'),
        'cabin': ('tyres',),
        'crash_light': ('duct', 'wagon'),
        'crash_mid': ('smash', 'metal', 'glass_car', 'duct', 'wagon'),
        'crash_heavy': ('smash', 'metal', 'glass_car', 'duct', 'wagon'),
        'wreck': ('smash', 'metal', 'glass_car', 'duct', 'wagon'),
        'horn_car': ('fiesta',),
        'kick': ('kickstart',),
        'plane_in': ('cessna_in',),
        'radio_on': ('talk_a', 'talk_b', 'talk_c', 'talk_d'),
        'radio_off': ('talk_a', 'talk_b', 'talk_c', 'talk_d'),
        'skid_dirt': ('dirt_slide', 'stone_stop'),
        'ball_kick': ('football',),
        'ball_shot': ('football',),
        'ball_bounce': ('football',),
        'ball_wall': ('ball_hall',),
        'steam': ('valve',),
        'bike_bell': ('bell_thumb',),
        'coins': ('coin_table',),
        'plane_low': ('cessna_idle',),
        'plane': ('cessna_out',),
        'generator': ('genset',),
        'shutter': ('slr',),
        'paddle': ('oars',),
        'boat_bump': ('rowboat',),
        'line_ring': ('bell_w48',),
        'stamp': ('stamp_a', 'stamp_b', 'stamp_c'),
        'string_snap': ('strings',),
        'shutter_roll': ('shop_roll', 'shop_a', 'shop_b', 'shop_c'),
        'door_creak': ('creaky',),
        'load_down': ('bag', 'sandbag'),
        'load_up': ('bag', 'sandbag'),
        'handcart': ('oxcart',),
        'winch': ('winch',),
        'knock': ('knuckles',)}
HOW = {'sets/radio_small': 'its colour and its hiss laid on our own dambura (tools/audio/dambura.py), looped, loudness matched'}


def motors(names):
    """Every loop of a motor is credited for itself."""
    all_ = {q: [f'{q}_{i}{w}' for i in range(len(MOTORS[q[4:]]) - 1) for w in ('off', 'on')[:2 if i else 1]] if q.startswith('eng_') else [q] for q in USED}; return [k for q in names for k in all_[q]], {k: USED[q] for q in USED for k in all_[q]}
def lines(parts):
    """The cuts of the sounds in sets.ts: slot, takes, loop and half are new, the numbers somebody chose stay."""
    t = open(SETS_TS).read()
    for k, m in parts.items():
        k = k[5:]; q = re.search(rf"^  {k}: \{{ url: '[^']*', (.*?) \}},\n", t, re.M); keep = re.sub(r'(slot|takes|half): [\d.]+(, )?|loop: \[[^\]]*\](, )?', '', q[1]); t = t.replace(q[0], f"  {k}: {{ url: 'sets/{k}.m4a', " + ', '.join(f'{a}: {b}' for a, b in m.items()) + f', {keep} }},\n')
    open(SETS_TS, 'w').write(t)


if __name__ == '__main__':
    names = [next(k for k in USED if k.split('/')[-1] == q.split('/')[-1]) for q in MINE] or list(USED)
    for q in names: globals()[q.split('/')[-1]]()
    lines({k: dsp.INDEX.pop(k) for k in list(dsp.INDEX) if k.startswith('sets/')}); finish('things', *motors(names), SRC, HOW)
