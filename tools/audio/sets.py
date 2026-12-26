"""Real sounds for the things in the missions (src/audio/sets.ts): telephone, wooden doors, trucks, paper, rope. Cut from CC0 film recordings.
Usage: python sets.py <folder for the recordings> [names]. Missing recordings are fetched. Without names all are made, and sets.ts and the credits are written anew."""
import json, os, sys, tempfile
if len(sys.argv) < 2: sys.exit(__doc__)
WANTED = sys.argv[2:]; sys.argv = sys.argv[:2]
import dsp
dsp.OUT = f'{dsp.ROOT}/public/assets/audio/sets'; dsp.WORK = f'{tempfile.gettempdir()}/bamyan_sets'; os.makedirs(dsp.WORK, exist_ok=True)
import own
from own import *

AUTHOR = 'USC School of Cinematic Arts / Sunset Editorial collection'
def lib(item, **files):
    for key, file in files.items(): own.ALLSRC[key] = dict(title=os.path.basename(file), author=AUTHOR, link=f'https://archive.org/details/{item}', licence='CC0 1.0', item=item, file=file + '.flac')


lib('Red_Library_Communications', t_ring='R19-53-Old Telephone Ringing', t_lift='R20-19-Lift and Hang Up Telephone Receiver', t_hard='R20-22-1930s Telephone Hang Up', t_wave='R18-23-Shortwave Radio Tunes Randomly')
lib('SSE_Library_COMMUNICATIONS', t_crank='TELEPHONE/COMTelph_Cranking an old style telephone; crank &_CS_USC')
lib('GOLD_TAPE_31_Doors', d_wood='G31-08-Wooden Door Sounds', d_slam='G31-02-Wooden Door Open and Slam', d_locked='G31-39-Locked Door')
lib('Red_Library_Creaks', d_creak='R26-05-Very Large Door Creaks', chair='R17-41-Wooden Chair')
lib('Red_Library_Doors', d_parts='R30-22-Wood Door Hardware Variety', d_bang='R09-14-Wooden Bangs')
lib('SSE_Library_MECHANICAL', d_lock='LOCK/MECHLock_Lock opens; could be door; gun or other small_CS_USC', clicks='CLICK/MECHClik_Metal clicks; several takes_CS_USC')
lib('GOLD_TAPE_14_Trucks', e_low='G14-07-Low Rumbling Truck', e_loud='G14-10-Loud Old Truck')
lib('Red_Library_Trucks', e_pass='R03-27-Large Old Truck By Closer', e_stop='R03-33-Large Old Truck In and Stop')
lib('SSE_Library_WOOD', beam='CRASH & DEBRIS/WOODCrsh_Falling wooden beam; big interior crash;_CS_USC')
lib('Red_Library_Foley_Props_2', wood_move='R18-38-Move and Scrape Large Wood', fabric='R21-42-Heavy Fabric Rustling', paper='R19-10-Sheet of Paper Movement and Crumple')
lib('Red_Library_Foley_Props_3', drawer='R22-37-Wooden Drawer Slide and Close')
lib('Red_Library_Foley_Props_4', rips='R20-12-Paper Rips')
lib('Red_Library_Foley_Props_5', boxes='R27-13-Creak Open and Boxes Fall', glass_wood='R28-32-Bottles Moving on Wood Surface')
lib('Red_Library_Crashes', glass_roll='R28-14-Glass Bottles Roll and Break')
lib('Red_Library_Voices_Men_1', cough1='R15-25-Man Coughing Once')
lib('Red_Library_Voices_Mixed', chew='R15-28-Chewing Sounds')
lib('SSE_Library_ANIMALS', lion='CAT WILD/ANMLWcat_Lion eating with a low growl_CS_USC')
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
def phone_ring(): put('phone_ring', [cut('t_ring', t, 2.5, 260, 12000, a=.002, b=.6, clean=1) for t in (6.45, 12.1, 23.95)], -16, ['t_ring'], -3, 72)
def phone_lift(): put('phone_lift', [cut('t_lift', t, .42, 140, 14000, a=.002, b=.2) for t in (7.55, 10.35, 13.42, 16.62)], -22, ['t_lift'], -3, 72)
def phone_down(): put('phone_down', [*(cut('t_lift', t, .62, 90, 14000, a=.002, b=.25) for t in (5.8, 11.86, 17.9)), cut('t_hard', .26, .45, 70, 12000, a=.002, b=.2)], -20, ['t_lift', 't_hard'], -2, 72)
def phone_crank(): put('phone_crank', [bit('t_crank', .15, 2.2, 120, 12000, a=.01, b=.7)], -20, ['t_crank'], -3, 64)
def wire(sec, seed): return noise_loop(sec, seed, lambda f: np.exp(-(np.log(f / 1100) / .75) ** 2) + .25 * np.exp(-(np.log(f / 450) / .2) ** 2)) * .1  # our own: every tape of a line in these libraries has whistles or voices in it
def line_hum():
    t = t_(8); hum = sum(g * np.sin(2 * np.pi * f * t + p) for f, g, p in ((50, .5, 0), (100, 1, 1), (150, .55, 2), (250, .16, 3), (350, .1, 4))) * .1; loop('line_hum', hum + .45 * wire(8, 1) * slow(8, 2, .6, .6, 1), -27, [], kbps=40)
