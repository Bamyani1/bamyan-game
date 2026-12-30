"""Where the camera of the approved portrait stood, and the outline of her hair in it: front.py <fit folder> <portrait> <out.npz>"""
import bpy, sys; sys.path[:0] = ['/tmp/w/janpy', '/tmp/w/h3']
import linesher, numpy as np, cv2, skin
W, pic, out = sys.argv[1:4]; H = skin.Head(f'{W}/body.npz', f'{W}/face3.npz', 256); im = cv2.imread(pic)[:, :, ::-1]; h, w = im.shape[:2]
m = skin.marks('/tmp/w/models/face_landmarker.task', im); iris = {k: c + [0, -r, 0] for k, (c, r) in H.ball.items()}
k = np.clip((H.mark_n @ np.array([0, -1., 0]) - .15) / .4, 0, 1); k[[i for q in skin.LIDS for i in q]] *= .3; k[skin.LIPS + skin.INNER] *= 0
cam = skin.Camera(np.r_[H.mark, [iris['R'], iris['L']]], np.r_[m[:468], m[[468, 473]]], (h, w), np.r_[k, 6, 6]); hair, sk = skin.kinds('/tmp/w/models/selfie_multiclass_256x256.tflite', im)
wall = np.median(im[20:120, 40:400].reshape(-1, 3), 0); M = (cv2.GaussianBlur(np.abs(im.astype(np.float32) - wall).max(2), (0, 0), 1.6) > 36).astype(np.uint8); r = int(cam.size * .0026); M = cv2.morphologyEx(M, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1,) * 2))
c = cam(np.array([[0, .004, 1.655]]))[0, :2]; th = np.radians(np.arange(-110, 111, 2.)); R = []
for a in th:
    q = np.arange(0, 1200); x, y = c[0] + np.sin(a) * q, c[1] - np.cos(a) * q; ok = (x >= 0) & (x < w) & (y >= 0) & (y < h); v = M[y[ok].astype(int), x[ok].astype(int)]; R.append(np.where(v > 0)[0].max())
R = np.array(R, float); np.savez(out, q=cam.q, mid=cam.mid, c=cam.c, size=cam.size, eye=cam.eye, at=c, th=th, r=R, hair=hair.astype(np.float16), pic=pic, move=skin.lay(H, dict(file=pic, lines='f3', smooth=6), '/tmp/w/models/face_landmarker.task', '/tmp/w/models/selfie_multiclass_256x256.tflite')['move'].astype(np.float32)); print('px per mm', cam.size / 1000, 'away', cam.q[5], (R / cam.size * 1000).round(0)[::5])
