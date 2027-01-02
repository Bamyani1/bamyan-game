"""Over walls with Ajian's movements: vaults on one and on two hands, a hurdle without hands, a step over a beam, the jump on the spot and the landings. Writes characters/ajian/vault.bin and .json.
OMP_NUM_THREADS=1 <python> vault.py"""
import sys, json, subprocess
from base import *
FAR, HOLD = .24, 7   # where the palm lies, metres past the near edge, and for how many rows at least
DEEP = .30   # metres of wall in every clip: their feet are clear of all of it, so a thinner one is no trouble

def apart(jobs):
    """Clips of another family of theirs: one process makes only one family."""
    return json.loads(subprocess.run([sys.executable, __file__, json.dumps(jobs)], check=True, capture_output=True, text=True).stdout.splitlines()[-1])
def wall(d, k):
    """Near side, far side and top of what they get over, in our size."""
    c, s = next((p['c'], p['size']) for p in d['props']['environment']['parts'] if .08 < p['c'][1] and p['size'][2] < .6 and p['size'][0] > 1); return (c[2] - s[2] / 2) * k, (c[2] + s[2] / 2) * k, (c[1] + s[1] / 2 + .009) * k
def stands(X, hip, s):
    """Rows in which this foot is on the ground and stays there."""
    f, t = X[:, I[s + '_Foot']], X[:, I[s + '_Toe0']]; v = np.linalg.norm(np.gradient(t[:, [0, 2]], axis=0), axis=1) * FPS
    return (t[:, 1] - sk.p0[I['L_Toe0'], 1] < .04) & (v < .25 * np.median(np.abs(np.gradient(hip[:, 2]))) * FPS + .35)
def lean(R, hip, goals, hands, i, j):
    """The trunk bends towards what the hands hold, so far that the arms reach it: their shoulders are lower and come nearer to the wall."""
    for _ in range(4):
        X = sk.fk(R, hip); S = np.mean([X[:, I[s + '_UpperArm']] for s in hands], 0); g = np.mean(goals, 0); o = X[:, I['Spine']]; arm = .53 if len(hands) < 2 else .52
        need = np.maximum(0, np.linalg.norm(g - S, axis=1) - arm); need *= (np.arange(len(R)) >= i) & (np.arange(len(R)) < j); ax = unit(np.cross(S - o, g - S)); ang = np.clip(need / np.linalg.norm(S - o, axis=1), 0, .3); ang = np.maximum(soft(ang, 2), ang * 0)
        for b in BODY:
            part = {'Pelvis': 0, 'Spine': .33, 'Spine1': .66, 'Neck': .6, 'Head': .35}.get(b, 0 if b[2:] in ('Thigh', 'Calf', 'Foot', 'Toe0') else 1)
            if part: h = ang * part / 2; R[:, I[b]] = q2m(np.concatenate([ax * np.sin(h)[:, None], np.cos(h)[:, None]], 1)) @ R[:, I[b]]
def high(R, hip, a, b, top, more):
    """Their feet over a beam of 29 cm, raised for one that is `more` higher: the foot, and the hips as long as it is over it."""
    X = sk.fk(R, hip); legs = {s: X[:, I[s + '_Foot']].copy() for s in 'LR'}; up = np.zeros(len(hip))
    for s, g in legs.items():
        m = (g[:, 2] > a - .1) & (g[:, 2] < b + .08); g[:, 1] += np.clip(soft(np.maximum(0, top + .135 - g[:, 1]) * m, 1.1) * 1.15, 0, 1); k = np.clip(soft(m, 1.5), 0, 1); g[:, 0] += .05 * k * np.sign(sk.p0[I[s + '_Foot'], 0]); up = np.maximum(up, k)
    hip[:, 1] += up * .48 * more
    for n in range(5):
        for s, g in legs.items():
            solve(sk, R, hip, s, g); X = sk.fk(R, hip); low = np.max([np.maximum(0, top + c - X[:, I[f'{s}_{j}'], 1]) * (X[:, I[f'{s}_{j}'], 2] > a - .04) * (X[:, I[f'{s}_{j}'], 2] < b + .03) for j, c in (('Foot', .07), ('Toe0', .03))], 0)
            if n < 4: g[:, 1] += soft(low, .8) * 1.1
