"""Pick a varied batch of draft recipes to translate (first release or a later "dopuna").

Usage:
  python tools/select_batch.py --count 300 --chunks 4
  python tools/select_batch.py --count 40 --chunks 1        # a small update later

Reads tools/out/mealdb_draft.json, skips ids already in assets/seed/recipes.json,
balances categories and cuisines, prefers home-cook friendly recipes (fewer
ingredients, fewer unmapped ones), normalizes cuisine names and writes
tools/out/batch_1.json .. batch_N.json.
"""
from __future__ import annotations

import argparse
import json
import random
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DRAFT = ROOT / "tools" / "out" / "mealdb_draft.json"
SEED = ROOT / "assets" / "seed" / "recipes.json"
OUT = ROOT / "tools" / "out"

# Share of the batch per category (remaining slots go to "main").
CATEGORY_SHARE = {"dessert": 0.18, "side": 0.10, "soup": 0.08, "breakfast": 0.06, "snack": 0.03}

CUISINE_FIX = {
    "united states": "american",
    "france": "french",
    "india": "indian",
    "norway": "norwegian",
    "netherlands": "dutch",
    "argentina": "argentinian",
    "venezuela": "venezuelan",
    "slovakia": "slovak",
    "uruguayan": "uruguayan",
    "saudi arabian": "saudi",
}


def score(r: dict) -> float:
    n = len(r["ingredients"])
    unmapped = sum(1 for i in r["ingredients"] if i["ingredientId"].startswith("UNMAPPED:"))
    return n + 4 * unmapped + (3 if len(r["steps"]["en"]) > 10 else 0)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--count", type=int, default=300)
    ap.add_argument("--chunks", type=int, default=4)
    ap.add_argument("--seed", type=int, default=7)
    args = ap.parse_args()

    drafts = json.loads(DRAFT.read_text(encoding="utf-8"))
    existing = {r["id"] for r in json.loads(SEED.read_text(encoding="utf-8"))} if SEED.exists() else set()
    pool = [r for r in drafts if r["id"] not in existing]
    for r in pool:
        r["cuisine"] = CUISINE_FIX.get(r["cuisine"], r["cuisine"]).replace(" ", "-")

    rng = random.Random(args.seed)
    by_cat: dict[str, list[dict]] = defaultdict(list)
    for r in pool:
        by_cat[r["category"]].append(r)

    targets = {c: round(args.count * s) for c, s in CATEGORY_SHARE.items()}
    targets["main"] = args.count - sum(targets.values())

    picked: list[dict] = []
    for cat, want in targets.items():
        cands = sorted(by_cat.get(cat, []), key=lambda r: score(r) + rng.random() * 4)
        # Round-robin over cuisines among the friendliest half for variety.
        cands = cands[: max(want * 2, want)]
        by_cuisine: dict[str, list[dict]] = defaultdict(list)
        for r in cands:
            by_cuisine[r["cuisine"]].append(r)
        queues = sorted(by_cuisine.values(), key=len, reverse=True)
        chosen: list[dict] = []
        while len(chosen) < want and any(queues):
            for q in queues:
                if q and len(chosen) < want:
                    chosen.append(q.pop(0))
        picked.extend(chosen)

    # Fill any shortfall with the friendliest leftovers.
    if len(picked) < args.count:
        ids = {r["id"] for r in picked}
        rest = sorted((r for r in pool if r["id"] not in ids), key=score)
        picked.extend(rest[: args.count - len(picked)])

    rng.shuffle(picked)
    size = -(-len(picked) // args.chunks)
    for i in range(args.chunks):
        chunk = picked[i * size : (i + 1) * size]
        (OUT / f"batch_{i + 1}.json").write_text(json.dumps(chunk, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"batch_{i + 1}.json: {len(chunk)} recipes")
    cats = defaultdict(int)
    for r in picked:
        cats[r["category"]] += 1
    print("categories:", dict(cats), "| cuisines:", len({r["cuisine"] for r in picked}), "| pool left:", len(pool) - len(picked))


if __name__ == "__main__":
    main()
