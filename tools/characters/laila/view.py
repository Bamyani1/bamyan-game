"""Quick grey pictures of the pieces as she stands: view.py <dress.pkl> <out.jpg> [part,part] ; from the front, her left, the back and her right, beside the approved pictures."""
import os, pickle, sys
import bpy  # noqa: F401
import cv2
import numpy as np
JAN = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'jan'); sys.path[:0] = [JAN]
import poses, skin, wear

TONE = dict(cotton=(120, 165, 190), jersey=(70, 95, 75), wool=(95, 90, 88), denim=(95, 90, 88), fleece=(190, 215, 230), leather=(60, 75, 130), dark=(45, 45, 45), rubber=(60, 80, 100), rope=(130, 170, 190), skin=(130, 160, 205), horn=(150, 150, 150), metal=(170, 175, 180), plastic=(40, 42, 40), lit=(120, 190, 160), brass=(150, 150, 150), lace=(40, 50, 80))
def clay(parts, yaw, size=(560, 1120), tall=1.86, mid=(0, 0, 0.90)):
    """parts: (points, faces, colour)"""
    W, H = size; k = H / tall; P, T, C, m = [], [], [], 0
    for p, f, c in parts:
        t = np.array([(q[0], q[i], q[i + 1]) for q in f for i in range(1, len(q) - 1)]); P.append(p); T.append(t + m); C.append(np.tile(np.array(c, float), (len(t), 1))); m += len(p)
    P, T, C = np.concatenate(P) - mid, np.concatenate(T), np.concatenate(C); a = np.radians(yaw); R = np.array([[np.cos(a), np.sin(a), 0], [-np.sin(a), np.cos(a), 0], [0, 0, 1]]); P = P @ R.T
    q = np.c_[P[:, 0] * k + W / 2, H / 2 - P[:, 2] * k]; who, u, v, _ = skin.raster(q[T], P[T][:, :, 1], W, H)
    n = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); vn = np.zeros_like(P); [np.add.at(vn, T[:, i], n) for i in range(3)]; vn /= np.linalg.norm(vn, axis=1, keepdims=True) + 1e-12
    w = np.maximum(who, 0); m = vn[T[w, 0]] * u[..., None] + vn[T[w, 1]] * v[..., None] + vn[T[w, 2]] * (1 - u - v)[..., None]; m /= np.linalg.norm(m, axis=2, keepdims=True) + 1e-9; m = m * np.where(m[..., 1:2] > 0, -1, 1)
    l = np.array([-.45, -.6, .66]); l /= np.linalg.norm(l); s = .28 + .85 * np.clip(m @ l, 0, 1); im = np.full((H, W, 3), 222.); im[who >= 0] = (C[w] * s[..., None])[who >= 0]; return im.clip(0, 255).astype(np.uint8)
def stand(): return poses.load('/mnt/project-files/sangar/part1/sewing/scratch/pose_stand.npz', '/mnt/project-files/sangar/part1/sewing/scratch/pose_aim.npz', '/mnt/project-files/characters/base/hard_poses/hard_poses.npz')[2]['stand']
def body(path):
    """Head, hands and neck of the bare body."""
    s = wear.Suit(path); used, f = np.unique(s.skin, return_inverse=True); f = f.reshape(-1, 4); on = s.weights[used][:, [i for i, n in enumerate(s.names) if any(k in n for k in ('Head', 'Neck', 'Hand', 'Finger', 'Eye', 'Jaw', 'Lip', 'Mouth', 'Nose', 'Cheek', 'Caninus', 'Masseter', 'Tongue'))]].sum(1) > .3
    return s, wear.Piece('skin', s.points[used], [list(dict.fromkeys(q)) for q in f.tolist() if on[q].all()], s.weights[used], s.names)
def row(D, path, only=None, pose=None):
    from pose import own
    pose = own(path); s, b = body(path); parts = [(wear.bend(b.points, b.weights, pose), b.faces, TONE['skin'])]
    for part, L in D.items():
        if only and part not in only: continue
        for kind, ps in L.items():
            if kind != 'flat': parts += [(wear.bend(x.points, x.weights, pose), x.faces, TONE.get(kind, (140, 140, 140))) for x in ps]
    return [clay(parts, y) for y in (0, 90, 180, 270)]
if __name__ == '__main__' and os.environ.get('NEAR'):
    D = pickle.load(open(sys.argv[1], 'rb')); from pose import own; P = os.environ.get('BODY', '/tmp/w/l/body.npz'); pose, (s, b) = own(P), body(P); parts = [(wear.bend(b.points, b.weights, pose), b.faces, TONE['skin'])] + [(wear.bend(x.points, x.weights, pose), x.faces, TONE.get(k, (140, 140, 140))) for L in D.values() for k, ps in L.items() if k != 'flat' for x in ps]; z, h = map(float, os.environ['NEAR'].split(','))
    cv2.imwrite(sys.argv[2], np.hstack([clay(parts, y, (620, 760), h, (0, 0, z)) for y in (0, 40, 90, 180)]))
elif __name__ == '__main__':
    D = pickle.load(open(sys.argv[1], 'rb')); im = np.hstack(row(D, os.environ.get('BODY', '/tmp/w/l/body.npz'), sys.argv[3].split(',') if len(sys.argv) > 3 else None)); H = im.shape[0]
    ref = [cv2.imread('/tmp/w/new/p/' + f) for f in ('B6.jpg', 'body_left_braid_t4.png', 'body_back_braid_t4.png')]; box = [(92, 1460, 416), (45, 1012, 512), (83, 977, 545)]; out = []
    for a, (t, l, c) in zip(ref, box):
        k = 1.745 / (l - t); y0, y1 = t - (1.83 - 1.745) / k, l + .03 / k; h = 280 / 602.; w = (1.86 / k) * h / 2; M = cv2.getAffineTransform(np.float32([[c - w, y0], [c + w, y0], [c - w, y0 + 1.86 / k]]), np.float32([[0, 0], [560, 0], [0, H]])); out.append(cv2.warpAffine(a, M, (560, H), borderMode=cv2.BORDER_REPLICATE))
    cv2.imwrite(sys.argv[2], np.vstack([np.hstack(out + [np.full((H, 560, 3), 222, np.uint8)]), im]))
