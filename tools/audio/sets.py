"""Real sounds for the things in the missions (src/audio/sets.ts) that nothing in the missions plays yet; the others are in things.py. Cut from CC0 film recordings.
Usage: python sets.py <folder for the recordings> [names]. Missing recordings are fetched. Their lines in sets.ts and the credits are written anew."""
import json, os, re, sys, tempfile
if len(sys.argv) < 2: sys.exit(__doc__)
WANTED = sys.argv[2:]; sys.argv = sys.argv[:2]
import dsp
dsp.OUT = f'{dsp.ROOT}/public/assets/audio/sets'; dsp.WORK = f'{tempfile.gettempdir()}/bamyan_sets'; os.makedirs(dsp.WORK, exist_ok=True)
import own
from own import *

AUTHOR = 'USC School of Cinematic Arts / Sunset Editorial collection'
def lib(item, **files):
    for key, file in files.items(): own.ALLSRC[key] = dict(title=os.path.basename(file), author=AUTHOR, link=f'https://archive.org/details/{item}', licence='CC0 1.0', item=item, file=file + '.flac')


lib('Red_Library_Communications', t_lift='R20-19-Lift and Hang Up Telephone Receiver', t_hard='R20-22-1930s Telephone Hang Up')
lib('SSE_Library_COMMUNICATIONS', t_crank='TELEPHONE/COMTelph_Cranking an old style telephone; crank &_CS_USC')
lib('GOLD_TAPE_31_Doors', d_wood='G31-08-Wooden Door Sounds', d_slam='G31-02-Wooden Door Open and Slam')
lib('Red_Library_Creaks', chair='R17-41-Wooden Chair')
lib('Red_Library_Doors', d_parts='R30-22-Wood Door Hardware Variety', d_bang='R09-14-Wooden Bangs')
lib('SSE_Library_MECHANICAL', clicks='CLICK/MECHClik_Metal clicks; several takes_CS_USC')
lib('Red_Library_Trucks', e_stop='R03-33-Large Old Truck In and Stop')
lib('Red_Library_Foley_Props_2', paper='R19-10-Sheet of Paper Movement and Crumple')
lib('Red_Library_Foley_Props_3', drawer='R22-37-Wooden Drawer Slide and Close')
lib('Red_Library_Foley_Props_4', rips='R20-12-Paper Rips')
lib('Red_Library_Foley_Props_5', glass_wood='R28-32-Bottles Moving on Wood Surface')
lib('Red_Library_Crashes', glass_roll='R28-14-Glass Bottles Roll and Break')
lib('Red_Library_Voices_Men_1', cough1='R15-25-Man Coughing Once')
lib('SSE_Library_BELLS', hand_bell='HANDBELL/BELLHand_Glass bell; medium size_CS_USC')
lib('SSE_Library_METAL', barrel='IMPACT/METLImpt_Metal barrel being hit with wooden hammer;_CS_USC')
lib('SSE_Library_DIRT_SAND', debris='MOVEMENT/DIRTMvmt_Falling rock & dirt debris_CS_USC')
lib('SSE_Library_WEAPONS', crack='WHIP/WEAPWhip_Whip crack_CS_USC')
lib('GOLD_TAPE_43_Seismic_Effects', rock='G43-08-Large Rock Rolls Down Hill')
for key, no, file in (('rope_near', '0554', 'mp3/0554.mp3'), ('rope_net', '3417', 'flac/3417.flac')): own.ALLSRC[key] = dict(title=f'Rope ({no})', author='Joseph Sardin, BigSoundBank', link=f'https://bigsoundbank.com/rope-s{no}.html', licence='CC0 1.0', url='https://bigsoundbank.com/UPLOAD/' + file)

SRC_AT = {}
def on(key, at, win=.25, lo=300, hi=9000):
    """The moment near `at` where the blow begins: the first two thousandths of a second within 20 dB of the loudest."""
    if (key, at) not in SRC_AT:
        x = band(src(key)[n(max(0, at - win)):n(at + win)], lo, hi); h = n(.002); k = len(x) // h; e = np.sqrt((x[:k * h].reshape(k, h) ** 2).mean(1)); SRC_AT[key, at] = max(0, at - win) + int(np.argmax(e > e.max() * .1)) * h / SR
    return SRC_AT[key, at]


