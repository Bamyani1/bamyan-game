"""Neon's answers of all folders by stretch number."""
import json
from kab import S

def answers():
    out = {}
    for f in sorted((S / "neon").glob("[0-9]*.json")):
        names = S / "ask" / f.stem / "names.json"
        if not names.exists() or not f.with_suffix(".ok").exists(): continue
        ids = json.loads(names.read_text()); t = json.loads(f.read_text())["response"]
        for r in json.loads(t[t.index("["):t.rindex("]") + 1]):
            if r.get("id") in ids and None not in (r["top_m"], r["bottom_m"]) and -50 <= r["top_m"] < r["bottom_m"] <= 50: out[ids[r["id"]]] = r
    return out
