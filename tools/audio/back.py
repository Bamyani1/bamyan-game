"""Brings back sounds as they were before the redesign of December 2026.

    python3 tools/audio/back.py rooster 'gun_rifle*' sets/truck_pass
    python3 tools/audio/back.py 'music_*' 'calm_*'     # the music of the older missions and of the valley

Each comes with its file, its lines in the tables and its credits. Then: npm run build, listen, commit."""
import fnmatch, glob, json, os, re, subprocess, sys

OLD = '49375b7f9099ab6dcc0bb5f51968d7517da0d7a1'
AT, MAN, TABLE, SETS = 'public/assets/audio/', 'public/assets/audio/manifest.json', 'src/audio/sounds.ts', 'src/audio/sets.ts'
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))


def was(path): return subprocess.run(['git', 'show', f'{OLD}:{path}'], capture_output=True, check=True).stdout
def names(path): return subprocess.run(['git', 'ls-tree', '-r', '--name-only', OLD, path], capture_output=True, text=True, check=True).stdout.split()
def rows(d): return d if isinstance(d, list) else [x for v in d.values() if isinstance(v, list) for x in v]
def text(path): return open(path, encoding='utf-8').read()


def write(path, s):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'wb' if isinstance(s, bytes) else 'w') as f: f.write(s)


def line(path, find):
    """The one line that `find` matches in the old state of a file takes the place of today's."""
    a, b = re.findall(find, was(path).decode(), re.M), re.findall(find, text(path), re.M)
    if len(a) == len(b) == 1 and a != b: write(path, text(path).replace(b[0], a[0]))


def main(ask):
    files = [f[len(AT):-4] for f in names(AT) if f.endswith('.m4a')]
    back = [f for f in files if any(fnmatch.fnmatch(f, q) for q in ask)]
    for q in ask:
        if not fnmatch.filter(files, q): sys.exit(f'there was no sound {q} before the redesign')
    man, before = json.loads(text(MAN)), json.loads(was(MAN))
    for n in back:
        write(f'{AT}{n}.m4a', was(f'{AT}{n}.m4a')); short = n.split('/')[-1]
        if n in before: man[n] = before[n]; line(TABLE, rf"^.*\b{short}: s\('{short}'.*$")
        else: line(SETS, rf'^  {short}: \{{.*$')
    write(MAN, '{\n' + ',\n'.join(json.dumps(k) + ':' + json.dumps(man[k], separators=(',', ':')) for k in sorted(man)) + '\n}\n')
    credit({f'audio/{n}.m4a' for n in back}); print('back:', ' '.join(back) or 'nothing')


def credit(back):
    old = [x for f in names('docs/credits/') if f.endswith('.json') for x in rows(json.loads(was(f))) if isinstance(x, dict) and x.get('what') in back]
    known = {x['what'] for x in old}
    old += [{'what': w, 'title': 'computed for the game', 'author': 'Bamyan', 'link': '', 'licence': 'own work'} for w in sorted(back - known)]
    for f in glob.glob('docs/credits/sound_*.json'):
        d = json.loads(text(f)); keep = [x for x in d if x.get('what') not in back]
        if len(keep) != len(d): write(f, json.dumps(keep, ensure_ascii=False, indent=1) + '\n')
    f = 'docs/credits/sound_back.json'; d = json.loads(text(f)) if os.path.exists(f) else []
    write(f, json.dumps(d + [x for x in old if x not in d], ensure_ascii=False, indent=1) + '\n')


if __name__ == '__main__': main(sys.argv[1:]) if sys.argv[1:] else sys.exit(__doc__)
