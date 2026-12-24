"""Exercises and everyday names that none of the free lists have. Written for this app.

Run last: python3 tools/add_own.py   (safe to run again)
"""
import json, os

path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "exercises.json")
data = [x for x in json.load(open(path, encoding="utf-8")) if not x["id"].startswith("ns-")]

def ex(id, name, eq, prim, sec, steps, alt=(), mech="compound", force="pull"):
    return {"id": "ns-" + id, "name": name, "eq": eq, "mech": mech, "force": force, "cat": "strength", "prim": [prim], "sec": sec, "steps": steps, "img": 0, **({"alt": list(alt)} if alt else {})}

NEW = [
    ex("wide-neutral-row", "Wide Neutral-Grip Seated Cable Row", "cable", "middle back", ["lats", "biceps", "shoulders"], [
        "Clip a wide bar with parallel handles to a low cable. Your palms should face each other, with your hands about shoulder width apart or wider.",
        "Sit with your feet on the platform, knees slightly bent, back straight and arms long.",
        "Pull the bar to your lower chest or upper belly. Let your elbows travel out at about 45 degrees and squeeze your shoulder blades together.",
        "Let the bar go back slowly until your arms are long and your shoulder blades have spread. Do not swing your upper body."],
        ["Wide Parallel-Grip Cable Row", "Wide Neutral-Grip Row", "MAG Grip Cable Row"]),
    ex("wide-neutral-pulldown", "Wide Neutral-Grip Lat Pulldown", "cable", "lats", ["biceps", "middle back", "shoulders"], [
        "Clip a wide bar with parallel handles to a high cable. Hold it with your palms facing each other, wider than your shoulders.",
        "Sit with your thighs locked under the pads, chest up and arms long.",
        "Pull the bar to your upper chest by driving your elbows down towards your sides.",
        "Let it rise slowly until your arms are long again."],
        ["Wide Parallel-Grip Lat Pulldown", "MAG Grip Lat Pulldown"]),
    ex("low-row", "Machine Low Row", "machine", "lats", ["middle back", "biceps"], [
        "Set the seat so the handles start in front of you at about chest height, and put your chest against the pad if there is one.",
        "Pull your elbows down and back towards your hips.",
        "Pause for a moment, then let the handles go forward slowly until your arms are long."],
        ["Low Row Machine", "Hammer Strength Low Row", "Iso-Lateral Low Row"]),
    ex("meadows-row", "Meadows Row", "barbell", "middle back", ["lats", "biceps"], [
        "Put one end of a barbell in a landmine or a corner and load the other end. Stand side-on to the loaded end.",
        "Lean forward with a flat back, one forearm resting on your front knee, and hold the end of the bar with an overhand grip.",
        "Pull your elbow up and back, a little away from your body, until your hand is close to your hip.",
        "Lower slowly until you feel a stretch, then finish the set and change sides."],
        ["Landmine Meadows Row", "One-Arm Landmine Row"]),
    ex("behind-back-lateral", "Behind-the-Back Cable Lateral Raise", "cable", "shoulders", ["traps"], [
        "Set the cable low. Stand side-on so the cable runs behind your back, and hold the handle with your far hand.",
        "With a slightly bent elbow, raise your arm out to the side until your hand is about shoulder height.",
        "Lower slowly and keep tension on the cable. Do all reps, then change sides."],
        ["Cable Lateral Raise Behind the Back"], "isolation", "push"),
    ex("bayesian-curl", "Bayesian Cable Curl", "cable", "biceps", ["forearms"], [
        "Set the cable low and stand facing away from it, holding the handle with your palm forward.",
        "Step forward until your arm is slightly behind your body and you feel a stretch in the biceps.",
        "Curl without letting your elbow swing forward.",
        "Lower slowly to the stretch. Do all reps, then change arms."],
        ["Behind-the-Body Cable Curl", "Face-Away Cable Curl"], "isolation"),
    ex("cross-body-triceps", "Cross-Body Cable Triceps Extension", "cable", "triceps", [], [
        "Set the cable at about shoulder height or higher. Hold the end of it with the opposite hand, so it crosses your body.",
        "Keep your upper arm still, a little away from your side.",
        "Straighten your elbow down and out until your arm is straight.",
        "Come back slowly. Do all reps, then change arms, or use two cables at once."],
        ["Cross-Cable Triceps Extension", "Cross-Body Triceps Pushdown"], "isolation", "push"),
    ex("pendulum-squat", "Pendulum Squat", "machine", "quadriceps", ["glutes", "adductors"], [
        "Stand on the platform with your back and shoulders against the pads, feet about shoulder width apart.",
        "Release the safety and lower slowly, as deep as you can while your heels stay down and your back stays on the pad.",
        "Push through your whole foot to stand up. Set the safety before you step out."],
        ["Pendulum Squat Machine"], force="push"),
    ex("belt-squat", "Belt Squat", "machine", "quadriceps", ["glutes", "adductors"], [
        "Put the belt around your hips and clip it to the machine. Stand with your feet about shoulder width apart.",
        "Release the safety and squat down with your chest up and heels on the platform.",
        "Push the floor away to stand up. Set the safety before you unclip."],
        ["Belt Squat Machine", "Hip Belt Squat"], force="push"),
    ex("machine-hip-thrust", "Machine Hip Thrust", "machine", "glutes", ["hamstrings"], [
        "Sit with your upper back on the pad and the belt or roller across your hips. Put your feet flat so your shins are upright at the top.",
        "Push through your heels and raise your hips until your body is flat from shoulders to knees.",
        "Squeeze your glutes for a moment without arching your lower back, then lower slowly."],
        ["Hip Thrust Machine", "Glute Drive"], force="push"),
    ex("one-arm-overhead-cable", "One-Arm Overhead Cable Triceps Extension", "cable", "triceps", [], [
        "Set the cable low. Face away from it and hold the handle behind your head with one hand, elbow pointing up.",
        "Keep your upper arm still and straighten your elbow until your arm is long.",
        "Lower slowly until you feel a stretch in the triceps. Do all reps, then change arms."],
        ["Single-Arm Overhead Cable Extension"], "isolation", "push"),
    ex("tibialis-raise", "Tibialis Raise", "body only", "calves", [], [
        "Lean your back against a wall with your feet a step in front of you and your legs straight.",
        "Pull your toes up towards your shins as high as you can.",
        "Lower slowly. Move your feet further from the wall to make it harder."],
        ["Wall Tibialis Raise", "Shin Raise"], "isolation"),
    ex("machine-glute-kickback", "Machine Glute Kickback", "machine", "glutes", ["hamstrings"], [
        "Hold the handles, lean onto the pad and put one foot against the plate or roller.",
        "Push your leg back and up until your hip is straight. Keep your lower back still.",
        "Come back slowly without letting the weight rest. Do all reps, then change legs."],
        ["Glute Kickback Machine", "Rear Kick Machine"], "isolation", "push"),
]
ALT = {
    "Seated_Cable_Rows": ["Close-Grip Seated Cable Row", "Neutral-Grip Seated Cable Row", "V-Bar Seated Cable Row"],
    "Seated_One-arm_Cable_Pulley_Rows": ["Single-Arm Seated Cable Row"],
    "V-Bar_Pulldown": ["Close Neutral-Grip Lat Pulldown"],
    "ed-0818": ["Neutral-Grip Lat Pulldown"],
    "Dumbbell_Incline_Row": ["Chest-Supported Dumbbell Row"],
    "Lying_Cambered_Barbell_Row": ["Seal Row"],
    "Bent_Over_Two-Arm_Long_Bar_Row": ["Landmine Row"],
    "Leverage_Iso_Row": ["Iso-Lateral Row", "Hammer Strength Row"],
    "Leverage_Chest_Press": ["Converging Chest Press", "Hammer Strength Chest Press"],
    "Cable_Crossover": ["High-to-Low Cable Fly"],
    "Low_Cable_Crossover": ["Low-to-High Cable Fly"],
    "Natural_Glute_Ham_Raise": ["Nordic Curl", "Nordic Hamstring Curl"],
    "ed-1757": ["Single-Leg Dumbbell Romanian Deadlift", "Single-Leg RDL"],
    "Straight-Arm_Pulldown": ["Lat Prayer"],
    "ed-1425": ["Single-Leg Press"],
}
ids = {x["id"]: x for x in data}
for id, names in ALT.items():
    x = ids[id]
    x["alt"] = list(dict.fromkeys([*names, *x.get("alt", [])]))
json.dump(data + NEW, open(path, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(len(data + NEW), "exercises")
