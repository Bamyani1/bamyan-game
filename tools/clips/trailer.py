#!/usr/bin/env python3
"""Cuts the trailer on the beat, wide and upright from the same square takes (tools/qa/trailer.mjs), with the game's own sounds and one piece of music.
python3 tools/clips/trailer.py <folder with the takes> <music file> <out> [--cut trailer2.json] [--only wide|tall] [--still 12.5,20]     trailer.json holds the first cut, trailer2.json the one with more of the valley; --still writes single pictures only.
The sound of a take is <reel>_<shot>.wav beside it, made with tools/qa/sound.mjs from its .json."""
import hashlib, json, os, subprocess, sys, tempfile
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '../..'))
av = sys.argv[1:]
def opt(k):
    if k not in av: return None
    i = av.index(k); v = av[i + 1]; del av[i:i + 2]; return v
ONLY, STILL, NAME, KIT = opt('--only'), opt('--still'), opt('--cut') or 'trailer.json', opt('--kit')  # --kit: the brand's folder; its logo and the cut's last words close the film instead of the title
TAKES, MUSIC, OUT = av
CUT = json.load(open(os.path.join(HERE, NAME)))
FPS, R, BEAT = 30, 48000, 60 / CUT['bpm']
SIZES = {'wide': (1920, 1080), 'tall': (1080, 1920)}
os.makedirs(OUT, exist_ok=True); TMP = tempfile.mkdtemp(); PARTS = os.path.join(OUT, 'parts'); os.makedirs(PARTS, exist_ok=True)
def run(*a): subprocess.run([str(x) for x in a], check=True)
def frames(b): return round(b * BEAT * FPS)
# [take_camera, in point s, length in beats, options]; every cut lies on a whole picture nearest to its beat
shots, at = [], 0.0
for take, start, beats, *o in CUT['shots']:
    a, b = frames(at), frames(at + beats); at += beats
    shots.append(dict(take=take, start=start, a=a, n=b - a, **(o[0] if o else {})))
TOTAL = shots[-1]['a'] + shots[-1]['n']
LOOK = "eq=contrast={c}:brightness={b}:saturation={s}:gamma={g},colorbalance=rs=-.03:gs=0:bs=.05:rm={w}:bm=-{w}:rh=.03:bh=-.025,vignette=angle=PI/{v}"
def of(q, size): return {**q, **q.get(size, {})}
def chain(q, size):
    """crop (x, y: where the middle lies, 0..1), a slow push (push), colours (lift: gamma), a white or black flash at the start"""
    W, H = SIZES[size]; z = q.get('zoom', 1); x, y = (q.get('x', 0.5), 0.5) if size == 'tall' else (0.5, q.get('y', 0.5))
    k = f"(iw*{W / 1920 / z})", f"(ih*{H / 1920 / z})"
    if q.get('up'): k = f"(iw/{z})", f"(ih/{z})"; x, y = q.get('x', 0.5), q.get('y', 0.5)  # an upright take of clips.mjs, for the upright film only
    f = f"crop=w='{k[0]}':h='{k[1]}':x='clip(iw*{x}-ow/2,0,iw-ow)':y='clip(ih*{y}-oh/2,0,ih-oh)',scale={W}:{H}:flags=lanczos,setsar=1"
    if q.get('take') == 'black': return f"scale={W}:{H},setsar=1"
    f += ',' + LOOK.format(c=q.get('c', 1.16), b=q.get('b', -0.015), s=q.get('s', 1.12), v=q.get('edge', 6.5), g=q.get('lift', 1.3), w=q.get('warm', 0.03))
    if q.get('flash'): f += f",fade=t=in:st=0:d={q['flash']}:color=white"
    if q.get('fadein'): f += f",fade=t=in:st=0:d={q['fadein']}"
    if q.get('fadeout'): f += f",fade=t=out:st={q['n'] / FPS - q['fadeout']}:d={q['fadeout']}"
    return f + ',noise=alls=5:allf=t'
def source(q, skip=0.0):
    if q['take'] == 'black': return ['-f', 'lavfi', '-i', f'color=black:s=1920x1920:r={FPS}']
    return ['-ss', q['start'] + skip * q.get('speed', 1), '-i', os.path.join(TAKES, q['take'] + '.mp4')]
