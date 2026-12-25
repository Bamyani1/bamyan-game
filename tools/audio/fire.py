"""The loop of a big fire from a CC0 recording (docs/credits/v3_night.json). Usage: python fire.py <0987.flac>. Needs ffmpeg."""
import json, os, subprocess, sys, tempfile

SRC, OUT = sys.argv[1], os.path.join(os.path.dirname(__file__), '../../public/assets/audio')
FROM, LONG, PAD = 6.0, 22.0, .12
run = lambda *a: subprocess.run(['ffmpeg', '-v', 'error', '-y', *a], check=True)
with tempfile.TemporaryDirectory() as t:
    # the second before the piece is laid over its end, so that the end runs into the beginning
    tone = 'pan=mono|c0=c0,aresample=44100,highpass=f=35'
    run('-ss', str(FROM + 1), '-t', str(LONG), '-i', SRC, '-af', tone, f'{t}/x.wav'); run('-ss', str(FROM), '-t', '1', '-i', SRC, '-af', tone, f'{t}/y.wav')
    run('-i', f'{t}/x.wav', '-i', f'{t}/y.wav', '-filter_complex', 'acrossfade=d=1:c1=qsin:c2=qsin,volume=8dB,alimiter=limit=0.8', f'{t}/l.wav')
    run('-ss', str(LONG - PAD), '-i', f'{t}/l.wav', f'{t}/a.wav'); run('-t', str(PAD * 2), '-i', f'{t}/l.wav', f'{t}/z.wav')
    run('-i', f'{t}/a.wav', '-i', f'{t}/l.wav', '-i', f'{t}/z.wav', '-filter_complex', 'concat=n=3:v=0:a=1', '-c:a', 'aac', '-b:a', '96k', os.path.join(OUT, 'fire_big.m4a'))
p = os.path.join(OUT, 'manifest.json'); raw = open(p).read(); m = json.loads(raw); m['fire_big'] = dict(loop=[PAD, LONG])
open(p, 'w').write(json.dumps(m, separators=(',', ':')) if '\n' not in raw.strip() else json.dumps(m, indent=1) + '\n')
