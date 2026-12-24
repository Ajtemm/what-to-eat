"""Video i kadrovi pripreme za recepte. Izbor se cuva u tools/media.json.

  python tools/fetch_media.py check    # novi recepti: video sa TheMealDB + oEmbed provera
  python tools/fetch_media.py search   # kandidati sa YouTube-a za recepte bez videa
  python tools/fetch_media.py set ID=YOUTUBEID ...   # upisi izabran video (proverava oEmbed)
  python tools/fetch_media.py sheets   # kontakt-table za recepte bez izabranih kadrova (Pillow)
  python tools/fetch_media.py frames ID=13 ID=- ...  # zadrzi kadrove 1 i 3 / nijedan
  python tools/fetch_media.py apply    # upisi video/gallery u recipes.json

media.json: { "<recipeId>": { "youtubeId", "title", "channel", "quality", "frames": [1, 3] } }
  youtubeId null = provereno, nema dobrog videa; bez "frames" = kadrovi jos nisu pregledani.
"""
import argparse, json, re, sys, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RECIPES = ROOT / "assets" / "seed" / "recipes.json"
MEDIA = ROOT / "tools" / "media.json"
OUT = ROOT / "tools" / "out"
UA = {"User-Agent": "recipe-media-tool/1.0"}
WORKERS = 6
YT_ID = re.compile(r"(?:v=|youtu\.be/|embed/|shorts/)([\w-]{11})")
QUALITIES = ("maxres{}", "hq720_{}", "hq{}")


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
        return r.read()


def load(p, default=None):
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else default


def save(p, data):
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def pmap(fn, items):
    with ThreadPoolExecutor(WORKERS) as ex:
        return list(ex.map(fn, items))


def oembed(vid):
    """{youtubeId, title, channel}, ili None ako video ne postoji / ne sme da se ugradi."""
    watch = urllib.parse.quote(f"https://www.youtube.com/watch?v={vid}", safe="")
    try:
        d = json.loads(get(f"https://www.youtube.com/oembed?format=json&url={watch}"))
    except urllib.error.HTTPError as ex:
        if ex.code in (400, 401, 403, 404):
            return None
        raise
    return {"youtubeId": vid, "title": d["title"], "channel": d["author_name"]}


def frame_url(vid, quality, n):
    return f"https://i.ytimg.com/vi/{vid}/{quality.format(n)}.jpg"


def cmd_check(a, recipes, media):
    todo = [r["id"] for r in recipes if r["id"] not in media and r["source"] == "mealdb"]

    def one(rid):
        num = rid.split("-", 1)[1]
        d = json.loads(get(f"https://www.themealdb.com/api/json/v1/1/lookup.php?i={num}"))
        m = YT_ID.search(((d.get("meals") or [{}])[0].get("strYoutube")) or "")
        return rid, (oembed(m.group(1)) if m else None)

    titles = {r["id"]: r["title"]["en"] for r in recipes}
    for rid, v in pmap(one, todo):
        if v:
            media[rid] = v
        print(rid, titles[rid], "|", v["title"] if v else "- nema videa")
    save(MEDIA, media)
    print("Proveri da li naslovi odgovaraju jelu; pogresne zameni sa `set`.")


def search(q):
    html = get("https://www.youtube.com/results?hl=en&search_query=" + urllib.parse.quote(q)).decode("utf-8")
    m = re.search(r"ytInitialData = (\{.*?\});</script>", html, re.S)
    found = []

    def walk(x):
        if isinstance(x, dict):
            v = x.get("videoRenderer")
            if v and "lengthText" in v:
                txt = lambda k: "".join(t["text"] for t in v.get(k, {}).get("runs", []))
                found.append({"id": v["videoId"], "title": txt("title"), "channel": txt("ownerText"),
                              "length": v["lengthText"].get("simpleText"),
                              "views": v.get("viewCountText", {}).get("simpleText", "")})
            for y in x.values():
                walk(y)
        elif isinstance(x, list):
            for y in x:
                walk(y)

    walk(json.loads(m.group(1)) if m else {})
    return found[:5]


def cmd_search(a, recipes, media):
    """Upit: naslov na srpskom za domaca jela, na engleskom za ostala; `ID=upit` ga menja."""
    custom = dict(x.split("=", 1) for x in a.args)
    todo = [r for r in recipes if r["id"] in custom or (not custom and r["id"] not in media)]
    q = lambda r: custom.get(r["id"]) or (
        f"{r['title']['sr']} recept" if r["source"] == "domace" else f"{r['title']['en']} recipe")
    res = {}
    for r, c in zip(todo, pmap(lambda r: search(q(r)), todo)):
        res[r["id"]] = c
        print(f"\n{r['id']} [{q(r)}]")
        for v in c:
            print(f"  {v['id']} {v['length']} {v['views'].split(' ')[0]} {v['title'][:80]} / {v['channel']}")
    save(OUT / "media_candidates.json", res)


