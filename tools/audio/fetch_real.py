"""Downloads the recordings that real.py cuts, listed with author and licence in real_sources.json. Usage: python -I fetch_real.py <folder>"""
import sys, os, json, subprocess, urllib.request, urllib.parse
HERE = os.path.dirname(os.path.abspath(__file__)); out = sys.argv[1]; os.makedirs(out, exist_ok=True); S = json.load(open(HERE + '/real_sources.json')); FREE = ('CC0', 'CC BY 3', 'CC BY 4', 'Public Domain')
for k, v in S.items():
    if not v['licence'].startswith(FREE): raise SystemExit(f'{k}: licence {v["licence"]}')
    w = f'{out}/{k}.wav'
    if os.path.exists(w): continue
    u = v.get('url') or f'https://archive.org/download/{v["item"]}/{urllib.parse.quote(v["file"])}'; b = f'{out}/{k}.bin'
    open(b, 'wb').write(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'game-audio-fetch/1.0'}), timeout=120).read()); subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', b, '-t', '180', '-ar', '44100', '-c:a', 'pcm_s16le', w], check=True); os.remove(b); print(k, v['licence'], v['title'])
json.dump(S, open(out + '/info.json', 'w'), indent=1, ensure_ascii=False)
