"""Exercise drawings and extra exercises from RepDB (https://repdb.co, free tier licence, see LICENSES.md).

RepDB is NOT part of this repo's own licence: get it from its source, use it inside an app and credit it.
Usage, after the other merge scripts: python3 tools/merge_art.py path/to/exercise-dataset
tools/art_map.json is the checked list of which drawing belongs to which exercise.
"""
import json, os, re, sys

import cv2,sys,numpy as np
def tile(path,T=(58,72,92),size=384):
    """Swap the pale background (and its floor shadow) for a dark tile. T is RGB."""
    i=cv2.imread(path)[:, :, :3];h,w=i.shape[:2];f=i.astype(np.float32)
    edge=np.concatenate([i[:6].reshape(-1,3),i[-6:].reshape(-1,3),i[:,:6].reshape(-1,3),i[:,-6:].reshape(-1,3)]);bg=np.median(edge,0).astype(np.float32)
    ratio=f/bg;m=ratio.mean(2);sp=ratio.max(2)-ratio.min(2);d=np.abs(f-bg).max(2)
    core=d<14;m=np.where(core,1,m)                      # the plain background becomes one flat colour
    soft=(m>.5)&(m<1.06)&(sp<.13)                       # same colour, maybe in shadow
    n,lab=cv2.connectedComponents(soft.astype(np.uint8),connectivity=4)
    cnt=np.bincount(lab[core],minlength=n);tot=np.bincount(lab.ravel(),minlength=n);ok=(cnt>12)&(cnt>tot*.25);ok[0]=False
    mask=ok[lab]
    R,G,B=ratio[:,:,2],ratio[:,:,1],ratio[:,:,0]
    teal=(m>.5)&(m<1.03)&(R<G-.015)&(G<=B+.03)&(B-R>.07)&(B-R<.42)&(R>.38)   # floor shadow: like the background, but bluer than any metal
    teal=cv2.morphologyEx(teal.astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
    n2,l2,st,_=cv2.connectedComponentsWithStats(teal,connectivity=8)
    big=st[:,4]>60;big[0]=False
    low=st[:,1]+st[:,3]>h*.55                                                  # shadows are on the floor
    shade=(big&low)[l2]
    mask=mask|shade
    mask=cv2.morphologyEx(mask.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((3,3),np.uint8)).astype(bool)&(m>.42)&(sp<.45)
    a=mask.astype(np.float32)
    # soft edge: pixels next to the background are a mix of background and outline
    near=cv2.dilate(mask.astype(np.uint8),np.ones((3,3),np.uint8)).astype(bool)&~mask
    t=np.array(T[::-1],np.float32);out=f.copy()
    out[mask]=t*np.clip(m[mask],.6,1.02)[:,None]
    k=np.clip((m[near]-.25)/.75,0,1)[:,None];out[near]=f[near]*(1-k)+(f[near]*(t/bg))*k
    return cv2.resize(np.clip(out,0,255).astype(np.uint8),(size,size),interpolation=cv2.INTER_AREA),mask

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MU = {"gluteus_maximus": "glutes", "gluteus_medius": "abductors", "abductors": "abductors", "hamstrings": "hamstrings", "anterior_deltoid": "shoulders", "posterior_deltoid": "shoulders", "lateral_deltoid": "shoulders",
      "supraspinatus": "shoulders", "infraspinatus_teres_minor": "shoulders", "quadriceps": "quadriceps", "hip_flexors": "quadriceps", "triceps_brachii": "triceps", "erector_spinae": "lower back", "quadratus_lumborum": "lower back",
      "trapezius": "traps", "rectus_abdominis": "abdominals", "obliques": "abdominals", "transverse_abdominis": "abdominals", "pectoralis_major": "chest", "serratus_anterior": "chest", "biceps_brachii": "biceps", "brachialis": "biceps",
      "latissimus_dorsi": "lats", "rhomboids": "middle back", "forearm_flexors": "forearms", "forearm_extensors": "forearms", "brachioradialis": "forearms", "forearms": "forearms", "gastrocnemius": "calves", "soleus": "calves",
      "tibialis_anterior": "calves", "adductors": "adductors"}
EQ = {None: "body only", "dumbbell": "dumbbell", "barbell": "barbell", "kettlebell": "kettlebells", "cable": "cable", "ez_bar": "e-z curl bar", "resistance_band": "bands", "loop_band": "bands", "stability_ball": "exercise ball",
      "medicine_ball": "medicine ball", "slam_ball": "medicine ball", "pull_up_bar": "body only", "dip_station": "body only", "flat_bench": "body only", "suspension_trainer": "other", "rings": "other", "plyo_box": "other",
      "plates": "other", "ab_wheel": "other", "battle_rope": "other", "trap_bar": "other", "sled": "other", "lat_pulldown_machine": "cable"}
NAME = {"preacher-curl": "EZ-Bar Preacher Curl", "spider-curl": "Dumbbell Spider Curl", "air-bike": "Air Bike (Cardio)", "box-squat": "Bodyweight Box Squat", "lunge": "Bodyweight Lunge", "sumo-squat": "Barbell Sumo Squat"}
# the drawing is the same movement, but one detail differs
NOTE = {"ns-wide-neutral-row": "The drawing shows a narrower handle. Use the wide bar with parallel handles.", "ns-wide-neutral-pulldown": "The drawing shows a straight bar. Use the wide bar with parallel handles.",
        "Triceps_Pushdown_-_Rope_Attachment": "The drawing shows a short bar. Use the rope.", "Dips_-_Triceps_Version": "Stay upright and keep your elbows close to work the triceps more.",
        "ed-0818": "The drawing shows a V-bar. Use two single handles.", "ed-0196": ""}
NOTE.pop("ed-0196")

src = os.path.join(sys.argv[1], ""); rep = {q["id"]: q for q in json.load(open(src + "exercises.json", encoding="utf-8"))["exercises"]}
todo = json.load(open(os.path.join(ROOT, "tools", "art_map.json"))); path = os.path.join(ROOT, "data", "exercises.json")
data = [x for x in json.load(open(path, encoding="utf-8")) if not x["id"].startswith("rd-")]
frames = lambda q: list(rep[q]["images"]["flat"].values())
for x in data:
    for k in ("img", "art", "artn", "note"): x.pop(k, None)
    if re.fullmatch(r"(Front|Back) Machine( Reps)?", x["name"]): x["name"] = x["name"].replace("Machine", "Lever")  # a wrong word from an earlier merge
    a = todo["map"].get(x["id"])
    if a: x["art"], x["artn"] = a, len(frames(a))
    if x["id"] in NOTE: x["note"] = NOTE[x["id"]]
for id in todo["new"]:
    q = rep[id]; mus = lambda k: list(dict.fromkeys(MU[m] for m in q.get(k, []))); prim = mus("primary_muscles"); f = q.get("force_type")
    e = q.get("equipment"); sec = [m for m in dict.fromkeys(prim[1:] + mus("secondary_muscles")) if m != prim[0]]
    data.append({"id": "rd-" + id, "name": NAME.get(id, q["name_en"]), "eq": EQ[e] if e in EQ else "machine", "mech": q.get("mechanic", "compound"), "force": f if f in ("push", "pull", "static") else "",
                 "cat": {"olympic": "olympic weightlifting"}.get(q["category"], q["category"]), "prim": prim[:1], "sec": sec, "steps": q["instructions_en"], "art": id, "artn": len(frames(id))})
json.dump(data, open(path, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
out = os.path.join(ROOT, "img", "art"); os.makedirs(out, exist_ok=True); want = {x["art"] for x in data if x.get("art")}
for f in os.listdir(out):
    if f.rsplit("-", 1)[0] not in want: os.remove(os.path.join(out, f))
for a in sorted(want):
    for i, f in enumerate(frames(a)):
        cv2.imwrite(os.path.join(out, f"{a}-{i}.webp"), tile(src + f)[0], [cv2.IMWRITE_WEBP_QUALITY, 82])
print(len(data), "exercises,", sum(1 for x in data if x.get("art")), "with a drawing,", len(os.listdir(out)), "pictures")
