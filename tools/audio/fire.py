"""The loop of a big fire from a CC0 recording (docs/credits/v3_night.json). Usage: python fire.py <0987.flac>. Needs ffmpeg."""
import json, os, subprocess, sys, tempfile

SRC, OUT = sys.argv[1], os.path.join(os.path.dirname(__file__), '../../public/assets/audio')
FROM, LONG, PAD = 6.0, 22.0, .12
run = lambda *a: subprocess.run(['ffmpeg', '-v', 'error', '-y', *a], check=True)
with tempfile.TemporaryDirectory() as t:
    # the second before the piece is laid over its end, so that the end runs into the beginning
    cut = f"[0:a]pan=mono|c0=c0,aresample=44100,highpass=f=35,asplit[a][b];[a]atrim={FROM + 1}:{FROM + 1 + LONG},asetpts=PTS-STARTPTS[x];[b]atrim={FROM}:{FROM + 1},asetpts=PTS-STARTPTS[y];[x][y]acrossfade=d=1:c1=qsin:c2=qsin,dynaudnorm=f=400:g=9:m=6:p=0.7,volume=-3dB"
    run('-i', SRC, '-filter_complex', cut, f'{t}/l.wav')
    wrap = f"[0:a]asplit=3[a][b][c];[a]atrim={LONG - PAD}:{LONG},asetpts=PTS-STARTPTS[x];[c]atrim=0:{PAD * 2},asetpts=PTS-STARTPTS[z];[x][b][z]concat=n=3:v=0:a=1"
    run('-i', f'{t}/l.wav', '-filter_complex', wrap, '-c:a', 'aac', '-b:a', '96k', os.path.join(OUT, 'fire_big.m4a'))
p = os.path.join(OUT, 'manifest.json'); raw = open(p).read(); m = json.loads(raw); m['fire_big'] = dict(loop=[PAD, LONG])
open(p, 'w').write(json.dumps(m, separators=(',', ':')) if '\n' not in raw.strip() else json.dumps(m, indent=1) + '\n')
