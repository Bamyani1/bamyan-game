"""Puts all pieces of Jan together, from the body to the scarf, and writes them into one file for export.py.

  python3 tools/characters/jan/build.py <work> <out>

<work> holds body.npz and face3.npz (base.py writes them) and teeth.npz (teeth.py), <out> gets dress.pkl: part -> material -> list of wear.Piece.
--only head,scarf makes these parts again and takes the others from the dress.pkl that is there; the straps always follow a new jacket."""
import argparse, os, pickle, sys, time
import bpy

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
SEWING = '/mnt/project-files/sangar/part1/sewing/scratch/pose_'
a = argparse.ArgumentParser()
a.add_argument('work'); a.add_argument('out'); a.add_argument('--only', default='')
a.add_argument('--stand', default=SEWING + 'stand.npz'); a.add_argument('--aim', default=SEWING + 'aim.npz')
a.add_argument('--hard', default='/mnt/project-files/characters/base/hard_poses/hard_poses.npz')
a = a.parse_args()

import boots, head, jacket, pack, poses, scarf, shirt, teeth, trousers, wear

bpy.ops.wm.read_factory_settings(use_empty=True)
body, face, file = f'{a.work}/body.npz', f'{a.work}/face3.npz', f'{a.out}/dress.pkl'
stand = poses.load(a.stand, a.aim, a.hard)[2]['stand']
suit = wear.Suit(body); skin = suit.mesh(); start = time.time()
only = set(filter(None, a.only.split(',')))
D = pickle.load(open(file, 'rb')) if only else {}
want = lambda part: not only or part in only


def said(part): print(f'{part}: {time.time() - start:.0f} s', flush=True)


def both(*meshes):
    """Several meshes as one list of points and one of faces."""
    P, F, n = [], [], 0
    for p, f in meshes: P.append(p); F += [[i + n for i in q] for q in f]; n += len(p)
    import numpy as np
    return np.concatenate(P), F


if want('boots'): D['boots'] = boots.make(suit); said('boots')
if want('trousers') or want('shirt') or want('jacket'):
    legs = trousers.make(suit, (skin.points, skin.faces)); under = shirt.make(suit, (legs.points, legs.faces))
    D['trousers'] = trousers.finish(legs); D['shirt'] = dict(jersey=[under]); said('trousers, shirt')
    arms = skin.without(('Thigh', 'Calf', 'Foot', 'Toe'), .3)
    solid = both(*[(wear.bend(x.points, x.weights, stand), x.faces) for x in (arms, legs, under)])
    D['jacket'] = jacket.finish(jacket.make(suit, stand, solid), suit); said('jacket')
if want('pack') or not only.isdisjoint(('trousers', 'shirt', 'jacket')): D['pack'] = pack.make(suit, stand, D['jacket'], f'{a.work}/bag.npz'); said('pack')
if want('scarf'): D['scarf'] = scarf.make(suit, stand, D['shirt']['jersey']); D['up'] = dict(scarf=[scarf.mask(suit, stand)]); said('scarf')  # up: pulled over the nose, instead of the upper roll
if want('head'): D['head'] = head.make(suit, body, face); D['head']['teeth'] = teeth.make(suit, f'{a.work}/teeth.npz'); said('head')
os.makedirs(a.out, exist_ok=True); pickle.dump(D, open(file, 'wb'))
print({p: {m: sum(len(f) - 2 for x in l for f in x.faces) for m, l in d.items() if m != 'flat'} for p, d in D.items()})
