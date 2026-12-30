#!/usr/bin/env python3
"""Builds public/bis.json, the Best in Slot lists on character pages, from WoWSims Forever (MIT licence, see WOWSIMS-LICENSE).

Run:  git clone --depth 1 https://github.com/wowsims/forever /tmp/wowsims && python3 tools/bis/build.py /tmp/wowsims [--report]

Each spec gets WoWSims' own pre-raid and raid set. Where WoWSims publishes stat weights for the spec (what one point of each
stat is worth), plain items also get:
  ties  same slot, stats worth as much as the pick's or within one attack power (one spell power for casters)
  next  the best of the rest, in order
Where other pieces score clearly higher than the pick, the list's authors were weighing the whole set (hit caps and so on), so
the weights can't call a tie there. Those slots get "also" (just as strong by stats) instead of ties, and nothing at all when it's most of the pool.
Trinkets, weapons, items with a special effect and picks worn for a set bonus can't be judged by stats alone, so those slots get
"o" instead: the four best other pieces by plain stats and weapon damage, leaving out effects, set bonuses and weapon speed.
Specs without published weights get "u" in every slot: four good pieces in NO order, found with a similar spec's weights (LIKE).
The guild is Horde, so Alliance-only picks are swapped for the Horde copy with the same stats, or left out.
"""
import json, re, sys
from datetime import date
from pathlib import Path

W = Path(sys.argv[1]); REPORT = "--report" in sys.argv; G = W / "ui/specs"
OUT = Path(__file__).resolve().parents[2] / "public/bis.json"
db = json.loads((W / "assets/database/db.json").read_text())
IT = {i["id"]: i for i in db["items"]}
NAMES = json.loads((W / "sim/siml/names.json").read_text())["items"]
ZONE = {z["id"]: z["name"].strip() for z in db["zones"]}
NPC = {n["id"]: n["name"].strip() for n in db["npcs"]}
FACTION = {f["id"]: f["name"] for f in db["factions"]}
ALLY_REP = {509, 730, 890, 2799}
RAIDS = {"The Barrow Deeps": "Barrow Deeps", "Hyjal Summit": "Hyjal Summit", "Onyxia's Lair": "Onyxia's Lair"}
PROF = {1: "Alchemy", 2: "Blacksmithing", 3: "Enchanting", 4: "Engineering", 5: "Herbalism", 7: "Jewelcrafting", 8: "Leatherworking", 9: "Mining", 10: "Skinning", 11: "Tailoring"}
SLOTS = ["Head", "Neck", "Shoulder", "Back", "Chest", "Wrist", "Hands", "Waist", "Legs", "Feet", "Finger 1", "Finger 2", "Trinket 1", "Trinket 2", "Main hand", "Off hand", "Ranged"]
KEYS = ["head", "neck", "shoulder", "back", "chest", "wrist", "hands", "waist", "legs", "feet", "finger1", "finger2", "trinket1", "trinket2", "main_hand", "off_hand", "ranged"]
TYPE = {"Head": 1, "Neck": 2, "Shoulder": 3, "Back": 4, "Chest": 5, "Wrist": 6, "Hands": 7, "Waist": 8, "Legs": 9, "Feet": 10, "Finger 1": 11, "Finger 2": 11, "Trinket 1": 12, "Trinket 2": 12, "Ranged": 14}
CLASS = {"Warrior": (1, 4, {1, 2, 3, 4}), "Paladin": (2, 4, set()), "Hunter": (3, 3, {1, 2, 3}), "Rogue": (4, 2, {1, 2, 3, 4}), "Priest": (5, 1, {5}),
         "Shaman": (7, 3, set()), "Mage": (8, 1, {5}), "Warlock": (9, 1, {5}), "Druid": (11, 2, set())}

