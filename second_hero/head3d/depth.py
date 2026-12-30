"""How deep her face is, read from the views; the front picture stays as it is, because every point only moves on its ray to the front camera. depth.py <in folder> <out folder>"""
import bpy, sys, os, shutil; sys.path[:0] = ['/tmp/w/janpy', '/tmp/w/h3', '/tmp/w/h3/head']
import linesher, numpy as np, cv2, skin, mass; from rounder import rounder; from scipy.optimize import least_squares; from scipy.spatial import cKDTree; from scipy.spatial.transform import Rotation as Rot; from scipy.interpolate import RBFInterpolator
I, O = sys.argv[1:3]; H = skin.Head(I + '/body.npz', I + '/face3.npz', 64); p0 = H.p.copy(); r0 = rounder(H); z = np.load(I + '/face3.npz'); mk = lambda p: (p[z['mark_face']] * z['mark_weight'][..., None]).sum(1); M = mk(r0); N = (skin.normals(r0, H.tri)[z['mark_face']] * z['mark_weight'][..., None]).sum(1); eye = mass.Z['eye']; import lines
for k, (o_, i_) in dict(R=(33, 133), L=(263, 362)).items(): q = r0[H.lid[k][:, lines.EDGE]]; q = q[np.argsort(np.abs(q[:, 0]))]; M[i_], M[o_] = q[0], q[-1]; print('corners', k, q[0].round(4), q[-1].round(4))
ray = lambda x: (eye - x) / np.linalg.norm(eye - x, axis=-1, keepdims=True)
im = cv2.imread('/tmp/w/views/head_left34_braid_t4.png')[:, :, ::-1].copy(); m34 = skin.marks('/tmp/w/models/face_landmarker.task', im)[:468]; line = np.load('side_line.npy')
mid = [10, 151, 9, 8, 168, 6, 197, 195, 5, 4, 1, 19, 94, 2, 164, 0, 11, 12, 13, 14, 15, 16, 17, 18, 200, 199, 175, 152]; X = M[mid].copy(); wm = np.array([.6, .8, .7, .7, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, .4, 0, 0, .4, 1, 1, 1, 1, 1, 1, 1])
own = [(263, (299, 441), 1.5, 1.), (291, (257, 619), 1., 1.), (358, (249, 540), 1., .7), (12012, (540, 422), .6, 1.), (12072, (505, 577), .6, 1.), (12018, (583, 484), .3, 1.)]; ear = [k for k, q in enumerate(own) if q[0] > 468]
earR = [int(np.unique(H.quads)[np.argmin(np.linalg.norm(r0[np.unique(H.quads)] - r0[q[0]] * [-1, 1, 1], axis=1))]) for q in own[3:]]; BR = r0[earR]; tR = np.array([(322, 420), (372, 585), (282, 485)], float); wR = np.array([.8, .8, .8])
mirror = np.array([np.argmin(np.linalg.norm(M - q * [-1, 1, 1], axis=1)) for q in M]); near = cKDTree(M).query(M, 9)[1][:, 1:]
def cam(q, x): y = (x - M.mean(0)) @ Rot.from_rotvec(q[:3]).as_matrix().T + q[3:6]; return y[:, :2] / y[:, 2:] * np.exp(q[6]) + 512
def begin(yaw, far, size, at): base = np.array([[1., 0, 0], [0, 0, -1.], [0, 1., 0]]) @ Rot.from_euler('z', yaw).as_matrix(); return np.r_[Rot.from_matrix(base).as_rotvec(), (np.array(at) - 512) / size, far, np.log(size * far)]
# her right side shows in the turned view, her left in the side view
qa = begin(np.radians(35), 1.24, 2900, m34.mean(0)); qb = begin(-np.radians(90), 1.24, 2580, (300, 560)); sa, sb = 2900, 2580
B0 = np.array([M[263], M[291], M[358], *[r0[q[0]] for q in own[3:]]]); neck = np.array([[0, np.interp(1.522, [1.505, 1.52], [-.0375, -.0435]), 1.522], [0, .0603, 1.505]]); seen0 = None
nM = len(M); e34 = np.isin(np.arange(nM), [i for q in skin.LIDS for i in q])
def unpack(v): return v[:nM], v[nM:nM + 3], v[nM + 3], v[nM + 4:nM + 11], v[nM + 11:nM + 18]   # own depth of each mark, ears, stretch, two cameras
def deep(v): d, e, a, _, _ = unpack(v); return d + a * (-M[:, 1] - .015), e
def off(v, full=False):
    d, e, a, ca, cb = unpack(v); D, _ = deep(v); W = M + ray(M) * D[:, None]; ua = cam(ca, W); R = Rot.from_rotvec(ca[:3]).as_matrix(); vis = K34
    B = np.array([W[263], W[291], W[358], *(B0[3:] + ray(B0[3:]) * e[:, None])]); ub = cam(cb, B); um = cam(cb, W[mid]); dn = ((um - P_) * N_).sum(1); tg = np.array([q[1] for q in own], float); wx, wy = (np.array([q[k] for q in own]) for k in (2, 3)); un = cam(cb, neck); uR = cam(ca, BR + ray(BR) * e[:, None])
    f = [((ua - m34) * vis[:, None] / sa * 1000 * .35).ravel(), dn * wm / sb * 1000 * 1.6, (ub[:, 0] - tg[:, 0]) * wx / sb * 1000, (ub[:, 1] - tg[:, 1]) * wy / sb * 1000, ((uR - tR) * wR[:, None]).ravel() / sa * 1000, (un[:, 0] - [405, 666]) / sb * 1000 * .5, (um[27, 1] - 718)[None] / sb * 1000, (D - D[near].mean(1)) * 1000 * .5, d * 1000 * .06, (D - D[mirror]) * 1000 * .7, [(e[0] - e[1]) * 200, (e[2] - e[0]) * 200], (cb[:3] - qb[:3]) * 25, [(ca[5] - 1.24) * 25, (cb[5] - 1.24) * 40]]
    if full: return W, B, ua, ub, um, dn, uR
    return np.concatenate([np.asarray(q, float).ravel() for q in f])
