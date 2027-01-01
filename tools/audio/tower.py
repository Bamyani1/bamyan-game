"""The Glass Tower's own sounds, cut from CC0 recordings of The Designer's Choice (Nicholas A. Judy): a small drone in flight, a squeaky hand winch, a sliding door and a door motor for the goods lift, a telephone that buzzes, taps on glass. python3 tools/audio/tower.py"""
import json, os, subprocess, tempfile, urllib.parse
import numpy as np
import dsp
from dsp import SR, FF, ROOT, n, fade, filt, level

FOLDER = '18_tower'
dsp.OUT = f'{ROOT}/public/assets/sangar/{FOLDER}'; dsp.WORK = f'{tempfile.gettempdir()}/bamyan_tower'; os.makedirs(dsp.WORK, exist_ok=True); os.makedirs(dsp.OUT, exist_ok=True)
LIB = 'Designers-Choice-Collection-'
SRC = {'drone': ('Aircraft', "AIRCRAFT/RADIO CONTROLLED/AERORadio-Samsung Galaxy Smartphone, CU_Drone, Flying_The Designer's Choice_GNRL1.wav"),
       'winch': ('Mechanical', 'MECHANICAL/RATCHET/MECHRtch-Blue Snowball Microphone_Winch, Wind Up, Squeaky, Mechanical_Nicholas Judy_TDC.wav'),
       'autodoor': ('Doors', 'DOORS/ELECTRIC/DOORElec-Samsung Galaxy Smartphone, CU_Automatic Door, Slide Open, Closed_Nicholas Judy_TDC.wav'),
       'garage': ('Doors', 'DOORS/ELECTRIC/DOORElec-Samsung Galaxy Smartphone_Garage, Door, Mechanical, Open_Nicholas Judy_TDC.wav'),
       'buzz': ('Communications', 'COMMUNICATIONS/CELLPHONE/COMCell-Blue Snowball Microphone_Samsung Galaxy Smartphone, Vibration_Nicholas Judy_TDC.wav'),
       'taps': ('Glass', "GLASS/IMPACT/GLASImpt-Samsung Galaxy Smartphone, MCU_Taps_The Designer's Choice_GNRL3.wav")}


def src(k):
    lib, name = SRC[k]; f = f'{dsp.WORK}/{k}.wav'
    if not os.path.exists(f): subprocess.run(['curl', '-sfL', '-m', '110', '-o', f, f'https://archive.org/download/{LIB}{lib}/{urllib.parse.quote(name)}'], check=True)
    return np.frombuffer(subprocess.run([FF, '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').astype(float)


def seam(x, a, b, over=.6):
    """A piece that goes round without a step: its end runs over into its beginning."""
    y = x[n(a):n(b)].copy(); k = n(over); r = np.sin(np.linspace(0, np.pi / 2, k)); y[:k] = y[:k] * r + x[n(b):n(b) + k] * np.cos(np.linspace(0, np.pi / 2, k)); return y


def hits(x, slot, count, lvl, lead=.004, gap=.18):
    """The loudest single knocks of a recording, each at the head of its slot and equally loud."""
    e = np.abs(x); w = n(.01); env = np.convolve(e, np.ones(w) / w, 'same'); o = []; at = []
    for i in np.argsort(env)[::-1]:
        if len(at) == count: break
        if all(abs(i - j) > n(gap) for j in at): at.append(i)
    for i in sorted(at):
        a = max(0, i - n(.012)); y = level(fade(x[a:a + n(slot)], lead, slot * .55), lvl); o.append(np.concatenate([y, np.zeros(max(0, n(slot) - len(y)))])[:n(slot)])
    return np.concatenate(o)


drone, winch, autodoor, garage, buzz, taps = (src(k) for k in SRC)
# the drone as it is, without the rumble of the hand that held the telephone
dsp.save('quad_hum', level(seam(filt(drone, 'high', 120, 2), 4.0, 13.5), -22), loop=True)
# the winch was recorded very quietly: above its hiss only what the crank and the squeak give
dsp.save('cradle_winch', level(seam(filt(filt(winch, 'high', 140, 2), 'low', 7500, 2), 12.0, 20.0, .5), -24), loop=True)
# the goods lift from inside: its door slides shut, then the motor for a while, dull
door = fade(filt(autodoor, 'high', 90, 2)[n(0):n(2.3)], .01, .3); motor = fade(filt(filt(garage, 'high', 60, 2), 'low', 1800, 2)[n(1):n(4.2)], .5, .9); ride = np.zeros(n(4.6)); ride[:len(door)] += level(door, -21); ride[n(1.3):n(1.3) + len(motor)] += level(motor, -23)
dsp.save('lift_ride', level(ride, -21))
# a telephone on a table or in a pocket: two short buzzes, as when a message comes
b = filt(buzz, 'high', 110, 2); one = fade(b[n(.15):n(.53)], .008, .05); two = np.zeros(n(1.1)); two[:len(one)] += one; two[n(.52):n(.52) + len(one)] += one
dsp.save('phone_buzz', level(two, -24))
# soles on a sheet of glass: the taps without their ring
dsp.save('step_glass', hits(filt(filt(taps, 'high', 90, 2), 'low', 1300, 2), .32, 6, -24), slot=.32, takes=6)

NAMES = ('quad_hum', 'cradle_winch', 'lift_ride', 'phone_buzz', 'step_glass'); USED = (('quad_hum', 'drone'), ('cradle_winch', 'winch'), ('lift_ride', 'autodoor'), ('lift_ride', 'garage'), ('phone_buzz', 'buzz'), ('step_glass', 'taps'))
json.dump({k: dsp.INDEX[k] for k in NAMES}, open(f'{ROOT}/src/game/sangar/missions/{FOLDER}/sounds.json', 'w'), indent=1)
json.dump([{'what': f'sangar/{FOLDER}/{w}.m4a', 'title': f"The Designer's Choice UCS Collection, {SRC[k][0]}: {os.path.basename(SRC[k][1])[:-4]}", 'author': "Nicholas A. Judy, The Designer's Choice", 'link': f'https://archive.org/details/{LIB}{SRC[k][0]}', 'licence': 'CC0 1.0'} for w, k in USED], open(f'{ROOT}/docs/credits/sangar_tower.json', 'w'), indent=1)