def line_dead(): put('line_dead', [stack((0, cut('t_hard', .26, .12, 350, 3000, g=1.2, a=.001, b=.08)), (.02, fade(wire(1.6, 3) * .3, .03, 1)))], -24, ['t_hard'], -4, 56)


# ---------- wooden doors ----------
CREAK = ((5.62, 1.05), (10.4, 1.0), (18.5, .8), (26.3, .9))
def door_wood_open(): put('door_wood_open', [stack((0, cut('d_wood', l, .32, 120, 9000, g=.8, a=.002, b=.15, clean=1)), (.26, bit('d_creak', t, s, 130, 7000, r, .85, a=.03, b=.3, clean=1)), (.3, bit('d_creak', t + .02, s, 200, 4000, r * .8, .35, a=.08, b=.4, clean=1))) for (t, s), l, r in zip(CREAK, (6.82, 20.35, 7.45, 20.85), (1.08, 1, .94, 1.04))], -20, ['d_wood', 'd_creak'], -3, 72)
def door_wood_shut(): put('door_wood_shut', [stack((0, cut('d_wood', t, .72, 105, 10000, a=.002, b=.3, clean=1)), (q, cut('d_slam', s, .46, 70, 600, g=.7, a=.002, b=.35, clean=1))) for t, q, s in ((2.7, .26, 12.3), (10.2, .13, 17.06), (23.32, .25, 8.1), (16.92, .0, 21.95))], -17, ['d_wood', 'd_slam'], -2, 72)
def door_wood_lock(): put('door_wood_lock', [stack((0, bit('d_lock', a, .8, 250, 14000, r, .8, a=.004, b=.2)), (q, cut('d_parts', w, .3, 110, 9000, .9, .9, a=.002, b=.18))) for a, q, w, r in ((2.42, .54, 9.93, .9), (7.1, .5, 12.73, .92), (16.44, .6, 14.58, .88), (5.2, .4, 18.05, .9))], -21, ['d_lock', 'd_parts'], -3, 72)
def door_wood_blows(): put('door_wood_blows', [stack((0, bit('d_bang', t, .31, 55, 6000, r, 1, a=.002, b=.16)), (.012, bit('d_locked', q, .31, 180, 7000, 1, .4, a=.004, b=.2, clean=1))) for t, q, r in ((.645, 4.5, 1), (1.385, 5.82, 1.03), (3.775, 6.53, .97), (4.505, 7.24, 1), (5.785, 5.82, .95))], -16, ['d_bang', 'd_locked'], -2, 72)


# ---------- trucks ----------
def trucks_far():
    """Three engines a way off: only what comes round corners and over walls."""
    S, X = 12, 2; T = n(S + X); go = lambda key, at, r, lo, hi: even(band(np.interp(np.arange(T) * r, np.arange(n((S + X) * r) + 9), src(key)[n(at):n(at) + n((S + X) * r) + 9]), lo, hi))
    P = [(go('e_low', 4, 1, 45, 520), 1, 1), (go('e_low', 24, .83, 45, 420), .8, 2), (go('e_loud', 20, .8, 110, 650), .75, 3), (go('e_loud', 84, .68, 110, 480), .5, 4)]
    loop('trucks_far', loopfilt(sum(g * seam(y, X) * slow(S, s, .5, .35, 1) for y, g, s in P), 'low', 700, 1), -22, ['e_low', 'e_loud'], kbps=64)


