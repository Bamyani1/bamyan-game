"""The one natten call NAF makes, in plain torch: a 9 x 9 neighbourhood of coarse cells for each fine pixel.

NAF enlarges keys and values with nearest-exact and steps by the same ratio, so all fine pixels of a coarse cell look
at the same coarse neighbours. As in natten, the neighbourhood is pushed back inside at the edges.
"""
import torch
import torch.nn.functional as F
from einops import rearrange


def starts(cells, kernel, device):
    first = (torch.arange(cells, device=device) - kernel // 2).clamp(0, cells - kernel)
    return first[:, None] + torch.arange(kernel, device=device)


def forward(self, q, k, v, image=None, return_weights=False, **_):
    (hq, wq), (hk, wk), (kh, kw), n = q.shape[-2:], k.shape[-2:], self.kernel_size, self.num_heads
    dh, dw = hq // hk, wq // wk
    assert (dh * hk, dw * wk) == (hq, wq) and k.shape[-2:] == v.shape[-2:] and not return_weights
    rows, cols = starts(hk, kh, q.device), starts(wk, kw, q.device)

    def near(x, row):
        x = x[:, :, rows[row:row + 8]][:, :, :, :, cols]
        return rearrange(x, 'b (n d) h i w j -> (b h) n w (i j) d', n=n)

    q = rearrange(q, 'b (n d) (h i) (w j) -> (b h) n w (i j) d', n=n, i=dh, j=dw)
    out = torch.empty(v.shape[0], v.shape[1], hq, wq, device=q.device, dtype=q.dtype)
    if v.shape[0] != 1:
        raise ValueError('one picture at a time')
    for row in range(0, hk, 8):
        part, pk, pv = q[row:row + 8], near(k, row), near(v, row)
        done = F.scaled_dot_product_attention(part, pk.to(part.dtype), pv.to(part.dtype))
        out[:, :, row * dh:(row + 8) * dh] = rearrange(done, 'h n w (i j) d -> 1 (n d) (h i) (w j)', i=dh, j=dw)
    return out
