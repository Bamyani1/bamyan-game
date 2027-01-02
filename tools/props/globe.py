#!/usr/bin/env python3
"""The painted world on the globe of Dahan-e Bagh Square, Kabul.
Borders: Natural Earth 1:50m (public domain) as packed in the npm package world-atlas 2 (countries-50m.json).
Colours after the press photos of 6 and 7 December 2022. As there, Afghanistan is drawn larger than it is; the flag and every word on it are left out.
python3 tools/props/globe.py <countries-50m.json> public/assets/props/kabul_globe.webp"""
import json, sys
from PIL import Image, ImageDraw
W, H, S = 2048, 1024, 3
SEA = (34, 104, 158)
C = dict(y=(206, 190, 62), n=(140, 98, 66), t=(196, 150, 84), g=(66, 108, 62), p=(168, 184, 196), v=(40, 50, 100), r=(196, 132, 130), o=(134, 124, 56), w=(206, 210, 206))
NAMED = {'Brazil': 'r', 'Argentina': 'o', 'Chile': 'n', 'Bolivia': 't', 'Paraguay': 'n', 'Peru': 'y', 'Colombia': 't', 'Venezuela': 'y', 'Ecuador': 'g', 'United States of America': 'y', 'Canada': 'p', 'Mexico': 'g', 'Greenland': 'g', 'Uruguay': 'y',
         'India': 't', 'Pakistan': 'y', 'Iran': 'g', 'Saudi Arabia': 'y', 'Yemen': 't', 'Oman': 'w', 'Iraq': 'g', 'Turkey': 't', 'Kazakhstan': 'y', 'Russia': 'n', 'China': 'y', 'Mongolia': 'g', 'Egypt': 't', 'Libya': 'w', 'Sudan': 'n', 'S. Sudan': 'p', 'Ethiopia': 'g', 'Somalia': 'p',
         'Dem. Rep. Congo': 'v', 'Angola': 'w', 'Zambia': 'g', 'Tanzania': 'w', 'Kenya': 'y', 'Uganda': 'n', 'Mozambique': 't', 'Madagascar': 't', 'South Africa': 'n', 'Botswana': 'y', 'Namibia': 'o', 'Zimbabwe': 'n', 'Chad': 'y', 'Niger': 't', 'Nigeria': 'o', 'Algeria': 'y', 'Mali': 'n', 'Mauritania': 't',
         'Australia': 't', 'Indonesia': 'y', 'Antarctica': 'g', 'Uzbekistan': 't', 'Turkmenistan': 'n', 'Tajikistan': 'o', 'Kyrgyzstan': 'p', 'Afghanistan': 'r'}
t = json.load(open(sys.argv[1]))
sx, sy = t['transform']['scale']; ox, oy = t['transform']['translate']
arcs = []
for a in t['arcs']:
    x = y = 0; l = []
    for dx, dy in a:
        x += dx; y += dy; l.append((x * sx + ox, y * sy + oy))
    arcs.append(l)
def ring(r):
    o = []
    for i in r:
        a = arcs[i] if i >= 0 else arcs[~i][::-1]
        o += a if not o else a[1:]
    return o
im = Image.new('RGB', (W * S, H * S), SEA); d = ImageDraw.Draw(im)
def area(q): return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(q, q[1:] + q[:1]))) / 2
def put(rings, c, grow=1.0, mid=(0, 0)):
    for r in rings:
        q = []
        last = None
        for x, y in r:
            if last is not None and y > -89 and abs(x - last) > 180: x += 360 if x < last else -360
            last = x; q.append((mid[0] + (x - mid[0]) * grow, mid[1] + (y - mid[1]) * grow))
        if abs(q[-1][0] - q[0][0]) > 300: q += [(q[-1][0], -95), (q[0][0], -95)] # its coast runs round the pole
        if area(q) < 0.8: continue # a brush leaves out the smallest islands
        for off in (-360, 0, 360):
            p = [((x + off + 180) / 360 * W * S, (90 - y) / 180 * H * S) for x, y in q]
            if max(a for a, _ in p) < 0 or min(a for a, _ in p) > W * S: continue
            d.polygon(p, fill=c); d.line(p + p[:1], fill=(34, 32, 34), width=3, joint='curve')
K = list(C); home = None; n = 0
for g in t['objects']['countries']['geometries']:
    if not g.get('arcs'): continue
    name = g['properties']['name']; R = [ring(r) for p in ([g['arcs']] if g['type'] == 'Polygon' else g['arcs']) for r in (p[:1] if name != 'Antarctica' else p)]
    k = NAMED.get(name)
    if not k: k = K[(n * 5 + len(name)) % len(K)]; n += 1
    if name == 'Afghanistan': home = R, C[k]; continue
    put(R, C[k])
x = [p[0] for p in home[0][0]]; y = [p[1] for p in home[0][0]]
put(home[0], home[1], 1.75, ((min(x) + max(x)) / 2, (min(y) + max(y)) / 2))
im = im.resize((W, H), Image.LANCZOS)
im.save(sys.argv[2], lossless=False, quality=88, method=6)
