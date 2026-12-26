"""Asks Kimodo (NVIDIA, https://github.com/nv-tlabs/kimodo, model Kimodo-SOMA-RP-v1.2) for every movement in ASK and packs the ones that are used into made.npz, which steps.py reads. A graphics card is not needed: four movements take half a minute.
python kimodo.py <folder with kimodo> <folder of the model> <texts.npz: each text of TEXT as Llama 3 8B Instruct reads it, 4096 numbers, by name> <folder for the movements> [names]
python kimodo.py --pack <folder of the movements> <rest.npz: `names` and `place` of their upright figure>
What comes out is a little different each time: several tries (--seed) were made of each and the best kept, by its numbers (hips, sliding feet, steps a second) and by eye. A name with a letter behind it is a second good try. made.npz is the source of what is in the game."""
import os, sys, glob
import numpy as np
from scipy.ndimage import gaussian_filter1d
HERE = os.path.dirname(os.path.abspath(__file__))
TEXT = dict(
    long='A man runs forward with long, easy strides, relaxed shoulders and bent arms.', athlete='An athlete runs forward at a steady medium pace.',
    walk='A person is casually walking forward at a normal pace.', stop_walk='A person walks forward and then comes to a stop and stands still.', backward='A person walks backwards.', strafe='A person walks sideways while facing forward.',
    jog='A person is jogging forward at a steady pace.', stop_run='A person runs forward and then quickly comes to a stop and stands still.', turn='A person is jogging and turns to the left.', back_run='A person runs forward, plants a foot, turns around and runs back.', back='A person is jogging, turns around quickly and jogs back.',
    jog_side='A person quickly sidesteps while facing forward.', jog_back='A person jogs backwards.', sprint='A person sprints forward at full speed.',
    low='A video game character walks forward in a crouch.', low_turn='A video game character walks in a crouch and turns to the left.', low_back='A video game character walks in a crouch, turns around and walks back.', low_easy='A person walks stealthily forward with bent knees and a slightly bent upper body.', low_still='A video game character stands still in a crouch.', low_wait='A video game character waits in a crouched stance with bent knees, holding still.',
    idle='A person stands still in a relaxed and alert stance, breathing calmly, with the arms hanging loosely at the sides.', idle2='A person stands still, shifts the weight from one leg to the other and looks around calmly.', spot='A person stands and turns around on the spot with small steps.',
)
FAR = 1 / 0.898   # their figure is so much larger than ours
def way(n, keys):
    """keys: second, speed, direction he goes, where he looks (degrees). The place on the ground and the look at each of n moments."""
    t = np.arange(n) / 30; K = np.array(keys, float); k = lambda x: np.interp(t, K[:, 0], x); a = np.radians(K[:, 2]); v = np.stack([gaussian_filter1d(k(K[:, 1] * f(a)) * FAR, 2) for f in (np.sin, np.cos)], 1)
    return np.concatenate([[[0, 0]], np.cumsum(v[:-1], 0) / 30]), gaussian_filter1d(np.radians(k(K[:, 3])), 2)
