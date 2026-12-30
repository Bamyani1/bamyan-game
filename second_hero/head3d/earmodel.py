"""Her ear as heights over the plane of its rim, in mm, traced from the side view. Places are in tenths of the crop: photo px = 450 + x / 6.667, 405 + y / 6.667."""
import numpy as np, cv2
from scipy.interpolate import RBFInterpolator, splprep, splev
OUT = [(420,200),(480,145),(570,115),(660,130),(740,185),(810,265),(860,360),(885,460),(882,560),(860,640),(820,740),(760,840),(690,920),(620,1000),(560,1060),(480,1115),(400,1145),(310,1140),(240,1105),(205,1050)]
LINES = [  # (points, heights in mm along them)
    (OUT, [-2.6] * 16 + [-2.6, -2.8, -3.2, -3.6]),
    ([(432,440),(428,340),(446,255),(492,195),(570,165),(650,182),(722,240),(786,330),(828,440),(840,540),(826,630),(788,715),(732,795),(665,880),(600,955)], [-3.0,-1.0,.2,.7,.9,.9,.8,.6,.4,.2,.2,.2,.1,-.2,-.6]),   # crest of the rim
    ([(462,350),(480,250),(530,222),(600,235),(672,280),(728,360),(765,450),(778,540),(766,625),(732,700),(680,765),(615,822)], [-3.2,-3.6,-3.4,-3.2,-3.4,-3.6,-3.8,-3.8,-3.5,-3.1,-2.7,-2.0]),   # the groove under the rim
    ([(520,262),(505,300),(545,345),(590,300)], [-6.0,-6.0,-4.6,-4.6]),   # the hollow between the two arms of the inner ridge
    ([(625,300),(660,370),(690,450),(704,530),(700,610),(674,690),(622,748),(552,790),(480,822),(432,838)], [-2.6,-1.6,-.6,.2,.6,.6,.4,.0,-.2,-.6]),   # the inner ridge
    ([(690,480),(640,456),(585,432),(530,402),(486,366)], [-.8,-1.8,-2.6,-3.2,-4.0]),   # its lower arm
    ([(645,515),(664,580),(660,650),(620,712),(560,752),(490,776)], [-5.2,-5.0,-4.8,-4.6,-4.4,-4.6]),   # the wall of the bowl
    ([(505,440),(560,480),(612,530)], [-7.0,-7.8,-7.6]),   # upper bowl
    ([(415,455),(445,510),(500,548),(560,585)], [-3.0,-4.2,-6.2,-7.8]),   # the root of the rim, running into the bowl
    ([(420,590),(450,660),(520,690),(590,665),(610,610),(500,730),(430,720)], [-13.0,-11.5,-10.4,-9.2,-8.6,-9.6,-10.0]),   # lower bowl, deepest before the canal
    ([(340,520),(362,570),(366,630),(345,690)], [-2.0,-1.0,-1.0,-2.2]),   # the small flap before the canal
    ([(396,570),(398,640),(376,712)], [-7.6,-7.6,-6.8]),
    ([(366,770),(388,790)], [-6.6,-6.0]), ([(300,600),(300,700),(320,800),(330,900)], [-3.0,-3.0,-3.2,-3.0]),
    ([(430,960),(520,900),(560,960),(480,1040),(380,1050),(300,1040),(400,880)], [-.6,-.7,-.6,-.9,-1.2,-2.0,-1.8])]
def _model():
    X, h = [], []
    for p, v in LINES:
        p = np.array(p, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; n = max(int(d[-1] / 14), 2) if len(p) > 1 else 1; t = np.linspace(0, d[-1], n); order = p is not None
        if len(p) in (4, 7) and d[-1] > 0 and (np.abs(np.diff(np.arctan2(*np.diff(p, axis=0).T))) > 1.6).any(): X.append(p); h.append(np.array(v, float)); continue   # loose places, no line
        q = np.stack([np.interp(t, d, p[:, i]) for i in (0, 1)], 1); X.append(q); h.append(np.interp(t, d, v))
    return RBFInterpolator(np.concatenate(X) / 100, np.concatenate(h), kernel='thin_plate_spline', smoothing=.02)
_grid = None
def grid():
    global _grid
    if _grid is None:
        yy, xx = np.mgrid[0:1301:10, 0:1001:10]; g = _model()(np.c_[xx.ravel(), yy.ravel()] / 100.).reshape(xx.shape).astype(np.float32); _grid = cv2.GaussianBlur(g, (0, 0), .8)
    return _grid
def height(uv):
    uv = np.asarray(uv, np.float32); q = uv.reshape(-1, 2) / 10; return cv2.remap(grid(), q[:, 0:1].copy(), q[:, 1:2].copy(), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).reshape(uv.shape[:-1])
def inside():
    m = np.zeros((1301, 1001), np.uint8); cv2.fillPoly(m, [np.array(OUT + [(250, 900), (270, 700), (290, 520), (330, 380), (370, 260)], np.int32)], 1); return m
if __name__ == '__main__':
    import sys; g = cv2.resize(grid(), (1001, 1301), interpolation=cv2.INTER_CUBIC); mm = 6.667 * 2230 / 1000   # crop units per mm
    gy, gx = np.gradient(g); n = np.dstack([-gx * mm, -gy * mm, np.ones_like(g)]); n /= np.linalg.norm(n, axis=2, keepdims=True); L = np.array([-.25, -.55, .8]); L /= np.linalg.norm(L); s = np.clip(n @ L, 0, 1) * .75 + .25 * np.clip((g + 16) / 16, 0, 1); s = np.where(inside() > 0, s, s * .5 + .2)
    o = cv2.imread('/tmp/w/views/head_left_braid_t4.png')[405:600, 450:600]; o = cv2.resize(o, (1001, 1301), interpolation=cv2.INTER_CUBIC); a = cv2.cvtColor((s.clip(0, 1) * 235).astype(np.uint8), cv2.COLOR_GRAY2BGR); mix = o.copy(); 
    for p, v in LINES: [cv2.circle(mix, tuple(map(int, q)), 5, (0, 255, 0) if w > -2 else (0, 160, 255) if w > -5 else (255, 80, 0), -1) for q, w in zip(p, v)]
    cv2.imwrite(sys.argv[1], np.hstack([o, a, mix])[::1, ::1])
