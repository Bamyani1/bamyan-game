"""Where a point of the head lies in a picture of the page: at(X, (angle, dist, up, mid), zoom, size). X in tool axes (left, back, up), metres."""
import json, numpy as np
def game(X):
    X = np.asarray(X, float); q = np.c_[X.reshape(-1, 3), np.ones(X.size // 3)] @ np.load('/tmp/w/h3/page_move.npz')['M']; g = np.c_[q[:, 0], q[:, 2], -q[:, 1]]; m = np.clip((g[:, 1:2] - 1.45) / .06, 0, 1); return (g * (np.array([.90, .97, .95]) * (1 - m) + np.array([.97, .97, .97]) * m)).reshape(X.shape)
def at(X, shot, zoom=2.863, size=3200, x0=0.):
    a, dist, up, mid = shot; G = game(X)
    if abs(a + .0152) < 1e-6:                                            # the front stands where the camera of the photo stood (photocam.py)
        c = json.load(open('/tmp/w/h3/photo_cam.json')); d = G - np.array(c['at']); x, y, z = (d @ np.array(c[k]) for k in ('right', 'up', 'back'))
        return np.stack([size / 2 * (1 + (c['a'] * x / -z + c['b'])), size / 2 * (1 - (c['a'] * y / -z - c['c']))], -1).astype(np.float32), (d / np.linalg.norm(d, axis=-1, keepdims=True))
    eye = np.array([x0 + np.sin(a) * dist, up, np.cos(a) * dist]); w = np.array([x0, mid, 0]) - eye; w /= np.linalg.norm(w); r = np.cross(w, [0, 1., 0]); r /= np.linalg.norm(r); u = np.cross(r, w); d = G - eye; z = d @ w; f = size / 2 / np.tan(np.radians(15)) * zoom
    return np.stack([size / 2 + (d @ r) / z * f, size / 2 - (d @ u) / z * f], -1).astype(np.float32), (d / np.linalg.norm(d, axis=-1, keepdims=True))
