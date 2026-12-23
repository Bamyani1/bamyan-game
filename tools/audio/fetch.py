"""Downloads the recordings used by recorded.py. Usage: python -I fetch.py <download dir>"""
import sys, os, json, time, urllib.request, urllib.parse
UA = {'User-Agent': 'game-audio-fetch/1.0'}
IA = ['aporee_42907_48916', 'aporee_42906_48915', 'aporee_46512_52823', 'aporee_33725_38795', 'aporee_22317_25900', 'aporee_49157_56020', 'aporee_28619_32972', 'aporee_13310_15546', 'aporee_51373_58626', 'aporee_51783_62256', 'aporee_32846_37746']
WM = ['157763 felix-blume a-donkey-is-braying-in-his-enclosure-in-south-of-france.wav', 'Herd of goats bleating.ogg', 'Corner of a sheep field in summer.ogg', 'Dog.ogg', 'Bird singing.ogg', 'Birdsong mild sunny day.ogg']


def get(u):
    for i in range(4):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=90).read()
        except Exception as e: err = e; time.sleep(4 * (i + 1))
    print('FAILED', u, err); return b''


if __name__ == '__main__':
    out = sys.argv[1]; info = {}
    for k in IA:
        m = json.loads(get('https://archive.org/metadata/' + k) or '{}'); d = m.get('metadata', {}); fs = [f for f in m.get('files', []) if f['name'].lower().endswith(('.mp3', '.ogg', '.wav', '.flac'))]
        if not fs: print('no file', k); continue
        f = sorted(fs, key=lambda f: (not f['name'].lower().endswith('.mp3'), -int(f.get('size', 0))))[0]; p = f'{out}/{k}{os.path.splitext(f["name"])[1].lower()}'
        if not os.path.exists(p): open(p, 'wb').write(get('https://archive.org/download/' + k + '/' + urllib.parse.quote(f['name'])))
        info[k] = dict(file=p, title=d.get('title'), author=d.get('creator'), licence=d.get('licenseurl'), page='https://archive.org/details/' + k); print(k, f.get('length'), os.path.getsize(p), d.get('title'), '|', str(d.get('description'))[:260].replace('\n', ' '), flush=True)
    for k in WM:
        q = json.loads(get('https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode(dict(action='query', format='json', titles='File:' + k, prop='imageinfo', iiprop='url|extmetadata', iiextmetadatafilter='LicenseShortName|LicenseUrl'))) or '{}')
        i = next(iter(q['query']['pages'].values()))['imageinfo'][0]; p = out + '/' + k.replace(' ', '_')
        if not os.path.exists(p): open(p, 'wb').write(get(i['url'])); time.sleep(2)
        info[k] = dict(file=p, title=k, licence=i['extmetadata'].get('LicenseShortName', {}).get('value'), page=i['descriptionurl']); print(k, os.path.getsize(p), flush=True)
    json.dump(info, open(out + '/info.json', 'w'), indent=1)
