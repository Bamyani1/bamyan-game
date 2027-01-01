#!/usr/bin/env python3
"""Joins the shots of tools/qa/clips.mjs into clips for social media, with English captions, the game's own sound and music.
python3 tools/clips/cut.py <folder with the shots> <out> [clip ...] [--title Salsal] [--kit <the brand's folder>] [--final: 1440x2560, finer file] [--music <piece>[,from second,dB] or none: another sound under the same film, saved as <clip>_<piece>]     two files each: <clip>.mp4 and <clip>_clean.mp4 (no words, for other languages)
The sound of a shot is <clip>_<shot>.wav beside it: node tools/qa/sound.mjs <dir> --log=<clip>_<shot>.json --from= --to="""
import json, os, subprocess, sys, tempfile
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
av = sys.argv[1:]
TITLE = av[av.index('--title') + 1] if '--title' in av else 'Salsal'
if '--title' in av: del av[av.index('--title'):av.index('--title') + 2]
KIT = os.path.abspath(av[av.index('--kit') + 1]) if '--kit' in av else None  # the brand's folder: kit.txt, fonts/, logo.png
if '--kit' in av: del av[av.index('--kit'):av.index('--kit') + 2]
MUSIC = av[av.index('--music') + 1].split(',') if '--music' in av else None
if MUSIC: del av[av.index('--music'):av.index('--music') + 2]
FINAL = '--final' in av  # the version that is posted: 1440x2560 from lossless shots, finer file
if FINAL: av.remove('--final')
SRC, OUT, want = av[0], av[1], av[2:]
PW, PH, FPS, FADE = 1080, 1920, 60, 0.25  # words are laid out on 1080x1920 and drawn larger for a larger film
W, H = (1440, 2560) if FINAL else (PW, PH)
LAST = 'A game in the making,\nset in the real Bamyan'
# clip: shots in order, captions (from, to, text, 'low' on the picture), music (file, starts at second, level in dB), own: level of each shot's own sound in dB
CLIPS = json.load(open(os.path.join(os.path.dirname(__file__), 'clips.json')))