v = np.r_[np.zeros(nM + 3), .1, qa, qb]; tr = cKDTree(line); tan = np.gradient(line, axis=0); tan /= np.linalg.norm(tan, axis=1, keepdims=True); nor = np.c_[tan[:, 1], -tan[:, 0]]
P_, N_ = line[:28], nor[:28]; from scipy.sparse import lil_matrix
for it in range(7):
    D, _ = deep(v); W = M + ray(M) * D[:, None]; ca, cb = v[-14:-7], v[-7:]; R = Rot.from_rotvec(ca[:3]).as_matrix(); toward = -(N @ R.T)[:, 2]; K34 = np.clip((toward - .2) / .4, 0, 1) * np.where(e34, 0, 1) * np.where(np.isin(np.arange(nM), [129, 358, 98, 327, 48, 278, 219, 439]), 1.6, 1); K34[[33, 133, 263, 362]] = [1.5, 1, 0, .6]; um = cam(cb, W[mid])
    if it == 0: print('ear before', (cam(ca, BR) - tR).round(0).tolist())
    if it == 0: s = np.interp(um[:, 1], [um[0, 1], um[-1, 1]], [270, 712]); i = [np.argmin(abs(line[:, 1] - y) + (line[:, 0] > 330) * 99) for y in s]
    else: i = tr.query(um)[1]
    P_, N_ = line[i], nor[i]; r = least_squares(off, v, x_scale=np.r_[np.full(nM + 3, .002), .05, np.tile([.02, .02, .02, .01, .01, .1, .05], 2)], loss='soft_l1', f_scale=2., max_nfev=12); v = r.x; W, B, ua, ub, um, dn, uR = off(v, True)
    print(it, 'cost', round(r.cost, 1), 'turned view off mm', round(float((np.linalg.norm(ua - m34, axis=1) * K34).sum() / K34.sum() / sa * 1000), 2), 'outline off mm', round(float(np.abs(dn * (wm > 0)).mean() / sb * 1000), 2), 'stretch', v[nM + 3].round(3), 'ears mm', (v[nM:nM + 3] * 1000).round(1), flush=True)
