"""Synthesised effects and ambience beds. Usage: python sfx.py [group ...]"""
import sys
from instruments import *

R = np.random.default_rng


def pack(name, takes, lu, ceil=-2.0, slot_gap=.09, **meta):
    """Variations share one file. The player finds each onset itself, so codec delay does not matter."""
    ts = [level(filt(np.asarray(x, float), 'high', 35, 1), lu, ceil) for x in takes]; slot = max(len(x) for x in ts) + n(slot_gap); slot = int(np.ceil(slot / 441) * 441); y = np.zeros(slot * len(ts))
    for i, x in enumerate(ts): a = i * slot + n(.045); y[a:a + len(x)] = x[:slot - n(.045)]
    save(name, y, slot=slot / SR, takes=len(ts), **meta)


def burst(g, sec, lo, hi, dec, att=.0008):
    k = n(sec); t = np.arange(k) / SR; return filt(g.standard_normal(k), 'band', [lo, hi], 1) * np.exp(-t / dec) * np.minimum(1, t / att)


def put(y, x, at, g=1.0):
    i = n(at); k = min(len(x), len(y) - i)
    if k > 0: y[i:i + k] += x[:k] * g


def grains(g, sec, count, lo, hi, dmin, dmax, env):
    """Many tiny clicks: gravel, debris, leaves."""
    y = np.zeros(n(sec) + n(.05))
    for _ in range(count):
        u = g.random() ** env; f = np.exp(g.uniform(np.log(lo), np.log(hi))); d = g.uniform(dmin, dmax); k = n(d * 5); t = np.arange(k) / SR
        put(y, np.sin(2 * np.pi * f * t + g.uniform(0, 6)) * np.exp(-t / d) * (.4 + .6 * g.standard_normal(k)), u * sec, g.uniform(.15, 1) ** 2 * (1 - .6 * u))
    return y


# ---------- engines ----------
ENG = dict(  # firing events per 720 degrees, anchor rpm, pipe resonances (Hz, t60, gain)
    petrol=dict(fire=4, rpm=(850, 2300, 4600), pipe=[(78, .07, 1.0), (155, .05, .8), (290, .035, .5), (520, .02, .35), (980, .012, .16)], knock=.06, whine=.05, hiss=.10, jit=.05, sharp=.0016),
    diesel=dict(fire=4, rpm=(700, 1700, 3000), pipe=[(62, .09, 1.0), (118, .07, .9), (215, .05, .6), (430, .03, .4), (860, .015, .3)], knock=.55, whine=.07, hiss=.10, jit=.10, sharp=.0022),
    single=dict(fire=1, rpm=(1400, 3600, 7000), pipe=[(105, .05, 1.0), (215, .04, .9), (420, .03, .7), (760, .02, .5), (1500, .01, .3)], knock=.12, whine=.04, hiss=.10, jit=.09, sharp=.0012),
    twostroke=dict(fire=2, rpm=(1300, 3000, 5600), pipe=[(140, .045, 1.0), (330, .035, 1.0), (610, .025, .8), (1150, .016, .5), (2100, .008, .25)], knock=.10, whine=.03, hiss=.09, jit=.13, sharp=.0009))


