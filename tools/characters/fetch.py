"""Fetch single Rocketbox files. fetch.py <workdir> fbx|tex|anim name..."""
import sys, json, subprocess, os
W, kind, *names = sys.argv[1:]
tree = [x['path'] for x in json.load(open(f'{W}/tree.json'))['tree'] if x['type'] == 'blob' and x['path'].startswith('Assets/')]
jobs = []
for n in names:
    for p in tree:
        b = os.path.basename(p)
        if kind == 'fbx' and p.endswith(f'/{n}/Export/{n}.fbx'): jobs.append((p, f'{W}/dl/fbx/{b}'))
        if kind == 'tex' and f'/{n}/Textures/' in p: jobs.append((p, f'{W}/dl/tex/{n}/{b}'))
        if kind == 'anim' and p.startswith('Assets/Animations') and b == f'{n}.max.fbx': jobs.append((p, f'{W}/dl/anim/{n}.fbx'))
jobs = [j for j in jobs if not os.path.exists(j[1]) and not os.path.exists(j[1].replace('.tga', '.png'))]
cfg = ''.join('url = "https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/%s"\noutput = "%s"\n' % (a.replace(' ', '%20'), b) for a, b in jobs)
if jobs: subprocess.run(['curl', '-sf', '-A', 'game-research/1.0', '--create-dirs', '--parallel', '--parallel-max', '8', '-K', '-'], input=cfg.encode(), check=True)
if kind == 'tex':
    from PIL import Image
    for _, b in jobs:
        im = Image.open(b); im.save(b.replace('.tga', '.png'), compress_level=1); os.remove(b)
print(len(jobs), 'files')