# spec: (pre-raid set, raid set, stat weights as (file, constant) for each)
rg, wr, wp, hu = "rogue/dps/gear_sets/", "warrior/dps/gear_sets/", "warrior/protection/gear_sets/", "hunter/dps/gear_sets/"
def two(f, a, b=None): return ((f, a), (f, b or a))
SPECS = {
    "Rogue|Subtlety": (rg + "hemo/hemo_preraid.gear.json", rg + "hemo/hemo.gear.json", two("rogue/dps/presets.ts", "EP_PRESET_SUBTLETY")),
    "Rogue|Combat": (rg + "sinister/sinister_preraid.gear.json", rg + "sinister/sinister_ar.gear.json", two("rogue/dps/presets.ts", "EP_PRESET_COMBAT_SINISTER")),
    "Rogue|Assassination": (rg + "muti/muti_preraid.gear.json", rg + "muti/muti.gear.json", two("rogue/dps/presets.ts", "EP_PRESET_ASSASSINATION")),
    "Warrior|Arms": (wr + "prebis_arms.gear.json", wr + "bis_arms.gear.json", two("warrior/dps/presets.ts", "PreBiSArmsEpWeights", "BiSArmsEpWeights")),
    "Warrior|Fury": (wr + "prebis_fury.gear.json", wr + "bis_fury.gear.json", two("warrior/dps/presets.ts", "PreBiSFuryEpWeights", "BiSFuryEpWeights")),
    "Warrior|Protection": (wp + "prebis_balanced.gear.json", wp + "bis_balanced.gear.json", two("warrior/protection/presets.ts", "PreBiSBalancedEpWeights", "BiSBalancedEpWeights")),
    # WoWSims calls its Protection Paladin pre-raid set a placeholder, so only the raid one is used.
    "Paladin|Protection": (None, "paladin/protection/gear_sets/balanced_bis.gear.siml", None),
    "Paladin|Retribution": ("paladin/retribution/gear_sets/default.gear.siml", "paladin/retribution/gear_sets/p1_unsealed_wrath.gear.siml", two("paladin/retribution/presets.ts", "UnsealedWrathEpWeights")),
    "Hunter|Beast Mastery": (hu + "prebis_turret.gear.siml", hu + "bis_turret.gear.siml", two("hunter/dps/presets.ts", "TurretEpWeights")),
    "Hunter|Marksmanship": (hu + "prebis_turret.gear.siml", hu + "bis_turret.gear.siml", two("hunter/dps/presets.ts", "TurretEpWeights")),
    "Hunter|Survival": (hu + "prebis_weave.gear.siml", hu + "bis_weave.gear.siml", two("hunter/dps/presets.ts", "WeaveEpWeights")),
    "Priest|Shadow": ("priest/dps/gear_sets/pre_raid.gear.siml", "priest/dps/defaults.siml", two("priest/dps/presets.ts", "ShadowEpWeights")),
    "Shaman|Elemental": ("shaman/elemental/gear_sets/pre_raid.gear.siml", "shaman/elemental/defaults.siml", two("shaman/elemental/presets.ts", "DefaultEpWeights")),
    "Shaman|Enhancement": ("shaman/enhancement/gear_sets/pre_raid.gear.siml", "shaman/enhancement/defaults.siml", two("shaman/enhancement/presets.ts", "PreRaidEpWeights")),
    "Mage|Arcane": ("mage/dps/gear_sets/preraid.gear.json", "mage/dps/gear_sets/raidArcane.gear.json", None),
    "Mage|Fire": ("mage/dps/gear_sets/preraidFire.gear.json", "mage/dps/gear_sets/raidFire.gear.json", None),
    "Mage|Frost": ("mage/dps/gear_sets/preraidFrost.gear.json", "mage/dps/gear_sets/raidFrost.gear.json", None),
    "Warlock|Affliction": ("warlock/dps/gear_sets/aff_wrack_preraid.gear.json", "warlock/dps/gear_sets/aff_wrack.gear.json", None),
    "Warlock|Demonology": ("warlock/dps/gear_sets/demo_shadow_brand_preraid.gear.json", "warlock/dps/gear_sets/demo_shadow_brand.gear.json", None),
    "Warlock|Destruction": ("warlock/dps/gear_sets/destro_preraid.gear.json", "warlock/dps/gear_sets/destro.gear.json", None),
    "Druid|Balance": ("druid/balance/gear_sets/pre_raid.gear.siml", "druid/balance/defaults.siml", two("druid/balance/presets.ts", "DefaultEpWeights")),
    # Feral has one set per role and it's gear from before raiding.
    "Druid|Feral Cat": ("druid/feralcat/gear_sets/cat.gear.siml", None, two("druid/feral_ep.ts", "CatEp")),
    "Druid|Feral Bear": ("druid/feralbear/gear_sets/bear.gear.siml", None, two("druid/feralbear/ep.ts", "BearEp")),
}