def engine(kind, i, load):
    """One steady loop: a whole number of engine cycles, every firing slightly different."""
    c = ENG[kind]; rpm = c['rpm'][i]; cyc = 120 / rpm; m = int(round(1.7 / cyc)); N = int(round(m * cyc * SR)); cyc = N / SR / m; g = R(sum(map(ord, kind)) * 10 + i * 2 + load); x = np.zeros(N); nz = np.zeros(N); kn = np.zeros(N)
    bias = 1 + g.normal(0, .07 if kind != 'diesel' else .10, c['fire']); sh = c['sharp'] * (1 if load else 1.7); w = np.arange(n(.012)) / SR
    pulse = (w / sh) * np.exp(1 - w / sh) - .35 * (np.maximum(w - .003, 0) / (sh * 2)) * np.exp(1 - np.maximum(w - .003, 0) / (sh * 2)); kt = np.arange(n(.007)) / SR
    for j in range(m * c['fire']):
        a = bias[j % c['fire']] * (1 + g.normal(0, c['jit'] * (1.6 if not load else .8))); at = (j + g.normal(0, .006)) * cyc / c['fire']; p = int(at * SR) % N; idx = (p + np.arange(len(pulse))) % N; x[idx] += pulse * a
        idn = (p + np.arange(n(.010))) % N; nz[idn] += g.standard_normal(len(idn)) * np.exp(-np.arange(len(idn)) / n(.0025)) * a
        idk = (p + np.arange(len(kt))) % N; f = g.uniform(1900, 2700); kn[idk] += (np.sin(2 * np.pi * f * kt) + .6 * np.sin(2 * np.pi * f * 1.62 * kt)) * np.exp(-kt / .0011) * a
    pre = n(.6); wrap = lambda s: np.concatenate([s[np.arange(-pre, 0) % N], s]); src = wrap(x * (1.0 if load else .8) + nz * (.30 if load else .12)); body = sum(reson(src, f, d, q * (f / c['pipe'][0][0]) ** .85) for f, d, q in c['pipe'])  # upper pipe modes lifted: small speakers play nothing below 150 Hz
    y = body / body.std() + .25 * filt(src, 'low', 900, 1) / src.std(); y += c['knock'] * filt(wrap(kn), 'high', 900, 1) / kn.std() * (1.0 if load else .75)
    t = np.arange(-pre, N) / SR; hs = noise_loop(N / SR, 5 + i, lambda f: (f > 300) * f ** -.45 * np.exp(-f / 5500)); env = 1 + .7 * np.sin(2 * np.pi * c['fire'] / cyc * t); y += wrap(hs[:N] if len(hs) >= N else np.resize(hs, N)) * env * c['hiss'] * (1.5 if load else .8) * (1 + i * .5)
    for h, q in ((c['fire'] * 3, 1), (c['fire'] * 5 + 1, .7), (c['fire'] * 9 + 2, .5)): y += q * c['whine'] * (1 + i) * np.sin(2 * np.pi * h / cyc * t)
    if load: y = np.tanh(y * .75) * 1.3
    y = y[pre:]; y = loopfilt(y, 'low', 6500 if load else 3400, 1); y = y + 1.5 * loopfilt(y, 'high', 300, 1); y = loopfilt(y, 'high', 60, 2); save(f'eng_{kind}_{i}{"on" if load else "off"}', level(y, -20 if load else -22), loop=True, kbps=96, rpm=rpm)


def engines():
    for k in ENG:
        for i in range(3):
            for l in (0, 1): engine(k, i, l)


