"""Finished recordings of spoken lines -> files of the game. python3 tools/audio/voices.py <folder> [s01]
Takes every sound file whose name begins with a line number (16c.wav, line-16c-soldier.wav; or scene and line: 8.3.wav, 3.x-soldier.wav, 4.y.wav), cuts the silence at both ends, brings all to the same loudness and writes public/assets/audio/voice/<mission>/<number>.m4a and list.json. Lines that are not in the folder stay as they are, so one new recording replaces one line. How loud a line is played (whisper, shout, telephone) stands in the mission's voices.ts."""
import glob, json, os, re, subprocess, sys
import numpy as np
SR, LOUD, PEAK = 24000, -19.0, 0.9
src, to = sys.argv[1], f'public/assets/audio/voice/{sys.argv[2] if len(sys.argv) > 2 else "s01"}'
os.makedirs(to, exist_ok=True)
db = lambda v: 20 * np.log10(v + 1e-9)
def frames(x, s=0.02): k = int(SR * s); return np.sqrt(np.mean(x[:len(x) // k * k].reshape(-1, k) ** 2, axis=1) + 1e-12)
def ear(x):
    """As the ear weighs it (ITU-R BS.1770): little of the deep, more of the bright, so that a thin voice and a deep one come out equally loud."""
    n = 1 << int(np.ceil(np.log2(len(x) + SR))); w = np.exp(-2j * np.pi * np.fft.rfftfreq(n))
    def cut(f, q, kind, g=0.0):
        a, c = 2 * np.pi * f / SR, np.cos(2 * np.pi * f / SR); al = np.sin(a) / (2 * q); A = 10 ** (g / 40); r = 2 * np.sqrt(A) * al
        if kind == 'high': b, d = ((1 + c) / 2, -(1 + c), (1 + c) / 2), (1 + al, -2 * c, 1 - al)
        else: b, d = (A * (A + 1 + (A - 1) * c + r), -2 * A * (A - 1 + (A + 1) * c), A * (A + 1 + (A - 1) * c - r)), (A + 1 - (A - 1) * c + r, 2 * (A - 1 - (A + 1) * c), A + 1 - (A - 1) * c - r)
        return (b[0] + b[1] * w + b[2] * w * w) / (d[0] + d[1] * w + d[2] * w * w)
    return np.fft.irfft(np.fft.rfft(x, n) * cut(38, 0.5, 'high') * cut(1682, 0.71, 'shelf', 4), n)[:len(x)]
def loud(x):
    """Only while somebody speaks: pauses don't count."""
    r = frames(ear(x), 0.05) ** 2; r = r[r > r.max() * 0.003]; return 10 * np.log10(np.mean(r[r > r.mean() * 0.1]) + 1e-12)
for f in sorted(glob.glob(src + '/*')):
    q = re.match(r'(?:line-)?(?:m\d-)?(\d+(?:\.(?:\d+|[xy])(?![\da-z])|[a-z])?)(?:[-_. ]|$)', os.path.basename(f), re.I)
    if not q or not re.search(r'\.(wav|mp3|m4a|flac|ogg)$', f): continue
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-af', 'highpass=f=70', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, '<f4').astype(float); r = frames(x); on = np.flatnonzero(r > r.max() * 0.02)
    k = SR // 50; a, z = max(0, on[0] * k - SR // 25), min(len(x), (on[-1] + 1) * k + SR // 7); x = x[a:z]
    n = min(len(x) // 2, SR // 100); x[:n] *= np.linspace(0, 1, n); x[-n:] *= np.linspace(1, 0, n)
    for _ in range(3): # rounding off the peaks takes a little away again
        x *= 10 ** ((LOUD - loud(x)) / 20); h = np.abs(x); over = h > PEAK * 0.7
        x[over] = np.sign(x[over]) * (PEAK * 0.7 + PEAK * 0.3 * np.tanh((h[over] - PEAK * 0.7) / (PEAK * 0.3)))
    name = q[1].lower()
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'aac', '-b:a', '64k', '-map_metadata', '-1', '-movflags', '+faststart', '-f', 'ipod', f'{to}/{name}.m4a'], input=x.astype('<f4').tobytes(), check=True)
    print(f'{name:5s} {len(x) / SR:5.2f} s  loudness {loud(x):5.1f}  peak {db(np.abs(x).max()):5.1f} dB')
json.dump(sorted((os.path.basename(f)[:-4] for f in glob.glob(to + '/*.m4a')), key=lambda s: ([int(n) for n in re.findall(r'\d+', s)], s)), open(to + '/list.json', 'w'))
