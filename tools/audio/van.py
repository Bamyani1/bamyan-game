"""The listening van and the telephone: seven sounds cut from CC0 film recordings. python3 tools/audio/van.py"""
import json, os, subprocess, tempfile, urllib.parse
import numpy as np
import dsp
from dsp import SR, FF, ROOT, n, fade, filt, level, reson

dsp.OUT = f'{ROOT}/public/assets/sangar/van'; dsp.WORK = f'{tempfile.gettempdir()}/bamyan_van'; os.makedirs(dsp.WORK, exist_ok=True)
SSE, RED = 'SSE_Library_COMMUNICATIONS', 'Red_Library_Communications'
SRC = {'noises': (SSE, 'STATIC/COMStatic_Shortwave radio with electrical noises &_CS_USC.wav'), 'tone': (SSE, 'RADIO/COMRadio_Weird electronic wind or radio interference_CS_USC.wav'),
       'crank': (SSE, 'TELEPHONE/COMTelph_Cranking an old style telephone; crank &_CS_USC.wav'), 'hang': (RED, 'R20-22-1930s Telephone Hang Up.wav'), 'rings': (RED, 'R20-23-Dial Telephone and listen to rings.wav')}


def src(k):
    lib, name = SRC[k]; f = f'{dsp.WORK}/{k}.wav'
    if not os.path.exists(f): subprocess.run(['curl', '-sfL', '-m', '90', '-o', f, f'https://archive.org/download/{lib}/{urllib.parse.quote(name)}'], check=True)
    return np.frombuffer(subprocess.run([FF, '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').astype(float)


def seam(x, sec):
    """A loop whose end runs into its beginning with an equal-power crossing."""
    k = n(sec); a = np.linspace(0, np.pi / 2, k); y = x[:-k].copy(); y[:k] = y[:k] * np.sin(a) + x[-k:] * np.cos(a); return y


def horn(x):
    """Out of the small tin loudspeaker on the roof."""
    y = filt(filt(x, 'high', 380, 2), 'low', 3600, 2); return y + .5 * reson(y, 1150, .012) + .35 * reson(y, 2300, .008)


noises, tone = src('noises'), src('tone'); spec = np.abs(np.fft.rfft(tone * np.hanning(len(tone)))); f0 = np.argmax(spec) * SR / len(tone); print('the tone is at', round(f0), 'Hz')
dsp.save('van_hiss', level(seam(horn(noises[n(.4):n(11.4)]), .8), -24), loop=True, kbps=64)
dsp.save('van_tone', level(seam(horn(tone[n(4):n(13)]), .6), -20), loop=True, kbps=64)
pip = horn(tone); slot = .2; dsp.save('van_pip', level(np.concatenate([np.concatenate([fade(pip[n(a):n(a) + n(.075)], .004, .03), np.zeros(n(slot) - n(.075))]) for a in (5, 9.4, 14.2, 21)]), -20), slot=slot, takes=4)
wire = filt(filt(noises[n(1):n(10)], 'high', 300, 3), 'low', 2600, 4); dsp.save('line_noise', level(seam(wire, 1), -24), loop=True, kbps=48)
crank, hang = src('crank'), src('hang'); dsp.save('tel_crank', level(fade(crank[n(.15):n(3.1)], .01, .9), -20)); k = np.argmax(np.abs(hang)); dsp.save('tel_hang', level(fade(hang[max(0, k - n(.05)):k + n(.55)], .004, .2), -19))
dsp.save('tel_far', level(fade(filt(src('rings')[n(20.25):n(21.6)], 'high', 250, 2), .03, .1), -23))
json.dump([{'what': f'sangar/van/{w}.m4a', 'title': f'{lib.replace("_", " ")}: {os.path.basename(name)[:-4]}', 'author': 'USC School of Cinematic Arts, Sunset Editorial collection', 'link': f'https://archive.org/details/{lib}', 'licence': 'CC0 1.0', 'changes': 'cut, filtered, looped, loudness matched'}
           for w, k in (('van_hiss', 'noises'), ('van_tone', 'tone'), ('van_pip', 'tone'), ('line_noise', 'noises'), ('tel_crank', 'crank'), ('tel_hang', 'hang'), ('tel_far', 'rings')) for lib, name in [SRC[k]]], open(f'{ROOT}/docs/credits/sangar_van.json', 'w'), indent=1)