def vehicle():
    g = R(1)
    y = noise_loop(4, 2, lambda f: f ** -.55 / (1 + (f / 1100) ** 2)) * slow(4, 3, 3, .8, 1.1) + .25 * noise_loop(4, 4, lambda f: np.exp(-((f - 900) / 260) ** 2)); save('roll_asphalt', level(y, -24), loop=True)
    y = noise_loop(4, 5, lambda f: f ** -.6 / (1 + (f / 700) ** 2)); r = np.zeros(n(4))
    for _ in range(1500): f = np.exp(g.uniform(np.log(500), np.log(5000))); k = n(.014); t = np.arange(k) / SR; r[(g.integers(len(r)) + np.arange(k)) % len(r)] += np.sin(2 * np.pi * f * t) * np.exp(-t / .002) * g.uniform(.1, 1) ** 3
    for _ in range(34): k = n(.09); t = np.arange(k) / SR; r[(g.integers(len(r)) + np.arange(k)) % len(r)] += np.sin(2 * np.pi * g.uniform(60, 130) * t) * np.exp(-t / .02) * g.uniform(.4, 1.5)
    save('roll_dirt', level(loopfilt(y / y.std() * .7 + r / r.std() * .8, 'high', 35, 2), -24), loop=True)
    y = np.zeros(n(3)); t = np.arange(n(3)) / SR
    for f, a, sd in ((742, 1, 1), (1010, .8, 2), (1490, .5, 3), (2230, .25, 4)): y += a * slow(3, sd + 20, 9, .25, 1) * np.sin(2 * np.pi * round(f * 3) / 3 * t + 2.2 * slow(3, sd + 30, 14, -1, 1) + 1.1 * slow(3, sd + 40, 60, -1, 1))
    y = y / y.std() + .55 * noise_loop(3, 6, lambda f: np.exp(-((np.log(f) - np.log(1400)) / .7) ** 2)); save('skid_asphalt', level(y, -20), loop=True)
    y = noise_loop(3, 7, lambda f: f ** -.25 / (1 + (f / 2600) ** 2) * (f > 120)) * slow(3, 8, 16, .5, 1.2); r = np.zeros(n(3))
    for _ in range(1300): f = np.exp(g.uniform(np.log(900), np.log(6000))); k = n(.012); q = np.arange(k) / SR; r[(g.integers(len(r)) + np.arange(k)) % len(r)] += np.sin(2 * np.pi * f * q) * np.exp(-q / .0016) * g.uniform(.2, 1) ** 2
    save('skid_dirt', level(y / y.std() + .8 * r / r.std(), -21), loop=True)

    def knock_(i):
        g = R(50 + i); y = modal(.35, [(g.uniform(62, 80), .16, 1), (g.uniform(130, 160), .10, .7), (g.uniform(310, 380), .05, .35), (g.uniform(900, 1300), .03, .12)], g); put(y, burst(g, .05, 300, 3000, .006), 0, .4); put(y, modal(.12, [(g.uniform(1700, 2600), .05, .1), (g.uniform(3000, 3900), .04, .06)], g), .035); return fade(y, .0005, .06)
    pack('suspension', [knock_(i) for i in range(4)], -22)

    def crash(i, big):
        g = R(80 + i + big * 20); L = (.7, 1.2, 2.2)[big]; y = np.zeros(n(L)); put(y, burst(g, .3, 40, 260, .05 + .04 * big), 0, 1.6 + big); put(y, burst(g, .35, 200, 6000, .03 + .03 * big), 0, 1.0)
        ms = [(np.exp(g.uniform(np.log(140), np.log(3800))), g.uniform(.08, .28 + .22 * big), g.uniform(.05, .35)) for _ in range(26 + 14 * big)]; put(y, modal(L, ms, g), 0, .55)
        for _ in range(3 + 6 * big): a = g.uniform(.03, .15 + .4 * big); put(y, modal(.4, [(np.exp(g.uniform(np.log(300), np.log(4200))), g.uniform(.05, .2), .3) for _ in range(6)], g) + np.pad(burst(g, .1, 400, 5000, .02), (0, n(.4) - n(.1))), a, g.uniform(.3, .8))
        if big: put(y, grains(g, L * .6, 160 * big, 2600, 9500, .002, .014, 1.4), .05, .5)
        return fade(np.tanh(y * .9), .0005, .15)
    pack('crash_light', [crash(i, 0) for i in range(3)], -20); pack('crash_mid', [crash(i, 1) for i in range(3)], -16, -1.5); pack('crash_heavy', [crash(i, 2) for i in range(2)], -15, -4.5, kbps=112)

    def reed(fs, sec, duty, lp, buzz=.2):
        t = t_(sec); y = np.zeros(len(t))
        for f in fs:
            for k in range(1, 40):
                if f * k < 9000: y += np.sin(np.pi * k * duty) / k ** .8 * np.sin(2 * np.pi * f * k * t * (1 + .0006 * np.sin(2 * np.pi * 7 * t)))
        y = filt(filt(y, 'low', lp, 2), 'high', 250, 1); y += buzz * reson(y, 2400, .004, 1); return fade(y, .012, .05)
    pack('horn_car', [reed((415, 502), .55, .22, 4200)], -16); pack('horn_truck', [reed((233, 294, 349), .9, .3, 3000)], -15); pack('horn_moto', [reed((468,), .4, .12, 6000, .5)], -18)
    t = np.arange(n(4.0)) / SR; lf = .5 - .5 * np.cos(2 * np.pi * t / 4.0); f = 620 + 760 * lf ** .8; f *= round(f.sum() / SR) / (f.sum() / SR); ph = 2 * np.pi * np.cumsum(f) / SR; y = sum(np.sin(k * ph) / k ** 1.1 for k in (1, 2, 3, 4, 5, 6)); save('siren', level(loopfilt(y, 'band', [500, 3400], 1), -20), loop=True)

    def door(i, close):
        g = R(130 + i + 10 * close); y = np.zeros(n(.5)); put(y, modal(.1, [(2100, .03, .4), (3400, .02, .25), (1150, .04, .4)], g), 0, .8)
        if close: put(y, burst(g, .2, 50, 420, .028), .035, 3.2); put(y, modal(.4, [(94, .14, 1.3), (182, .10, .8), (415, .06, .4), (730, .05, .2)], g), .035); put(y, modal(.08, [(1500, .03, .5), (2700, .02, .3)], g), .055)
        else: put(y, modal(.12, [(640, .04, .4), (1500, .03, .4)], g), .06); put(y, burst(g, .22, 500, 2400, .06, .05), .08, .35)
        return fade(y, .0005, .1)
    pack('door_open', [door(i, 0) for i in range(2)], -26); pack('door_close', [door(i, 1) for i in range(2)], -21)

    def starter(base, L):
        g = R(150 + int(base)); t = t_(L); lf = 1 + .16 * np.sin(2 * np.pi * 9.5 * t) - .1 * np.exp(-t / .08); ph = 2 * np.pi * np.cumsum(base * lf) / SR; y = sum(np.sin(k * ph + k) / k ** .7 for k in range(1, 9)) * (.7 + .4 * np.sin(2 * np.pi * 9.5 * t)); y = y / y.std() + .5 * filt(g.standard_normal(len(t)), 'band', [700, 4000], 1) / .4 * (.6 + .4 * np.sin(2 * np.pi * 9.5 * t))
        y[n(L - .16):] *= np.linspace(1, .1, len(y) - n(L - .16)); z = np.zeros(len(y) + n(.55)); z[:len(y)] = y
        for j in range(9): put(z, burst(g, .09, 60, 900, .018), L - .15 + j * .062 * (1 - j * .03), 4.5 * (1 - .06 * j))
        return fade(z, .004, .12)
    pack('starter', [starter(172, .75)], -22); pack('kick', [np.concatenate([fade(burst(R(5), .25, 200, 2600, .07, .06) + .4 * modal(.25, [(620, .08, .5), (1330, .05, .3)]), .01, .05), starter(300, .2)])], -24)
    g = R(9); y = np.zeros(n(.7))
    for j in range(6): put(y, burst(g, .12, 45, 500, .02), .05 * j + .012 * j * j, 1 - j * .15)
    pack('engine_off', [fade(y, .001, .1)], -26)
    y = np.zeros(n(2.6)); put(y, burst(g, 2.0, 30, 190, .28, .003), 0, 5); put(y, burst(g, 1.2, 150, 4200, .11), 0, 1.6); put(y, grains(g, 1.6, 240, 700, 6500, .002, .012, 1.3), .12, .8); y += np.pad(burst(g, 2.3, 1800, 7000, .8, .5), (0, len(y) - n(2.3))) * .22; pack('wreck', [fade(np.tanh(y * .8), .001, .5)], -15, -4.5, kbps=112)
    save('steam', level(noise_loop(4, 88, lambda f: (f > 900) * f ** -.2 * np.exp(-f / 7000)) * slow(4, 89, 8, .7, 1.1), -30), loop=True)


