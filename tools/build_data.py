"""Rebuild data/exercises.json and img/ex/ from the public-domain Free Exercise DB.

Usage:
  git clone --depth 1 https://github.com/yuhonas/free-exercise-db.git /tmp/fedb
  pip install opencv-python-headless
  python3 tools/build_data.py /tmp/fedb
"""
import json, os, sys
import cv2

src = sys.argv[1]
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out_img = os.path.join(root, "img", "ex")
os.makedirs(out_img, exist_ok=True)

out = []
for x in json.load(open(os.path.join(src, "dist", "exercises.json"), encoding="utf-8")):
    n = 0
    for path in x["images"][:2]:
        im = cv2.imread(os.path.join(src, "exercises", path))
        if im is None:
            continue
        h, w = im.shape[:2]
        k = 480 / max(h, w)
        if k < 1:
            im = cv2.resize(im, (round(w * k), round(h * k)), interpolation=cv2.INTER_AREA)
        cv2.imwrite(os.path.join(out_img, f"{x['id']}-{n}.webp"), im, [cv2.IMWRITE_WEBP_QUALITY, 60])
        n += 1
    out.append({
        "id": x["id"], "name": x["name"], "eq": x.get("equipment") or "other",
        "mech": x.get("mechanic") or "", "force": x.get("force") or "",
        "cat": x["category"], "prim": x["primaryMuscles"], "sec": x["secondaryMuscles"],
        "steps": x["instructions"], "img": n,
    })
json.dump(out, open(os.path.join(root, "data", "exercises.json"), "w", encoding="utf-8"),
          ensure_ascii=False, separators=(",", ":"))
print(len(out), "exercises")
