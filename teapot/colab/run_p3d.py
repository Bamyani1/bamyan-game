import os, sys, time, traceback
sys.path[:0] = ["/content/shim", "/content/Pixal3D"]
os.environ.update(ATTN_BACKEND="sdpa", SPARSE_ATTN_BACKEND="xformers",
                  PYTORCH_CUDA_ALLOC_CONF="expandable_segments:True")
os.chdir("/content/Pixal3D")
import faulthandler
faulthandler.dump_traceback_later(400, repeat=True)
import numpy as np
import torch
import t4fix
import tinydino
import flex_gemm
from flex_gemm.utils import autotuner as _at
_at.TritonPersistentCacheAutotuner.prune_configs = lambda self, kwargs: [self.configs[min(2, len(self.configs) - 1)]]
_at.PersistentCacheAutoTuner._benchmark = lambda self, args, kwargs, configs: configs[0]
from pixal3d.trainers.flow_matching.mixins import image_conditioned_proj as icp
icp.DINOv3ViTModel = tinydino.DINOv3ViTModel
icp.DinoV3ProjFeatureExtractor.extract_features = lambda self, image: self.model.features(image)
from pixal3d.pipelines import rembg
_init = rembg.BiRefNet.__init__
rembg.BiRefNet.__init__ = lambda self, model_name=None: _init(self, "ZhengPeng7/BiRefNet")
import inference as I
import spconv
spconv.use_in("pixal3d")

STEPS = int(os.environ.get("STEPS", "25"))
big = torch.cuda.get_device_properties(0).total_memory > 30e9
_make, _cache = I.init_pipeline, {}
def make(*a, **k):
    if "p" not in _cache:
        pipe = _cache["p"] = _make(*a, **k)
        decode = pipe.decode_latent

        def keep_then_decode(shape_slat, tex_slat, res):
            torch.save({"shape": (shape_slat.feats.cpu(), shape_slat.coords.cpu()),
                        "tex": (tex_slat.feats.cpu(), tex_slat.coords.cpu()), "res": res},
                       f"/content/out/latent-pixal-{seed}.pt")
            print(f"seed {seed}: codes saved", flush=True)
            return decode(shape_slat, tex_slat, res)

        pipe.decode_latent = keep_then_decode
    return _cache["p"]


I.init_pipeline = make
ROT = np.array([[-1, 0, 0, 0], [0, 0, -1, 0], [0, -1, 0, 0], [0, 0, 0, 1]], dtype=np.float64)
_to_glb = I.o_voxel.postprocess.to_glb
seed = 0

def both(**kw):
    try:
        small = _to_glb(**dict(kw, decimation_target=20000, texture_size=2048))
        small.apply_transform(ROT)
        small.export(f"/content/out/pixal-{seed}-game.glb", extension_webp=True)
        print("game copy:", len(small.faces), "triangles", flush=True)
    except Exception:
        traceback.print_exc()
    return _to_glb(**kw)

I.o_voxel.postprocess.to_glb = both
os.makedirs("/content/out", exist_ok=True)
for seed in [int(s) for s in os.environ.get("SEEDS", "42").split(",")]:
    t = time.time()
    I.run_inference("/content/in/prop.png", f"/content/out/pixal-{seed}-full.glb", seed=seed,
                    manual_fov=float(os.environ.get("FOV", "0.436")),
                    ss_sampling_steps=STEPS, shape_slat_sampling_steps=STEPS, tex_slat_sampling_steps=STEPS,
                    max_num_tokens=65536 if big else 49152, low_vram=not big,
                    resolution=1536 if big else 1024)
    print(f"seed {seed}: done in {time.time()-t:.0f}s", flush=True)
