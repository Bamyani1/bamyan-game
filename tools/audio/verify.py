"""Decodes every delivered file and measures it. Writes manifest.json. Usage: python verify.py [spectrogram dir]"""
import sys, re, subprocess, json, os
import numpy as np
from scipy.signal import spectrogram, stft, medfilt
from dsp import *


def decode(p, ch): return np.frombuffer(subprocess.run([FF, '-v', 'error', '-i', p, '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').reshape(-1, ch).astype(float)


def ebur(p):
    e = subprocess.run([FF, '-hide_banner', '-nostats', '-i', p, '-af', 'apad=pad_dur=0.5,ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr; s = e[e.rfind('Summary:'):]
    g = lambda k: float((re.search(k + r':\s+(-?[\d.]+|-inf)', s) or [0, 'nan'])[1]); return g('I'), g('Peak')


def seam(x, a, L):
    """Jump at the loop point compared with the ordinary sample-to-sample steps, and level change across it."""
    m = x.mean(1); i, j = n(a), n(a + L); st = np.abs(np.diff(m[i:j])); jump = abs(m[i] - m[j - 1]); w = n(.05); cyc = np.concatenate([m[j - w:j], m[i:i + w]]); d2 = np.abs(np.diff(cyc, 2)); return jump / (np.percentile(st, 99.9) + 1e-9), d2[w - 3:w + 2].max() / (np.percentile(np.abs(np.diff(m[i:j], 2)), 99.9) + 1e-9)


parts = json.load(open(WORK + '/index_parts.json')); man = {}; bad = []; tot = 0; rows = []
for f in sorted(os.listdir(OUT)):
    if not f.endswith('.m4a'): continue
    k = f[:-4]; p = f'{OUT}/{f}'; m = parts.get(k)
    if m is None: bad.append(k + ': no index entry'); continue
    x = decode(p, 2); I, pk = ebur(p); mono = x.mean(1); size = os.path.getsize(p); tot += size; F, P = np.fft.rfftfreq(len(mono), 1 / SR), np.abs(np.fft.rfft(mono)) ** 2; cen = (F * P).sum() / P.sum(); bands = [P[(F >= a) & (F < b)].sum() / P.sum() * 100 for a, b in ((0, 150), (150, 600), (600, 2500), (2500, 20000))]; note = ''
    if not np.isfinite(x).all(): bad.append(k + ': NaN')
    if pk > -.1: bad.append(f'{k}: true peak {pk}')
    if np.abs(mono).max() < .005: bad.append(k + ': silent')
    if abs(mono.mean()) > .003: bad.append(k + ': DC')
    if 'loop' in m:
        a, L = m['loop']; j, c = seam(x, a, L); note = f'seam step {j:4.2f} curve {c:4.2f}'; w = n(.4); r = np.sqrt((mono[n(a):n(a + L)][:len(mono) // w * w - w].reshape(-1)[: (n(L) // w) * w].reshape(-1, w) ** 2).mean(1)) if L > .8 else np.ones(1)
        if j > 1.5 or c > 2: bad.append(f'{k}: seam {j:.2f} {c:.2f}')
        if r.min() < 1e-4: bad.append(k + ': gap inside loop')
    if 'takes' in m:
        for i in range(m['takes']):
            s = np.abs(mono[n(i * m['slot']):n((i + 1) * m['slot'])]).max()
            if s < .01: bad.append(f'{k}: take {i} silent')
    man[k] = m; rows.append((k, len(x) / SR, I, pk, cen, bands, size, note)); print(f'{k:20s} {len(x) / SR:6.2f}s {I:6.1f} LUFS {pk:6.1f} dBTP centroid {cen:5.0f} Hz bands {" ".join(f"{b:3.0f}" for b in bands)} {size / 1024:5.0f} kB {note}')
json.dump(man, open(OUT + '/manifest.json', 'w'), separators=(',', ':')); print('TOTAL', round(tot / 1e6, 2), 'MB,', len(man), 'files'); print('PROBLEMS', bad or 'none')

# Pitch and tempo of the music against the score
sc = json.load(open(WORK + '/score.json'))
for k, s in sc.items():
    if not os.path.exists(f'{OUT}/music_{k}.m4a'): continue
    x = decode(f'{OUT}/music_{k}.m4a', 2).mean(1); off = PAD if 'loop' in parts['music_' + k] else 0; N = 8192; hop = 512; F, T, Z = stft(x, SR, nperseg=N, noverlap=N - hop, boundary=None); M = np.abs(Z); ok = tot_ = 0; cents = []
    def near(m):  # strength and peak offset of the first partials of a note
        out = 0
        for h in (1, 2, 3): i = int(round(hz(m) * h * N / SR)); out += np.log(M[i - 1:i + 2, a:b].max() + 1e-6)
        return out
    for t, m, d in s['notes']:
        if d < .16: continue
        a = np.searchsorted(T, t + off + .03 + N / SR / 2 * .3); b = max(a + 1, np.searchsorted(T, t + off + d)); c = {q: near(q) for q in range(48, 64)}; best = max(c, key=c.get); tot_ += 1; ok += c[m] >= sorted(c.values())[-3]
        i = int(round(hz(m) * 2 * N / SR)); seg = M[i - 3:i + 4, a:b].mean(1); q = int(seg.argmax())
        if 0 < q < 6: y0, y1, y2 = np.log(seg[q - 1:q + 2] + 1e-9); pk_ = i - 3 + q + .5 * (y0 - y2) / (y0 - 2 * y1 + y2); cents.append(1200 * np.log2(pk_ * SR / N / (hz(m) * 2)))
    F2, T2, S2 = stft(x, SR, nperseg=1024, noverlap=768, boundary=None); fl = np.maximum(0, np.diff(np.log1p(300 * np.abs(S2)), axis=1)).sum(0); fr = SR / 256; g = np.array(s['grid']); tempo = ''
    if off:
        fl -= fl.mean(); ac = np.correlate(fl, fl, 'full')[len(fl) - 1:]; e0 = s['bar'] * fr; r = np.arange(int(e0 * .93), int(e0 * 1.07)); tempo = f'bar by autocorrelation {r[ac[r].argmax()] / fr:.3f}s, score {s["bar"]:.3f}s; '
    e = np.array([fl[max(0, int((q + off) * fr) - 8):int((q + off) * fr) + 9].max() > np.percentile(fl, 75) for q in g[:-1]]); print(f'music {k:8s} {tempo}bar lines with an onset {e.mean() * 100:.0f}% | notes found {ok}/{tot_} | median tuning error {np.median(cents):+.1f} cents, spread {np.percentile(np.abs(cents), 80):.1f}')

if len(sys.argv) > 1:
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
    def sheet(name, ks, fmax, nf, secs=None):
        fig, ax = plt.subplots(len(ks), 1, figsize=(18, 2.4 * len(ks)), squeeze=False)
        for a, k in zip(ax[:, 0], ks):
            x = decode(f'{OUT}/{k}.m4a', 1)[:, 0]; x = x[: n(secs)] if secs else x; F, T, S = spectrogram(x, SR, nperseg=nf, noverlap=nf * 3 // 4); d = 10 * np.log10(S[F < fmax] + 1e-13); st = max(1, d.shape[1] // 1500); d = d[:, ::st]; v = np.percentile(d, 99.8); a.pcolormesh(T[::st][:d.shape[1]], F[F < fmax], d, vmin=v - 65, vmax=v, cmap='magma'); a.set_title(k, fontsize=8, pad=2); a.tick_params(labelsize=7)
        plt.tight_layout(); plt.savefig(f'{sys.argv[1]}/{name}.png', dpi=62); plt.close()
    have = lambda ks: [k for k in ks if k in man]
    sheet('music', have(['music_' + q for q in ('title', 'explore', 'tense', 'chase', 'finale')]), 2500, 4096); sheet('music_zoom', have(['music_explore', 'music_chase']), 3000, 2048, 9); sheet('engines', have([f'eng_{e}_{i}on' for e in ('petrol', 'diesel', 'single', 'twostroke') for i in (0, 2)]), 5000, 1024); sheet('nature', have(['wind', 'wind_high', 'leaves', 'river', 'crickets', 'bazaar', 'birds', 'radio']), 9000, 1024); sheet('life', have(['rooster', 'dog', 'sheep', 'donkey', 'hammer', 'bird_lark', 'bird_sparrow', 'bird_magpie']), 8000, 1024)