def over(d, hands='', before=14, after=12, beam=0):
    """One way over a wall. Kept on its spot: `z` metres the hips are past the near edge, `up` how high the whole of him is lifted, `top` the wall; off, land: rows in which the last foot leaves and the first one is down; `legs` both ankles under him, last: the last row in which he may begin, go: the row in which our own steps take over, `know` what that moment is known by in their store."""
    R, hip, t = body(d); a, b, top = wall(d, t.k)
    if beam: top += beam; high(R, hip, a, b, top, beam)
    X = sk.fk(R, hip); mid = int(np.argmin(np.abs(hip[:, 2] - (a + b) / 2))); on = {s: stands(X, hip, s) for s in 'LR'}
    off, push = max((int(np.flatnonzero(on[s][:mid]).max()), s) for s in 'LR'); land, foot = min((mid + int(np.flatnonzero(on[s][mid:]).min()), s) for s in 'LR'); touch = []; last = off + 4
    if beam:   # the second foot is the one that leaves last and comes down last
        foot = push = min('LR', key=lambda s: X[mid, I[s + '_Foot'], 2]); one = 'LR'['RL'.index(push)]; off = int(np.flatnonzero(on[push][:mid + 6]).max()); land = mid + 6 + int(np.flatnonzero(on[push][mid + 6:]).min()); last = int(np.flatnonzero(on[one][:off - 8]).max()) + 3
    for s in '' if beam else 'LR':   # no knee goes through the near corner: he comes up a little sooner and over it a little later
        for _ in range(3): k = sk.fk(R, hip)[:, I[s + '_Calf']]; m = np.minimum(np.minimum(top + .03 - k[:, 1], k[:, 2] - a + .05), .2) * (k[:, 2] < b) * (np.arange(len(hip)) > off); m = soft(np.maximum(m, 0), 1.2); hip[:, 1] += m * .7; hip[:, 2] -= m * .5
    for s in hands:
        p = t.at(SIDE[s] + 'MiddleProximal'); m = (np.abs(p[:, 1] - top) < .09) & (p[:, 2] > a - .04) & (p[:, 2] < b + .06); i, j = max(runs(m, 1), key=lambda r: r[1] - r[0]); x = float(p[i:j, 0].mean()); touch.append([s, i, j, round(x, 3), np.array([x - .04 * np.sign(x), top + .05, a + FAR - .085])])
    if touch: lean(R, hip, [c[4] for c in touch], [c[0] for c in touch], min(c[1] for c in touch) - 1, max(c[1] for c in touch) + HOLD)
    for c in touch:
        s, i, j, _, g = c; far = reach(R.copy(), hip, s, np.tile(g, (len(R), 1))); m = (far < .004) & (np.arange(len(R)) >= i - 2) & (np.arange(len(R)) < i + HOLD + 3); i, j = max(runs(m, 1), key=lambda r: r[1] - r[0]); c[1:3] = i, j; k = np.zeros(len(R)); k[i:j] = 1; reach(R, hip, s, np.tile(g, (len(R), 1)), np.clip(soft(k, 1.5) * 1.25, 0, 1))
    lo = off - before; hi = min(len(R), land + after); z = soft(hip[:, 2], 1.5) - a; y = soft(hip[:, 1], 1.5); n = np.arange(len(y)); base = np.interp(n, [off - 2, land + 1], [y[off - 2], y[land + 1]]); up = np.maximum(0, y - base) * ((n > off - 2) & (n < land + 1)); up = soft(up, 1) * (not beam)
    q = hip - np.stack([0 * z, up, z + a], 1); X = sk.fk(R, hip); go = land + (4 if beam else 7); v = lambda x: (x[go + 1] - x[go - 1]) * FPS / 2; o = np.array([0, 0, z[go] + a]); legs = np.concatenate([X[:, I['L_Foot']], X[:, I['R_Foot']]], 1) - np.tile(np.stack([0 * z, 0 * z, z + a], 1), 2); know = np.concatenate([X[go, I['L_Foot']] - o, X[go, I['R_Foot']] - o, v(X[:, I['L_Foot']]), v(X[:, I['R_Foot']]), v(hip)])
    clear = min(float((X[w, I[f'{s}_{j}'], 1] - top).min()) for s in 'LR' for j in ('Foot', 'Toe0') for w in [(X[:, I[f'{s}_{j}'], 2] > a - .03) & (X[:, I[f'{s}_{j}'], 2] < b + .03)] if w.any())
    return dict(R=R[lo:hi], hip=q[lo:hi], top=round(float(top), 3), z=z[lo:hi].round(3).tolist(), up=up[lo:hi].round(3).tolist(), off=off - lo, land=land - lo, go=go - lo, last=last - lo, push=push, foot=foot, speed=round(float(z[off] - z[off - 6]) * 5, 2), touch=[[s, int(i) - lo, int(j) - lo, x] for s, i, j, x, _ in touch], know=know.round(3).tolist(), legs=legs[lo:hi].round(3).ravel().tolist()), clear
