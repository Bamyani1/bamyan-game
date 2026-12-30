"""The camera of the portrait in the page: right, up, back, place, and the window of the picture. a, b: the same points of the head before and after it takes the standing pose, K: how much smaller the page shows it."""
import json, numpy as np, mass
from scipy.spatial.transform import Rotation
def save(dst, a, b, K, cut=(150, 50, 724), z=1.85, Z=mass.Z):
    A = Rotation.from_rotvec(Z['q'][:3]).as_matrix(); C = Z['c'] - A.T @ Z['q'][3:6]; ma, mb = a.mean(0), b.mean(0); u, _, v = np.linalg.svd((a - ma).T @ (b - mb)); R = v.T @ np.diag([1, 1, np.sign(np.linalg.det(v.T @ u.T))]) @ u.T
    assert np.abs((a - ma) @ R.T + mb - b).max() < 2e-4, 'the pose bends the head'; t = lambda q: [float(q[0]), float(q[2]), float(-q[1])]; f = np.exp(Z['q'][6]) / z
    json.dump(dict(right=t(R @ A[0]), up=t(-R @ A[1]), back=t(-R @ A[2]), at=[K * x for x in t(R @ (C - ma) + mb)], a=float(f * 2 / cut[2]), b=float((Z['mid'][0] / z - cut[0]) / cut[2] * 2 - 1), c=float((Z['mid'][1] / z - cut[1]) / cut[2] * 2 - 1)), open(dst, 'w'))
    print('head in the page turned by deg', np.degrees(Rotation.from_matrix(R).as_rotvec()).round(2), 'moved mm', ((mb - ma) * 1000).round(2))
def views(dst, a, b, K):
    """The same for the other photos: photo_cam_side.json and so on."""
    import glob, re
    for f in glob.glob('/tmp/w/h3/view_*.npz'): save(f"{dst}/photo_cam_{re.search('view_(.*).npz', f)[1]}.json", a, b, K, (0, 0, 1024), 1., np.load(f))
