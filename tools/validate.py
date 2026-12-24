"""Validate recipe JSON files (and substitutions.json) against src/types.ts."""
import argparse, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SEED = ROOT / "assets" / "seed"
CATEGORIES = {"breakfast", "main", "soup", "salad", "side", "dessert", "snack", "bread", "drink"}
SOURCES = {"mealdb", "domace", "user"}
TAGS = {"vegetarian", "vegan", "posno", "gluten-free", "quick", "spicy"}
ISO = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:?\d{2})$")
YT_ID = re.compile(r"^[\w-]{11}$", re.ASCII)
MAX_ERRORS = 50


def load(p):
    return json.loads(Path(p).read_text(encoding="utf-8"))


def nonempty_str(v):
    return isinstance(v, str) and v.strip() != ""


def check_recipe(r, ing_ids, allow_draft, err):
    rid = r.get("id") if isinstance(r, dict) else None
    e = lambda m: err(f"{rid or '?'}: {m}")
    if not isinstance(r, dict):
        return e("not an object")
    if not nonempty_str(rid):
        e("missing id")
    if r.get("source") not in SOURCES:
        e(f"bad source {r.get('source')!r}")
    t = r.get("title")
    if not isinstance(t, dict):
        e("title missing")
    else:
        if not nonempty_str(t.get("en")):
            e("empty title.en")
        if not allow_draft and not nonempty_str(t.get("sr")):
            e("empty title.sr")
    if not (r.get("imageUrl") is None or isinstance(r.get("imageUrl"), str)):
        e("imageUrl must be string or null")
    if "imageCredit" in r and not isinstance(r["imageCredit"], str):
        e("imageCredit must be string")
    if "video" in r:
        v = r["video"]
        if not isinstance(v, dict):
            e("video must be object")
        else:
            if not (isinstance(v.get("youtubeId"), str) and YT_ID.match(v["youtubeId"])):
                e(f"bad video.youtubeId {v.get('youtubeId')!r}")
            for k in ("title", "channel"):
                if not nonempty_str(v.get(k)):
                    e(f"empty video.{k}")
    if "gallery" in r:
        g = r["gallery"]
        if not isinstance(g, list) or not 1 <= len(g) <= 3:
            e("gallery must be array of 1..3 urls (omit it when empty)")
        elif not all(isinstance(u, str) and u.startswith("https://") for u in g) or len(set(g)) != len(g):
            e("gallery must contain distinct https urls")
    if r.get("category") not in CATEGORIES:
        e(f"bad category {r.get('category')!r}")
    if not nonempty_str(r.get("cuisine")):
        e("missing cuisine")
    for k in ("timeMin", "servings"):
        v = r.get(k)
        if not isinstance(v, int) or isinstance(v, bool) or v <= 0:
            e(f"{k} must be positive int")
    if r.get("difficulty") not in (1, 2, 3) or isinstance(r.get("difficulty"), bool):
        e("difficulty must be 1..3")
    tags = r.get("tags")
    if not isinstance(tags, list):
        e("tags must be array")
    else:
        for tg in tags:
            if tg not in TAGS:
                e(f"bad tag {tg!r}")
    ings = r.get("ingredients")
    if not isinstance(ings, list) or not ings:
        e("ingredients must be non-empty array")
    else:
        for ing in ings:
            if not isinstance(ing, dict):
                e("ingredient not an object"); continue
            iid = ing.get("ingredientId")
            if not nonempty_str(iid):
                e("ingredient without id")
            elif iid not in ing_ids:
                e(f"unknown ingredientId {iid!r}")
            a = ing.get("amount")
            if not isinstance(a, dict):
                e(f"{iid}: amount missing")
            else:
                if not nonempty_str(a.get("en")):
                    e(f"{iid}: empty amount.en")
                if not allow_draft and not nonempty_str(a.get("sr")):
                    e(f"{iid}: empty amount.sr")
            if "optional" in ing and not isinstance(ing["optional"], bool):
                e(f"{iid}: optional must be bool")
    st = r.get("steps")
    if not isinstance(st, dict):
        e("steps missing")
    else:
        en, sr = st.get("en"), st.get("sr")
        if not isinstance(en, list) or not en or not all(nonempty_str(x) for x in en):
            e("steps.en must be non-empty array of strings")
        if not allow_draft:
            if not isinstance(sr, list) or not sr or not all(nonempty_str(x) for x in sr):
                e("steps.sr must be non-empty array of strings")
            elif isinstance(en, list) and len(en) != len(sr):
                e(f"steps.sr ({len(sr)}) and steps.en ({len(en)}) differ in length")
        elif not isinstance(sr, list):
            e("steps.sr must be array")
    for k in ("createdAt", "updatedAt"):
        if not (isinstance(r.get(k), str) and ISO.match(r[k])):
            e(f"{k} must be ISO timestamp")


def validate(files, allow_draft=False, quiet=False):
    """Returns list of error strings."""
    errors = []
    err = errors.append
    ing_path = SEED / "ingredients.json"
    ing_ids = set()
    if ing_path.exists():
        try:
            ings = load(ing_path)
            ing_ids = {i.get("id") for i in ings if isinstance(i, dict)}
        except ValueError as ex:
            err(f"ingredients.json: invalid JSON: {ex}")
    else:
        err("assets/seed/ingredients.json not found (ingredient ids cannot be checked)")

    seen, total = {}, 0
    for f in files:
        try:
            data = load(f)
        except (OSError, ValueError) as ex:
            err(f"{f}: cannot read: {ex}"); continue
        if not isinstance(data, list):
            err(f"{f}: top level must be an array"); continue
        for r in data:
            total += 1
            check_recipe(r, ing_ids, allow_draft, lambda m, f=f: err(f"{Path(f).name}: {m}"))
            rid = r.get("id") if isinstance(r, dict) else None
            if rid in seen:
                err(f"duplicate id {rid} in {seen[rid]} and {f}")
            elif rid:
                seen[rid] = f

    sub_path = SEED / "substitutions.json"
    if sub_path.exists():
        try:
            subs = load(sub_path)
            if not isinstance(subs, dict):
                err("substitutions.json must be an object")
            else:
                for k, lst in subs.items():
                    if ing_ids and k not in ing_ids:
                        err(f"substitutions: unknown key {k!r}")
                    if not isinstance(lst, list):
                        err(f"substitutions[{k}] must be array"); continue
                    for s in lst:
                        sid = s.get("substituteId") if isinstance(s, dict) else None
                        if ing_ids and sid not in ing_ids:
                            err(f"substitutions[{k}]: unknown substituteId {sid!r}")
                        n = s.get("note") if isinstance(s, dict) else None
                        if not (isinstance(n, dict) and isinstance(n.get("sr"), str) and isinstance(n.get("en"), str)):
                            err(f"substitutions[{k}]: note must be {{sr, en}}")
        except ValueError as ex:
            err(f"substitutions.json: invalid JSON: {ex}")

    if not quiet:
        print(f"checked {total} recipes in {len(files)} file(s), {len(ing_ids)} known ingredients")
        for m in errors[:MAX_ERRORS]:
            print("  ERROR", m)
        if len(errors) > MAX_ERRORS:
            print(f"  ... and {len(errors) - MAX_ERRORS} more errors")
        print("OK" if not errors else f"{len(errors)} error(s)")
    return errors


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("files", nargs="+")
    ap.add_argument("--allow-draft", action="store_true", help="skip Serbian (sr) checks")
    a = ap.parse_args()
    sys.exit(1 if validate(a.files, a.allow_draft) else 0)


if __name__ == "__main__":
    main()
