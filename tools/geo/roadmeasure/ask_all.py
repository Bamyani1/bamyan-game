"""All picture folders through Neon, a few at a time; stops by itself before the free limit is used up. Run again to go on.
usage: ask_all.py [side by side=4] [most folders=999]"""
import json, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
H = Path(__file__).resolve().parent; S = H.parents[2] / "work"; AGY = Path.home() / ".local/bin/agy"
KEEP5, KEEPW = 0.04, 0.15      # shares of the 5-hour and the weekly limit left alone

def left():
    r = subprocess.run([AGY, "usage", "--json"], capture_output=True, text=True, cwd=S / "agyrun")
    b = {x["id"]: x["remaining_fraction"] for x in json.loads(r.stdout)["command"]["data"]["groups"][0]["buckets"]}
    return b["gemini-5h"], b["gemini-weekly"]

def one(n): return n, subprocess.run([H / "ask.sh", n, n], capture_output=True, text=True).stdout.strip()

side = int(sys.argv[1]) if len(sys.argv) > 1 else 4; most = int(sys.argv[2]) if len(sys.argv) > 2 else 999
todo = [p.name for p in sorted((S / "ask").iterdir()) if p.name.isdigit() and not (S / f"neon/{p.name}.ok").exists()][:most]
bad = 0; print(len(todo), "folders to go", flush=True)
with ThreadPoolExecutor(side) as pool:
    while todo:
        h, w = left(); print(f"5 h {h:.1%}  week {w:.1%}", flush=True)
        if h < KEEP5 or w < KEEPW: print("STOP: limit", flush=True); break
        now, todo = todo[:side], todo[side:]
        for n, text in pool.map(one, now): print(text or f"{n}: failed", flush=True); bad = 0 if (S / f"neon/{n}.ok").exists() else bad + 1
        if bad >= 2 * side: print("STOP: too many failures", flush=True); break
print(sum(1 for p in (S / "neon").glob("*.ok") if p.stem.isdigit()), "folders done", flush=True)