def cut(key, at, sec, lo, hi, *a, **k): return bit(key, on(key, at), sec, lo, hi, *a, **k)
def seam(x, sec):
    """A loop whose end runs into its beginning with an equal-power crossing."""
    k = n(sec); a = np.linspace(0, np.pi / 2, k); y = x[:-k].copy(); y[:k] = y[:k] * np.sin(a) + x[-k:] * np.cos(a); return y
def even(x): return x / np.sqrt((x ** 2).mean()) * .1
def loop(name, x, lu, keys, ceil=-3, kbps=56): save(name, level(x, lu, ceil), loop=True, kbps=kbps); use(name, *keys)


# ---------- telephone ----------
def phone_lift(): put('phone_lift', [cut('t_lift', t, .42, 140, 14000, a=.002, b=.2) for t in (7.55, 10.35, 13.42, 16.62)], -22, ['t_lift'], -3, 72)
def phone_down(): put('phone_down', [*(cut('t_lift', t, .62, 90, 14000, a=.002, b=.25) for t in (5.8, 11.86, 17.9)), cut('t_hard', .26, .45, 70, 12000, a=.002, b=.2)], -20, ['t_lift', 't_hard'], -2, 72)
def phone_crank(): put('phone_crank', [bit('t_crank', .15, 2.2, 120, 12000, a=.01, b=.7)], -20, ['t_crank'], -3, 64)
def wire(sec, seed): return noise_loop(sec, seed, lambda f: np.exp(-(np.log(f / 1100) / .75) ** 2) + .25 * np.exp(-(np.log(f / 450) / .2) ** 2)) * .1  # our own: every tape of a line in these libraries has whistles or voices in it
def line_hum():
    t = t_(8); hum = sum(g * np.sin(2 * np.pi * f * t + p) for f, g, p in ((50, .5, 0), (100, 1, 1), (150, .55, 2), (250, .16, 3), (350, .1, 4))) * .1; loop('line_hum', hum + .45 * wire(8, 1) * slow(8, 2, .6, .6, 1), -27, [], kbps=40)
def line_dead(): put('line_dead', [stack((0, cut('t_hard', .26, .12, 350, 3000, g=1.2, a=.001, b=.08)), (.02, fade(wire(1.6, 3) * .3, .03, 1)))], -24, ['t_hard'], -4, 56)


# ---------- wooden doors ----------
def door_wood_shut(): put('door_wood_shut', [stack((0, cut('d_wood', t, .72, 105, 10000, a=.002, b=.3, clean=1)), (q, cut('d_slam', s, .46, 70, 600, g=.7, a=.002, b=.35, clean=1))) for t, q, s in ((2.7, .26, 12.3), (10.2, .13, 17.06), (23.32, .25, 8.1), (16.92, .0, 21.95))], -17, ['d_wood', 'd_slam'], -2, 72)


# ---------- trucks ----------




def truck_stop(): put('truck_stop', [bit('e_stop', 5.9, 4.3, 50, 9000, a=.4, b=.5)], -17, ['e_stop'], -2, 72)


# ---------- the small radio on the doorstep ----------


# ---------- the beam, the rifle in its cloth, the ears after the blast ----------
def ears_ring():
    """No blow at its start: it is there when the rest has gone, and goes slowly."""
    t = t_(5); f = lambda hz_, d: np.sin(2 * np.pi * np.cumsum(hz_ * (1 - .018 * t / 5)) / SR + d); y = (f(3600, 0) + .7 * f(4100, 1) + .25 * f(3607, 2)) * np.exp(-t / 1.7) * (1 - np.exp(-t / .16)); put('ears_ring', [fade(y * .1, .05, 1.2)], -24, [], -6, 64)


