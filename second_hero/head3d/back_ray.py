"""Places of the side view in 3D, when it is known how far to her left they are."""
import numpy as np; from scipy.spatial.transform import Rotation as Rot; from scipy.optimize import least_squares
Q = np.load('/tmp/w/h3/fit8_depth.npz'); c0 = Q['M'].mean(0); ca, cb = Q['cams'][:7], Q['cams'][7:]
def cam(q, x): y = (np.atleast_2d(x) - c0) @ Rot.from_rotvec(q[:3]).as_matrix().T + q[3:6]; return y[:, :2] / y[:, 2:] * np.exp(q[6]) + 512
def eye(q): return c0 - Rot.from_rotvec(q[:3]).as_matrix().T @ q[3:6]
def place(q, px, x): return np.r_[x, least_squares(lambda v: cam(q, np.r_[x, v])[0] - px, [.05, 1.6]).x]
if __name__ == '__main__':
    print('eyes', eye(ca).round(3), eye(cb).round(3))
    for n, px, x in (('gather', (765, 470), .012), ('b1', (815, 455), .03), ('b2', (850, 520), .045), ('b3', (835, 590), .058), ('b4', (765, 670), .068), ('b5', (690, 745), .077), ('b6', (600, 815), .085), ('b7', (520, 885), .09), ('b8', (450, 955), .092), ('nape hairline', (650, 600), .03), ('ear top hair', (510, 435), .072), ('behind ear low', (620, 560), .06), ('hair back', (787, 400), 0), ('hair top', (515, 88), 0), ('hair front', (272, 235), 0), ('neck back', (663, 640), 0)):
        r = place(cb, px, x); d = r - [0, .004, 1.655]; print(n.ljust(15), r.round(4), 'az', np.degrees(np.arctan2(d[0], -d[1])).round(0), 'el', np.degrees(np.arctan2(d[2], np.hypot(*d[:2]))).round(0))