D, e = deep(v); turn = lambda c: (Rot.from_rotvec(c[:3]).as_matrix() @ np.array([0, -1, 0])).round(3)
print('front of the head seen from the turned view', turn(v[-14:-7]), 'from the side', turn(v[-7:]), 'far', v[-9].round(2), v[-2].round(2), 'side places off px', (ub - np.array([q[1] for q in own])).round(0).tolist())
name = dict(brow=9, root=168, tip=4, under=2, upper=0, lower=17, fold=18, chin=199, low=152, canthusL=263, canthusR=33, wingL=358, wingR=129, cheekL=425, cheekR=205, sideL=454, sideR=234); print('her right ear in the turned view off px', (uR - tR).round(0).tolist()); [cv2.circle(im, tuple(a.astype(int).tolist()), 4, (255, 0, 0), -1) for a in uR]; print({k: round(float(D[i]) * 1000, 1) for k, i in name.items()})
np.savez(O + '_depth.npz', D=D, e=e, M=M, B=B0, cams=v[-14:], W=W); o = im.copy(); s = cv2.imread('/tmp/w/views/head_left_braid_t4.png')[:, :, ::-1].copy()
for a, b in zip(ua, m34): cv2.line(o, tuple(a.astype(int).tolist()), tuple(b.astype(int).tolist()), (255, 0, 0), 1); cv2.circle(o, tuple(a.astype(int).tolist()), 1, (0, 255, 0), -1)
for a in cam(v[-7:], W): cv2.circle(s, tuple(a.astype(int).tolist()), 1, (0, 255, 0), -1)
for a in np.r_[um, ub, cam(v[-7:], neck)]: cv2.circle(s, tuple(a.astype(int).tolist()), 3, (255, 0, 0), -1)
for a in cam(v[-7:], M[mid]): cv2.circle(s, tuple(a.astype(int).tolist()), 2, (0, 0, 255), -1)
cv2.imwrite('/tmp/w/t4/depth.jpg', np.hstack([o, s])[:, :, ::-1])
bad = np.linalg.norm(ua - m34, axis=1); [print('worst', i, M[i].round(4), W[i].round(4), ua[i].round(0), m34[i].round(0), round(float(K34[i]), 2)) for i in np.argsort(-bad * (K34 > .1))[:14]]; print('balls', H.ball)
# the whole head follows: every point on its own ray, the eyes as one piece with their lids
import lines; lidm = [i for q in skin.LIDS for i in q if i not in (33, 133, 263, 362)]; ok = np.setdiff1d(np.arange(nM), lidm + [13, 14, 11, 16]); used = np.unique(H.quads); rest = used[(r0[used, 1] > .035) | (r0[used, 2] < 1.492) | (r0[used, 2] > 1.735)]; rest = np.random.default_rng(0).choice(rest, 260, replace=False)
eL, eR = [q[0] for q in own[3:]], earR; C = np.r_[M[ok], r0[eL], r0[eR], r0[rest]]; val = np.r_[D[ok], e, e, np.zeros(len(rest))]; _, first = np.unique(np.round(C, 4), axis=0, return_index=True); F = RBFInterpolator(C[first], val[first], kernel='linear', smoothing=.0022, neighbors=90)
near_ = p0[:, 2] > 1.44; f = np.zeros(len(p0)); f[near_] = F(p0[near_])
for k in 'LR':
    c = H.ball[k][0]; g = np.hypot(p0[:, 0] - c[0], (p0[:, 2] - c[2]) * 1.15); rim = r0[H.lid[k][:, lines.EDGE]]; one = F(rim).mean(); b = np.clip((g - .0165) / .013, 0, 1); b = b * b * (3 - 2 * b); own_ = (p0[:, 1] < -.05) & (g < .0295) & near_; f[own_] = (one * (1 - b) + f * b)[own_]; print('eye', k, 'as one piece moves mm', round(float(one) * 1000, 2), 'its corners would', (F(M[[33, 133] if k == 'R' else [263, 362]]) * 1000).round(1))
p = p0 + ray(p0) * f[:, None]; shutil.copytree(I, O, dirs_exist_ok=True); zz = dict(np.load(I + '/body.npz')); q = zz['points']; zz['points'] = np.c_[p[:, 0], p[:, 2], -p[:, 1]].astype(q.dtype); np.savez(O + '/body.npz', **zz)
r1 = rounder(H, p); a, b = mass.cam(r0[used]), mass.cam(r1[used]); fr = r0[used, 1] < -.03; print('moves mm', (f.min() * 1000).round(1), (f.max() * 1000).round(1), 'front picture shifts px at most', np.linalg.norm(a - b, axis=1)[fr].max().round(2))
