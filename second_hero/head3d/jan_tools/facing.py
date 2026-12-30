"""Reads out of a picture which way the skin faces at every point: for fit.py, which turns his head's surface that way, and paint.py, which takes folds and wrinkles from it.

The reading is done by DAViD of Microsoft (MIT licence), normal-model-vitl16_384.onnx from github.com/microsoft/DAViD.
What has been read waits beside the model for the next time.
"""

import hashlib
import os

import cv2
import numpy as np

SEES = 512  # pixels
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


class Reader:
    def __init__(self, model):
        self.model, self.run = model, None

    def _see(self, part):
        """A square part of a picture, red first; gives right, down and away."""
        a = cv2.resize(part, (SEES, SEES), interpolation=cv2.INTER_AREA)[:, :, ::-1].astype(np.float32) / 255
        if self.run is None:
            import onnxruntime

            self.run = onnxruntime.InferenceSession(self.model, providers=["CPUExecutionProvider"])
        n = unit(self.run.run(None, {"input": a.transpose(2, 0, 1)[None]})[0][0].transpose(1, 2, 0)) * np.float32([1, -1, -1])
        return cv2.resize(n, part.shape[1::-1], interpolation=cv2.INTER_CUBIC)

    def __call__(self, picture, tile=0):
        """tile: also looks closer, at squares of so many pixels, for lids, lips and fine folds."""
        picture = np.ascontiguousarray(picture)
        kept = f"{self.model}.{hashlib.md5(picture.tobytes()).hexdigest()[:12]}.{tile}.npy"
        if not os.path.exists(kept):
            np.save(kept, self._read(picture, tile).astype(np.float16))
        return np.load(kept).astype(np.float32)

    def _read(self, picture, tile):
        h, w = picture.shape[:2]
        m = max(h, w)
        n = self._see(cv2.copyMakeBorder(picture, 0, m - h, 0, m - w, cv2.BORDER_REPLICATE))[:h, :w]
        if not tile:
            return unit(n)
        low = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
        near, sure, c = np.zeros_like(n), np.zeros((h, w, 1), np.float32), np.hanning(tile + 2)[1:-1].astype(np.float32)
        c = np.outer(c, c)[..., None] + 1e-4
        for y in sorted({min(y, h - tile) for y in range(0, h, tile // 2)}):
            for x in sorted({min(x, w - tile) for x in range(0, w, tile // 2)}):
                at, t = np.s_[y : y + tile, x : x + tile], self._see(picture[y : y + tile, x : x + tile])
                near[at] += (t - low(t, tile / 50)) * c
                sure[at] += c
        return unit(low(n, tile / 50) + near / sure + 0.5 * (n - low(n, tile / 120)))  # the broad forms of the whole, the close look, and the skin