# Changes the guild made to WoWSims' lists, kept every time this runs: (class or spec, list, WoWSims' pick, ours).
# Rogues: Clark, 29 Dec 2026. Mythic Sim ranks Behemoth Bones above Hand of Justice for all three specs.
# Clark, 30 Dec 2026: Darkmoon Card: Maelstrom instead of Rune of the Guard Captain in raids, as on Mythic Sim (Combat already has it).
OURS = [("Rogue", "pre", 11815, 280065), ("Rogue|Subtlety", "raid", 19120, 19289), ("Rogue|Assassination", "raid", 19120, 19289)]

# Specs WoWSims has no weights for: whose to borrow for finding good pieces, and the damage school that counts for them too.
SCHOOLS = ["StatArcaneDamage", "StatFireDamage", "StatFrostDamage", "StatHolyDamage", "StatNatureDamage", "StatShadowDamage"]
LIKE = {"Mage|Arcane": ("Shaman|Elemental", "StatArcaneDamage"), "Mage|Fire": ("Shaman|Elemental", "StatFireDamage"), "Mage|Frost": ("Shaman|Elemental", "StatFrostDamage"),
        "Warlock|Affliction": ("Priest|Shadow", "StatShadowDamage"), "Warlock|Demonology": ("Priest|Shadow", "StatShadowDamage"), "Warlock|Destruction": ("Priest|Shadow", "StatShadowDamage"),
        "Paladin|Protection": ("Warrior|Protection", None)}

# Idols, librams and totems have no stats, only an effect on one ability, so the others that suit each spec are picked by hand, in no order.
RELICS = {"Paladin|Protection": [279247, 272435, 272434, 22401], "Paladin|Retribution": [272435, 272434, 249442, 22401], "Shaman|Elemental": [272433, 22395], "Shaman|Enhancement": [272433, 22395],
          "Druid|Balance": [23197, 249441], "Druid|Feral Cat": [22397], "Druid|Feral Bear": [279251, 272428]}

STAT = {}
for name, num in re.findall(r"^\t(Stat\w+) = (\d+);", re.search(r"^enum Stat \{(.*?)^\}", (W / "proto/common.proto").read_text(), re.S | re.M)[1], re.M): STAT[name] = num

def weights(ref):
    f, const = ref; t = (G / f).read_text(); i = re.search(r"^(?:export )?const " + const + r"\b", t, re.M).start()
    body = t[i:t.index("\n)", i)]
    w = {k: float(v) for k, v in re.findall(r"\[PseudoStat\.PseudoStat(MainHandDps|OffHandDps|RangedDps)\]: (-?[\d.]+)", body)}
    w |= {STAT[k]: float(v) for k, v in re.findall(r"\[Stat\.(\w+)\]: (-?[\d.]+)", body)}
    assert len(w) > 5, ref
    return w

def load(p):
    t = (G / p).read_text()
    if p.endswith(".json"): ids = [x.get("id") for x in json.loads(t)["items"]]
    else:
        if "\ngear:" in t: t = t.split("\ngear:", 1)[1].split("\n\n", 1)[0]
        m = {}
        for l in t.splitlines():
            a = l.split("+")[0].split()
            if len(a) >= 2 and a[0] in KEYS: m[a[0]] = NAMES[a[1]]
        ids = [m.get(k) for k in KEYS]
    ids += [None] * (17 - len(ids))
    assert sum(map(bool, ids)) >= 15 and all(i in IT for i in ids if i), p
    return ids