def foot():
    def step(surf, i):
        g = R(1000 + i * 17 + sum(map(ord, surf))); y = np.zeros(n(.34)); toe = g.uniform(.055, .085); th = lambda f, a, d=.05: modal(.16, [(f * g.uniform(.9, 1.1), d, a), (f * 2.1, d * .6, a * .4)], g)
        if surf == 'asphalt': put(y, th(105, .9), 0); put(y, burst(g, .05, 700, 4200, .007), 0, .8); put(y, burst(g, .07, 900, 5000, .015, .004), toe, .4)
        if surf == 'dirt': put(y, th(88, 1.1, .06), 0); put(y, burst(g, .1, 250, 2200, .02, .003), 0, .8); put(y, grains(g, .12, 22, 900, 4200, .0008, .003, 1), .02, .45); put(y, burst(g, .09, 400, 3000, .02, .01), toe, .45)
        if surf == 'gravel': put(y, th(92, .6), 0); put(y, grains(g, .13, 70, 900, 6200, .001, .005, 1.1), 0, .9); put(y, grains(g, .13, 60, 1100, 7000, .001, .004, 1), toe, .8); put(y, burst(g, .16, 1200, 6000, .04, .008), .01, .35)
        if surf == 'rock': put(y, th(140, .7, .04), 0); put(y, burst(g, .04, 900, 6000, .005), 0, 1); put(y, modal(.1, [(g.uniform(800, 1100), .03, .3), (g.uniform(1900, 2500), .02, .2)], g), 0); put(y, grains(g, .1, 14, 1800, 7000, .0008, .003, 1), toe * .7, .6)
        if surf == 'grass': put(y, th(80, .7, .05), 0); put(y, burst(g, .2, 1100, 7000, .05, .02), 0, .7); put(y, burst(g, .14, 1800, 8000, .035, .02), toe, .5)
        if surf == 'wood': put(y, modal(.3, [(g.uniform(150, 175), .11, 1), (g.uniform(290, 330), .08, .7), (g.uniform(520, 600), .05, .4), (g.uniform(980, 1150), .03, .2)], g), 0); put(y, burst(g, .04, 500, 3800, .006), 0, .7); put(y, modal(.2, [(g.uniform(180, 210), .07, .4), (640, .04, .2)], g), toe)
        if surf == 'water':
            y = np.zeros(n(.5)); put(y, burst(g, .3, 350, 5200, .07, .012), 0, 1.0)
            for _ in range(16): f0 = g.uniform(420, 1500); d = g.uniform(.008, .03); t = t_(d * 5); put(y, np.sin(2 * np.pi * (f0 * t + f0 * 2.2 * t * t)) * np.exp(-t / d), g.uniform(.01, .26), g.uniform(.1, .5))
        return fade(y, .0006, .08)
    for s in ('dirt', 'grass', 'gravel', 'asphalt', 'rock', 'wood', 'water'): pack('step_' + s, [step(s, i) for i in range(6)], -25)
    sw = lambda i, L, lo, hi: fade(burst(R(200 + i), L, lo, hi, L * .35, L * .35), .01, .06); pack('cloth', [sw(i, .22, 900, 5200) for i in range(4)], -34); pack('swing', [sw(i + 9, .20, 350, 1900) for i in range(3)], -27)

    def land(i, hard): g = R(220 + i); y = np.zeros(n(.5)); put(y, burst(g, .3, 40, 240, .05 + .03 * hard), 0, 3); put(y, burst(g, .2, 300, 3200, .03, .002), 0, .8); put(y, step('dirt', 40 + i), .05, .7); return fade(y, .001, .1)
    pack('land', [land(i, 0) for i in range(3)], -23); pack('land_hard', [land(i + 5, 1) for i in range(2)], -18)

    def hit(i): g = R(240 + i); y = np.zeros(n(.32)); put(y, modal(.25, [(g.uniform(85, 115), .09, 1.2), (g.uniform(190, 240), .05, .7)], g), 0); put(y, burst(g, .09, 300, 2600, .012), 0, 1.3); put(y, burst(g, .12, 900, 5200, .03, .01), .01, .25); return fade(y, .0005, .07)
    pack('hit', [hit(i) for i in range(4)], -18); pack('sack', [fade(np.pad(burst(R(i + 260), .3, 40, 320, .05), (0, n(.2))) * 3 + np.pad(burst(R(i + 270), .4, 500, 3600, .06, .01), (0, n(.1))) * .6 + grains(R(i + 280), .45, 16, 180, 700, .004, .012, 1.2)[:n(.5)] * .8, .001, .1) for i in range(3)], -20)

    def grunt(i, hurt):
        g = R(300 + i + 40 * hurt); L = g.uniform(.17, .26) + .12 * hurt; t = t_(L); u = t / L; f0 = g.uniform(112, 138) * (1 + (.32 if hurt else .14) * np.sin(np.pi * u ** .6) - .22 * u); ph = np.cumsum(f0 * (1 + .012 * smooth(g.standard_normal(len(t)), n(.004)) * 8)) / SR % 1
        src = np.where(ph < .62, .5 - .5 * np.cos(np.pi * ph / .62), np.maximum(0, np.cos(np.pi * (ph - .62) / .24))) * (ph < .74); src = np.diff(src, prepend=0) * 14 + filt(g.standard_normal(len(t)), 'band', [500, 5000], 1) * (.10 + .20 * u); F = [(g.uniform(560, 680), .012, 1), (g.uniform(1020, 1220), .011, .6), (g.uniform(2350, 2650), .008, .28), (3400, .006, .14)]
        y = sum(reson(src, f, d * 3, a) for f, d, a in F); env = np.minimum(1, t / .025) * np.minimum(1, (L - t) / .09); return fade(filt(y * env, 'high', 100, 2), .004, .03)
    pack('grunt', [grunt(i, 0) for i in range(5)], -24); pack('hurt', [grunt(i, 1) for i in range(4)], -21)

    def shutter(): g = R(400); y = np.zeros(n(.28)); a = modal(.07, [(1850, .02, .5), (3100, .014, .4), (820, .03, .5), (4700, .01, .2)], g); put(y, a, 0); put(y, burst(g, .03, 1200, 8000, .003), 0, 1); put(y, burst(g, .06, 1500, 6000, .02, .01), .02, .15); put(y, a, .085, .8); put(y, burst(g, .03, 900, 7000, .004), .085, 1); put(y, modal(.08, [(320, .04, .5)], g), .087); return fade(y, .0004, .04)
    pack('shutter', [shutter()], -21)
    clay = lambda i: fade(modal(.5, [(f * (1 + i * .06), d, a) for f, d, a in ((1180, .16, .7), (1930, .11, .5), (2890, .08, .3), (4230, .05, .2), (690, .10, .4))], R(410 + i)) + np.pad(burst(R(i), .05, 1000, 6000, .005), (0, n(.5) - n(.05))) * .5, .0005, .1)
    pick = lambda i: fade(np.pad(sw(420 + i, .22, 700, 4200), (0, n(.13))) * 1.2 + np.pad(clay(i)[:n(.25)], (n(.1), 0)) * .25, .003, .06)
    pack('pickup', [pick(i) for i in range(3)], -26); pack('sherd', [clay(i) for i in range(3)], -22); glass = lambda i: fade(modal(.9, [(2350 * (1 + .05 * i), .5, .6), (3910 * (1 + .04 * i), .35, .4), (5480, .2, .25), (7300, .12, .15)], R(430 + i)), .0005, .2); pack('tea', [glass(i) for i in range(3)], -27)


