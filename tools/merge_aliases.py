"""Add gym nicknames from movekit-dev/exercise-database (data: CC BY 4.0, by MoveKit, https://movekit.com).

Only names and aliases are used. Its videos and posters are for evaluation only and are never copied or linked.
Usage (after merge_extra.py): python3 tools/merge_aliases.py path/to/exercise-database
"""
import json, os, re, sys

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
path, src = os.path.join(root, "data", "exercises.json"), sys.argv[1]
load = lambda n: json.load(open(os.path.join(src, "data", n), encoding="utf-8"))
mk = {x["slug"]: x for x in load("exercises.json")["exercises"]}
alt = {}
for name, prefix in (("crosswalk-free-exercise-db.json", ""), ("crosswalk-exercisedb.json", "ed-")):
    for slug, links in load(name)["byMovekitSlug"].items():
        for m in links:
            if m["confidence"] in ("exact", "alias") and slug in mk:  # "close" is a guess, so it is left out
                alt.setdefault(prefix + m["legacyId"], []).extend([mk[slug]["name"], *mk[slug]["aliases"]])
data, n = json.load(open(path, encoding="utf-8")), 0
flat = lambda s: re.sub(r"[^a-z0-9]+", " ", s.lower()).strip()
for e in data:
    e.pop("alt", None)
    names = [a for a in dict.fromkeys(alt.get(e["id"], [])) if flat(a) != flat(e["name"])][:8]
    if names: e["alt"] = names; n += 1
json.dump(data, open(path, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(n, "exercises got nicknames")
