"""Contact strips of raw retargeted clips: 6 frames each. env CLIPS=comma list"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from retarget import *
s = reset(); mesh, arm = load(MALE); bind(mesh, arm); sk = Skel(arm); studio(230, 250, 4); os.makedirs(f'{W}/raw', exist_ok=True)
for n in os.environ['CLIPS'].split(','):
    c = rocket(sk, n) if n[:2] in ('m_', 'f_') else m2m(sk, n)
    write_action(arm, sk, c, n); X = c.fk(); print('@@', n, c.n, 'P', c.P[0].round(2), c.P[-1].round(2), 'minfoot', round(min(X[:, c.i('L_Toe0'), 2].min(), X[:, c.i('R_Toe0'), 2].min()), 3), flush=True)
    for k in range(6):
        f = int(round(k * (c.n - 1) / 5)); s.frame_set(f); p = c.P[f]
        shot(f'{W}/raw/{n}_{k}.png', yaw=50, target=(p[0], p[1], .8), dist=4.4, lens=50)
