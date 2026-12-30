"""Middle line of the braid in the space of the game's figure, 8 points: nodes.py <out.json>"""
import sys, json, numpy as np; sys.path[:0] = ['/tmp/w/h3', '/tmp/w/h3/head']; import page
w = page.game(np.load('/tmp/w/h3/braid_way.npy')); d = w[-1] - w[-2]; w = np.r_[w, [w[-1] + d / np.linalg.norm(d) * .035]]
from scipy.interpolate import CubicSpline
t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(w, axis=0), axis=1))]; f = CubicSpline(t, w); n = f(np.linspace(0, t[-1], 8)); json.dump(n.round(4).tolist(), open(sys.argv[1], 'w')); print(n.round(3).tolist(), 'long', t[-1].round(3))
