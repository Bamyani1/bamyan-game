"""Hooves on every ground, breath and the call for the riding horse, cut from the horse tapes of the USC library (CC0). Usage: python -I horses.py <download dir>"""
import sys, os, json, urllib.request, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
D = sys.argv[1]; os.makedirs(D, exist_ok=True); A, B = 'Red_Library_Animals_Horses_1', 'Red_Library_Animals_Horses_2'
SRC = dict(dirt=(A, 'R13-09-Horse on Ground.flac'), grass=(B, 'R14-02-Slow Trot on Grass.flac'), gravel=(A, 'R13-21-Horse on Gravel.flac'), hard=(A, 'R13-17-Horse on Stone.flac'), water=(B, 'R13-58-Horses Fording Stream.flac'), wood=(A, 'R13-28-Horse on Rickety Wooden Bridge.flac'), breath=(A, 'R13-05-Horse Breathing.flac')); INFO = {}
for k, (item, name) in SRC.items():
    p = f'{D}/{k}.flac'; os.path.exists(p) or open(p, 'wb').write(urllib.request.urlopen(f'https://archive.org/download/{item}/{urllib.parse.quote(name)}', timeout=90).read()); INFO[k] = dict(file=p, title=name[:-5], author='USC School of Cinematic Arts / Sunset Editorial collection', licence='CC0 1.0', licenceUrl='https://creativecommons.org/publicdomain/zero/1.0/', page='https://archive.org/details/' + item)
json.dump(INFO, open(D + '/info.json', 'w')); sys.argv = [sys.argv[0], D, 'none']
import life
from life import cut, mix, unit, thump, pack, np, n, filt, fade, R, ROOT
from dsp import SR
HIT = dict(dirt=(6.82, 7.59, 8.64, 10.13, 10.9, 11.44), grass=(4.42, 4.77, 5.10, 5.45, 6.16), gravel=(4.26, 5.82, 6.42, 6.94, 7.53, 7.89), hard=(2.89, 3.29, 3.67, 4.86, 5.27), water=(.91, 4.49, 4.85, 6.97), wood=(2.18, 2.78, 3.06, 3.61, 4.82))
# band, how much of the weight of the horse is under the click, length, loudness
SET = dict(dirt=(70, 5200, .5, .24, -25), grass=(60, 4200, .55, .24, -27), gravel=(90, 9000, .35, .3, -26), hard=(110, 9500, .22, .26, -25), water=(90, 9000, .3, .36, -25), wood=(70, 7000, .5, .3, -25))
for k, hits in HIT.items(): lo, hi, w, sec, loud = SET[k]; pack('hoof_' + k, [mix(sec + .06, (unit(cut(k, a - .014, a + sec, lo, hi, den=1.4, b_=.09)), 0, 1), (thump(82 + 6 * i, .028), .008, w)) for i, a in enumerate(hits)], loud)
pack('horse_breath', [cut('breath', a, b, 140, 8000, den=1.2, a_=.08, b_=.25) for a, b in ((.5, 2.2), (4.05, 5.75), (7.6, 9.3))], -28)
def call(up, seed):  # no free recording of a man who whistles for his horse was found: a clean tone that jumps up and falls, with air in it
    sec = .95; t = np.arange(n(sec)) / SR; f = np.interp(t, [0, .07, .16, .34, .40, .62, .95], [1500, 1750, 1720, 1700, 2550 * up, 2480 * up, 1650]); f *= 1 + .006 * np.sin(2 * np.pi * 6.2 * t); a = np.interp(t, [0, .03, .30, .345, .40, .70, .95], [0, .8, .75, .25, 1, .8, 0]); x = np.sin(2 * np.pi * np.cumsum(f) / SR); g = R(seed).standard_normal(len(t)); air = filt(filt(g, 'high', 1400, 2), 'low', 4200, 2); x = (x + .06 * np.sin(4 * np.pi * np.cumsum(f) / SR) + .10 * air / np.abs(air).max()) * a; y = np.concatenate([x, np.zeros(n(.5))])
    for d, q in ((.043, .12), (.071, .09), (.113, .07), (.19, .05), (.31, .03)): y[n(d):n(d) + len(x)] += x * q
    return fade(y, .002, .2)
pack('horse_call', [call(1, 3), call(1.04, 5)], -22)
p = ROOT + '/docs/credits/audio.json'; c = json.load(open(p)); names = {f'audio/hoof_{k}.m4a': k for k in HIT}; names['audio/horse_breath.m4a'] = 'breath'; keys = ('title', 'author', 'licence', 'licenceUrl')
c['recorded'] = [r for r in c['recorded'] if r['file'] not in names] + [dict(file=f, **{q: INFO[k][q] for q in keys}, source=INFO[k]['page'], changes='cut into single beats, filtered, denoised, a low thump under it, loudness matched') for f, k in names.items()]; open(p, 'w').write(json.dumps(c, indent=1, ensure_ascii=False) + '\n')
parts = json.load(open(ROOT + '/tools/audio/build/index_parts.json')); mp = ROOT + '/public/assets/audio/manifest.json'; man = json.load(open(mp)); man.update({k: v for k, v in parts.items() if k.startswith('hoof_') or k in ('horse_breath', 'horse_call')}); json.dump(dict(sorted(man.items())), open(mp, 'w'), separators=(',', ':'))
