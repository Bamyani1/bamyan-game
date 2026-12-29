# Turn the saved codes into model files, one reported step at a time.
import faulthandler, os, sys, time, traceback
faulthandler.dump_traceback_later(150, repeat=True)  # a stuck step shows where it is
sys.path[:0] = ["/content/shim", "/content/TRELLIS.2"]
os.environ.update(ATTN_BACKEND="sdpa", SPARSE_ATTN_BACKEND="xformers",
                  PYTORCH_CUDA_ALLOC_CONF="expandable_segments:True", OPENCV_IO_ENABLE_OPENEXR="1")
import torch
import flex_gemm
from flex_gemm.utils import autotuner as _at
_at.TritonPersistentCacheAutotuner.prune_configs = lambda self, kwargs: [self.configs[min(2, len(self.configs) - 1)]]
_at.PersistentCacheAutoTuner._benchmark = lambda self, args, kwargs, configs: configs[0]
from trellis2 import models
import spconv
spconv.use_in("trellis2")
from trellis2.modules import sparse as sp
from trellis2.representations import MeshWithVoxel
import o_voxel


def log(*a):
    print(f"[{time.strftime('%T')}]", *a, f"| card peak {torch.cuda.max_memory_allocated() / 1e9:.1f} GB", flush=True)


seed = int(os.environ.get("SEED", "42"))
d = torch.load(f"/content/out/latent-{seed}.pt", weights_only=False)
res = d["res"]
shape = sp.SparseTensor(d["shape"][0].cuda(), d["shape"][1].cuda())
tex = sp.SparseTensor(d["tex"][0].cuda(), d["tex"][1].cuda())
log("codes loaded:", len(shape.coords), "cells, detail", res)
layout = {"base_color": slice(0, 3), "metallic": slice(3, 4), "roughness": slice(4, 5), "alpha": slice(5, 6)}
with torch.no_grad():
    dec = models.from_pretrained("microsoft/TRELLIS.2-4B/ckpts/shape_dec_next_dc_f16c32_fp16").eval().cuda()
    dec.set_resolution(res)
    dec.low_vram = True
    meshes, subs = dec(shape, return_subs=True)
    del dec
    torch.cuda.empty_cache()
    log("shape decoded:", len(meshes[0].faces), "faces")
    tdec = models.from_pretrained("microsoft/TRELLIS.2-4B/ckpts/tex_dec_next_dc_f16c32_fp16").eval().cuda()
    vox = tdec(tex, guide_subs=subs) * 0.5 + 0.5
    del tdec, subs
    torch.cuda.empty_cache()
    log("colours decoded:", len(vox.coords), "cells")
    for m, v in zip(meshes, vox):
        break
    coords, attrs = v.coords[:, 1:], v.feats
    torch.save({"vertices": m.vertices.cpu(), "faces": m.faces.cpu(), "coords": coords.cpu(), "attrs": attrs.cpu(),
                "res": res}, f"/content/out/raw-{seed}.pt")
    log("raw mesh saved")
    try:
        m.fill_holes()
        log("holes filled:", len(m.faces), "faces")
    except Exception:
        traceback.print_exc()
    mesh = MeshWithVoxel(m.vertices, m.faces, origin=[-0.5, -0.5, -0.5], voxel_size=1 / res, coords=coords,
                         attrs=attrs, voxel_shape=torch.Size([*v.shape, *v.spatial_shape]), layout=layout)
    mesh.simplify(16777216)
    log("ready to bake:", len(mesh.faces), "faces")
for name, tris, texture in [("game", 20000, 2048), ("full", 1000000, 4096)]:
    for remesh in (True, False):
        try:
            torch.cuda.empty_cache()
            glb = o_voxel.postprocess.to_glb(
                vertices=mesh.vertices, faces=mesh.faces, attr_volume=mesh.attrs, coords=mesh.coords,
                attr_layout=layout, voxel_size=mesh.voxel_size, aabb=[[-0.5, -0.5, -0.5], [0.5, 0.5, 0.5]],
                decimation_target=tris, texture_size=texture, remesh=remesh, remesh_band=1, remesh_project=0,
                verbose=True)
            glb.export(f"/content/out/trellis-{seed}-{name}.glb", extension_webp=True)
            log(name, "model written:", len(glb.faces), "triangles, remesh", remesh)
            break
        except Exception:
            traceback.print_exc()
faulthandler.cancel_dump_traceback_later()