# ---------- in the houses beside the road ----------
def bottle_roll(): put('bottle_roll', [stack((0, bit('glass_roll', t, 1.2, 140, 9000, r, 1, a=.06, b=.5) * (.65 + .35 * np.sin(2 * np.pi * 3.1 * t_(1.2)))), (.85, cut('glass_wood', c, .35, 250, 12000, 1, .6, a=.001, b=.2))) for t, r, c in ((.75, 1, 27.02), (3.95, 1.08, 30.53))], -20, ['glass_roll', 'glass_wood'], -3, 72)
def chair_creak(): put('chair_creak', [bit('chair', t, .6, 220, 7000, r, 1, a=.03, b=.25, clean=1.6) for t, r in ((3.33, 1), (4.36, .95), (3.72, .9))], -21, ['chair'], -3, 64)
def cough(): put('cough', [bit('cough1', t, .58, 110, 9000, a=.004, b=.2, clean=1) for t in (.84, 2.28)], -19, ['cough1'], -3, 64)


# ---------- paper, rope, bell, wire ----------
def paper_take(): put('paper_take', [stack((0, bit('paper', a, .5, 500, 13000, 1.05, .6, a=.05, b=.2, clean=1.2)), (.16, cut('paper', t, .36, 350, 13000, 1, 1, a=.004, b=.2, clean=1))) for a, t in ((3.4, 6.12), (4.2, 10.17), (12.45, 14.22))], -23, ['paper'], -3, 72)
def paper_tear(): put('paper_tear', [bit('rips', t, .44, 350, 14000, a=.02, b=.1, clean=1) for t in (7.48, 9.96)], -20, ['rips'], -2, 72)
def rope_creak(): put('rope_creak', [stack((0, bit('rope_near', t, .85, 110, 9000, r, 1, a=.01, b=.3)), (0, bit('rope_net', q, .85, 250, 9000, 1, .5, a=.08, b=.3))) for t, q, r in ((5.18, 3.4, .92), (14.2, 28.2, .9), (19.35, 96, .88))], -22, ['rope_near', 'rope_net'], -3, 72)
def rope_taut(): put('rope_taut', [stack((0, cut('rope_near', t, .4, 60, 7000, .7, 1.1, a=.001, b=.3)), (.02, bit('rope_net', q, .55, 300, 10000, 1.1, .5, a=.01, b=.35)), (0, cut('crack', .045, .16, 300, 2500, .8, .3, a=.001, b=.12))) for t, q in ((8.48, 95.6), (10.04, 29), (10.86, 53.2))], -18, ['rope_near', 'rope_net', 'crack'], -2, 72)
def cord_snap(): put('cord_snap', [stack((0, cut('crack', .045, .22, 700, 12000, r, 1, a=.0006, b=.17)), (0, cut('rope_near', t, .1, 200, 9000, 1.5, .6, a=.0008, b=.06)), (.03, reson(cut('clicks', 6.5, .3, 300, 9000), 640 * r, .18, .8))) for t, r in ((8.48, 1.45), (10.04, 1.6), (10.86, 1.35))], -20, ['crack', 'rope_near', 'clicks'], -2, 72)
def bell_small(): put('bell_small', [stack(*((d, cut('hand_bell', t, 1.05 - d, 500, 15000, 1.6, g, a=.001, b=.5)) for d, t, g in q)) for q in (((0, .15, .9), (.17, 17.3, .5)), ((0, 8.75, .9), (.13, 17.3, .6), (.34, .15, .3)), ((0, 17.3, .9), (.21, 8.75, .4)))], -21, ['hand_bell'], -3, 72)
def wire_cut(): put('wire_cut', [stack((0, cut('clicks', a, .1, 300, 12000, .85, .8, a=.0006, b=.07)), (.055, cut('clicks', b, .12, 900, 15000, 1.35, 1, a=.0005, b=.09)), (.06, reson(cut('clicks', b, .26, 900, 15000, 1.2), f, .22, .7) + reson(cut('clicks', b, .26, 900, 15000, 1.2), f * 1.53, .14, .4))) for a, b, f in ((8.2, 12.7, 2350), (4.4, 10.5, 2520), (6.5, 19.5, 2210))], -20, ['clicks'], -2, 72)
def plug_in(): put('plug_in', [stack((0, cut('clicks', a, .09, 500, 11000, 1.05, .7, a=.0006, b=.06)), (.03, cut('d_parts', w, .16, 130, 2200, 1.35, 1, a=.001, b=.12))) for a, w in ((10.5, 26.43), (6.5, 26.63), (12.7, 28.73))], -23, ['clicks', 'd_parts'], -4, 64)
def gas_down(): put('gas_down', [stack((0, cut('barrel', a, .5, 85, 1500, .82, 1, a=.002, b=.38)), (0, bit('d_bang', 3.775, .2, 60, 500, 1, .5, a=.002, b=.15)), (.11, cut('barrel', b, .35, 200, 2500, .9, .3, a=.002, b=.25))) for a, b in ((.15, 4.15), (1.43, 5.45))], -19, ['barrel', 'd_bang'], -3, 64)


