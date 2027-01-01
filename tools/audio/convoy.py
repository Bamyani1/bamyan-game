"""The armoured truck's steel doors, its bags of money and the jam under the flyover, cut from CC0 film recordings. python3 tools/audio/convoy.py"""
import json, os, subprocess, tempfile, urllib.parse
import numpy as np
import dsp
from dsp import SR, FF, ROOT, n, fade, filt, level

dsp.OUT = f'{ROOT}/public/assets/sangar/convoy'; dsp.WORK = f'{tempfile.gettempdir()}/bamyan_convoy'; os.makedirs(dsp.WORK, exist_ok=True); os.makedirs(dsp.OUT, exist_ok=True)
DOORS, TAPE, PROPS, CARS = 'SSE_Library_DOORS', 'GOLD_TAPE_31_Doors', 'Red_Library_Foley_Props_1', 'SSE_Library_VEHICLES'
SRC = {'jail': (DOORS, 'PRISON/DOORPrisn_Jail door squeak; could be other large door_CS_USC.wav'), 'latch': (DOORS, 'METAL/DOORMetl_Elevator doors or large metal cabinet; latches_CS_USC.wav'),
       'clank': (TAPE, 'G31-18-Metal Door Clanking.wav'), 'canvas': (PROPS, 'R17-26-Canvas Bag.wav'), 'jam': (CARS, 'HORN/VEHHorn_Many car horns in traffic jam_CS_USC.wav')}


def src(k):
    lib, name = SRC[k]; f = f'{dsp.WORK}/{k}.wav'
    if not os.path.exists(f): subprocess.run(['curl', '-sfL', '-m', '110', '-o', f, f'https://archive.org/download/{lib}/{urllib.parse.quote(name)}'], check=True)
    return np.frombuffer(subprocess.run([FF, '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').astype(float)


def takes(x, cuts, slot, lvl, out=.12):
    """Several cuts of one recording in one file, each at the head of its slot and equally loud."""
    o = []
    for a, b in cuts: y = level(fade(x[n(a):n(b)], .006, out), lvl); o.append(np.concatenate([y, np.zeros(max(0, n(slot) - len(y)))])[:n(slot)])
    return np.concatenate(o)


def under(x):
    """From below a concrete deck: duller, with the answers of the deck and of the pillars."""
    y = filt(filt(x, 'high', 160, 2), 'low', 2900, 2); z = y.copy()
    for t, k in ((.019, .5), (.037, .42), (.061, .33), (.096, .26), (.143, .18), (.21, .12)): z[n(t):] += k * filt(y, 'low', 2200, 1)[:-n(t)]
    return z


jail, latch, clank, canvas, jam = (src(k) for k in ('jail', 'latch', 'clank', 'canvas', 'jam')); jail, latch, clank = filt(jail, 'high', 55, 2), filt(latch, 'high', 70, 2), filt(clank, 'high', 70, 2); canvas = filt(canvas, 'high', 110, 2)
dsp.save('truck_bolt', takes(clank, ((6.42, 6.95), (13.08, 13.95)), 1, -19, .2), slot=1, takes=2)
lift = fade(latch[n(4.5):n(5.05)], .004, .2); creak = fade(jail[n(8.95):n(11.05)], .02, .25); op = np.zeros(n(2.45)); op[:len(lift)] += level(lift, -20); op[n(.3):n(.3) + len(creak)] += level(creak, -20)[:len(op) - n(.3)]
dsp.save('truck_back_open', level(op, -20))
dsp.save('truck_back_shut', takes(jail, ((6.38, 7.5), (11.22, 12.3)), 1.2, -17, .4), slot=1.2, takes=2)
dsp.save('money_bag', takes(canvas, ((.08, .62), (13.0, 13.6), (14.28, 14.85), (38.95, 39.6)), .7, -21, .2), slot=.7, takes=4)
dsp.save('jam_below', takes(under(jam), ((1.95, 4.2), (4.2, 6.5), (7.3, 9.2), (9.2, 12.3), (12.55, 14.35), (14.5, 15.5), (15.65, 17.8)), 3.2, -22, .35), slot=3.2, takes=7)
USED = (('truck_bolt', 'clank'), ('truck_back_open', 'jail'), ('truck_back_open', 'latch'), ('truck_back_shut', 'jail'), ('money_bag', 'canvas'), ('jam_below', 'jam'))
json.dump([{'what': f'sangar/convoy/{w}.m4a', 'title': f'{SRC[k][0].replace("_", " ")}: {os.path.basename(SRC[k][1])[:-4]}', 'author': 'USC School of Cinematic Arts, Sunset Editorial collection', 'link': f'https://archive.org/details/{SRC[k][0]}', 'licence': 'CC0 1.0'} for w, k in USED], open(f'{ROOT}/docs/credits/sangar_convoy.json', 'w'), indent=1)
