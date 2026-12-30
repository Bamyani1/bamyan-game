"""Where a point of the head lies in a picture of the page: at(X, (angle, dist, up, mid), zoom, size). X in tool axes (left, back, up)."""
import numpy as np, os; UP = float(os.environ.get("UPS", "0"))
def at(X, shot, zoom=2.863, size=3200, fov=float(__import__('os').environ.get('FOV', '30')), x0=0.):
    a, dist, up, mid = shot; X = np.asarray(X, float); G = np.stack([X[..., 0], X[..., 2], -X[..., 1]], -1) * .9592 + [0, UP, 0]; eye = np.array([x0 + np.sin(a) * dist, up, np.cos(a) * dist]); w = np.array([x0, mid, 0]) - eye; w /= np.linalg.norm(w); r = np.cross(w, [0, 1., 0]); r /= np.linalg.norm(r); u = np.cross(r, w); d = G - eye; z = d @ w; f = size / 2 / np.tan(np.radians(fov) / 2) * zoom
    return np.stack([size / 2 + (d @ r) / z * f, size / 2 - (d @ u) / z * f], -1).astype(np.float32), eye