same = lambda v, d=0: [(0, v, d, 0), (10, v, d, 0)]
curve = lambda v, w: [(i / 10, v, max(0, i / 10 - 0.7) * w * 57.3, 0) for i in range(52)]
start = lambda v, t, d=0: [(0, 0, d, 0), (1, 0, d, 0), (1 + t, v, d, 0), (10, v, d, 0)]
stop = lambda v, t, at: [(0, v, 0, 0), (at, v, 0, 0), (at + t, 0, 0, 0), (10, 0, 0, 0)]
def sharp(v, a, at, t, least): u = v * (1 - (1 - least) * a / 180); return [(0, v, 0, 0), (at, v, 0, 0), (at + t / 2, u, a / 2, 0), (at + t, u, a, 0), (at + t + 0.5, v, a, 0), (10, v, a, 0)]
spin = lambda a, t: [(0, 0, 0, 0), (1, 0, 0, 0), (1 + t, 0, 0, a), (10, 0, 0, a)]
eyes = lambda w: [(t, v, d, d) for t, v, d, _ in w]   # he looks where he goes
"""Name (the first letter says what it is for, see made.TAG), text, moments, way, and whether he is told where to look. The studio their people were recorded in was about fifteen metres long: a run that goes further slows down by itself, so fast ones are short."""
ASK = [(n, t, m, w, len(x) > 0) for n, t, m, w, *x in (
    ('I_1', 'idle', 110, same(0)), ('I_2', 'idle2', 110, same(0)), ('T_90', 'spot', 100, spin(90, 0.9), 1), ('T_180', 'spot', 100, spin(180, 1.3), 1),
    ('W_08', 'walk', 120, same(0.8)), ('W_11', 'walk', 110, same(1.15)), ('W_19', 'walk', 100, same(1.9)), ('W_go0', 'walk', 100, start(1.5, 0.6)), ('W_go90', 'walk', 100, start(1.5, 0.6, 90)), ('W_go180', 'walk', 100, start(1.5, 0.6, 180)), ('W_stop', 'stop_walk', 100, stop(1.5, 0.6, 1.8)), ('W_stop2', 'stop_walk', 100, stop(1.5, 0.6, 2.1)),
    ('W_c5', 'walk', 110, curve(1.5, 0.5)), ('W_c12', 'walk', 110, curve(1.5, 1.2)), ('W_t90', 'walk', 110, sharp(1.5, 90, 1.7, 0.5, 0.7)), ('W_t180', 'walk', 120, sharp(1.5, 180, 1.7, 0.7, 0.15)), ('W_run', 'jog', 95, [(0, 1.5, 0, 0), (1.3, 1.5, 0, 0), (2.1, 4.2, 0, 0), (10, 4.2, 0, 0)]),
    ('R_30', 'jog', 95, same(3)), ('R_42', 'athlete', 95, same(4.2)), ('R_walk', 'walk', 95, [(0, 4.2, 0, 0), (1.2, 4.2, 0, 0), (2, 1.5, 0, 0), (10, 1.5, 0, 0)]), ('R_go0', 'jog', 100, start(4.2, 1)), ('R_go90', 'jog', 95, start(4.2, 1, 90)), ('R_go180', 'jog', 95, start(4.2, 1.3, 180)), ('R_stop', 'stop_run', 95, stop(4.2, 0.8, 1.4)),
    ('R_c6', 'jog', 90, curve(4.2, 0.6)), ('R_c12', 'jog', 90, curve(4.2, 1.2)), ('R_t90', 'turn', 90, sharp(4.2, 90, 1.1, 0.7, 0.75)), ('R_t135', 'turn', 90, sharp(4.2, 135, 1.2, 0.5, 0.5)), ('R_t180', 'back', 95, sharp(4.2, 180, 1.2, 0.6, 0.15)), ('R_t180b', 'back', 95, sharp(4.2, 180, 1, 1, 0.2)),
    ('S_start', 'sprint', 85, start(6, 1.3)), ('S_run', 'sprint', 80, [(0, 4.6, 0, 0), (0.3, 4.8, 0, 0), (0.9, 6.3, 0, 0), (10, 6.3, 0, 0)]), ('S_c6', 'sprint', 80, curve(5.6, 0.5)), ('S_stop', 'stop_run', 85, [(0, 4.5, 0, 0), (0.4, 5.8, 0, 0), (1, 5.8, 0, 0), (2.1, 0, 0, 0), (10, 0, 0, 0)]),
    ('C_08', 'low', 110, same(0.8)), ('C_12', 'low', 100, same(1.2)), ('C_16', 'low', 110, same(1.6)), ('C_21', 'low', 110, same(2.1)), ('C_idle', 'low_still', 110, same(0)), ('C_idB', 'low_wait', 100, same(0)), ('C_go0', 'low', 100, start(1.8, 0.6)), ('C_stop', 'low', 100, stop(1.8, 0.6, 1.8)), ('C_stop3', 'low', 100, stop(1.5, 0.5, 1)), ('like_m2', 'low_easy', 80, same(1.8)),
    ('C_go90', 'low', 100, [(0, 0, 90, 0), (1, 0, 90, 0), (1.6, 1.8, 90, 90), (10, 1.8, 90, 90)], 1), ('C_go180', 'low', 100, [(0, 0, 180, 0), (1, 0, 180, 0), (1.9, 1.6, 180, 180), (10, 1.8, 180, 180)], 1), ('C_c5', 'low', 100, eyes(curve(1.8, 0.5)), 1), ('C_c10', 'low', 100, eyes(curve(1.8, 1)), 1), ('C_c20', 'low', 100, eyes(curve(1.8, 1.8)), 1),
    ('C_t90', 'low', 100, eyes(sharp(1.8, 90, 1.5, 0.5, 0.7)), 1), ('C_t90b', 'low_turn', 100, eyes(sharp(1.8, 90, 1.5, 0.5, 0.7)), 1), ('C_t180', 'low', 110, eyes(sharp(1.8, 180, 1.4, 0.8, 0.2)), 1), ('C_t180b', 'low_back', 110, eyes(sharp(1.8, 180, 1.4, 0.8, 0.2)), 1),
    *((f'D_{a}', 'low', 95, same(1.4, a), 1) for a in (45, 90, 135, 180)), ('F_45', 'walk', 90, same(1.5, 45), 1), ('F_90', 'strafe', 90, same(1.4, 90), 1), ('F_135', 'backward', 90, same(1.4, 135), 1), ('F_180', 'backward', 90, same(1.4, 180), 1),
    ('J_45', 'jog', 80, same(2.9, 45), 1), ('J_90', 'jog_side', 80, same(2.6, 90), 1), ('J_135', 'jog_back', 80, same(2.4, 135), 1), ('J_180', 'jog_back', 80, same(2.4, 180), 1), ('J_45f', 'jog', 85, same(3.7, 45), 1), ('J_90f', 'jog_side', 80, same(3.6, 90), 1), ('J_135f', 'jog_back', 80, same(3.1, 135), 1),
)]
def load(code, model, texts):
    """The model without its reader of texts: Llama 3 8B needs more memory than all the rest, and there are only a few texts."""
    import torch, types; sys.path.insert(0, code); sys.modules.pop('kimodo', None); os.environ['CHECKPOINT_DIR'] = model; torch.jit.script = lambda f=None, *a, **k: f; sys.modules['kimodo.model.llm2vec'] = types.ModuleType('kimodo.model.llm2vec'); sys.modules['kimodo.model.llm2vec'].LLM2VecEncoder = object
    from kimodo.model.load_model import load_model; from kimodo.model.cfg import ClassifierFreeGuidedModel as Guided; from kimodo.sanitize import sanitize_text; E = np.load(texts); key = {sanitize_text(v): k for k, v in TEXT.items()}
    class Read:
        def __call__(s, L): return torch.stack([torch.from_numpy(E[key[t]]) if t.strip() else torch.zeros(4096) for t in L])[:, None], [1] * len(L)
        def to(s, *_): return s
    def forward(s, w, x, pad, tf, tpad, ts, first_heading_angle=None, motion_mask=None, observed_motion=None, cfg_type=None):
        """Only what the text adds is made stronger, not the way: the makers' own mix covers more ground than it was asked to."""
        two = lambda a: None if a is None else torch.cat([a, a]); a, b = s.model(two(x), two(pad), torch.cat([tf, 0 * tf]), torch.cat([tpad, False * tpad]), two(ts), first_heading_angle=two(first_heading_angle), motion_mask=two(motion_mask), observed_motion=two(observed_motion)).chunk(2); return b + 2 * (a - b)
    Guided.forward = forward; return load_model('Kimodo-SOMA-RP-v1.2', device='cpu', text_encoder=Read())
