"""Recorded voices for the game: python3 -I tools/audio/say.py <folder of wavs> <file.wav>=<name in the game> ...
Encodes each line as it is: no filter, no other speed, pitch or loudness. Writes the file, its line in manifest.json and its credit, and prints the `vol` of the scene for src/actors/talks/scenes.ts."""
import json, os, re, subprocess, sys, wave
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); OUT = ROOT + '/public/assets/audio'; CREDIT = ROOT + '/docs/credits/sound_voices.json'
folder, jobs = sys.argv[1], [a.split('=') for a in sys.argv[2:]]
man = json.load(open(OUT + '/manifest.json')); done = json.load(open(CREDIT)) if os.path.exists(CREDIT) else []
rows = os.path.join(folder, 'lines.tsv')
by = {r[0]: r[1] for r in (q.split('\t') for q in open(rows, encoding='utf-8').read().split('\n')) if len(r) > 1} if os.path.exists(rows) else {}
for src, name in jobs:
    path = os.path.join(folder, src); w = wave.open(path); secs = w.getnframes() / w.getframerate(); assert w.getnchannels() == 1 and w.getframerate() == 24000, src
    f = f'{OUT}/{name}.m4a'; subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', path, '-c:a', 'aac', '-aac_coder', 'twoloop', '-b:a', '64k', '-map_metadata', '-1', '-movflags', '+faststart', '-f', 'ipod', f + '.tmp'], check=True); os.replace(f + '.tmp', f); man[name] = {}
    what = f'audio/{name}.m4a'; who = by.get(re.sub(r'^line-|\.wav$', '', src)) or re.sub(r'^line-\w+?-|\.wav$', '', src).replace('-', ' ')
    done = [d for d in done if d['what'] != what] + [{'what': what, 'title': f'Voice of the {who}, in Dari', 'author': 'words by Bamyani, spoken by Google AI (Gemini 3.8 Flash TTS)', 'link': 'https://ai.google.dev/gemini-api/docs/speech-generation', 'licence': 'made with Google AI', 'changes': 'cut into lines; words, speed, pitch and loudness as made'}]
    print(f'{name:18s} {secs:5.2f} s {os.path.getsize(f) / 1024:5.0f} kB')
with open(OUT + '/manifest.json', 'w') as o: o.write('{\n' + ',\n'.join(json.dumps(k) + ':' + json.dumps(man[k], separators=(',', ':')) for k in sorted(man)) + '\n}\n')
with open(CREDIT, 'w') as o: o.write(json.dumps(sorted(done, key=lambda d: d['what']), indent=2, ensure_ascii=False) + '\n')
two = [x for src, _ in jobs for x in ('-i', os.path.join(folder, src))]
loud = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', *two, '-filter_complex', f'concat=n={len(jobs)}:v=0:a=1,ebur128=framelog=quiet', '-f', 'null', '-'], capture_output=True, text=True).stderr
lufs = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', loud)[-1]); print(f'together {lufs} LUFS: vol {10 ** ((-20 - lufs) / 20):.2f}')
