"""Laila's body for the clothes: the one under her head, with shoulders as wide as in the approved pictures.

python3 body.py <body.npz of the head> <out.npz>
The shoulder joints move in, the arms go with them, the neck stays as the head needs it."""
import sys
import numpy as np

IN = 0.020  # metres each shoulder moves towards the middle

def main(src, out):
    z = dict(np.load(src, allow_pickle=True)); names = [str(n)[6:] for n in z['names']]; move = np.zeros(len(names))
    for i, n in enumerate(names):
        s = 1 if n[0] == 'L' else -1
        if n[:2] in ('L_', 'R_'): move[i] = -s * IN * (0.35 if 'Clavicle' in n else 1 if any(k in n for k in ('UpperArm', 'Forearm', 'Hand', 'Finger')) else 0)
    at = np.where(['Clavicle' in n for n in names], 0, move); z['bind'] = z['bind'].copy(); z['bind'][:, 0, 3] += at
    z['points'] = z['points'].copy(); z['points'][:, 0] += z['weights'] @ move
    np.savez_compressed(out, **z)

if __name__ == '__main__': main(*sys.argv[1:])
