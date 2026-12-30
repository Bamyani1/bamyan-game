"""Turns the raw surface into the light and the detailed GLB. Alone it remakes them from raw_*.pt files, without the 3D model."""
import os, sys, time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import numpy as np
import torch
import o_voxel.postprocess

LAYOUT = {'base_color': slice(0, 3), 'metallic': slice(3, 4), 'roughness': slice(4, 5), 'alpha': slice(5, 6)}
TURN = np.array([[-1, 0, 0, 0], [0, 0, -1, 0], [0, -1, 0, 0], [0, 0, 0, 1.0]])


def save(vertices, faces, coords, attrs, res, out, ending, say):
    for name, triangles, size in (('light', 30_000, 2048), ('detailed', 400_000, 4096)):
        glb = o_voxel.postprocess.to_glb(
            vertices=vertices, faces=faces, attr_volume=attrs, coords=coords, attr_layout=LAYOUT, grid_size=res,
            aabb=[[-0.5] * 3, [0.5] * 3], decimation_target=triangles, texture_size=size, remesh=True, remesh_band=1,
            remesh_project=0)
        glb.apply_transform(TURN)
        glb.export(out / f'{name}_{ending}.glb')
        say(f'saved the {name} version, {len(glb.faces)} triangles')


if __name__ == '__main__':
    start, source, out = time.time(), Path(os.environ['RAW']), Path(os.environ['BOX']) / 'out'
    for file in sorted(source.rglob('raw_*.pt')):
        folder = out / file.parent.relative_to(source)
        folder.mkdir(parents=True, exist_ok=True)
        raw = torch.load(file, weights_only=True)
        save(*(raw[k].cuda() for k in ('vertices', 'faces', 'coords')), raw['attrs'].float().cuda(), raw['res'], folder,
             file.stem.removeprefix('raw_') + '_v2', lambda text: print(f'STEP [{time.time() - start:.0f} s] {text}', flush=True))
