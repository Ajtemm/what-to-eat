"""Fetch all TheMealDB meals and convert them to draft Recipe objects (see src/types.ts)."""
import argparse, json, re, string, sys, time, urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "tools" / "out"
API = "https://www.themealdb.com/api/json/v1/1/search.php?f={}"
UA = "WhatToEatApp/0.1"

CATEGORY_MAP = {"breakfast": "breakfast", "dessert": "dessert", "side": "side", "starter": "snack"}
MAIN = {"pasta", "beef", "chicken", "lamb", "pork", "seafood", "goat", "miscellaneous", "vegetarian", "vegan"}
MEAT_CATS = {"beef", "chicken", "lamb", "pork", "seafood", "goat"}


def load_json(p, default):
    try:
        return json.loads(Path(p).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return default


def fetch(letter):
    req = urllib.request.Request(API.format(letter), headers={"User-Agent": UA})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.loads(r.read().decode("utf-8")).get("meals") or []
        except Exception as e:  # noqa
            print(f"  {letter}: {e} (retry {attempt + 1})", file=sys.stderr)
            time.sleep(2)
    return []


def split_steps(text):
    text = (text or "").replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"(?i)\bstep\s*\d+\s*[:.)-]?", "\n", text)
    lines = []
    for ln in text.split("\n"):
        ln = re.sub(r"^\s*(\d+[.)]|[-*\u2022])\s*", "", ln).strip()
        if ln and not re.fullmatch(r"[\d\s.)]+", ln):
            lines.append(ln)
    if len(lines) == 1 and len(lines[0]) > 300:
        sents = [s.strip() for s in re.split(r"(?<=[.!?])\s+(?=[A-Z0-9])", lines[0]) if s.strip()]
        lines = [" ".join(sents[i:i + 2]) for i in range(0, len(sents), 2)]
    return lines


def norm(s):
    return re.sub(r"\s+", " ", (s or "").strip().lower())


def map_ingredient(name, imap):
    n = norm(name)
    if n in imap:
        return imap[n]
    if n.endswith("s") and n[:-1] in imap:
        return imap[n[:-1]]
    return None


def convert(meal, imap, icats, unmapped, now):
    title = meal.get("strMeal", "").strip()
    cat_raw = norm(meal.get("strCategory"))
    if "soup" in title.lower():
        category = "soup"
    else:
        category = CATEGORY_MAP.get(cat_raw, "main")
    area = norm(meal.get("strArea")) or "unknown"
    cuisine = "international" if area == "unknown" else area
    steps = split_steps(meal.get("strInstructions"))

    ings, index = [], {}
    for i in range(1, 21):
        name = (meal.get(f"strIngredient{i}") or "").strip()
        if not name:
            continue
        measure = (meal.get(f"strMeasure{i}") or "").strip()
        iid = map_ingredient(name, imap)
        if not iid:
            iid = f"UNMAPPED:{name}"
            unmapped[norm(name)] = unmapped.get(norm(name), 0) + 1
        if iid in index:
            a = ings[index[iid]]["amount"]
            a["en"] = " + ".join(x for x in (a["en"], measure) if x)
        else:
            index[iid] = len(ings)
            ings.append({"ingredientId": iid, "amount": {"en": measure, "sr": ""}})

    time_min = max(15, min(120, 15 + 5 * len(steps)))
    time_min = int(round(time_min / 5.0) * 5)
    n_ing, n_st = len(ings), len(steps)
    difficulty = 1 if n_ing <= 6 and n_st <= 4 else 3 if n_ing >= 13 or n_st >= 10 else 2
    tags = []
    has_meat = any(icats.get(x["ingredientId"]) in ("meat", "fish") for x in ings)
    all_known = all(x["ingredientId"] in icats for x in ings)
    if cat_raw in ("vegetarian", "vegan") or (
            icats and all_known and not has_meat and cat_raw not in MEAT_CATS):
        tags.append("vegetarian")
    if cat_raw == "vegan":
        tags.append("vegan")
    if time_min <= 20:
        tags.append("quick")
    return {
        "id": f"mealdb-{meal['idMeal']}", "source": "mealdb",
        "title": {"sr": "", "en": title}, "imageUrl": meal.get("strMealThumb") or None,
        "category": category, "cuisine": cuisine, "timeMin": time_min,
        "difficulty": difficulty, "servings": 4, "tags": tags, "ingredients": ings,
        "steps": {"sr": [], "en": steps}, "createdAt": now, "updatedAt": now,
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--skip-existing", action="append", default=None,
                    help="recipe JSON file whose ids are skipped (repeatable)")
    ap.add_argument("--split", type=int, default=0)
    ap.add_argument("--delay", type=float, default=0.3)
    a = ap.parse_args()

    skip_files = a.skip_existing
    if skip_files is None:
        d = ROOT / "assets" / "seed" / "recipes.json"
        skip_files = [d] if d.exists() else []
    skip = {r.get("id") for f in skip_files for r in load_json(f, [])}

    raw_map = load_json(ROOT / "tools" / "mealdb_ingredient_map.json", {})
    imap = {norm(k): v for k, v in raw_map.items()} if isinstance(raw_map, dict) else {}
    ing_list = load_json(ROOT / "assets" / "seed" / "ingredients.json", [])
    icats = {i["id"]: i.get("category") for i in ing_list if isinstance(i, dict) and "id" in i}
    if not imap:
        print("warning: tools/mealdb_ingredient_map.json missing/empty, all ingredients UNMAPPED", file=sys.stderr)

    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    meals = {}
    for letter in string.ascii_lowercase:
        for m in fetch(letter):
            meals[m["idMeal"]] = m
        time.sleep(a.delay)
    print(f"fetched {len(meals)} meals")

    unmapped, recipes = {}, []
    for mid in sorted(meals, key=int):
        if f"mealdb-{mid}" in skip:
            continue
        recipes.append(convert(meals[mid], imap, icats, unmapped, now))
    print(f"{len(recipes)} new recipes ({len(meals) - len(recipes)} skipped as existing)")

    OUT.mkdir(parents=True, exist_ok=True)
    dump = lambda p, d: Path(p).write_text(json.dumps(d, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    dump(OUT / "mealdb_draft.json", recipes)
    (OUT / "unmapped.txt").write_text(
        "".join(f"{n}\t{c}\n" for n, c in sorted(unmapped.items(), key=lambda x: (-x[1], x[0]))), encoding="utf-8")
    print(f"wrote tools/out/mealdb_draft.json, {len(unmapped)} unmapped ingredient names -> tools/out/unmapped.txt")
    if a.split > 0:
        n = a.split
        size, rem = divmod(len(recipes), n)
        start = 0
        for i in range(n):
            end = start + size + (1 if i < rem else 0)
            dump(OUT / f"draft_{i + 1}.json", recipes[start:end])
            start = end
        print(f"wrote draft_1..draft_{n}.json")


if __name__ == "__main__":
    main()