def nature():
    N = n(24); g = R(500)
    def band(sec, seed, fc, q): return noise_loop(sec, seed, lambda f: np.exp(-(np.log(f / fc) / q) ** 2))
    out = np.zeros((N, 2)); gust = slow(24, 501, .32, .35, 1, 1.3)
    for c in (0, 1): g2 = gust * .75 + .25 * slow(24, 502 + c, .6); out[:, c] = band(24, 505 + c, 130, .8) * g2 + .5 * band(24, 507 + c, 420, .7) * g2 ** 1.8 + .18 * band(24, 509 + c, 1500, .8) * g2 ** 2.6
    save('wind', level(out, -26), loop=True, kbps=96)
    out = np.zeros((n(20), 2)); gust = slow(20, 520, .45, .2, 1, 1.4); t = np.arange(n(20)) / SR
    for c in (0, 1):
        g2 = np.clip(gust * .7 + .3 * slow(20, 521 + c, .8), 0, 1); y = band(20, 523 + c, 210, .8) * g2 + .5 * band(20, 525 + c, 900, .9) * g2 ** 2
        for f, s in ((318, 1), (486, 2), (742, 3)): # whistling edges: narrow noise whose level follows the gust
            y += .55 * band(20, 530 + s + 7 * c, f, .045) * slow(20, 540 + s, .5, 0, 1, 2) * g2 ** 2.2
        out[:, c] = y
    save('wind_high', level(out, -24), loop=True, kbps=96)
    out = np.zeros((n(16), 2)); gust = slow(16, 550, .5, .15, 1, 1.5)  # poplar leaves: thousands of dry flutters
    for c in (0, 1):
        fl = noise_loop(16, 553 + c, lambda f: np.exp(-((f - 9) / 6) ** 2)); fl = np.clip(.65 + .28 * fl, 0, None); y = band(16, 555 + c, 4300, .55) * fl * gust + .35 * band(16, 557 + c, 1300, .8) * gust ** 1.5; r = np.zeros(n(16))
        for _ in range(5200): k = n(.006); q = np.arange(k) / SR; i = g.integers(len(r)); r[(i + np.arange(k)) % len(r)] += np.sin(2 * np.pi * g.uniform(2600, 7800) * q) * np.exp(-q / .0011) * g.uniform(.1, 1) ** 2 * gust[i] ** 1.5
        out[:, c] = y / y.std() + .55 * r / r.std()
    save('leaves', level(out, -28), loop=True, kbps=96)
    out = np.zeros((n(16), 2))  # river: broadband rush plus bubbles that rise in pitch
    for c in (0, 1):
        y = noise_loop(16, 560 + c, lambda f: f ** -.45 / (1 + (f / 2600) ** 2) * (f > 90)) * slow(16, 562 + c, 2, .8, 1.1); r = np.zeros(n(16))
        for _ in range(3400): f0 = np.exp(g.uniform(np.log(320), np.log(2300))); d = g.uniform(.006, .035) * (700 / f0) ** .4; q = np.arange(n(d * 5)) / SR; r[(g.integers(len(r)) + np.arange(len(q))) % len(r)] += np.sin(2 * np.pi * (f0 * q + f0 * 1.6 * q * q)) * np.exp(-q / d) * g.uniform(.05, 1) ** 2
        out[:, c] = y / y.std() + .75 * r / r.std()
    save('river', level(loopfilt(out, 'high', 90, 1), -26), loop=True, kbps=96)


