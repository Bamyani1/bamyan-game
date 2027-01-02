# Names a city may show: only what somebody has sorted (cities/<name>_names.csv, rules in sangar/kabul/names_rules.md). Without that file no name is shown.
import csv, json, re
from pathlib import Path
import numpy as np
from frame import Frame
from valley_lib import say

HERE = Path(__file__).resolve().parents[1] / "cities"
FA, PASHTO = re.compile("[\u0600-\u06ff]"), re.compile("[ښځڅړټډګڼۍېږ]")

def ways(city: str) -> dict[str, tuple[str, str]]:
    """way number of the open map: English and Dari name. A road with only one of the two gets none (action "english": its English name alone), and Pashto is no Dari name"""
    f = HERE / f"{city}_names.csv"; out: dict[str, tuple[str, str]] = {}
    if not f.exists(): return out
    with f.open(newline="") as h:
        for r in csv.DictReader(h):
            if r["layer"] != "road" or r["action"] == "hide": continue
            own = r["action"] != "replace"; en, fa = r["suggested_en"] or own and (r["name_en"] or r["name"]), r["suggested_fa"] or own and (r["name_fa"] or r["name"])
            if r["action"] == "english": out |= {i.split("/")[1]: (en, "") for i in r["ids"].split()}
            elif en and fa and FA.search(fa) and not FA.search(en) and not PASHTO.search(fa): out |= {i.split("/")[1]: (en, fa) for i in r["ids"].split()}
            else: say("no name in both languages:", r["name"], r["ids"].count("way/"), "ways")
    return out

def places(city: str, g: Frame) -> list[dict]:
    """the chosen places that have a name in both languages"""
    f = HERE / f"{city}_streets.json"
    if not f.exists(): return []
    P = [p for p in json.loads(f.read_text())["places"] if p.get("show_en") and p.get("show_fa")]; q = g.xz(np.array([p["at"][::-1] for p in P])) if P else []
    return [dict(n=p["show_en"], d=p["show_fa"], x=round(float(x)), z=round(float(z)), t=p.get("tags", {"place": "square"}), src=f"{f.name}:{p['id']}") for p, (x, z) in zip(P, q)]