def cmd_set(a, recipes, media):
    ids = {r["id"] for r in recipes}
    pairs = [x.split("=", 1) for x in a.args]
    for (rid, vid), v in zip(pairs, pmap(lambda p: oembed(p[1]) if p[1] != "-" else None, pairs)):
        if rid not in ids:
            print("nepoznat recept", rid)
        elif vid == "-":
            media[rid] = {"youtubeId": None}
        elif v:
            media[rid] = v
            print(rid, "|", v["title"], "/", v["channel"])
        else:
            print(rid, vid, "ODBIJEN (oEmbed)")
    save(MEDIA, media)


def cmd_sheets(a, recipes, media):
    import io
    from PIL import Image, ImageDraw, ImageFont
    todo = [r["id"] for r in recipes if (media.get(r["id"]) or {}).get("youtubeId")
            and (r["id"] in a.args if a.args else "frames" not in media[r["id"]])]
    cache = OUT / "frames"
    cache.mkdir(parents=True, exist_ok=True)

    def frames(rid):
        vid = media[rid]["youtubeId"]
        for q in QUALITIES:
            files = []
            for n in (1, 2, 3):
                p = cache / f"{vid}_{q.format(n)}.jpg"
                if not p.exists():
                    try:
                        p.write_bytes(get(frame_url(vid, q, n)))
                    except urllib.error.HTTPError:
                        break
                files.append(p)
            if len(files) == 3:
                return q, files
        return None, []

    got = pmap(frames, todo)
    for rid, (q, _) in zip(todo, got):
        media[rid]["quality"] = q
    save(MEDIA, media)
    W, H, L, COLS, ROWS = 260, 146, 18, 2, 10
    font = ImageFont.load_default(13)
    for old in OUT.glob("sheet_*.jpg"):
        old.unlink()
    titles = {r["id"]: r["title"]["en"] for r in recipes}
    for s in range(0, len(todo), COLS * ROWS):
        im = Image.new("RGB", (COLS * (3 * W + 10), ROWS * (H + L)), "white")
        d = ImageDraw.Draw(im)
        for k, rid in enumerate(todo[s:s + COLS * ROWS]):
            q, files = got[s + k]
            x, y = (k % COLS) * (3 * W + 10), (k // COLS) * (H + L)
            d.text((x + 3, y + 1), f"{rid}  {titles[rid]}  [{(q or 'nema').format('')}]", fill="black", font=font)
            for n, p in enumerate(files):
                f = Image.open(io.BytesIO(p.read_bytes())).convert("RGB")
                f.thumbnail((W - 2, H))
                im.paste(f, (x + n * W, y + L))
        p = OUT / f"sheet_{s // (COLS * ROWS) + 1:02d}.jpg"
        im.save(p, quality=85)
        print(p)


def cmd_frames(a, recipes, media):
    for x in a.args:
        rid, sel = x.split("=", 1)
        if not (media.get(rid) or {}).get("youtubeId"):
            print("nema video:", rid)
            continue
        media[rid]["frames"] = [int(c) for c in sel if c in "123"]
    save(MEDIA, media)


def cmd_apply(a, recipes, media):
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    changed = 0
    for r in recipes:
        m = media.get(r["id"])
        if m is None:
            continue
        old = (r.get("video"), r.get("gallery"))
        r.pop("video", None)
        r.pop("gallery", None)
        if m.get("youtubeId"):
            r["video"] = {k: m[k] for k in ("youtubeId", "title", "channel")}
            if m.get("frames") and m.get("quality"):
                r["gallery"] = [frame_url(m["youtubeId"], m["quality"], n) for n in m["frames"]]
        if old != (r.get("video"), r.get("gallery")):
            r["updatedAt"] = now
            changed += 1
    RECIPES.write_text(json.dumps(recipes, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    v = [r for r in recipes if "video" in r]
    dom = sum(r["source"] == "domace" for r in v)
    print(f"{len(recipes)} recepata, promenjeno {changed}; video {len(v)} (domaca {dom}, strana {len(v) - dom}); "
          f"sa kadrovima {sum('gallery' in r for r in recipes)}")


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cmd", choices=["check", "search", "set", "sheets", "frames", "apply"])
    ap.add_argument("args", nargs="*")
    a = ap.parse_args()
    globals()["cmd_" + a.cmd](a, load(RECIPES), load(MEDIA, {}))


if __name__ == "__main__":
    main()