def spring(height, up=None, down=None, deep=1.):
    """The jump on the spot, cut where the game leads the height itself: `up` from standing to the top, `down` from the first touch to standing; seconds of (stands | touches), deepest knees, (feet leave | half up again), end. deep: how much lower he goes in the knees than they do."""
    R, hip, _ = body(make('jump/Spring', height=height / K)); X = sk.fk(R, hip); m = feet(R, hip); air = np.flatnonzero(m > .012); off, touch = int(air[0]), int(air[-1]) + 1; y0 = hip[0, 1]
    if up: low = int(np.argmin(hip[:off, 1])); rows = [(low - 11, 0), (low, up[0]), (off, up[1]), (off + int(np.argmax(hip[off:touch, 1])), up[2])]
    else: low = touch + int(np.argmin(hip[touch:, 1])); rows = [(touch, 0), (low, down[0]), (low + 7, down[1]), (low + 16, down[2])]
    hip[:, 1] -= np.maximum(0, m); legs = {s: sk.fk(R, hip)[:, I[s + '_Foot']].copy() for s in 'LR'}; hip[:, 1] = y0 - (y0 - hip[:, 1]) * deep
    if deep > 1:
        for s in 'LR': solve(sk, R, hip, s, legs[s])
    R, hip = timed(R, hip, rows); return dict(R=R, hip=hip, moment=(up or down)[1])
def main():
    out = {}
    def put(name, d, **o):
        c, clear = over(d, **o); out[name] = c; i = c['off']; j = c['land']; print(f"{name:10s} top {c['top']:.2f} | {c['speed']:.1f} m/s, off on {c['push']} {-c['z'][i]:.2f} m before, {(j - i) / FPS:.2f} s in the air, down on {c['foot']} {c['z'][j]:.2f} m behind | hands {[(s, a, b, x) for s, a, b, x in c['touch']]} | feet {clear * 100:.0f} cm over it | {len(c['R'])} rows")
    for v in (2.75, 3.6, 4.95):
        for h in (.605, .69, .78, .87, .96): put(f'one_{h * 100:.0f}_{v * 10:.0f}', make('vault/QuickRail', height=h / K, speed=v / K, style='single', depth=DEEP / K), hands='R')
        for h in (.87, .96): put(f'two_{h * 100:.0f}_{v * 10:.0f}', make('vault/QuickRail', height=h / K, speed=v / K, style='double', depth=DEEP / K), hands='RL')
    low = [(h, v) for h in (.5, .6) for v in (3.0, 3.9, 4.95)]
    for (h, v), d in zip(low, apart([['flight/AirFree', dict(high=h / K, width=DEEP / K, speed=v / K, exit_speed=0., departure=0.)] for h, v in low])): put(f'none_{h * 100:.0f}_{v * 10:.0f}', d)
    low = [(h, v) for h in (.36, .43, .50) for v in (1.2, 1.9)]
    for (h, v), d in zip(low, apart([['across/AcrossFirst14', dict(high=.285 / K, width=.28 / K, speed=v / K)] for h, v in low])): put(f'step_{h * 100:.0f}_{v * 10:.0f}', d, before=28, beam=h - .293)
    for n, d in zip(('jump_start', 'land', 'land_hard'), apart([['!', dict(height=.18, up=(.2, .29, .5))], ['!', dict(height=.18, down=(.15, .42, .8333))], ['!', dict(height=.3, down=(.19, .5, .8333), deep=1.35)]])): d['R'], d['hip'] = np.array(d['R']), np.array(d['hip']); out[n] = d; print(f"{n:10s} {len(d['R'])} rows, hips {d['hip'][:, 1].round(2).tolist()}")
    save('vault', out)
if __name__ == '__main__':
    if len(sys.argv) > 1: print(json.dumps([make(p, **c) if p != '!' else {k: np.asarray(v).tolist() for k, v in spring(**c).items()} for p, c in json.loads(sys.argv[1])]))
    else: main()