def ask(M, jobs, out, seed, steps=25):
    import torch; from kimodo.constraints import Root2DConstraintSet as Way; torch.manual_seed(seed); L = []
    for name, text, n, keys, looks in jobs:
        p, y = way(n, keys); y = torch.tensor(y, dtype=torch.float32); L.append([Way(M.skeleton, torch.arange(n), torch.tensor(p, dtype=torch.float32), global_root_heading=torch.stack([y.cos(), y.sin()], -1) if looks else None)])
    o = M([TEXT[j[1]] for j in jobs], [j[2] for j in jobs], steps, constraint_lst=L, cfg_weight=[2., 2.], return_numpy=True, progress_bar=lambda x: x); s = M.output_skeleton
    for i, j in enumerate(jobs): np.savez(f'{out}/{j[0]}.npz', R=o['global_rot_mats'][i, :j[2]].astype('f4'), P=o['posed_joints'][i, :j[2]].astype('f4'), names=np.array(s.bone_order_names))
if __name__ == '__main__':
    if sys.argv[1] == '--pack': import made; r = np.load(sys.argv[3]); made.pack(sys.argv[2], sorted(os.path.basename(f)[:-4] for f in glob.glob(sys.argv[2] + '/*.npz')), dict(zip(r['names'].tolist(), r['place']))); sys.exit()
    seed = int(sys.argv.pop(sys.argv.index('--seed') + 1)) if '--seed' in sys.argv else 1; A = [a for a in sys.argv[1:] if a != '--seed']; todo = [j for j in ASK if not A[4:] or j[0] in A[4:]]; M = load(*A[:3])
    for i in range(0, len(todo), 4): ask(M, todo[i:i + 4], A[3], seed + i); print(*(j[0] for j in todo[i:i + 4]), flush=True)
