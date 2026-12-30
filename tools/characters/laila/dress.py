"""Laila's clothes, cut to the approved pictures, with Arman's tools: dress.py <body.npz> <out.pkl> [--only trousers,boots]

Everything in Blender's axes: x to her left, -y to the front, z up, metres. The numbers are read from the pictures: measure.py for the outlines."""
import argparse, os, pickle, sys, time
import bpy
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'jan')]
import numpy as np
import boots, jacket, pose, shirt, trim, trousers, wear
FOLDS = os.environ.get('FOLDS', os.path.join(HERE, 'folds'))  # heights read from the pictures by dye.py; without them the cloth is plain

def clear(p, tree, gap=.009, wide=40):
    """Keeps the cloth off the leg; where it has to give way, the cloth around goes along, so no edge of the leg shows."""
    n = p.normals(); deep = np.zeros(len(p.points))
    for i, q in enumerate(p.points):
        hit, way, _, _ = tree.find_nearest(q.tolist()); d = gap - (q - np.array(hit)) @ np.array(way); deep[i] = d if 0 < d < .03 else 0
    at = np.unique(np.round(p.points, 6), axis=0, return_inverse=True)[1].ravel(); E = np.unique(np.sort(np.array([[at[f[k]], at[f[k - 1]]] for f in p.faces for k in range(len(f))]), 1), axis=0); m = at.max() + 1; need = np.zeros(m); np.maximum.at(need, at, deep); go = need.copy(); many = np.bincount(E.ravel(), minlength=m)
    for _ in range(wide): go = np.maximum(need, (np.bincount(E[:, 0], go[E[:, 1]], m) + np.bincount(E[:, 1], go[E[:, 0]], m)) / many)
    for _ in range(4): go = go * .5 + .5 * (np.bincount(E[:, 0], go[E[:, 1]], m) + np.bincount(E[:, 1], go[E[:, 0]], m)) / many
    p.points = p.points + n * go[at][:, None]

def legs(suit, skin):
    """Sand-coloured cargo trousers: wide at hip and thigh, gathered over the boot."""
    T = trousers
    # half widths read from the front and the back picture, half depths from the side, as Arman's tables
    T.HIP = np.array([[.74, .187, .128, .126], [.78, .188, .132, .126], [.84, .187, .134, .124], [.88, .180, .133, .117], [.92, .170, .130, .109], [.97, .158, .126, .101]])
    T.LIMB = np.array([[.20, .115, .010, .050, .056], [.225, .115, .010, .056, .062], [.25, .115, .008, .074, .083], [.30, .114, .008, .080, .083], [.35, .113, .008, .081, .080], [.40, .112, .006, .078, .087], [.45, .110, .004, .074, .092],
                       [.50, .109, .000, .071, .096], [.55, .107, -.006, .074, .098], [.60, .104, -.012, .083, .102], [.65, .101, -.015, .090, .108], [.70, .097, -.016, .096, .112], [.76, .094, -.010, .099, .122]])
    T.TOP = .752; T.RELIEF = FOLDS + '/trousers.png'; T.outside = clear; return T.make(suit, (skin.points, skin.faces))

def feet(suit):
    """Red-brown laced boots with a black padded edge, read off the side picture boot_outer (toe to the right)."""
    B, size = boots, .955; seen = lambda px: np.array([[(x - 148) * .000416 - .001, (838 - y) * .00039] for x, y in px])
    B.FRONT = seen([(882, 719), (872, 689), (848, 663), (816, 649), (774, 643), (732, 644), (700, 640), (663, 622), (626, 596), (594, 570), (560, 538), (533, 500), (512, 456), (497, 408), (489, 350), (486, 302), (482, 252)])
    B.BACK = seen([(157, 719), (157, 679), (161, 636), (170, 594), (180, 551), (189, 509), (193, 467), (191, 424), (187, 387), (185, 340), (184, 300), (186, 272)])
    B.WELT = seen([(148, 716), (265, 729), (371, 740), (477, 764), (551, 778), (636, 782), (721, 775), (806, 756), (888, 716)])
    B.FLOOR = np.array([[0, .003], [.02, 0], [.092, 0], [.0925, .020], [.146, .016], [.160, .002], [.20, 0], [.243, .001], [.272, .008], [.296, .019], [.312, .032]])
    D = B.make(suit)
    for kind, L in D.items():
        if kind == 'flat': continue
        for q in L: j = suit.joint[f'{q.name[0]}_Foot']; q.points = (q.points - [j[0], j[1], 0]) * size + [j[0], j[1], 0]
    return D

