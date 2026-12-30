"""Paints Jan's skin: the approved pictures laid on his head, joined into one colour picture, one of the relief and one of the shine.

python paint.py <body.npz> <face3.npz> <face.task> <seg.tflite> <folder of the pictures> <f3.png> <out folder> [size=2048] [lay|join|all] [<model that reads how the skin faces, see facing.py>]
Writes face_col.jpg, face_nor.jpg and face_rough.jpg (red and green: shine; blue: how thin the skin is, for light from behind).
`lay` or `join` runs one half only; the laid pictures wait in <out folder>/laid.pkl.
"""

import pickle
import sys
import time

import cv2
import numpy as np

import eyepaint
import facing
import skin

LEFT, RIGHT = [0, 0, 1358, 1530], [1362, 0, 2720, 1530]
CLEAN = (1943, 1090, 2430, 1400)  # a patch of clean cheek in the close picture, for the pores
# the finder of marks fails from the side: places set by hand, in the right half of the tied-back picture
SIDE = [("iris", (391, 639), 4), (263, (462, 648), 1), (291, (385, 930), 1), (358, (365, 785), 1), (2, (292, 830), 1), (4, (242, 770), 1), (152, (370, 1102), 0.4), (334, (380, 545), 1), (168, (300, 610), 1), (17, (292, 955), 0.6), (0, (282, 885), 0.6), ((0.0847, 0.0086, 1.6453), (808, 610), 0.06), ((0.0830, 0.0267, 1.6216), (876, 682), 0.06), ((0.0765, 0.0120, 1.5980), (752, 850), 0.06), ((0.080, -0.0095, 1.613), (745, 742), 0.06)]


def views(folder, f3):
    v = lambda name, **k: dict(file=f"{folder}/{name}.jpg", **k)
    return {
        "eyes": v("eyes_close_2", lines="eyes", smooth=4),
        "f3": dict(file=f3, lines="f3", smooth=6, tile=720),
        "tied": v("head_tied_front_left_1", crop=LEFT, smooth=40, tile=720),
        "tleft": v("head_tied_front_left_1", crop=RIGHT, yaw=72, smooth=5, tile=720, points=SIDE),
        "t34": v("head_tied_34left_back_1", crop=LEFT, yaw=40, smooth=60, tile=720),
        "l34": v("head_34left_34right_1", crop=LEFT, yaw=40, smooth=60, tile=720),
    }


def main(body, face, task, seg, folder, f3, out, size=2048, part="", reader=None):
    t, size = time.time(), int(size)
    say = lambda *a: print(*a, f"{time.time() - t:.0f} s", flush=True)
    head = skin.Head(body, face, size)
    if part != "join":
        read = reader and facing.Reader(reader)
        laid = {n: skin.lay(head, v, task, seg, read) for n, v in views(folder, f3).items()}
        laid = {n: {k: r[k] for k in ("colour", "cos", "skin", "hair", "size", "facing") if k in r} for n, r in laid.items()}
        pickle.dump(laid, open(f"{out}/laid.pkl", "wb"))
        say("laid")
    else:
        laid = pickle.load(open(f"{out}/laid.pkl", "rb"))
    if part == "lay":
        return
    r = skin.join(head, laid)
    say("joined")
    grain = skin.pores(f"{folder}/eyes_close_2.jpg", CLEAN, head) * skin.square(head)
    made = skin.carved(head, laid, r) if reader else None
    normal, rough = skin.relief(head, r, grain, made)
    colour = skin.srgb(r["colour"] * np.exp(0.045 * grain * r["bare"])[..., None])
    write = lambda name, a: cv2.imwrite(f"{out}/{name}.jpg", (np.clip(a, 0, 1) * 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 94])
    write("face_col", colour[:, :, ::-1])
    write("face_nor", normal[:, :, ::-1])
    write("face_rough", np.dstack([skin.thin(head), rough, rough]))
    eyepaint.paint(body, face, f"{folder}/eyes_close_2.jpg", out)
    say("written")


if __name__ == "__main__":
    main(*sys.argv[1:])
