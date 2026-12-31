# Runs on a Colab T4: learns a road mask of the 1 m picture from labels.png and writes mask.png (0 to 255 = how surely road).
import glob, time, numpy as np, torch, torch.nn as nn, torch.nn.functional as F
from PIL import Image
Image.MAX_IMAGE_PIXELS = None; t0 = time.time(); torch.manual_seed(1); rng = np.random.default_rng(1)
open("/content/bare.tif", "wb").write(b"".join(open(f, "rb").read() for f in sorted(glob.glob("/content/part_*"))))
X = np.asarray(Image.open("/content/bare.tif").convert("RGB"), np.float32) / 255; Y = np.asarray(Image.open("/content/labels.png"))
X = (X - X.mean((0, 1))) / X.std((0, 1)); H, WW = Y.shape; X = torch.from_numpy(X).permute(2, 0, 1); Y = torch.from_numpy(Y.copy())
def block(a, b): return nn.Sequential(nn.Conv2d(a, b, 3, padding=1, bias=False), nn.BatchNorm2d(b), nn.ReLU(True), nn.Conv2d(b, b, 3, padding=1, bias=False), nn.BatchNorm2d(b), nn.ReLU(True))
class Net(nn.Module):
    def __init__(s, c=(32, 64, 128, 256, 320)):
        super().__init__(); s.down = nn.ModuleList(block(a, b) for a, b in zip((3,) + c[:-1], c)); s.up = nn.ModuleList(block(a + b, a) for a, b in zip(c[:-1], c[1:])); s.out = nn.Conv2d(c[0], 1, 1)
    def forward(s, x):
        k = []
        for i, d in enumerate(s.down): x = d(x if i == 0 else F.max_pool2d(x, 2)); k.append(x)
        for i in range(len(s.up) - 1, -1, -1): x = s.up[i](torch.cat([k[i], F.interpolate(x, size=k[i].shape[-2:], mode="bilinear", align_corners=False)], 1))
        return s.out(x)[:, 0]
net = Net().cuda(); N, B, STEPS = 256, 24, 3500; opt = torch.optim.AdamW(net.parameters(), 2e-3, weight_decay=1e-4); sched = torch.optim.lr_scheduler.OneCycleLR(opt, 2e-3, total_steps=STEPS); scale = torch.amp.GradScaler()
good = np.argwhere((Y[::16, ::16] != 255).numpy()) * 16
for s in range(STEPS):
    c = good[rng.integers(len(good), size=B)] + rng.integers(-100, 100, (B, 2)) - N // 2; c = np.clip(c, 0, [H - N, WW - N]); xs, ys = [], []
    for a, b in c:
        x, y = X[:, a:a + N, b:b + N], Y[a:a + N, b:b + N]; k = int(rng.integers(4)); x, y = torch.rot90(x, k, (1, 2)), torch.rot90(y, k, (0, 1))
        if rng.random() < .5: x, y = x.flip(2), y.flip(1)
        xs.append(x * float(rng.uniform(.8, 1.25)) + float(rng.uniform(-.25, .25))); ys.append(y)
    x, y = torch.stack(xs).cuda(), torch.stack(ys).cuda(); m = y != 255
    with torch.autocast("cuda"): o = net(x)
    o = o.float(); t = (y == 1).float(); loss = (F.binary_cross_entropy_with_logits(o, t, reduction="none") * m).sum() / m.sum(); p = torch.sigmoid(o) * m; loss = loss + 1 - 2 * (p * t).sum() / (p.sum() + (t * m).sum() + 1)
    opt.zero_grad(); scale.scale(loss).backward(); scale.step(opt); scale.update(); sched.step()
    if s % 250 == 0: print(s, round(loss.item(), 3), round(time.time() - t0), "s", flush=True)
net.eval(); out = torch.zeros(H, WW); wt = torch.zeros(H, WW); T, st = 512, 384; r = torch.hann_window(T + 2, periodic=False)[1:-1]; win = r[:, None] * r[None] + 1e-3
with torch.no_grad(), torch.autocast("cuda"):
    for a in sorted({*range(0, H - T, st), H - T}):
        for b in sorted({*range(0, WW - T, st), WW - T}):
            x = X[:, a:a + T, b:b + T].cuda(); q = torch.stack([x, x.flip(1), x.flip(2), x.flip(1).flip(2)]); o = torch.sigmoid(net(q)).float(); o = (o[0] + o[1].flip(0) + o[2].flip(1) + o[3].flip(0).flip(1)) / 4
            out[a:a + T, b:b + T] += o.cpu() * win; wt[a:a + T, b:b + T] += win
Image.fromarray((out / wt * 255).round().byte().numpy()).save("/content/mask.png"); print("MASK DONE", round(time.time() - t0), "s", flush=True)
