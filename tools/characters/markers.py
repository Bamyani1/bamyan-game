"""Recorded skin markers (c3d) of the runners of the University of Bath, turned into bones: gives the same kind of recording as read_bvh, with our own names of the bones.
The dataset has no marker on the head and none beyond the wrist: the head is held calm over the chest, the hand goes on from the forearm."""
import struct
from motion import *

def read_c3d(f, fps):
    """Names of the markers and their places (frames, markers, 3), metres, NaN where one was not seen; smoothed before moments are left out."""
    b = np.memmap(f, 'u1', 'r'); h = b[:512].tobytes(); first, analog = struct.unpack('<HH', h[2:6]); rate, = struct.unpack('<f', h[20:24]); start = (struct.unpack('<H', h[16:18])[0] - 1) * 512
    p = b[(h[0] - 1) * 512:start].tobytes(); i, groups, found = 4, {}, {}
    while i < len(p) and p[i]:
        size, group = struct.unpack('bb', p[i:i + 2]); j = i + 2 + abs(size); name = p[i + 2:j].decode('latin1'); step, = struct.unpack('<h', p[j:j + 2])
        if group < 0: groups[-group] = name
        elif name.startswith(('LABELS', 'UNITS')):
            n = p[j + 3]; d = p[j + 4:j + 4 + n]; k = j + 4 + n; found[group, name] = [p[k + q * d[0]:k + (q + 1) * d[0]].decode('latin1').strip() for q in range(d[1] if n > 1 else 1)]
        if not step: break
        i = j + step
    X = {(groups[g], k): v for (g, k), v in found.items()}; names = [x for k in ('LABELS', *(f'LABELS{i}' for i in range(2, 9))) for x in X.get(('POINT', k), [])]
    wide = first * 4 + analog; n = (len(b) - start) // (wide * 4); D = np.memmap(f, '<f4', 'r', offset=start, shape=(n, wide))[:, :first * 4]; D = np.array(D, 'f4').reshape(n, first, 4); P = D[..., :3].astype(float)
    P[D[..., 3] < 0] = np.nan; P *= 0.001 if X['POINT', 'UNITS'][0] == 'mm' else 1
    for m in range(first): fill(P[:, m], rate / 5)
    P = gaussian_filter1d(P, rate / 90, axis=0); at = np.arange(0, n - 1, rate / fps); return names, P[np.round(at).astype(int)]

def fill(p, most):
    """Short gaps are bridged in place, long ones stay."""
    good = np.isfinite(p[:, 0])
    if good.all() or good.sum() < 2: return
    k = np.flatnonzero(good)
    for a, b in runs(~good, 1):
        if a > 0 and b < len(p) and b - a < most: p[a:b] = np.stack([np.interp(np.arange(a, b), k, p[k, c]) for c in range(3)], -1)

def fit(S, P):
    """How a rigid group of markers S (n, 3) has moved to P (frames, n, 3): turn and place; markers that were not seen are left out."""
    w = np.isfinite(P[..., 0]).astype(float)[..., None]; Z = np.where(w > 0, P, 0); k = np.maximum(1e-9, w.sum(1)); a = (S * w).sum(1) / k; b = Z.sum(1) / k
    U, _, V = np.linalg.svd(np.einsum('fni,fnj->fij', (Z - b[:, None]) * w, (S - a[:, None]) * w)); d = np.sign(np.linalg.det(U @ V)); U[..., 2] *= d[:, None]; R = U @ V; R[w[..., 0].sum(1) < 3] = np.nan
    return R, b - np.einsum('fij,fj->fi', R, a)

def aim(R, v, to):
    """R, turned the shortest way so that the direction v of the rest pose points along `to`."""
    return between(np.einsum('fij,j->fi', R, v), to) @ R
def frame(up, side):
    """A turn from a main direction and one roughly across it."""
    y = unit(up); z = unit(np.cross(side, y)); return np.stack([np.cross(y, z), y, z], -1)
def part(R, k):
    """The turn R, only k of the way."""
    q = m2q(R); q = q * np.where(q[..., 3:] < 0, -1, 1); a = np.arccos(np.clip(q[..., 3:], -1, 1)); s = np.sin(a); return q2m(np.where(s < 1e-6, [0, 0, 0, 1.], np.concatenate([q[..., :3] / np.maximum(s, 1e-9) * np.sin(a * k), np.cos(a * k)], -1)))

