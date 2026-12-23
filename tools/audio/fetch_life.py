"""Downloads the recordings used by life.py, each into its own folder, and keeps only free licences. Usage: python -I fetch_life.py <download dir>"""
import sys, os, json, time, urllib.request, urllib.parse
UA = {'User-Agent': 'game-audio-fetch/1.0'}
# archive.org: USC Cinema and Sunset Editorial effects libraries (item, file)
USC = dict(
    cup=('Red_Library_Foley_Props_2', 'R19-11-Set Cup Down on Table.flac'),
    chew=('Red_Library_Voices_Mixed', 'R15-28-Chewing Sounds.flac'),
    slap=('Red_Library_Fights', 'R15-21-Soft Slaps.flac'),
    slaps=('Red_Library_Fights', 'R15-17-Series of Slaps.flac'),
    crackle=('Red_Library_Foley_Props_4', 'R04-38-Crackling and Crunching.flac'),
    ball=('SSE_Library_SPORTS', 'MISC/SPRTMisc_Bouncing a big red rubber ball_CS_USC.flac'),
    board=('SSE_Library_SPORTS', 'COURT/SPRTCourt_Basketball hard against backboard_CS_USC.flac'),
    men=('SSE_Library_CROWDS', 'CHEERING/CRWDCheer_Small group men cheering; encouraging_CS_USC.flac'),
    kids=('GOLD_TAPE_28_29_30_Crowds', 'G29-61-Children Cheering.flac'),
    whoop=('Red_Library_Crowds_Men', 'R04-57-Men Cheering.flac'),
    dig=('Red_Library_Tools', 'R08-57-Digging with Shovel.flac'),
    dirt=('SSE_Library_DIRT_SAND', 'MISC/DIRTMisc_Digging with shovel; poking ground_CS_USC.flac'),
    gurgle=('Red_Library_Water_1', 'R13-57-Heavy Water Gurgles.flac'),
    stream=('SSE_Library_WATER', 'FLOW/WATRFlow_Mountain stream gurgling and splashing_CS_USC.flac'),
    straw=('Red_Library_Foley_Props_2', 'R18-06-Straw or Brush Rattles and Crackles.flac'),
    leaves=('Red_Library_Foley_Props_3', 'R22-38-Crush Leaves and Twigs.flac'),
    bags=('Red_Library_Impacts', 'R28-56-Sand Bags Dropped onto Wood Floor.flac'),
    canvas=('Red_Library_Foley_Props_1', 'R17-26-Canvas Bag.flac'),
    hoof=('Red_Library_Animals_Horses_1', 'R13-16-Soft Hoof Sounds.flac'),
    snort=('GOLD_TAPE_38_Horses', 'G38-16-Four Horse Snorts.flac'),
    leather=('Red_Library_Foley_Props_4', 'R26-20-Foley Saddle Leather and Chains.flac'),
    paper=('Red_Library_Foley_Props_2', 'R17-42-Paper Rattling.flac'),
    reel=('Red_Library_Machines_2', 'R18-19-Fishing Reel Spins.flac'),
    band=('Red_Library_Foley_Props_3', 'R25-13-Pluck Rubber Band.flac'),
    fire=('Red_Library_Fire', 'R09-66-Close Up Burning Fire.flac'),
    rumble=('SSE_Library_FIRE', 'BURNING/FIREBurn_Fire burning with rumble; without crackle_CS_USC.flac'),
    door=('Red_Library_Doors', 'R18-37-Sliding Metal Door Closes.flac'),
    boxcar=('SSE_Library_DOORS', 'SLIDING/DOORSlid_Sliding boxcar door; could be any sliding_CHS_USC.flac'),
    cart=('Red_Library_Carts', 'R29-18-Cart or Ore Car Roll By.flac'),
    wings=('SSE_Library_BELLS', 'MISC/BIRDMisc-WINGS_Bird wings flapping quickly; medium size_CS_USC.flac'),
    engine=('Red_Library_Machines_1', 'R16-55-Outdoor Small Gas Engine.flac'),
    broom=('Red_Library_Foley_Props_2', 'R18-41-Push Broom, Dirty Floor.flac'),
    clap=('Red_Library_Crowds_Indoor_2', 'R02-14-One or Two People Clapping.flac'),
    clank=('Red_Library_Metal', 'R27-37-Metal Clanks and Hits.flac'),
    slide=('SSE_Library_METAL', 'FRICTION/METLFric_Sliding metal scrapes_CS_USC.flac'),
)
# archive.org: radio aporee field recordings
IA = dict(
    coal='aporee_32907_37810',
    dough='aporee_26764_30871',
    sewing='aporee_59840_68703',
)
# Wikimedia Commons
WM = dict(
    snacks='Eating snacks.ogg',
    drink='Drinking a glass of wat.ogg',
    gulp='Swallowing gulp.ogg',
    mug='Boiling water being poured into a mug for tea.ogg',
    wine='Pouring wine.ogg',
    leeks='Sauteing leeks.ogg',
    fries='Frying fries going in and out of oil.ogg',
    snip='Rejection letter cut into pieces.ogg',
    whistle='218318 splicesound referee-whistle-blow-gymnasium.wav',
)
FREE = {'publicdomain/zero': 'CC0 1.0', 'publicdomain/mark': 'Public Domain Mark 1.0', 'licenses/by/3.0': 'CC BY 3.0', 'CC0': 'CC0 1.0', 'Public domain': 'Public domain'}


def get(u):
    for i in range(4):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=90).read()
        except Exception as e: err = e; time.sleep(5 * (i + 1))
    raise SystemExit(f'failed {u} {err}')


out = sys.argv[1]; info = {}
def keep(k, url, name, title, author, lic, page):
    free = next((v for q, v in FREE.items() if q in (lic or '')), None)
    if not free: raise SystemExit(f'{k}: licence {lic}')
    d = f'{out}/{k}'; os.makedirs(d, exist_ok=True); p = d + '/a' + os.path.splitext(name)[1].lower()
    if not os.path.exists(p): open(p, 'wb').write(get(url))
    info[k] = dict(file=p, title=title, author=author, licence=free, licenceUrl=lic if '//' in lic else page, page=page); print(k, title, '|', free, flush=True); json.dump(info, open(out + '/info.json', 'w'), indent=1)


for k, v in {**USC, **IA}.items():
    item = v if k in IA else v[0]; m = json.loads(get('https://archive.org/metadata/' + item)); d = m['metadata']
    name = v[1] if k in USC else sorted([f for f in m['files'] if f['name'].lower().endswith('.mp3')], key=lambda f: -int(f.get('size', 0)))[0]['name']
    keep(k, f'https://archive.org/download/{item}/{urllib.parse.quote(name)}', name, name.split('/')[-1].replace('_CS_USC', '').rsplit('.', 1)[0] if k in USC else d['title'], 'USC School of Cinematic Arts / Sunset Editorial collection' if k in USC else d['creator'], d.get('licenseurl'), 'https://archive.org/details/' + item)
for k, v in WM.items():
    q = json.loads(get('https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode(dict(action='query', format='json', titles='File:' + v, prop='imageinfo', iiprop='url|extmetadata', iiextmetadatafilter='LicenseShortName|Artist')))); i = next(iter(q['query']['pages'].values()))['imageinfo'][0]; x = i['extmetadata']; time.sleep(4)
    keep(k, i['url'], v, v, __import__('re').sub('<[^>]+>', '', x['Artist']['value']).strip(), x['LicenseShortName']['value'], i['descriptionurl'])