def run(*a): subprocess.run([str(x) for x in a], check=True)
def secs(f): return float(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=duration', '-of', 'csv=p=0', f]).decode().strip().strip(','))
def branded(text, kind):
    """The brand's look, sizes from its kit.txt: the name is a picture, so that new letters need no change here."""
    face = lambda n, w: "@font-face{font-family:B;font-weight:%s;src:url('file://%s/fonts/BarlowCondensed-%s.ttf')}" % (w, KIT, n)
    css = face('SemiBold', 600) + face('Medium', 500) + f"*{{margin:0}}body{{width:{PW}px;height:{PH}px;font-family:B;color:#fff;text-align:center;position:relative;text-transform:uppercase}}"
    if kind != 'end':
        top = 960 if kind == 'low' else 330
        return f"<!doctype html><meta charset=utf-8><style>{css}div{{position:absolute;left:90px;right:90px;top:{top}px;font-weight:600;font-size:66px;line-height:1.2;letter-spacing:.3em;margin-right:-.3em;text-shadow:0 4px 30px #000a,0 0 10px #0008}}</style><div>{'<br>'.join(text.split(chr(10)))}</div>"
    mark = os.path.join(KIT, 'logo.png'); line, _, rest = text.rpartition(chr(10))  # the last line is white, the one before it the small amber line under the name
    return f"""<!doctype html><meta charset=utf-8><style>{css}
    u{{position:absolute;inset:0;background:linear-gradient(to bottom,rgba(6,9,15,.8),rgba(6,9,15,.64) 54%,rgba(6,9,15,.2) 68%,rgba(6,9,15,.6))}}
    img{{position:absolute;left:220px;top:400px;width:640px;filter:drop-shadow(0 8px 36px rgba(0,0,0,.5))}} div,b{{position:absolute;left:0;right:0;font-weight:600;text-shadow:0 4px 30px #000a}}
    b{{top:842px;font-size:40px;line-height:1;color:#F5A83C;letter-spacing:.66em;margin-right:-.66em}} div{{top:960px;font-size:54px;line-height:1;letter-spacing:.4em;margin-right:-.4em}}</style>
    <u></u><img src="file://{mark}"><b>{line}</b><div>{rest}</div>"""
def html(text, kind):
    if KIT: return branded(text, kind)
    top = {'end': 260, 'low': 960}.get(kind, 330)
    font = os.path.join(ROOT, 'public/assets/fonts/alegreya-sans-latin-%s-normal.woff2')
    css = ''.join("@font-face{font-family:A;font-weight:%s;src:url('file://%s')}" % (w, font % w) for w in (400, 700, 800))
    body = '<br>'.join(text.split('\n'))
    if kind == 'end': body = f'<b>{TITLE.upper()}</b><i>{body}</i>'
    return f"""<!doctype html><meta charset=utf-8><style>{css}*{{margin:0}}body{{width:{PW}px;height:{PH}px;font-family:A;color:#fff;text-align:center;position:relative}}
    div{{position:absolute;left:90px;right:90px;top:{top}px;font-weight:700;font-size:78px;line-height:1.12;text-wrap:balance;text-shadow:0 2px 5px #000a,0 0 12px #0008,0 0 40px #000b}}
    b{{display:block;font-weight:800;font-size:176px;letter-spacing:.09em;margin-right:-.09em;line-height:1}} i{{display:block;font-style:normal;font-size:54px;margin-top:22px}}</style><div>{body}</div>"""
def pictures(jobs):
    """[(html, png)]: drawn by the browser, see-through"""
    f = tempfile.mktemp('.json'); json.dump(jobs, open(f, 'w'))
    run('node', '-e', """const{chromium}=require('playwright');(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:%d,height:%d},deviceScaleFactor:%s});for(const[h,o]of JSON.parse(require('fs').readFileSync(process.argv[1]))){require('fs').writeFileSync(o+'.html',h);await p.goto('file://'+o+'.html');await p.evaluate(()=>Promise.all([document.fonts.ready,...[...document.images].map(i=>i.decode())]));await p.screenshot({path:o,omitBackground:true})}await b.close()})()""" % (PW, PH, W / PW), f)

os.makedirs(OUT, exist_ok=True)
tmp = tempfile.mkdtemp()
for name in want or CLIPS:
    c = CLIPS[name]; shots = [os.path.join(SRC, s if '_' in s else f'{name}_{s}') for s in c['shots']]  # 'city_dawn': a shot of another clip
    cuts = c.get('trim', {}); lens = []
    for s, f in zip(c['shots'], shots): a, b = cuts.get(s, [0, None]); lens.append((a, (b or secs(f + '.mp4')) - a))
    total = sum(n for _, n in lens)
    caps = c['captions'] + [[total - c.get('end', 2.6), total + 1, c.get('last', LAST), 'end']]
    pngs = [os.path.join(tmp, f'{name}{i}.png') for i in range(len(caps))]
    pictures([[html(q[2], q[3] if len(q) > 3 else ''), p] for q, p in zip(caps, pngs)])
    ins, v, a = [], [], []
    for i, (f, (at, n)) in enumerate(zip(shots, lens)):
        ins += ['-ss', at, '-t', n, '-i', f + '.mp4']; v.append(f'[{i}:v]fps={FPS},scale={W}:{H}:flags=lanczos,setsar=1[s{i}]')
    k = len(shots); t = 0
    for i, (f, (at, n)) in enumerate(zip(shots, lens)):
        ins += ['-ss', at, '-t', n + 0.12, '-i', f + '.wav'] if os.path.exists(f + '.wav') else ['-f', 'lavfi', '-t', n + 0.12, '-i', 'anullsrc=r=48000:cl=stereo']  # a shot without its own sound is silent
        a.append(f"[{k + i}:a]aresample=48000,aformat=channel_layouts=stereo,afade=t=in:d=0.06,afade=t=out:st={n}:d=0.12,adelay={int(t * 1000)}:all=1,volume={c['own'][i]}dB[a{i}]"); t += n
    beds = ([] if MUSIC and MUSIC[0] == 'none' else [[MUSIC[0], float((MUSIC + [0])[1]), float((MUSIC + [0, c['music'][2]])[2])]] if MUSIC else [c['music']]) + c.get('beds', []); save = name + ('_' + MUSIC[0] if MUSIC else ''); m = 2 * k + len(beds) - 1  # beds: more sound under the whole clip, as the music: wind
    for j, (mus, at, lev) in enumerate(beds):
        ins += ['-ss', at, '-t', total, '-i', os.path.join(ROOT, 'public/assets/audio', mus + '.m4a')]
        a.append(f'[{2 * k + j}:a]aresample=48000,aformat=channel_layouts=stereo,afade=t=in:d=0.3,volume={lev}dB[mu{j}]')
    a.append(''.join(f'[a{i}]' for i in range(k)) + ''.join(f'[mu{j}]' for j in range(len(beds))) + f'amix=inputs={k + len(beds)}:normalize=0:duration=longest,atrim=0:{total},afade=t=out:st={total - 0.9}:d=0.9,loudnorm=I=-15:TP=-1.5:LRA=11,aresample=48000[aud]')
    join = ''.join(f'[s{i}]' for i in range(k)) + f'concat=n={k}:v=1:a=0[base]'
    enc = ['-r', FPS, '-c:v', 'libx264', '-preset', 'slow' if FINAL else 'medium', '-crf', '14' if FINAL else '18', '-maxrate', '60M' if FINAL else '20M', '-bufsize', '90M' if FINAL else '30M', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-t', total]
    for i, p in enumerate(pngs): ins += ['-loop', 1, '-framerate', FPS, '-t', total, '-i', p]
    last, w = 'cap', []
    for i, q in enumerate(caps):
        w.append(f"[{m + 1 + i}:v]format=rgba,fade=t=in:st={q[0]}:d={FADE}:alpha=1,fade=t=out:st={q[1] - FADE}:d={FADE}:alpha=1[c{i}]")
        w.append(f"[{last}][c{i}]overlay=0:0:enable='between(t,{q[0]},{q[1]})'[o{i}]"); last = f'o{i}'
    g = ';'.join(v + [join, '[base]split=2[cap][clean]'] + w + a + ['[aud]asplit=2[x][y]'])
    run('ffmpeg', '-y', '-loglevel', 'error', *ins, '-filter_complex', g, '-map', f'[{last}]', '-map', '[x]', *enc, os.path.join(OUT, save + '.mp4'), '-map', '[clean]', '-map', '[y]', *enc, os.path.join(OUT, save + '_clean.mp4'))
    print(name, round(total, 2), 's', flush=True)
