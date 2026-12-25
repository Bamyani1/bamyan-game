"""before sim.py: the dress hangs from the neck and the shoulder seams, which lie lower than on a man: pin.py <prep.npz>"""
import sys, numpy as np
Z = dict(np.load(sys.argv[1])); v = Z['shirt_v']; top = v[:, 1].max(); neck = np.clip((v[:, 1] - top + .05) / .03, 0, 1) * (np.hypot(v[:, 0], v[:, 2] + .03) < .14); Z['shirt_pin'] = np.maximum(Z['shirt_pin'], neck); np.savez(sys.argv[1], **Z); print('held', (Z['shirt_pin'] > 0).sum(), 'of', len(v))
