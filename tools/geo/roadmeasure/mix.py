"""Mix the pictures of the folders not asked yet, class by class, so that neighbouring stretches are judged in different calls.
Also makes folder `control`: 20 stretches answered already, to be asked again in mixed company."""
import json, random, shutil
from kab import *
from answers import answers
rng = random.Random(7); R = {r["id"]: r for r in json.load(open(W / "stretches.json"))}; A = S / "ask"
free = [d for d in sorted(A.iterdir()) if d.name.isdigit() and not (S / f"neon/{d.name}.json").exists()][5:]
slots = [(d, n) for d in free for n in sorted(json.load(open(d / "names.json")))]; names = {d: json.load(open(d / "names.json")) for d in free}
order = {"trunk": 0, "primary": 1, "secondary": 2, "tertiary": 3}
have = [(names[d][n], d / f"{n}.png") for d, n in slots]; rng.shuffle(have); have.sort(key=lambda h: order[R[h[0]]["cls"].split("_")[0]])
tmp = A / "mix"; tmp.mkdir()
for i, f in have: f.rename(tmp / f"{i}.png")
new = {d: {} for d in free}
for (d, n), (i, _) in zip(slots, have): (tmp / f"{i}.png").rename(d / f"{n}.png"); new[d][n] = i
for d in free: json.dump(new[d], open(d / "names.json", "w"))
tmp.rmdir(); done = answers(); pick = rng.sample(sorted(done), 20); c = A / "control"; c.mkdir(exist_ok=True); at = {i: d / f"{n}.png" for d in A.iterdir() if d.name.isdigit() and d not in free for n, i in json.load(open(d / "names.json")).items()}
for n, i in enumerate(pick, 1): shutil.copy(at[i], c / f"p{n:02d}.png")
json.dump({f"p{n:02d}": i for n, i in enumerate(pick, 1)}, open(c / "names.json", "w")); print(len(have), "pictures mixed in", len(free), "folders")