def truck_pass():
    """Six seconds: here after 2.6, gone at the end, its tone a little lower once it is past."""
    t = t_(6); d = np.hypot(5, 9 * (t - 2.6)); near = 5 / d; at = np.cumsum(1 - .026 * np.tanh((t - 2.6) / .5)) / SR; take = lambda key, s: np.interp(at * SR, np.arange(n(6.4)), src(key)[n(s):n(s) + n(6.4)])
    body = even(band(take('e_pass', 20.7), 60, 9000)); body = body * near ** .7; dull = filt(body, 'low', 900, 1); k = near ** .8; low = even(band(take('e_low', 8), 34, 82)) * near ** .8; grit = even(band(take('e_loud', 58), 900, 7000)) * near ** 1.6
    put('truck_pass', [fade(dull * (1 - k) + body * k + .8 * low + .12 * grit, .5, 1.1)], -13, ['e_pass', 'e_low', 'e_loud'], -2, 80)


def truck_stop(): put('truck_stop', [bit('e_stop', 5.9, 4.3, 50, 9000, a=.4, b=.5)], -17, ['e_stop'], -2, 72)


# ---------- the small radio on the doorstep ----------
BAR = 6 * .31
def tinny(x):
    y = np.tanh(filt(filt(x, 'high', 350, 3), 'low', 3200, 3) * 5) / 5; return y + .5 * reson(y, 900, .01) + .35 * reson(y, 1900, .008)
