"""Own stand-in for the two calls o_voxel makes to bake a texture. No NVIDIA nvdiffrast code is used.

It only covers flat UV triangles (z = 0, w = 1, no overlaps), which is all that o_voxel needs.
"""
import torch

BATCH = 4_000_000


class RasterizeCudaContext:
    def __init__(self, device=None):
        pass


def rasterize(ctx, pos, tri, resolution):
    """Returns [1, H, W, 4]: weight of corner 0, weight of corner 1, 0, triangle number + 1."""
    height, width = resolution
    size = torch.tensor([width, height], device=pos.device, dtype=torch.float32)
    corners = ((pos[0, :, :2].float() + 1) * 0.5 * size)[tri.long()]
    low = (corners.amin(1) - 0.5).ceil().long().clamp(min=0)
    high = torch.minimum((corners.amax(1) - 0.5).floor().long(), size.long() - 1)
    spans = (high - low + 1).clamp(min=0)
    counts = spans[:, 0] * spans[:, 1]
    a, b, c = corners.unbind(1)
    area = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0])
    counts[area.abs() < 1e-12] = 0
    out = torch.zeros(height * width, 4, device=pos.device)

    ends = counts.cumsum(0)
    first = 0
    while first < len(counts):
        done = ends[first - 1] if first else ends.new_zeros(())
        last = max(first + 1, int(torch.searchsorted(ends, done + BATCH, right=True)))
        part = counts[first:last]
        face = torch.repeat_interleave(torch.arange(first, last, device=pos.device), part)
        if len(face):
            step = torch.arange(len(face), device=pos.device) - (ends[face] - counts[face] - done)
            x = low[face, 0] + step % spans[face, 0]
            y = low[face, 1] + step // spans[face, 0]
            p = torch.stack([x, y], 1) + 0.5
            pa, pb, pc = a[face] - p, b[face] - p, c[face] - p
            u = (pb[:, 0] * pc[:, 1] - pb[:, 1] * pc[:, 0]) / area[face]
            v = (pc[:, 0] * pa[:, 1] - pc[:, 1] * pa[:, 0]) / area[face]
            inside = (u >= -1e-5) & (v >= -1e-5) & (u + v <= 1 + 1e-5)
            values = torch.stack([u, v, torch.zeros_like(u), face + 1.0], 1)[inside]
            out[(y * width + x)[inside]] = values
        first = last
    return out.view(1, height, width, 4), None


def interpolate(attr, rast, tri):
    face = rast[0, ..., 3].long() - 1
    hit = face >= 0
    out = torch.zeros(*face.shape, attr.shape[-1], device=attr.device, dtype=attr.dtype)
    corners = attr[0][tri[face[hit]].long()]
    u, v = rast[0, ..., 0][hit], rast[0, ..., 1][hit]
    out[hit] = (corners * torch.stack([u, v, 1 - u - v], 1).unsqueeze(-1)).sum(1)
    return out.unsqueeze(0), None