def side(s):  # 1 when only the Alliance can get it this way
    k, v = next(iter(s.items()))
    return v.get("factionId") or v.get("faction") or (1 if v.get("repFactionId") in ALLY_REP else 0)
def horde(i):
    x = IT[i]; s = x.get("sources") or []
    return x.get("factionRestriction") != 1 and (not s or any(side(y) != 1 for y in s))
def stats(i): return {k: v for k, v in IT[i]["scalingOptions"]["0"].get("stats", {}).items() if v}

def swap(i):
    if horde(i): return i
    x = IT[i]
    same = [y["id"] for y in db["items"] if y["id"] != i and y.get("type") == x.get("type") and y.get("armorType") == x.get("armorType") and y["quality"] == x["quality"]
            and y["scalingOptions"]["0"].get("ilvl") == x["scalingOptions"]["0"].get("ilvl") and stats(y["id"]) == stats(i) and bool(y.get("itemEffects")) == bool(x.get("itemEffects"))
            and y.get("weaponType") == x.get("weaponType") and y.get("handType") == x.get("handType") and horde(y["id"]) and y.get("sources") and y.get("phase") == 1]
    return same[0] if same else None

def source(i):
    """(raid or "", words)"""
    ss = [s for s in IT[i].get("sources") or [] if side(s) != 1]
    if not ss: return "", "No source listed yet"
    order = ["drop", "quest", "crafted", "soldBy", "rep", "pvp"]; inraid = lambda s: ZONE.get(next(iter(s.values())).get("zoneId")) in RAIDS
    s = min(ss, key=lambda s: (inraid(s), order.index(next(iter(s)))))
    k, v = next(iter(s.items())); z = ZONE.get(v.get("zoneId"), ""); z = RAIDS.get(z, z)
    who = NPC.get(v.get("npcId")) or v.get("npcName") or v.get("otherName") or v.get("name") or ""
    if k == "drop":
        if who == "World Drop": return "", "World drop"
        if who in ("Multiple NPCs", "Trash", ""): return z if z in RAIDS.values() else "", ("Several enemies" + (", " + z if z else ""))
        return z if z in RAIDS.values() else "", who if who == "Onyxia" else who + (", " + z if z and z != who else "")
    if k == "crafted": return "", "Crafted with " + PROF.get(v["profession"], "a profession")
    if k == "quest" and who.startswith(("For All To See", "The Fall of Nefarian", "Victory for the Horde")): return "Onyxia's Lair", "Quest: " + who
    if k == "quest": return z if z in RAIDS.values() else "", "Quest: " + who + (", " + z if z else "")
    if k == "soldBy": return "", "Sold by " + who + (", " + z if z else "")
    if k == "rep": return "", {5: "Friendly", 6: "Honored", 7: "Revered", 8: "Exalted"}.get(v["repLevel"], "Reputation") + " with " + re.sub("^The ", "the ", FACTION.get(v["repFactionId"], "a faction"))
    return "", "PvP reward"