def radio_small():
    """Our own dambura (tools/audio/dambura.py) out of a small loudspeaker: its first eight bars, which end on the home note."""
    raw = subprocess.run([FF, '-v', 'error', '-i', f'{ROOT}/public/assets/audio/dambura.m4a', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout; x = np.frombuffer(raw, '<f4').astype(float); y = tinny(x[np.arange(-n(.5), n(8 * BAR + .04)) % n(16 * BAR) + n(dsp.PAD)])[n(.5):]
    loop('radio_small', even(seam(y, .04)[:n(8 * BAR)]) + .022 * noise_loop(8 * BAR, 5, lambda f: np.where((f > 350) & (f < 3400), 1, .02)), -23, [], kbps=56)
def radio_small_off(): put('radio_small_off', [stack((0, cut('clicks', t, .1, 450, 9000, r, 1, a=.0006, b=.07)), (.006, bit('t_wave', q, .07, 500, 3200, g=.35, a=.002, b=.05))) for t, r, q in ((6.5, .95, 8.3), (10.5, .88, 20.3))], -23, ['clicks', 't_wave'], -4, 64)


# ---------- the beam, the rifle in its cloth, the ears after the blast ----------
def beam_fall(): put('beam_fall', [stack((0, bit('d_bang', .645, .5, 38, 3000, .6, 1.2, a=.001, b=.35)), (.0, bit('boxes', 4.95, 1.4, 90, 9000, .9, .6, a=.004, b=1.0)), (.05, bit('beam', 9.85, 1.5, 100, 5000, .8, .35, a=.01, b=1.2)), (.42, bit('d_bang', 3.775, .4, 45, 2500, .72, .65, a=.001, b=.3)))], -14, ['d_bang', 'boxes', 'beam'], -2, 80)
def beam_lift(): put('beam_lift', [stack((0, bit('wood_move', t, 1.2, 90, 7000, .85, 1, a=.08, b=.4)), (.1, bit('d_creak', c, .9, 110, 3000, .7, .4, a=.1, b=.4, clean=1)), (.75, bit('debris', q, .45, 400, 9000, g=.3, a=.08, b=.25))) for t, c, q in ((14.72, 10.4, 1), (18.05, 5.62, 6.1))], -19, ['wood_move', 'd_creak', 'debris'], -3, 72)
def cloth_gun(): put('cloth_gun', [stack((0, bit('fabric', t, .7, 200, 9000, 1, .8, a=.12, b=.3)), (.55, bit('fabric', t + 1.3, .75, 200, 9000, .92, 1, a=.15, b=.3)), (1.2, cut('clicks', c, .16, 500, 10000, .72, .5, a=.0008, b=.13))) for t, c in ((12.7, 12.7), (14.7, 8.2))], -23, ['fabric', 'clicks'], -4, 72)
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
def wolf_eat(): put('wolf_eat', [stack((0, bit('lion', t, 1.3, 260, 9000, 1.1, .7, a=.05, b=.3, clean=.8)), *((d, cut('chew', c, .22, 250, 9000, .85, 1, a=.003, b=.14, clean=1)) for d, c in q)) for t, q in ((6, ((.1, 3.8), (.62, 5.65), (1.05, 6.86))), (14, ((.18, 7.48), (.66, 9.45), (1.06, 4.4))))], -22, ['lion', 'chew'], -3, 72)
def box_lid(): put('box_lid', [bit('drawer', t, .9, 110, 8000, r, 1, a=.06, b=.25, clean=1) for t, r in ((9.4, .95), (12.03, 1))], -20, ['drawer'], -3, 64)
def earth_fall(): put('earth_fall', [bit('debris', t, .95, 110, 9000, a=.06, b=.45) for t in (.8, 2.35, 5.95)], -22, ['debris'], -3, 72)
def stone_roll(): put('stone_roll', [bit('rock', t, .8, 170, 9000, 1.5, 1, a=.01, b=.4, clean=1) for t in (13.6, 24.1, 35.0)], -22, ['rock'], -3, 72)


# name: how loud, full loudness within so many metres, how important, bus if not sfx, spread of the pitch
PLAY = {
    'phone_ring': (.8, 7, 9, 0), 'phone_lift': (.7, 3, 6), 'phone_down': (.8, 3, 6), 'phone_crank': (.7, 4, 6, 0), 'line_hum': (.35, 3, 6, 0), 'line_dead': (.7, 3, 8, 0),
    'radio_small': (.5, 3, 6, 0), 'radio_small_off': (.6, 3, 5),
    'door_wood_open': (.7, 4, 5), 'door_wood_shut': (.8, 5, 6), 'door_wood_lock': (.7, 3, 6), 'door_wood_blows': (.9, 6, 7, .06),
    'trucks_far': (.6, 60, 6, 0), 'truck_pass': (1, 14, 8, .02), 'truck_stop': (.9, 12, 6, .02),
    'beam_fall': (1, 12, 8), 'beam_lift': (.8, 5, 6), 'cloth_gun': (.7, 3, 5), 'ears_ring': (.6, 3, 9, 0),
    'bottle_roll': (.5, 5, 6), 'chair_creak': (.5, 5, 6), 'cough': (.5, 6, 6), 'paper_take': (.65, 3, 4), 'paper_tear': (.7, 3, 5),
    'rope_creak': (.65, 3, 4), 'rope_taut': (.8, 4, 6), 'bell_small': (.7, 5, 6, .02), 'wire_cut': (.8, 4, 8, .03), 'cord_snap': (.75, 4, 6), 'plug_in': (.65, 3, 5), 'gas_down': (.7, 4, 5),
    'wolf_eat': (.6, 3, 4), 'box_lid': (.7, 4, 5), 'earth_fall': (.7, 5, 5), 'stone_roll': (.7, 5, 5),
}


OWN = {'line_hum': 'Hum and hiss of a telephone line, computed', 'line_dead': 'Hiss of a dead telephone line, computed', 'ears_ring': 'Ringing ears, computed', 'radio_small': 'Our own dambura (tools/audio/dambura.py) out of a small loudspeaker'}
def write():
    man = json.load(open(f'{dsp.WORK}/index_parts.json')); rows = []
    for k, (vol, ref, prio, *jit) in PLAY.items():
        if not os.path.exists(f'{dsp.OUT}/{k}.m4a'): print('NOT MADE:', k); continue
        m = {'url': f"'sets/{k}.m4a'", **{a: b for a, b in man[k].items()}, 'vol': vol, 'ref': ref, 'prio': prio, **({'jit': jit[0]} if jit else {})}; rows.append(f'  {k}: {{ ' + ', '.join(f'{a}: {b}' for a, b in m.items()) + ' },\n')
    open(f'{ROOT}/src/audio/sets.ts', 'w').write("import type { OwnSound } from './mixer';\n\n/** Real sounds for the things in the missions. Written by tools/audio/sets.py: change the numbers there. `url` is counted from assets/audio/. */\nexport const SETS: Record<string, OwnSound> = {\n" + ''.join(rows) + '};\n')
    how = 'cut out, filtered, pitched, faded, put on top of each other, loudness matched'; cp = f'{ROOT}/docs/credits/part1_sets.json'; old = json.load(open(cp)) if os.path.exists(cp) else []; new = {f'audio/sets/{q}.m4a' for q in real.USED}
    rec = [r for r in old if r['what'] not in new] + [dict(what=f'audio/sets/{q}.m4a', **{a: own.ALLSRC[k][a] for a in ('title', 'author', 'link', 'licence')}, changes=how) for q, ks in real.USED.items() for k in ks] + [dict(what=f'audio/sets/{q}.m4a', title=OWN[q], author='Bamyan', link='tools/audio/sets.py', licence='own work', changes='') for q in real.USED if q in OWN]
    json.dump(sorted(rec, key=lambda r: (r['what'], r['title'])), open(cp, 'w'), indent=1, ensure_ascii=False)


for q in WANTED or PLAY: globals()[q]()
write()
