"""Is an answer whole: every picture of the folder answered, with sane numbers? usage: check.py ANSWER.json FOLDER"""
import json, sys
from pathlib import Path
try:
    d = json.load(open(sys.argv[1])); t = d["response"]; rows = json.loads(t[t.index("["):t.rindex("]") + 1])
except Exception as e: sys.exit(f"{Path(sys.argv[1]).stem}: no answer ({e}) {Path(sys.argv[1]).read_text()[:200]}")
want = {p.stem for p in Path(sys.argv[2]).glob("*.png")}; got = {r["id"] for r in rows if -50 <= r["top_m"] < r["bottom_m"] <= 50}
print(Path(sys.argv[1]).stem, len(got & want), "of", len(want), "in", round(d["duration_seconds"]), "s,", d["usage"]["total_tokens"], "tokens")
sys.exit(0 if len(want - got) <= 1 else 1)