# Weapon types each class with stat weights can use: 1 axe, 2 dagger, 3 fist, 4 mace, 6 polearm, 8 staff, 9 sword (5 is a held off hand, 7 a shield).
ARMS = {"Warrior": {1, 2, 3, 4, 6, 8, 9}, "Paladin": {1, 4, 6, 9}, "Hunter": {1, 2, 3, 6, 8, 9}, "Rogue": {1, 2, 3, 4, 9}, "Priest": {2, 4, 8}, "Mage": {2, 8, 9}, "Warlock": {2, 8, 9}, "Shaman": {1, 2, 3, 4, 8}, "Druid": {2, 3, 4, 8}}
def options(spec, slot, pick, raid):
    """Anything that could go in the slot instead, special effects and all."""
    cls = spec.split("|")[0]; p = IT[pick]; hand = slot in ("Main hand", "Off hand")
    for x in db["items"] if hand else pool(cls, slot, raid, True):
        if not hand: yield x; continue
        if x.get("type") != 13 or x["phase"] != 1 or x["quality"] < 2 or x.get("reqLvl", 0) > 60 or not x.get("sources") or not horde(x["id"]) or x.get("randomSuffixOptions"): continue
        if x.get("classAllowlist") and CLASS[cls][0] not in x["classAllowlist"] or not raid and source(x["id"])[0]: continue
        if {next(iter(s)) for s in x["sources"] if side(s) != 1} <= {"pvp"}: continue
        t, h = x.get("weaponType"), x.get("handType")
        if p.get("weaponType") in (5, 7):
            if t != p["weaponType"]: continue
        elif t not in ARMS[cls] or spec == "Rogue|Assassination" and t != 2: continue
        elif (h == 4) != (p.get("handType") == 4) or slot == "Main hand" and h == 3 or slot == "Off hand" and h == 1: continue
        yield x

def pool(cls, slot, raid, effects=False):
    cid, armor, ranged = CLASS[cls]
    for x in db["items"]:
        if x.get("type") != TYPE[slot] or x["phase"] != 1 or x["quality"] < 2 or x.get("reqLvl", 0) > 60 or x.get("itemEffects") and not effects or not x.get("sources") or not horde(x["id"]): continue
        if x.get("randomSuffixOptions") or x.get("classAllowlist") and cid not in x["classAllowlist"]: continue
        if slot == "Ranged" and x.get("rangedWeaponType") not in ranged: continue
        if slot not in ("Neck", "Back", "Finger 1", "Finger 2", "Trinket 1", "Trinket 2", "Ranged") and x.get("armorType", 0) > armor: continue
        ks = {next(iter(s)) for s in x["sources"] if side(s) != 1}
        if ks <= {"pvp"} or not raid and source(x["id"])[0]: continue
        yield x if effects else x["id"]

