"""Upsert seed data to Supabase via PostgREST (stdlib only)."""
import argparse, json, sys, urllib.error, urllib.request
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from validate import validate  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
SEED = ROOT / "assets" / "seed"
BATCH = 100


def read_env(path):
    env = {}
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                env[k.strip()] = v.strip().strip('"').strip("'")
    return env


def rows_for(table, args, now):
    if table == "recipes":
        return [{"id": r["id"], "data": r, "updated_at": r.get("updatedAt", now)}
                for r in json.loads(Path(args.recipes).read_text(encoding="utf-8"))]
    if table == "ingredients":
        return [{"id": i["id"], "data": i, "updated_at": now}
                for i in json.loads(Path(args.ingredients).read_text(encoding="utf-8"))]
    subs = json.loads(Path(args.substitutions).read_text(encoding="utf-8"))
    return [{"ingredient_id": k, "data": v, "updated_at": now} for k, v in subs.items()]


def post(url, key, table, rows):
    req = urllib.request.Request(
        f"{url.rstrip('/')}/rest/v1/{table}", data=json.dumps(rows, ensure_ascii=False).encode("utf-8"),
        method="POST", headers={
            # New sb_secret_ keys go only on the apikey header (they are not JWTs);
            # legacy service_role JWTs also need Authorization.
            "apikey": key, **({} if key.startswith("sb_") else {"Authorization": f"Bearer {key}"}),
            "Content-Type": "application/json",
            "Prefer": "resolution=merge-duplicates,return=minimal", "User-Agent": "WhatToEatApp/0.1"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.status


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--only", choices=["recipes", "ingredients", "substitutions"])
    ap.add_argument("--recipes", default=str(SEED / "recipes.json"))
    ap.add_argument("--ingredients", default=str(SEED / "ingredients.json"))
    ap.add_argument("--substitutions", default=str(SEED / "substitutions.json"))
    a = ap.parse_args()

    tables = [a.only] if a.only else ["ingredients", "substitutions", "recipes"]
    for t in tables:
        if not Path(getattr(a, t)).exists():
            print(f"missing input file for {t}: {getattr(a, t)}"); sys.exit(1)
    files = [a.recipes] if "recipes" in tables else []
    print("validating...")
    if validate(files):
        print("validation failed, nothing uploaded"); sys.exit(1)

    env = read_env(ROOT / "tools" / ".env")
    url, key = env.get("SUPABASE_URL"), env.get("SUPABASE_SECRET_KEY") or env.get("SUPABASE_SERVICE_KEY")
    if not a.dry_run and not (url and key):
        print("tools/.env must define SUPABASE_URL and SUPABASE_SECRET_KEY"); sys.exit(1)

    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    for t in tables:
        rows = rows_for(t, a, now)
        for i in range(0, len(rows), BATCH):
            chunk = rows[i:i + BATCH]
            if a.dry_run:
                print(f"[dry-run] {t}: would upsert rows {i + 1}-{i + len(chunk)}")
                continue
            try:
                post(url, key, t, chunk)
                print(f"{t}: upserted rows {i + 1}-{i + len(chunk)}")
            except urllib.error.HTTPError as e:
                print(f"{t}: HTTP {e.code}: {e.read().decode('utf-8', 'replace')[:500]}"); sys.exit(1)
        print(f"{t}: {len(rows)} rows {'(dry-run)' if a.dry_run else 'done'}")


if __name__ == "__main__":
    main()
