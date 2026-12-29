"""Stand-ins so both tools run with no gated or non-commercial parts and fewer compiled ones.

Unpacked on the Colab machine as modules: xformers.ops, nvdiffrast.torch, natten, tinydino.
"""
import os
import textwrap

FILES = {}

# Sparse attention on PyTorch's own SDPA instead of flash-attn or xformers.
FILES["xformers/__init__.py"] = ""
FILES["xformers/ops/__init__.py"] = '''
import torch
import torch.nn.functional as F


class BlockDiagonalMask:
    def __init__(self, q, kv):
        self.q, self.kv = q, kv

    @classmethod
    def from_seqlens(cls, q_seqlen, kv_seqlen=None):
        q = [int(x) for x in (q_seqlen.tolist() if torch.is_tensor(q_seqlen) else q_seqlen)]
        if kv_seqlen is None:
            return cls(q, q)
        kv = [int(x) for x in (kv_seqlen.tolist() if torch.is_tensor(kv_seqlen) else kv_seqlen)]
        return cls(q, kv)


class fmha:
    BlockDiagonalMask = BlockDiagonalMask


def _sdpa(q, k, v):  # [B, N, H, C]
    q, k, v = q.transpose(1, 2), k.transpose(1, 2), v.transpose(1, 2)
    return F.scaled_dot_product_attention(q, k.to(q.dtype), v.to(q.dtype)).transpose(1, 2)


def memory_efficient_attention(q, k, v, attn_bias=None):
    if attn_bias is None:
        return _sdpa(q, k, v)
    assert q.shape[0] == 1
    q0, k0, v0, dev = q[0], k[0], v[0], q.device
    ql = torch.tensor(attn_bias.q, device=dev)
    kl = torch.tensor(attn_bias.kv, device=dev)
    qs, ks = torch.cumsum(ql, 0) - ql, torch.cumsum(kl, 0) - kl
    out = torch.zeros((q0.shape[0], q0.shape[1], v0.shape[2]), device=dev, dtype=q0.dtype)
    pairs, which = torch.unique(torch.stack([ql, kl], 1), dim=0, return_inverse=True)
    for i, (n, m) in enumerate(pairs.tolist()):
        if n == 0:
            continue
        blocks = (which == i).nonzero(as_tuple=True)[0]
        step = max(1, 4_000_000 // max(1, n * m))
        for s in range(0, len(blocks), step):
            b = blocks[s:s + step]
            qi = qs[b][:, None] + torch.arange(n, device=dev)
            ki = ks[b][:, None] + torch.arange(m, device=dev)
            out[qi] = _sdpa(q0[qi], k0[ki], v0[ki]).to(out.dtype)
    return out[None]
'''

# Texture-space rasteriser in plain PyTorch, so the non-commercial nvdiffrast is not used.
FILES["nvdiffrast/__init__.py"] = ""
FILES["nvdiffrast/torch.py"] = '''
import torch


class RasterizeCudaContext:
    def __init__(self, *a, **k):
        pass


RasterizeGLContext = RasterizeCudaContext


def rasterize(ctx, pos, tri, resolution, **kw):
    H, W = resolution
    p = pos[0]
    dev = p.device
    xy = (p[:, :2].double() + 1) * 0.5 * torch.tensor([W, H], device=dev, dtype=torch.float64) - 0.5
    t = xy[tri.long()]
    lo = t.amin(1).ceil().long().clamp(min=0)
    hi = t.amax(1).floor().long()
    hi = torch.stack([hi[:, 0].clamp(max=W - 1), hi[:, 1].clamp(max=H - 1)], 1)
    size = (hi - lo + 1).clamp(min=0)
    count = size[:, 0] * size[:, 1]
    out = torch.zeros((H * W, 4), device=dev, dtype=torch.float32)
    total = torch.cumsum(count, 0)
    start = 0
    while start < len(count):
        base = int(total[start - 1]) if start else 0
        end = int(torch.searchsorted(total, torch.tensor(base + 6_000_000, device=dev), right=True))
        end = max(end, start + 1)
        n = count[start:end]
        fid = torch.repeat_interleave(torch.arange(start, end, device=dev), n)
        if len(fid):
            first = torch.repeat_interleave(torch.cumsum(n, 0) - n, n)
            local = torch.arange(len(fid), device=dev) - first
            w = size[fid, 0]
            px, py = lo[fid, 0] + local % w, lo[fid, 1] + local // w
            a, b, c = t[fid, 0], t[fid, 1], t[fid, 2]
            den = (b[:, 1] - c[:, 1]) * (a[:, 0] - c[:, 0]) + (c[:, 0] - b[:, 0]) * (a[:, 1] - c[:, 1])
            u = ((b[:, 1] - c[:, 1]) * (px - c[:, 0]) + (c[:, 0] - b[:, 0]) * (py - c[:, 1])) / den
            v = ((c[:, 1] - a[:, 1]) * (px - c[:, 0]) + (a[:, 0] - c[:, 0]) * (py - c[:, 1])) / den
            ok = (den.abs() > 1e-12) & (u >= -1e-7) & (v >= -1e-7) & (u + v <= 1 + 1e-7)
            idx, fid, u, v = (py * W + px)[ok], fid[ok], u[ok], v[ok]
            top = torch.zeros(H * W, device=dev, dtype=fid.dtype).scatter_reduce_(0, idx, fid + 1, "amax")
            win = top[idx] == fid + 1  # one writer per texel, so rows never tear
            idx, fid, u, v = idx[win], fid[win], u[win], v[win]
            out[idx] = torch.stack([u.float(), v.float(), torch.zeros(len(idx), device=dev),
                                    (fid + 1).float()], 1)
        start = end
    return out.view(1, H, W, 4), None


def interpolate(attr, rast, tri, **kw):
    a = attr[0] if attr.dim() == 3 else attr
    tid = rast[..., 3].long() - 1
    f = tri.long()[tid.clamp(min=0)]
    u, v = rast[..., 0:1], rast[..., 1:2]
    out = a[f[..., 0]] * u + a[f[..., 1]] * v + a[f[..., 2]] * (1 - u - v)
    return out * (tid >= 0)[..., None], None
'''

