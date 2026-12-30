"""Turns posed views into textured GLBs with Pixal3D. Runs once on the card, writes everything to the storage box.

Leaves out what may not be used in a game we sell: RMBG-2.0, nvdiffrast (nvdiffrast/torch.py here) and cubvh (closest_point.py). natten is replaced by
naf_attention.py, because building it takes an hour.
"""
import json, math, os, sys, time, types
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

START = time.time()
HERE, BOX = Path(__file__).parent, Path(os.environ.get('BOX', '/box'))
sys.path[:0] = [str(HERE), str(HERE / 'pixal3d_repo')]
os.environ.update(ATTN_BACKEND='sdpa', HF_HUB_OFFLINE='1', PYTORCH_CUDA_ALLOC_CONF='expandable_segments:True')

import torch
import naf_attention
import safetensors.torch

KINDS = {'F64': torch.float64, 'F32': torch.float32, 'F16': torch.float16, 'BF16': torch.bfloat16, 'C64': torch.complex64, 'I64': torch.int64,
         'I32': torch.int32, 'I16': torch.int16, 'I8': torch.int8, 'U8': torch.uint8, 'BOOL': torch.bool}


def say(text):
    memory = f', card memory peak {torch.cuda.max_memory_allocated() / 1e9:.1f} GB' if torch.cuda.is_available() else ''
    print(f'STEP [{time.time() - START:.0f} s in the 3D job{memory}] {text}', flush=True)


def load_file(path, device='cpu'):
    size, chunk = os.path.getsize(path), 64 << 20
    data = bytearray(size)
    view = memoryview(data)

    def read(offset):
        with open(path, 'rb', buffering=0) as f:
            f.seek(offset)
            end = min(offset + chunk, size)
            while offset < end:
                offset += f.readinto(view[offset:end])

    with ThreadPoolExecutor(12) as pool:
        list(pool.map(read, range(0, size, chunk)))
    print(f'read {Path(path).name}, {size / 1e9:.1f} GB', flush=True)
    head = 8 + int.from_bytes(data[:8], 'little')
    tensors = json.loads(bytes(data[8:head]))
    tensors.pop('__metadata__', None)
    return {k: torch.frombuffer(data, dtype=KINDS[t['dtype']], count=math.prod(t['shape']),
                                offset=head + t['data_offsets'][0]).view(t['shape']) for k, t in tensors.items()}


safetensors.torch.load_file = load_file
for name in ('xavier_uniform_', 'normal_', 'trunc_normal_', 'kaiming_uniform_', 'uniform_'):  # the weights come from the files
    setattr(torch.nn.init, name, lambda tensor, *_, **__: tensor)
hub_load = torch.hub.load


def local_naf(repo, name, pretrained=True, device='cpu', **_):
    model = hub_load(str(HERE / 'naf_repo'), name, source='local', pretrained=False, device=device)
    model.load_state_dict(torch.load(HERE / 'naf_release.pth', map_location=device, weights_only=True))
    model.upsampler.forward = types.MethodType(naf_attention.forward, model.upsampler)
    return model


torch.hub.load = local_naf

import inference_mv
from pixal3d.pipelines import rembg
rembg.BiRefNet = lambda **_: None
for config in inference_mv.IMAGE_COND_CONFIGS.values():
    config['model_name'] = str(BOX / 'w/dinov3')


def announce(sampler, texts):
    run, texts = sampler.sample, iter(texts)

    def sample(*args, **kwargs):
        say(next(texts, 'working'))
        return run(*args, **kwargs)
    sampler.sample = sample


def main():
    names, out = os.environ['TRIES'].split(','), BOX / os.environ['OUT']
    say(f'{torch.cuda.get_device_name(0)}, torch {torch.__version__}')
    pipeline = inference_mv.init_pipeline(str(BOX / 'w'), 'pipeline_mv.json', low_vram=True)
    say('all models loaded')
    current, decode = {}, pipeline.decode_latent

    def keep_and_decode(shape, texture, res):
        torch.save({'shape': (shape.coords.cpu(), shape.feats.cpu()), 'texture': (texture.coords.cpu(), texture.feats.cpu()),
                    'res': res}, current['out'] / f"latent_{current['seed']}.pt")
        say(f'turning {len(shape.feats)} pieces into a surface')
        return decode(shape, texture, res)
    pipeline.decode_latent = keep_and_decode
    from save import save
    samplers = [(s, s.sample) for s in (pipeline.sparse_structure_sampler, pipeline.shape_slat_sampler, pipeline.tex_slat_sampler)]
    for name, seed in [(n, int(s)) for n, s in (t.split(':') for t in names)]:
        folder = out / name
        folder.mkdir(parents=True, exist_ok=True)
        current.update(out=folder, seed=seed)
        for (sampler, run), texts in zip(samplers, (['1 of 4: rough shape'], ['2 of 4: shape', '3 of 4: fine shape'], ['4 of 4: colours'])):
            sampler.sample = run
            announce(sampler, [f'{name} {seed}, {t}' for t in texts])
        views = inference_mv.load_views(str(HERE / 'in' / name))
        inference_mv.check_main_view(views)
        torch.manual_seed(seed)
        meshes, (_, _, res) = pipeline.run_mv(
            views, seed=seed, return_latent=True, max_num_tokens=49152,
            pipeline_type=f"{os.environ.get('RESOLUTION', '1024')}_cascade")
        mesh = meshes[0]
        say(f'shape made, {len(mesh.vertices)} points, {len(mesh.faces)} triangles')
        torch.save({'vertices': mesh.vertices.cpu(), 'faces': mesh.faces.cpu(), 'coords': mesh.coords.cpu(),
                    'attrs': mesh.attrs.half().cpu(), 'res': res}, folder / f'raw_{seed}.pt')
        torch.cuda.empty_cache()
        save(mesh.vertices, mesh.faces, mesh.coords, mesh.attrs, res, folder, seed, say)
        del meshes, mesh
        torch.cuda.empty_cache()
    say('done')


if __name__ == '__main__':
    main()