used, out, changed = set(), {}, {}
for spec, (pre, raid, wts) in SPECS.items():
    cls = spec.split("|")[0]; out[spec] = {}
    for k, path, wt in (("pre", pre, wts and wts[0]), ("raid", raid, wts and wts[1])):
        if not path: continue
        ids = load(path); w = weights(wt) if wt else None
        val = lambda i: sum(w.get(s, 0) * v for s, v in stats(i).items())
        step = w and (w[STAT["StatAttackPower"]] if w.get(STAT["StatAttackPower"]) else w.get(STAT["StatSpellDamage"]) or w[STAT["StatRangedAttackPower"]])
        sets = [IT[i].get("setId") for i in ids if i]; picks = [swap(i) if i else None for i in ids]; rows = []
        for who, which, old, new in OURS:
            if k == which and who in (cls, spec):
                if old not in picks or new in picks: print(f"CHECK: {spec} {k} no longer needs {IT[old]['name']} -> {IT[new]['name']}, see OURS"); continue
                picks[picks.index(old)] = new; changed.setdefault(spec, {}).setdefault(k, []).append(new)
        for slot, was, i in zip(SLOTS, ids, picks):
            if not i:
                if was and REPORT: print("  LEFT OUT (Alliance only)", spec, k, slot, IT[was]["name"])
                continue
            if i != was and REPORT: print("  swapped", spec, k, IT[was]["name"], "->", IT[i]["name"])
            row = {"s": slot, "i": i}; x = IT[i]
            if w and slot in TYPE and "Trinket" not in slot and not x.get("itemEffects") and sets.count(x.get("setId") or -1) < 2 and not (slot == "Ranged" and (cls == "Hunter" or not CLASS[cls][2])):
                rest, seen = [], {x["name"]}
                for c in sorted((c for c in pool(cls, slot, k == "raid") if c not in picks), key=lambda c: (-val(c), c)):
                    if IT[c]["name"] not in seen and val(c) > 0: rest.append(c); seen.add(IT[c]["name"])
                me = val(i); over = [c for c in rest if val(c) > me + step]; close = [c for c in rest if val(c) >= me - step]
                ties, also = ([], close[:4]) if over else (close, []); nxt = [c for c in rest if c not in close][:3] if len(close) <= 4 or not over else []
                if len(over) > 8 or x.get("randomSuffixOptions"): ties, also, nxt = [], [], []
                nm = lambda l: ", ".join(f"{IT[c]['name']} {(val(c) - me) / step:+.1f}" for c in l)
                if REPORT: print(f"  {spec} {k} {slot}: {x['name']} ({len(over)} over) | also {nm(also)} | ties {nm(ties)} | next {nm(nxt)}")
                if also: row["a"] = also
                if ties: row["t"] = ties
                if nxt: row["n"] = nxt
            if not {"a", "t", "n"} & row.keys():
                ww = w or weights(SPECS[LIKE[spec][0]][2][k == "raid"])
                if not w and LIKE[spec][1]:
                    ww = {q: v for q, v in ww.items() if q not in map(STAT.get, SCHOOLS)}; ww[STAT[LIKE[spec][1]]] = ww[STAT["StatSpellDamage"]]
                # A tank paladin's weapon is for spell damage, which warriors have no use for.
                if spec == "Paladin|Protection" and slot == "Main hand": ww = {STAT["StatSpellDamage"]: 1, STAT["StatStamina"]: .5}
                dps = ww.get({"Off hand": "OffHandDps", "Main hand": "MainHandDps", "Ranged": "RangedDps"}.get(slot), 0) * (cls == "Hunter" or slot != "Ranged")
                val2 = lambda y: sum(ww.get(q, 0) * v for q, v in stats(y["id"]).items()) + dps * y["scalingOptions"]["0"].get("unroundedDps", 0)
                best, names = [], {IT[c]["name"] for c in picks if c}
                for y in sorted(options(spec, slot, i, k == "raid"), key=lambda y: (-val2(y), y["id"])):
                    if y["name"] not in names and val2(y) > 0: best.append(y["id"]); names.add(y["name"])
                if best: row["o" if w else "u"] = best[:4] if w else sorted(best[:4], key=lambda c: IT[c]["name"])
                if slot == "Ranged" and spec in RELICS: row["u"] = [c for c in RELICS[spec] if c != i]
                if REPORT: print(f"  {spec} {k} {slot}: {x['name']} | {'options' if w else 'unranked'} {[(IT[c]['name'], round(val2(IT[c]))) for c in best[:4]]} (pick {round(val2(x))})")
            rows.append(row); used.update([i], row.get("t", []), row.get("n", []), row.get("a", []), row.get("o", []), row.get("u", []))
        out[spec][k] = rows

ICONS = json.loads((Path(__file__).parent / "icons.json").read_text())  # names WoWSims hasn't got yet, from Wowhead's item tooltips
items = {}
for i in sorted(used):
    z, words = source(i); x = IT[i]; items[i] = [x["name"], x["quality"], x.get("icon") or ICONS.get(str(i), ""), words] + ([z] if z else [])
# The same piece can have more than one ID (a rank or shop version with the same name and stats): any of them counts.
key = lambda x: (x["name"], x.get("type"), x["quality"], json.dumps(x["scalingOptions"]["0"], sort_keys=True))
first, same = {}, {}
for i in items: first.setdefault(key(IT[i]), i)
for x in db["items"]:
    c = first.get(key(x))
    if c and c != x["id"]: same[x["id"]] = c
day = (W / ".git").exists() and __import__("subprocess").run(["git", "-C", str(W), "log", "-1", "--format=%cs"], capture_output=True, text=True).stdout.strip() or str(date.today())
OUT.write_text(json.dumps({"from": "WoWSims Forever (MIT licence)", "at": day, "specs": out, "items": items, "same": same, "ours": changed}, ensure_ascii=False, separators=(",", ":")))
print(OUT, OUT.stat().st_size, "bytes,", len(items), "items,", sum(1 for v in items.values() if not v[2]), "without an icon name")