def read_markers(f, still, fps=FPS, belt=0.0):
    """A run on a treadmill whose belt goes `belt` m/s, as a run over the ground; `still`: the same person standing."""
    room = lambda P: P[..., [1, 2, 0]]                    # there x is ahead and z up
    n0, S = read_c3d(still, 50); n1, M = read_c3d(f, fps); S = room(S); calm = np.nanmedian(S[:250], axis=0); s = lambda k: calm[n0.index(k)]; M = room(M); d = lambda k: M[:, n1.index(k)] if k in n1 else np.full((len(M), 3), np.nan); T = len(M)
    group = lambda *k: fit(np.array([s(x) for x in k]), np.stack([d(x) for x in k], 1)); put = lambda g, p: np.einsum('fij,j->fi', g[0], p) + g[1]; mid = lambda *p: sum(p) / len(p)
    R = {}; p0 = {}; P = {}; hips = group('LASIS', 'RASIS', 'LPSIS', 'RPSIS'); R['Pelvis'] = hips[0]
    front, wide = mid(s('LASIS'), s('RASIS')), np.linalg.norm(s('LASIS') - s('RASIS'))
    for S_, o in (('L', 1), ('R', -1)):
        t = group(*(f'{S_}TH{i}' for i in range(1, 5)), f'{S_}FLE'); c = group(*(f'{S_}SK{i}' for i in range(1, 5)), f'{S_}FAL')
        hip = front + wide * np.array([0.36 * o, -0.30, -0.19]); knee = mid(s(f'{S_}FLE'), s(f'{S_}FME')); ankle = mid(s(f'{S_}FAL'), s(f'{S_}TAM')); ball = mid(s(f'{S_}5MTP'), s(f'{S_}1MTP'))   # the middle of the hip joint after Bell and others, 1990
        H = put(hips, hip); K = mid(put(t, knee), put(c, knee)); A = put(c, ankle); lost = np.isnan(K[:, 0]); K[lost] = put(c, knee)[lost]
        foot = group(f'{S_}CAL', f'{S_}B5MTP', f'{S_}PT', f'{S_}FT1', f'{S_}FT2', f'{S_}FT5'); R[f'{S_}_Thigh'] = aim(np.where(np.isnan(t[0]), c[0], t[0]), knee - hip, K - H); R[f'{S_}_Calf'] = aim(c[0], ankle - knee, A - K); R[f'{S_}_Foot'] = foot[0]
        toe = np.einsum('fji,fj->fi', foot[0], d(f'{S_}HAL') - put(foot, ball)); rest = s(f'{S_}HAL') - ball; bend = np.arctan2(toe[:, 1], toe[:, 2]) - np.arctan2(rest[1], rest[2]); R[f'{S_}_Toe0'] = foot[0] @ rot('x', -np.clip(bend, -0.3, 1.1))
        p0.update({f'{S_}_Thigh': hip, f'{S_}_Calf': knee, f'{S_}_Foot': ankle, f'{S_}_Toe0': ball}); P.update({f'{S_}_Thigh': H, f'{S_}_Calf': K, f'{S_}_Foot': A, f'{S_}_Toe0': put(foot, ball)})
    top = lambda g: mid(g('SJN'), g('CV7')); base, Base = mid(s('LPSIS'), s('RPSIS')), mid(d('LPSIS'), d('RPSIS'))
    chest = frame(top(d) - Base, d('LSAJ') - d('RSAJ')) @ frame(top(s) - base, s('LSAJ') - s('RSAJ')).T; tilt = group('SJN', 'CV7', 'LSAJ', 'RSAJ')[0]; chest = part(tilt @ np.swapaxes(chest, -1, -2), 0.5) @ chest
    for k, b in ((0.25, 'Spine'), (0.6, 'Spine1'), (1, 'Spine2')): R[b] = part(chest @ np.swapaxes(hips[0], -1, -2), k) @ hips[0]
    calmer = m2q(chest); calmer *= np.where((calmer * calmer[:1]).sum(-1, keepdims=True) < 0, -1, 1); calmer = q2m(unit(gaussian_filter1d(calmer, fps * 0.35, axis=0))); R['Head'] = part(chest @ np.swapaxes(calmer, -1, -2), 0.15) @ part(calmer, 0.35); R['Neck'] = part(R['Head'] @ np.swapaxes(chest, -1, -2), 0.5) @ chest
    p0.update(Pelvis=mid(p0['L_Thigh'], p0['R_Thigh']) + [0, 0.08, 0], Spine=base + [0, 0.08, 0.04], Spine1=base + [0, 0.2, 0.05], Spine2=base + [0, 0.32, 0.05], Neck=top(s) + [0, 0.02, -0.02], Head=top(s) + [0, 0.12, 0])
    for S_, o in (('L', 1), ('R', -1)):
        # the shoulder joint lies 5 cm under the top of the shoulder, the elbow 3.5 cm inside of its marker, on the axis the forearm turns about
        inner, tip, sh = top(s) + [0.03 * o, -0.02, 0], s(f'{S_}SAJ'), s(f'{S_}SAJ') + [-0.01 * o, -0.05, 0]; Sh = d(f'{S_}SAJ') + np.einsum('fij,j->fi', chest, sh - tip); In = top(d) + np.einsum('fij,j->fi', chest, inner - top(s)); W, w = mid(d(f'{S_}RSP'), d(f'{S_}USP')), mid(s(f'{S_}RSP'), s(f'{S_}USP'))
        E, e = d(f'{S_}HLE'), s(f'{S_}HLE'); out = unit(np.cross(E - Sh, W - E)) * -o; elbow, El = e - [0.035 * o, 0, 0], E - out * 0.035; hinge = lambda a, h: frame(-a, h)
        R[f'{S_}_Clavicle'] = aim(chest, sh - inner, Sh - In); R[f'{S_}_UpperArm'] = hinge(El - Sh, out * o) @ hinge(elbow - sh, np.array([1., 0, 0])).T; R[f'{S_}_Forearm'] = frame(El - W, (d(f'{S_}USP') - d(f'{S_}RSP'))) @ frame(elbow - w, s(f'{S_}USP') - s(f'{S_}RSP')).T; R[f'{S_}_Hand'] = R[f'{S_}_Forearm']
        p0.update({f'{S_}_Clavicle': inner, f'{S_}_UpperArm': sh, f'{S_}_Forearm': elbow, f'{S_}_Hand': w})
    far = np.arange(T)[:, None] / fps * belt * np.array([0, 0, 1.]); P0 = np.zeros((T, len(BODY), 3))
    for k, v in P.items(): P0[:, I[k]] = v + far
    return dict(names=BODY, R=np.stack([R[b] for b in BODY], 1), P=P0, R0=np.broadcast_to(np.eye(3), (len(BODY), 3, 3)), p0=np.stack([p0[b] for b in BODY]))
SELF = {b: b for b in BODY}