def sweater(suit, under):
    """The hooded sweater under the jacket, without its hood: loose, with a ribbed edge that holds it in at the hip."""
    S = shirt; S.HEM, S.TOP = .915, 1.458; p = trim.ribbed(S.make(suit, under)); p.uv = [u * [1.10, .68] for u in p.uv]; return p

def coat(suit, stand, solid):
    """The black denim jacket: short and straight, open in front."""
    J = jacket; J.RELIEF = FOLDS + '/jacket.png'; J.HEM, J.BAND, J.CUFF = .888, .042, .050
    J.OPEN = np.array([[1.47, -.070, .072], [1.42, -.056, .062], [1.35, -.048, .058], [1.276, -.047, .058], [1.10, -.066, .073], [.88, -.104, .110]])
    J.TRUNK = np.array([[.88, .190, .150, .000], [.94, .192, .150, .000], [1.00, .193, .150, .000], [1.10, .194, .150, .000], [1.20, .194, .148, .002], [1.30, .186, .138, .007], [1.38, .155, .11, .012], [1.44, .098, .08, .014]])
    J.SLEEVE = [.055, .056, .057, .057, .055, .050, .046]; return J.make(suit, stand, solid)

def both(*meshes):
    P, F, n = [], [], 0
    for p, f in meshes: P.append(p); F += [[i + n for i in q] for q in f]; n += len(p)
    return np.concatenate(P), F

if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('body'); a.add_argument('out'); a.add_argument('--only', default=''); a = a.parse_args(); bpy.ops.wm.read_factory_settings(use_empty=True)
    only = set(filter(None, a.only.split(','))); D = pickle.load(open(a.out, 'rb')) if only and os.path.exists(a.out) else {}; want = lambda n: not only or n in only; suit = wear.Suit(a.body); skin = suit.mesh(); t = time.time(); said = lambda n: print(f'{n}: {time.time() - t:.0f} s', flush=True); stand = pose.own(a.body)
    if want('boots'): D['boots'] = feet(suit); said('boots')
    if want('trousers'): D['trousers'] = trim.cargo(legs(suit, skin), suit); said('trousers')
    low = D['trousers']['cotton'][0]
    if want('sweater'): D['sweater'] = dict(jersey=[sweater(suit, (low.points, low.faces))]); said('sweater')
    if want('jacket'):
        arms, top = skin.without(('Thigh', 'Calf', 'Foot', 'Toe'), .3), D['sweater']['jersey'][0]; solid = both(*[(wear.bend(x.points, x.weights, stand), x.faces) for x in (arms, low, top)]); D['jacket'] = trim.coat(coat(suit, stand, solid), suit); said('jacket')
    if want('hood'):
        top = D['sweater']['jersey'][0]; h = trim.hood(suit, stand, top, D['jacket']); D['hood'] = dict(jersey=[jacket.thicker(h, .0045)]); [D['hood'].setdefault(k, []).append(x) for k, x in trim.cords(h, top)]; D['hood']['flat'] = [h]; said('hood')
    if want('gear'):
        G = D['gear'] = dict(rope=[trim.rope(suit, stand, D['jacket'], D['hood'])]); [G.setdefault(k, []).append(x) for k, x in trim.radio(D['jacket']['flat'][0], suit)]; said('gear')
    pickle.dump(D, open(a.out, 'wb'))