def field_crickets(L):
    """Field crickets: 3-4 pulse chirps near 4.6 kHz, each insect at its own rate."""
    g = R(501); out = np.zeros((n(L), 2))
    for i in range(9):
        f = g.uniform(4100, 5100); cnt = int(g.integers(17, 30)); per = L / cnt; am = g.uniform(.15, 1) ** 1.5; pn = g.uniform(-.9, .9); np_ = int(g.integers(3, 5)); off = g.uniform(0, L)
        for j in range(cnt):
            if g.random() < .06: continue
            for p in range(np_): k = n(.017); q = np.arange(k) / SR; add(out, np.sin(2 * np.pi * (f - 5200 * q) * q) * np.sin(np.pi * np.arange(k) / k) ** 1.5 * (.6 + .2 * p), n(off + j * per + g.normal(0, .006) + p * .027), am * .5, pn)
    return out


def life():
    chirps()


def chirps():
    """Bird phrases by swept sines, after the general shape of lark, sparrow, and magpie-like calls."""
    def tone(f0, f1, d, bend=0., am=0.): t = t_(d); u = t / d; f = f0 + (f1 - f0) * u + bend * np.sin(np.pi * u); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * u) ** .7 * (1 - am * (.5 + .5 * np.sin(2 * np.pi * 95 * t)))
    def lark(i):
        g = R(700 + i); y = np.zeros(n(2.4)); at = 0.
        while at < 2.1:
            f = g.uniform(2600, 4600); r = int(g.integers(1, 6)); d = g.uniform(.03, .09); e = f + g.uniform(-900, 900); b = g.uniform(-500, 700)
            for _ in range(r):
                if at < 2.25: put(y, tone(f, e, d, b), at, g.uniform(.5, 1)); at += d + g.uniform(.012, .03)
            at += g.uniform(.03, .16)
        return fade(y, .005, .1)
    def sparrow(i):
        g = R(730 + i); y = np.zeros(n(1.5)); at = 0.
        for _ in range(int(g.integers(2, 6))): f = g.uniform(3000, 3700); put(y, tone(f, f - g.uniform(200, 700), g.uniform(.07, .11), g.uniform(500, 1100)) + .3 * tone(f * 2, f * 1.9, .07)[:1] , at, g.uniform(.6, 1)); at += g.uniform(.18, .32)
        return fade(y, .003, .08)
    def magpie(i):
        g = R(760 + i); y = np.zeros(n(1.3)); at = 0.
        for _ in range(int(g.integers(6, 11))): d = .05; q = burst(g, d, 1500, 4300, .02, .006) + .6 * tone(2300, 1900, d, 300, .8); put(y, q, at, g.uniform(.7, 1)); at += g.uniform(.085, .105)
        return fade(y, .003, .06)
    pack('bird_lark', [lark(i) for i in range(5)], -26); pack('bird_sparrow', [sparrow(i) for i in range(5)], -26); pack('bird_magpie', [magpie(i) for i in range(3)], -26)