# Neighbourhood attention in plain PyTorch, so natten need not be compiled.
FILES["natten/__init__.py"] = '''
import torch


def _pair(x):
    return tuple(x) if isinstance(x, (tuple, list)) else (x, x)


def _window(length, k, d, dev):
    """Indices [length, k] of each position's window, shifted to stay inside, per dilation group."""
    i = torch.arange(length, device=dev)
    r, j = i % d, i // d
    group = (length - r + d - 1) // d
    start = torch.minimum((j - k // 2).clamp(min=0), (group - k).clamp(min=0))
    idx = start[:, None] + torch.arange(k, device=dev)
    idx = torch.minimum(idx, group[:, None] - 1)
    return r[:, None] + d * idx


def na2d(q, k, v, kernel_size, dilation=1, stride=1, **kw):
    B, H, W, N, D = q.shape
    (ky, kx), (dy, dx) = _pair(kernel_size), _pair(dilation)
    iy, ix = _window(H, ky, dy, q.device), _window(W, kx, dx, q.device)
    out = torch.empty((B, H, W, N, v.shape[-1]), device=q.device, dtype=q.dtype)
    step = max(1, 20_000_000 // (W * ky * kx * N * D))
    for s in range(0, H, step):
        rows = iy[s:s + step]
        h = rows.shape[0]

        def gather(x):
            y = x[:, rows[:, :, None, None], ix[None, None]]
            return y.permute(0, 1, 3, 2, 4, 5, 6).reshape(B, h, W, ky * kx, N, -1)

        score = torch.einsum("bhwnd,bhwknd->bhwnk", q[:, s:s + h], gather(k)) * D ** -0.5
        out[:, s:s + h] = torch.einsum("bhwnk,bhwknd->bhwnd", score.softmax(-1), gather(v))
    return out
'''

# DINOv3 from timm's open copy (Meta's README points to it) instead of the gated download.
FILES["tinydino.py"] = '''
from types import SimpleNamespace

import timm
import torch.nn as nn
import torch.nn.functional as F


class DINOv3ViTModel(nn.Module):
    def __init__(self):
        super().__init__()
        self.vit = timm.create_model("vit_large_patch16_dinov3.lvd1689m", pretrained=True,
                                     num_classes=0, dynamic_img_size=True)
        self.vit.norm = nn.Identity()
        self.config = SimpleNamespace(patch_size=16, hidden_size=1024, num_register_tokens=4)
        assert self.vit.num_prefix_tokens == 5

    @classmethod
    def from_pretrained(cls, name, **kw):
        return cls()

    def features(self, image):
        h = self.vit.forward_features(image.to(next(self.vit.parameters()).dtype))
        return F.layer_norm(h, h.shape[-1:])
'''


# T4 has no fast bfloat16 attention: PyTorch then builds the whole matrix and runs out of memory.
FILES["t4fix.py"] = '''
import torch
import torch.nn.functional as F

if torch.cuda.get_device_capability(0)[0] < 8:
    _sdpa = F.scaled_dot_product_attention

    def sdpa(q, k, v, *a, **kw):
        if q.dtype != torch.bfloat16:
            return _sdpa(q, k, v, *a, **kw)
        return _sdpa(q.half(), k.half(), v.half(), *a, **kw).to(q.dtype)

    F.scaled_dot_product_attention = sdpa
    print("small card: attention runs in float16")
'''


def write(root):
    for path, body in FILES.items():
        full = os.path.join(root, path)
        os.makedirs(os.path.dirname(full), exist_ok=True)
        with open(full, "w") as f:
            f.write(textwrap.dedent(body).lstrip("\n"))
    print("shims written to", root)


if __name__ == "__main__":
    write("/content/shim")