# ---------- the wolf eats; earth, stones, a lid ----------
def box_lid(): put('box_lid', [bit('drawer', t, .9, 110, 8000, r, 1, a=.06, b=.25, clean=1) for t, r in ((9.4, .95), (12.03, 1))], -20, ['drawer'], -3, 64)
def earth_fall(): put('earth_fall', [bit('debris', t, .95, 110, 9000, a=.06, b=.45) for t in (.8, 2.35, 5.95)], -22, ['debris'], -3, 72)
def stone_roll(): put('stone_roll', [bit('rock', t, .8, 170, 9000, 1.5, 1, a=.01, b=.4, clean=1) for t in (13.6, 24.1, 35.0)], -22, ['rock'], -3, 72)


# name: how loud, full loudness within so many metres, how important, bus if not sfx, spread of the pitch
PLAY = {
    'phone_lift': (.7, 3, 6), 'phone_down': (.8, 3, 6), 'phone_crank': (.7, 4, 6, 0), 'line_hum': (.35, 3, 6, 0), 'line_dead': (.7, 3, 8, 0),
    'door_wood_shut': (.8, 5, 6), 
    'truck_stop': (.9, 12, 6, .02),
    'ears_ring': (.6, 3, 9, 0),
    'bottle_roll': (.5, 5, 6), 'chair_creak': (.5, 5, 6), 'cough': (.5, 6, 6), 'paper_take': (.65, 3, 4), 'paper_tear': (.7, 3, 5),
    'rope_creak': (.65, 3, 4), 'rope_taut': (.8, 4, 6), 'bell_small': (.7, 5, 6, .02), 'wire_cut': (.8, 4, 8, .03), 'cord_snap': (.75, 4, 6), 'plug_in': (.65, 3, 5), 'gas_down': (.7, 4, 5),
    'box_lid': (.7, 4, 5), 'earth_fall': (.7, 5, 5), 'stone_roll': (.7, 5, 5),
}


OWN = {'line_hum': 'Hum and hiss of a telephone line, computed', 'line_dead': 'Hiss of a dead telephone line, computed', 'ears_ring': 'Ringing ears, computed'}
def write():
    f = f'{ROOT}/src/audio/sets.ts'; s = open(f).read()
    for k in real.USED:
        vol, ref, prio, *jit = PLAY[k]; m = {'url': f"'sets/{k}.m4a'", **dsp.INDEX[k], 'vol': vol, 'ref': ref, 'prio': prio, **({'jit': jit[0]} if jit else {})}
        s = re.sub(rf'(?m)^  {k}: .*$', lambda _: f'  {k}: {{ ' + ', '.join(f'{a}: {b}' for a, b in m.items()) + ' },', s)
    open(f, 'w').write(s)
    how = 'cut out, filtered, pitched, faded, put on top of each other, loudness matched'; cp = f'{ROOT}/docs/credits/part1_sets.json'; old = json.load(open(cp)) if os.path.exists(cp) else []; new = {f'audio/sets/{q}.m4a' for q in real.USED}
    rec = [r for r in old if r['what'] not in new] + [dict(what=f'audio/sets/{q}.m4a', **{a: own.ALLSRC[k][a] for a in ('title', 'author', 'link', 'licence')}, changes=how) for q, ks in real.USED.items() for k in ks] + [dict(what=f'audio/sets/{q}.m4a', title=OWN[q], author='Bamyan', link='tools/audio/sets.py', licence='own work', changes='') for q in real.USED if q in OWN]
    json.dump(sorted(rec, key=lambda r: (r['what'], r['title'])), open(cp, 'w'), indent=1, ensure_ascii=False)


for q in WANTED or PLAY: globals()[q]()
write()