def timed(q): return f"setpts=(PTS-STARTPTS)/{q.get('speed', 1)},fps={FPS},"
def card(size, p):
    """the brand's end card, sizes from its kit.txt: the logo is a picture, the last line white, the one before it the small amber line"""
    W, H = SIZES[size]; line, _, rest = CUT.get('last', '').rpartition(chr(10)); top = 400 if size == 'tall' else 170
    face = "@font-face{font-family:B;font-weight:600;src:url('file://%s/fonts/BarlowCondensed-SemiBold.ttf')}" % os.path.abspath(KIT)
    return f"""<style>{face}*{{margin:0}}body{{width:{W}px;height:{H}px;font-family:B;font-weight:600;color:#fff;text-align:center;position:relative;text-transform:uppercase}}
    u{{position:absolute;inset:0;background:linear-gradient(to bottom,rgba(6,9,15,.8),rgba(6,9,15,.64) 54%,rgba(6,9,15,.2) 68%,rgba(6,9,15,.6))}}
    img{{position:absolute;left:{W / 2 - 320}px;top:{top}px;width:640px;filter:drop-shadow(0 8px 36px rgba(0,0,0,.5))}} div,b{{position:absolute;left:0;right:0;line-height:1;text-shadow:0 4px 30px #000a}}
    b{{top:{top + 442}px;font-size:40px;color:#F5A83C;letter-spacing:.66em;margin-right:-.66em}} div{{top:{top + 560}px;font-size:54px;letter-spacing:.4em;margin-right:-.4em}}</style>
    <u></u><img src="file://{os.path.abspath(KIT)}/logo.png"><b>{line}</b><div>{rest}</div>"""
def title(size):
    W, H = SIZES[size]; p = os.path.join(TMP, size + '.png'); font = os.path.join(ROOT, 'public/assets/fonts/alegreya-sans-latin-%s-normal.woff2')
    css = ''.join("@font-face{font-family:A;font-weight:%s;src:url('data:font/woff2;base64,%s')}" % (w, __import__('base64').b64encode(open(font % w, 'rb').read()).decode()) for w in (400, 800))
    big = 250 if size == 'wide' else 210
    html = f"<style>{css}*{{margin:0}}body{{width:{W}px;height:{H}px;display:grid;place-content:center;text-align:center;color:#fff;font:800 {big}px/1 A;letter-spacing:.16em}}b{{margin-right:-.16em;text-shadow:0 4px 60px #000c,0 0 14px #0008}}</style><b>{CUT['title']}</b>"
    if KIT: html = card(size, p)
    json.dump([html, W, H, p], open(p + '.json', 'w'))
    run('node', '-e', "const{chromium}=require('playwright');(async()=>{const[h,w,H,o]=JSON.parse(require('fs').readFileSync(process.argv[1]));const b=await chromium.launch(),p=await b.newPage({viewport:{width:w,height:H}});require('fs').writeFileSync(o+'.html',h);await p.goto('file://'+o+'.html');await p.evaluate(()=>Promise.all([document.fonts.ready,...[...document.images].map(i=>i.decode())]));await p.screenshot({path:o,omitBackground:true});await b.close()})()", p + '.json')
    return p
def named(size, clean):
    if clean: return [], ''
    t0, n = CUT['name_at'], TOTAL / FPS
    return ['-loop', 1, '-framerate', FPS, '-t', n, '-i', title(size)], f"[1:v]format=rgba,fade=t=in:st={t0}:d={0.5 if KIT else 0.12}:alpha=1,fade=t=out:st={n - 1.2}:d=1:alpha=1[t];[0:v][t]overlay=0:0:enable='gte(t,{t0})',"
def wav(f, start=0, n=None):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(start), *(['-t', str(n)] if n else []), '-i', f, '-f', 'f32le', '-ac', '2', '-ar', str(R), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).copy()
def ramp(x, i, o):
    i, o = int(i * R), int(o * R)
    if i: x[:i] *= np.linspace(0, 1, i)[:len(x[:i]), None]
    if o: x[-o:] *= np.linspace(1, 0, o)[-len(x[-o:]):, None]
    return x
