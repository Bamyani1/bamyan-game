"""Writes src/city/<city>/streets.json: the names on the street signs, English and beside it the Dari or Pashto one, letter for letter as the open map has it ("" where it has none).
Usage: python3 tools/geo/city/streetsigns.py kabul <data folder of the open pull, with osm/roads.osm>     after a change of cities/<city>_names.csv
Streets whose real name may not be shown (action replace or hide) get no sign: the name on the map is made up. Category renamed: a neutral name of ours, in English only."""
import collections, csv, json, re, sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT, city = Path(__file__).resolve().parents[3], sys.argv[1]
raw = {t.get("v") for _, t in ET.iterparse(Path(sys.argv[2]) / "osm/roads.osm") if t.tag == "tag" and t.get("k").startswith("name")}
AR, names = re.compile("[\u0600-\u06ff]"), collections.defaultdict(collections.Counter)
on_map = {r.get("en") for r in json.loads((ROOT / f"public/data/{city}/valley.json").read_text())["roads"]}
for r in csv.DictReader((ROOT / f"tools/geo/cities/{city}_names.csv").open(newline="")):
    en = r["suggested_en"] or r["name_en"] or r["name"]
    if r["layer"] == "road" and r["action"] in ("show", "care") and en in on_map:
        names[en][next((n for n in (r["name_fa"], r["name"]) if AR.search(n) and n in raw and "(" not in n and r["category"] != "renamed"), "")] += r["ids"].count("way/")
out = {en: max((n for n in c if n), key=lambda n: (not n[0].isdigit(), c[n]), default="") for en, c in sorted(names.items())}
(ROOT / f"src/city/{city}/streets.json").write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n")
print(len(out), "streets,", sum(map(bool, out.values())), "with a Dari or Pashto name")
