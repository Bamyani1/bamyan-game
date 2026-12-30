"""The places where the points of the head end up after the rounding of the finer mesh, so that shape and paint are made for what is seen."""
import numpy as np, wear
def rounder(H,p=None):
    p=H.p if p is None else p; used,f=np.unique(H.quads,return_inverse=True); f=f.reshape(-1,4); q=wear.Piece('r',p[used],[list(dict.fromkeys(a)) for a in f.tolist()],np.ones((len(used),1)),['-']).finer(1).points[:len(used)]; o=p.copy(); o[used]=q; return o
