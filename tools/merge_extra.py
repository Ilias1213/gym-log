"""Add exercises from hasaneyldrm/exercises-dataset (data: MIT) to data/exercises.json.

Only names, muscles, equipment and English instructions are used. The images and GIFs in that
repo belong to Gym visual and are NOT free to reuse, so none are copied or linked.

Usage (after build_data.py): python3 tools/merge_extra.py path/to/exercises-dataset
"""
import json, os, re, sys

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
path = os.path.join(root, "data", "exercises.json")
base = [x for x in json.load(open(path, encoding="utf-8")) if not x["id"].startswith("ed-")]
extra = json.load(open(os.path.join(sys.argv[1], "data", "exercises.json"), encoding="utf-8"))

EQ = {"body weight": "body only", "olympic barbell": "barbell", "leverage machine": "machine", "smith machine": "machine", "sled machine": "machine",
      "band": "bands", "resistance band": "bands", "kettlebell": "kettlebells", "stability ball": "exercise ball", "ez barbell": "e-z curl bar", "roller": "foam roll",
      "upper body ergometer": "machine", "skierg machine": "machine", "stationary bike": "machine", "elliptical machine": "machine", "stepmill machine": "machine"}
KEEP = {"dumbbell", "cable", "barbell", "medicine ball"}
MU = {"abs": "abdominals", "core": "abdominals", "obliques": "abdominals", "abdominals": "abdominals", "lower abs": "abdominals", "pectorals": "chest", "chest": "chest", "upper chest": "chest",
      "serratus anterior": "chest", "biceps": "biceps", "brachialis": "biceps", "triceps": "triceps", "glutes": "glutes", "delts": "shoulders", "deltoids": "shoulders", "shoulders": "shoulders",
      "rear deltoids": "shoulders", "rotator cuff": "shoulders", "upper back": "middle back", "rhomboids": "middle back", "back": "middle back", "lats": "lats", "latissimus dorsi": "lats",
      "calves": "calves", "soleus": "calves", "quads": "quadriceps", "quadriceps": "quadriceps", "forearms": "forearms", "wrist flexors": "forearms", "wrist extensors": "forearms", "grip muscles": "forearms",
      "hamstrings": "hamstrings", "spine": "lower back", "lower back": "lower back", "traps": "traps", "trapezius": "traps", "adductors": "adductors", "groin": "adductors", "inner thighs": "adductors",
      "abductors": "abductors", "levator scapulae": "neck", "sternocleidomastoid": "neck"}
ISO = re.compile(r"curl|raise|\bfl(y|ye|yes|ies)\b|extension|kickback|push ?down|shrug|crunch|pullover|adduction|abduction|rotation|circles|wrist|calf|hold|plank|leg lift|skull")
DROP = set("the a an with on of and in to from version v 2 3 medium grip style your exercise".split())
SAME = {"bicep": "biceps", "tricep": "triceps", "lever": "machine", "leverage": "machine", "pushup": "push up", "pullup": "pull up", "chinup": "chin up", "ez": "ez", "flyes": "fly", "flye": "fly", "flies": "fly", "db": "dumbbell"}

def key(name, eq):
    t = name.lower().replace("e-z", "ez").replace("push-up", "push up").replace("pull-up", "pull up").replace("sit-up", "sit up")
    words = [SAME.get(w, w) for w in re.findall(r"[a-z0-9/]+", t)]
    words = " ".join(words).split()
    words = {re.sub(r"(?<=[a-z]{3})(?<!s)s$", "", w) for w in words if w not in DROP}
    for w in {"barbell": ["barbell"], "dumbbell": ["dumbbell"], "cable": ["cable"], "machine": ["machine"], "body only": ["body", "weight", "bodyweight"], "bands": ["band"], "kettlebells": ["kettlebell"], "e-z curl bar": ["ez", "bar", "barbell"]}.get(eq, []):
        words.discard(w)
    return eq, frozenset(words)

def title(s):
    small = {"with", "on", "of", "and", "in", "to", "the", "a", "from", "for", "over", "at", "by"}
    out = " ".join(w if (i and w in small) else w[:1].upper() + w[1:] for i, w in enumerate(s.split()))
    return re.sub(r"\bEz\b", "EZ", re.sub(r"\bLever\b", "Machine", re.sub(r"-([a-z])", lambda m: "-" + m[1].upper(), out)))

seen = {key(x["name"], x["eq"]) for x in base}
# the app shows shorter names for some built-in exercises (SHORT in js/catalog.js): skip those too
short = dict(re.findall(r"'?([\w-]+)'?: '([^']+)'", re.search(r"const SHORT = \{(.*?)\};", open(os.path.join(root, "js", "catalog.js"), encoding="utf-8").read())[1]))
seen |= {key(short[x["id"]], x["eq"]) for x in base if x["id"] in short}
out, dup, skipped = [], 0, 0
for x in extra:
    name = re.sub(r"\s*\((male|female|left|right|side pov|back pov|front pov)\)", "", x["name"], flags=re.I).strip()
    name = re.sub(r"\s+", " ", name.replace("°", " degrees"))
    if re.search(r"\bv\. ?\d|version \d", name):
        skipped += 1; continue
    low = name.lower()
    eq = EQ.get(x["equipment"], x["equipment"] if x["equipment"] in KEEP else "other")
    if x["equipment"] == "assisted": eq = "machine" if re.search(r"dip|pull-?up|chin", low) else "other"
    k = key(name, eq)
    if k in seen: dup += 1; continue
    seen.add(k)
    cardio = x["target"] == "cardiovascular system"
    prim = [] if cardio else [MU[x["target"]]]
    sec = [MU[m] for m in x.get("secondary_muscles") or [] if m in MU]
    if re.search(r"squat|lunge|leg press|step-?up|hack", low) and prim == ["glutes"]:  # the source files these under glutes
        prim, sec = ["quadriceps"], ["glutes"] + sec
    sec = [m for m in dict.fromkeys(sec) if m not in prim]
    steps = [s.strip() for s in x["instruction_steps"]["en"] if s.strip()]
    stretch = "stretch" in low
    out.append({"id": "ed-" + x["id"], "name": title(name), "eq": eq, "mech": "isolation" if ISO.search(low) or not sec else "compound",
                "force": "static" if stretch or re.search(r"\bplank\b|\bhold\b|isometric", low) else "", "cat": "cardio" if cardio else "stretching" if stretch else "strength",
                "prim": prim, "sec": sec, "steps": steps, "img": 0})
json.dump(base + out, open(path, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(f"{len(base)} kept, {len(out)} added, {dup} duplicates and {skipped} variants skipped, {len(base) + len(out)} total")
