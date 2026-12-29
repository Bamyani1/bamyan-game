import os, sys, time, traceback
sys.path[:0] = ["/content/shim", "/content/TRELLIS.2"]
os.environ.update(ATTN_BACKEND="sdpa", SPARSE_ATTN_BACKEND="xformers",
                  PYTORCH_CUDA_ALLOC_CONF="expandable_segments:True", OPENCV_IO_ENABLE_OPENEXR="1")
import torch
from PIL import Image
import t4fix
import tinydino
import flex_gemm
from flex_gemm.utils import autotuner as _at
_at.TritonPersistentCacheAutotuner.prune_configs = lambda self, kwargs: [self.configs[min(2, len(self.configs) - 1)]]
_at.PersistentCacheAutoTuner._benchmark = lambda self, args, kwargs, configs: configs[0]
from trellis2.modules import image_feature_extractor as ife
ife.DINOv3ViTModel = tinydino.DINOv3ViTModel
ife.DinoV3FeatureExtractor.extract_features = lambda self, image: self.model.features(image)
from trellis2.pipelines import rembg
_init = rembg.BiRefNet.__init__
rembg.BiRefNet.__init__ = lambda self, model_name=None: _init(self, "ZhengPeng7/BiRefNet")
from trellis2.pipelines import Trellis2ImageTo3DPipeline
import spconv
spconv.use_in("trellis2")
import o_voxel

big = torch.cuda.get_device_properties(0).total_memory > 30e9
seeds = [int(s) for s in os.environ.get("SEEDS", "42").split(",")]
res = os.environ.get("RES", "1536_cascade")
pipe = Trellis2ImageTo3DPipeline.from_pretrained("microsoft/TRELLIS.2-4B")
pipe.low_vram = not big
pipe.cuda()
img = pipe.preprocess_image(Image.open("/content/in/prop.png"))
os.makedirs("/content/out", exist_ok=True)
img.save("/content/out/cutout.png")
steps = {"steps": int(os.environ.get("STEPS", "25"))}
_decode = pipe.decode_latent
def keep_then_decode(shape_slat, tex_slat, res):
    torch.save({"shape": (shape_slat.feats.cpu(), shape_slat.coords.cpu()),
                "tex": (tex_slat.feats.cpu(), tex_slat.coords.cpu()), "res": res}, f"/content/out/latent-{seed}.pt")
    print(f"seed {seed}: codes saved", flush=True)
    return _decode(shape_slat, tex_slat, res)
pipe.decode_latent = keep_then_decode
for seed in seeds:
    t = time.time()
    mesh = pipe.run(img, seed=seed, preprocess_image=False, pipeline_type=res,
                    max_num_tokens=65536 if big else 49152,
                    sparse_structure_sampler_params=steps, shape_slat_sampler_params=steps,
                    tex_slat_sampler_params=steps)[0]
    mesh.simplify(16777216)
    torch.save({k: getattr(mesh, k) for k in ("vertices", "faces", "attrs", "coords", "layout", "voxel_size")},
               f"/content/out/raw-{seed}.pt")  # so a failed bake can be redone without remaking
    print(f"seed {seed}: shape made in {time.time()-t:.0f}s, voxel {mesh.voxel_size:.6f}, faces {len(mesh.faces)}", flush=True)
    for name, tris, tex in [("full", 1000000, 4096), ("game", 20000, 2048)]:
        try:
            glb = o_voxel.postprocess.to_glb(
                vertices=mesh.vertices, faces=mesh.faces, attr_volume=mesh.attrs, coords=mesh.coords,
                attr_layout=mesh.layout, voxel_size=mesh.voxel_size,
                aabb=[[-0.5, -0.5, -0.5], [0.5, 0.5, 0.5]], decimation_target=tris, texture_size=tex,
                remesh=True, remesh_band=1, remesh_project=0, verbose=False)
            glb.export(f"/content/out/trellis-{seed}-{name}.glb", extension_webp=True)
            print(f"seed {seed} {name}: {len(glb.faces)} triangles, {time.time()-t:.0f}s", flush=True)
        except Exception:
            traceback.print_exc()
    del mesh
    torch.cuda.empty_cache()