def sound():
    mix, own = np.zeros((int((TOTAL / FPS + 0.1) * R), 2), np.float32), np.zeros((int((TOTAL / FPS + 0.1) * R), 2), np.float32)
    def put(to, x, t, db=0):
        i = int(t * R); x = x[:max(0, len(to) - i)]; to[i:i + len(x)] += x * 10 ** (db / 20)
    for t, a, b, db, i, o in CUT['music']: put(mix, ramp(wav(MUSIC, a - i / 2, b - a + i / 2 + o / 2), i, o), max(0, t - i / 2), db)
    for q in shots:
        name, start = q.get('snd') or ('_'.join(q['take'].split('_')[:2]), q['start'])  # snd: the sound of another take, so that a fight is still heard over a landscape
        f = os.path.join(TAKES, name + '.wav')
        if q.get('db') is None or not os.path.exists(f): continue
        put(own, ramp(wav(f, start, q['n'] / FPS + 0.12), 0.02, 0.12), q['a'] / FPS, q['db'])
    for t, name, db, *o in CUT['hits']:
        x = wav(os.path.join(ROOT, 'public/assets/audio', name + '.m4a'), *(o[:2] or [0])); put(own, ramp(x, 0.005, min(0.3, len(x) / R / 3)), t, db)
    for t, db, n in CUT['booms']:
        s = np.arange(int(n * R)) / R; f = 34 + 46 * np.exp(-s * 7)
        put(own, (np.tanh(2.2 * np.sin(2 * np.pi * np.cumsum(f) / R) * np.exp(-s * 3.2 / n)) * np.minimum(1, s * 400))[:, None].repeat(2, 1).astype(np.float32), t, db)
    # the music steps back a little under the loud moments
    e = np.abs(own).max(1); k = int(0.05 * R); e = np.convolve(e, np.ones(k) / k, 'same'); mix *= (1 - 0.35 * np.clip(e * 3, 0, 1))[:, None]
    f = os.path.join(TMP, 'mix.f32'); (mix + own).tofile(f); o = os.path.join(OUT, 'sound.wav')
    raw = ['ffmpeg', '-y', '-hide_banner', '-f', 'f32le', '-ar', str(R), '-ac', '2', '-i', f]
    # one gain for all of it, so that quiet stays quiet
    said = subprocess.run([*raw, '-af', 'ebur128=framelog=quiet', '-f', 'null', '-'], capture_output=True, text=True).stderr
    gain = CUT['loud'] - float(said.split('I:')[-1].split('LUFS')[0])
    run(*raw, '-v', 'error', '-af', f'volume={gain}dB,alimiter=limit=0.86:attack=2:release=80:level=0:latency=1', '-c:a', 'pcm_s16le', o)
    return o
sizes = [ONLY] if ONLY else list(SIZES)
if STILL:
    for size in sizes:
        for t in map(float, STILL.split(',')):
            q = of(next(s for s in reversed(shots) if s['a'] <= t * FPS + 0.01), size)
            run('ffmpeg', '-y', '-v', 'error', *source(q, t - q['a'] / FPS), '-frames:v', 1, '-vf', chain({**q, 'fadein': 0, 'flash': 0, 'fadeout': 0}, size), os.path.join(OUT, f'{size}_{t:05.2f}.jpg'))
    sys.exit()
aud = sound()
for size in sizes:
    l = os.path.join(TMP, size + '.txt'); jobs = []
    with open(l, 'w') as f:
        for i, q in enumerate(of(s, size) for s in shots):
            cmd = ['ffmpeg', '-y', '-v', 'error', *map(str, source(q)), '-vf', timed(q) + chain(q, size), '-frames:v', str(q['n']), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '12', '-pix_fmt', 'yuv420p', '-an', '-threads', '2']
            # a shot that did not change is taken from the last time
            old = [os.path.getmtime(c) for c in cmd if os.path.isfile(c)]
            p = os.path.join(PARTS, hashlib.md5(repr((cmd, old)).encode()).hexdigest() + '.mp4'); f.write(f"file '{p}'\n")
            if not os.path.exists(p): jobs.append(([*cmd, p + '.half.mp4'], p))
    for i in range(0, len(jobs), 3):
        for go, p in [(subprocess.Popen(c), p) for c, p in jobs[i:i + 3]]:
            if go.wait(): sys.exit('a shot failed')
            os.rename(p + '.half.mp4', p)
    whole = os.path.join(TMP, size + '.mp4'); run('ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', 0, '-i', l, '-c', 'copy', whole)
    for clean in (False, True):
        ins, over = named(size, clean); n = len(ins) and 1
        run('ffmpeg', '-y', '-v', 'error', '-i', whole, *ins, '-i', aud, '-filter_complex', (over or '[0:v]') + 'format=yuv420p[v]', '-map', '[v]', '-map', f'{1 + n}:a', '-c:v', 'libx264', '-preset', 'medium', '-crf', 18, '-maxrate', '20M', '-bufsize', '30M', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-t', TOTAL / FPS, os.path.join(OUT, f"{CUT.get('name', 'trailer')}_{size}{'_clean' if clean else ''}.mp4"))
print(len(shots), 'shots', TOTAL / FPS, 's')
