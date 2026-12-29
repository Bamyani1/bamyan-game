"""Sparse 3x3x3 convolution as plain matrix products, in place of flex_gemm's tuned kernels (they crawl on a T4)."""
import importlib

import torch


def neighbours(coords, kernel, dilation):
    """[N, V] index of the voxel at each offset (x slowest, z fastest), or -1."""
    c = coords.long()
    reach = torch.tensor([k // 2 * d for k, d in zip(kernel, dilation)], device=c.device)
    low = c[:, 1:].amin(0) - reach
    size = c[:, 1:].amax(0) - low + reach + 1

    def key(xyz):
        p = xyz - low
        return ((c[:, 0] * size[0] + p[:, 0]) * size[1] + p[:, 1]) * size[2] + p[:, 2]

    ordered, order = torch.sort(key(c[:, 1:]))
    table = []
    for kx in range(kernel[0]):
        for ky in range(kernel[1]):
            for kz in range(kernel[2]):
                off = torch.tensor([(kx - kernel[0] // 2) * dilation[0], (ky - kernel[1] // 2) * dilation[1],
                                    (kz - kernel[2] // 2) * dilation[2]], device=c.device)
                want = key(c[:, 1:] + off)
                at = torch.searchsorted(ordered, want).clamp(max=len(ordered) - 1)
                table.append(torch.where(ordered[at] == want, order[at], -1))
    return torch.stack(table, 1).int()


def conv(feats, coords, shape, weight, bias=None, neighbor_cache=None, dilation=(1, 1, 1)):
    co, ci = weight.shape[0], weight.shape[-1]
    kernel = weight.shape[1:4]
    v = kernel[0] * kernel[1] * kernel[2]
    if neighbor_cache is None:
        neighbor_cache = neighbours(coords, kernel, dilation)
    w = weight.reshape(co, v * ci).t().to(feats.dtype)
    out = torch.empty((len(feats), co), device=feats.device, dtype=feats.dtype)
    step = max(256, 48_000_000 // (v * ci))
    for s in range(0, len(feats), step):
        nb = neighbor_cache[s:s + step].long()
        col = feats[nb.clamp(min=0)] * (nb >= 0)[..., None]
        out[s:s + step] = col.reshape(len(nb), v * ci) @ w
    if bias is not None:
        out += bias.to(feats.dtype)
    return out, neighbor_cache


def use_in(package):
    module = importlib.import_module(f"{package}.modules.sparse.conv.conv_flex_gemm")
    module.sparse_submanifold_conv3d = conv
    print("plain sparse convolution in use", flush=True)
