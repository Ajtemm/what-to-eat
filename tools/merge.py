"""Merge recipe arrays into one file (dedupe by id, later file wins)."""
import argparse, json
from datetime import datetime, timezone
from pathlib import Path

SKIP = ("createdAt", "updatedAt")
MEDIA = ("video", "gallery")  # upisuje tools/fetch_media.py; ulazni fajlovi ih nemaju


def load(p):
    p = Path(p)
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else []


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("files", nargs="+")
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    existing = {r["id"]: r for r in load(a.out)}
    merged = dict(existing)
    for f in a.files:
        for r in load(f):
            merged[r["id"]] = r
    added = changed = 0
    for rid, r in merged.items():
        old = existing.get(rid)
        if old is None:
            added += 1
            continue
        if old is r:
            continue
        if not any(k in r for k in MEDIA):
            r.update({k: old[k] for k in MEDIA if k in old})
        r["createdAt"] = old.get("createdAt", r.get("createdAt"))
        strip = lambda x: {k: v for k, v in x.items() if k not in SKIP}
        if strip(old) != strip(r):
            r["updatedAt"] = now
            changed += 1
        else:
            r["updatedAt"] = old.get("updatedAt", r.get("updatedAt"))
    out = [merged[k] for k in sorted(merged)]
    Path(a.out).parent.mkdir(parents=True, exist_ok=True)
    Path(a.out).write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{a.out}: {len(out)} recipes ({added} new, {changed} changed)")


if __name__ == "__main__":
    main()
