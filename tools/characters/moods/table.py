"""Face shapes as moves of our face joints, small enough for the code: python3 table.py <hero.glb, unpacked> <its fit.npz> [<other.glb> <its fit.npz>]...
Each shape is solved on Jan's head: 3 ways and 3 turns a joint, about the place of the joint, both sides of the face alike. Prints the lines for face.ts and how well every head reaches its own shapes with them."""
import base64, os, sys, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glb import G
SHAPES = dict(inner=['AK_03_BrowInnerUp'], squint=['AK_19_EyeSquintLeft', 'AK_20_EyeSquintRight'], wide=['AK_21_EyeWideLeft', 'AK_22_EyeWideRight'], frown=['AK_30_MouthFrownLeft', 'AK_31_MouthFrownRight'],
  raise_=['AU_01_InnerBrowRaiser'], outer=['AU_02_OuterBrowRaiser'], lower=['AU_04_BrowLowerer'], tight=['AU_07_LidTightener'], nose=['AU_09_NoseWrinkler'], lip=['AU_10_UpperLipRaiser'], corner=['AU_15_LipCornerDepressor'],
  chin=['AU_17_ChinRaiser'], stretch=['AU_20_LipStretcher'], thin=['AU_23_LipTightener'], press=['AU_24_LipPressor'], part=['AU_25_LipsPart'], droop=['AU_41_LidDroop'], shout=['AA_VI_10_aa'])
PAIRS = ['EyeBlinkTop', 'EyeBlinkBottom', 'InnerEyebrow', 'OuterEyebrow', 'Cheek', 'Masseter', 'Upperlip', 'Caninus', 'MouthCorner', 'MouthBottom']
MID = ['MMiddleEyebrow', 'MNose', 'MUpperLip', 'MBottomLip', 'MJaw', 'MTongue']; ARM = .02  # a turn counts as the way of a point 2 cm from the joint
JOINTS = [s + n for n in PAIRS for s in 'LR'] + MID; MIRROR = np.array([-1, 1, 1, 1, -1, -1.])
def head(f):
    g = G(f); m = [q for q in g.meshes() if 'head' in q['name'].lower()][0]; b = g.bones(); W = np.zeros((len(m['P']), len(m['jn'])))
    for k in range(m['J'].shape[1]): np.add.at(W, (np.arange(len(W)), m['J'][:, k]), m['W'][:, k])
    return dict(P=m['P'], W=np.stack([W[:, m['jn'].index('Bip01_' + n)] if 'Bip01_' + n in m['jn'] else np.zeros(len(W)) for n in JOINTS], 1), C=np.stack([b['Bip01_' + n] for n in JOINTS]), eye=[b['Bip01_LEye'], b['Bip01_REye']], EW=np.stack([W[:, m['jn'].index(f'Bip01_{s}Eye')] for s in 'LR'], 1), F=m['F'])
def turn(v):
    a = np.linalg.norm(v)
    if a < 1e-9: return np.eye(3)
    x, y, z = v / a; K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
def move(h, X, lid=1.):
    """what the game does: X is 26 joints x (way, turn * ARM)"""
    D = np.zeros_like(h['P'])
    for i, n in enumerate(JOINTS):
        q = h['P'] - h['C'][i]; t = X[i, :3] * (lid if 'BlinkTop' in n else 1); D += h['W'][:, i, None] * (q @ turn(X[i, 3:] / ARM).T - q + t)
    return D
def solve(h, D, lam=3e-3):
    A = []
    for i in range(len(JOINTS)):
        w = h['W'][:, i]; q = (h['P'] - h['C'][i]) / ARM
        for a in range(3): x = np.zeros_like(q); x[:, a] = w; A.append(x.ravel())
        for a in range(3): e = np.zeros(3); e[a] = 1; A.append((w[:, None] * np.cross(e, q)).ravel())
    A = np.stack(A, 1); X = np.linalg.solve(A.T @ A + np.eye(A.shape[1]) * lam * len(q) ** .5, A.T @ D.ravel()).reshape(-1, 6)
    for k in range(len(PAIRS)):
        l, r = X[2 * k].copy(), X[2 * k + 1].copy(); X[2 * k] = (l + r * MIRROR) / 2; X[2 * k + 1] = X[2 * k] * MIRROR
    X[2 * len(PAIRS):] = (X[2 * len(PAIRS):] + X[2 * len(PAIRS):] * MIRROR) / 2
    return X
def main(a):
    heads = [(head(f), np.load(n)) for f, n in zip(a[::2], a[1::2])]; H, Z = heads[0]; names = list(Z['names']); T = {}; txt = ''; scale = []
    for k, S in SHAPES.items():
        X = solve(H, sum(Z['D'][names.index(s)] for s in S)); X = np.r_[X[0:2 * len(PAIRS):2], X[2 * len(PAIRS):]]; u = abs(X).max() / 127; I = np.round(X / u).astype(np.int8); scale.append(float(f'{u:.3g}')); txt += base64.b64encode(I.tobytes()).decode()
        Y = I * scale[-1]; T[k] = np.r_[np.stack([Y[:len(PAIRS)], Y[:len(PAIRS)] * MIRROR], 1).reshape(-1, 6), Y[len(PAIRS):]]
    print('const UNIT = [' + ', '.join(f'{x * 1e6:.4g}' for x in scale) + '];'); print("const TABLE = '" + txt + "';"); print(len(txt), 'letters')
    lid0 = H['W'][:, :2].max()
    for f, (h, z) in zip(a[::2], heads):
        l = lid0 / max(.3, h['W'][:, :2].max()); r = []
        for k, S in SHAPES.items():
            d = sum(z['D'][names.index(s)] for s in S) * z['ok'][:, None]; m = move(h, T[k], l); r.append(f'{k} {1 - ((d - m) ** 2).sum() / (d ** 2).sum():.0%}/{np.linalg.norm(m, axis=1).max() * 1000:.0f}of{np.linalg.norm(d, axis=1).max() * 1000:.0f}')
        print(os.path.basename(f), ' '.join(r))
if __name__ == '__main__': main(sys.argv[1:])