def radio():
    """A small transistor radio playing a short original dambura tune."""
    from music import Piece, A1, B1, B2, P68
    p = Piece('radio', 16, 6, 290, 71); p.name = 'radio'
    for i, ph in enumerate([A1, B1, A1, B2]):
        for j, b in enumerate(ph): p.strum(i * 4 + j, b, P68, vol=.9)
        for j in range(4): p.drums(i * 4 + j, [(0, 'D', 1), (3, 'T', .7), (5, 'k', .4)])
    p.lead(4, B1, 'ghay', 12, .8); p.lead(12, B2, 'ghay', 12, .8); p.flush(); m = sum(x.sum(1) * db(l - lufs(x)) for l, x in ((-20, p.st['dambura']), (-24, p.st['drum']), (-22, p.st['ghay']))); m = loopfilt(loopfilt(m, 'high', 520, 3), 'low', 3100, 3); m = np.tanh(m * 5) + .012 * noise_loop(len(m) / SR, 3, lambda f: (f > 400) * (f < 5000) * 1.0)[:len(m)]; save('radio', level(m, -22), loop=True, kbps=48)


def ui():
    st = lambda m, k='d', rr=0: string(m * 100, k, rr)
    def seq(notes, L, wet=.25):
        y = np.zeros(n(L))
        for a, m, v, k in notes: put(y, st(m, k), a, v)
        s = np.stack([y, y], 1); h = ir(1.4, 1.1, 200, 5000, 6); return fade((s + reverb(s, h, False) * wet).mean(1), .0005, .35)
    pack('ui_hover', [fade(modal(.06, [(1500, .03, .5), (2600, .02, .25)]), .001, .02)], -38); pack('ui_click', [fade(modal(.12, [(420, .05, .8), (880, .035, .5), (1750, .02, .25)]) + .2 * burst(R(3), .12, 1200, 6000, .003), .0005, .04)], -27)
    pack('ui_objective', [seq([(0, 57, .7, 'd'), (.13, 62, .9, 'd'), (.145, 50, .4, 's')], 1.9)], -24)
    pack('ui_toast', [seq([(0, 62, .6, 's')], 1.2)], -28)
    pack('ui_start', [seq([(0, 45, .8, 'd'), (.012, 50, .9, 'd'), (.30, 53, .7, 'd'), (.45, 57, .9, 'd'), (.462, 45, .5, 'd')], 2.8)], -22)
    pack('ui_pass', [seq([(0, 50, .8, 'd'), (.14, 53, .75, 'd'), (.28, 57, .85, 'd'), (.42, 60, .8, 'd'), (.56, 62, 1, 'd'), (.572, 57, .8, 'd'), (.584, 50, .8, 'd'), (.70, 62, .5, 'u'), (.84, 62, 1, 'd'), (.852, 57, .8, 'd'), (.866, 50, .9, 'd'), (.88, 45, .7, 'd')], 3.6)], -20)
    pack('ui_fail', [seq([(0, 55, .8, 's'), (.32, 53, .8, 's'), (.64, 51, .9, 's'), (1.05, 50, .9, 's'), (1.07, 45, .7, 's'), (1.09, 38, .7, 's')], 3.6)], -22)
    def coin(i): g = R(900 + i); return modal(.45, [(f * g.uniform(.98, 1.02), d, a) for f, d, a in ((3350, .22, .5), (5150, .18, .45), (7420, .12, .3), (9100, .08, .15))], g)
    y = np.zeros(n(.9)); put(y, burst(R(8), .25, 1500, 7000, .06, .05), 0, .4); [put(y, coin(i), a, v) for i, (a, v) in enumerate(((.12, .7), (.19, .5), (.30, .8), (.36, .35)))]; pack('ui_pay', [fade(y, .002, .2)], -26)


G_ = dict(engines=engines, vehicle=vehicle, foot=foot, nature=nature, life=life, radio=radio, ui=ui)
if __name__ == '__main__':
    for k in sys.argv[1:] or G_: G_[k]()
