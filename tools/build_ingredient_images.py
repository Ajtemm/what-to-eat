"""Slike namirnica (providna pozadina) sa TheMealDB -> assets/ingredients/*.webp. Trazi Pillow.

  python tools/build_ingredient_images.py candidates [id ...]  # kontakt-table sa kandidatima (tools/out)
  python tools/build_ingredient_images.py build                # napravi slike i src/lib/ingredient-images.ts

Izbor je u tools/ingredient_images.json: { "<ingredientId>": "Naziv na TheMealDB" | null }.
null = nema dobre slike, namirnica se izostavlja. `candidates` bez id-a uzima samo namirnice bez izbora.
"""
import argparse, io, json, sys, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
TOOLS = ROOT / "tools"
OUT = TOOLS / "out"
CACHE = OUT / "ingredient_png"
CHOICE = TOOLS / "ingredient_images.json"
DEST = ROOT / "assets" / "ingredients"
TS = ROOT / "src" / "lib" / "ingredient-images.ts"
UA = {"User-Agent": "recipe-media-tool/1.0"}
SIZE, QUALITY, PER_ID = 160, 80, 6


def load(p, default=None):
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else default


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
        return r.read()


def fetch(name):
    """Putanja do skinute PNG slike, ili None ako ne postoji."""
    p = CACHE / f"{urllib.parse.quote(name, safe=' ')}.png"
    if not p.exists():
        try:
            data = get("https://www.themealdb.com/images/ingredients/" + urllib.parse.quote(f"{name}-medium.png"))
            Image.open(io.BytesIO(data)).verify()
        except urllib.error.HTTPError as ex:
            if ex.code == 404:
                return None
            raise
        CACHE.mkdir(parents=True, exist_ok=True)
        p.write_bytes(data)
    return p


def pmap(fn, items):
    with ThreadPoolExecutor(8) as ex:
        return list(ex.map(fn, items))


def cmd_candidates(ids, ings, choice):
    names = [m["strIngredient"] for m in json.loads(get("https://www.themealdb.com/api/json/v1/1/list.php?i=list"))["meals"]]
    mapping = load(TOOLS / "mealdb_ingredient_map.json", {})
    todo = [i for i in ings if (i["id"] in ids if ids else i["id"] not in choice)]
    rows = []
    for i in todo:
        en = i["name"]["en"].lower()
        syn = [s.lower() for s in i["synonyms"]["en"]]
        c = [n for n in names if mapping.get(n.lower()) == i["id"] or n.lower() in (en, en + "s", *syn)]
        c.sort(key=lambda n: (n.lower() not in (en, en + "s"), n.lower() not in syn, len(n)))
        rows.append((i["id"], c[:PER_ID] or [i["name"]["en"].title()]))
    flat = [n for _, c in rows for n in c]
    got = dict(zip(flat, pmap(fetch, flat)))
    C, L, COLS, ROWS = 86, 28, 3, 14
    f1, f2 = ImageFont.load_default(12), ImageFont.load_default(9)
    for s in range(0, len(rows), COLS * ROWS):
        im = Image.new("RGB", (COLS * (PER_ID * C + 8), ROWS * (C + L)), "#cfe3ee")
        d = ImageDraw.Draw(im)
        for k, (iid, c) in enumerate(rows[s:s + COLS * ROWS]):
            x, y = (k % COLS) * (PER_ID * C + 8), (k // COLS) * (C + L)
            d.text((x + 2, y), iid, fill="black", font=f1)
            for n, name in enumerate(c):
                d.text((x + n * C + 1, y + 15), name[:17], fill="#803", font=f2)
                if got[name]:
                    t = Image.open(got[name]).convert("RGBA")
                    t.thumbnail((C - 4, C - 4))
                    im.paste(t, (x + n * C, y + L), t)
        p = OUT / f"ingredients_{s // (COLS * ROWS) + 1}.png"
        im.save(p)
        print(p)


def cmd_build(ids, ings, choice):
    order = [i["id"] for i in ings if choice.get(i["id"])]
    DEST.mkdir(parents=True, exist_ok=True)
    done, total = [], 0
    for iid, p in zip(order, pmap(lambda i: fetch(choice[i]), order)):
        if not p:
            print("nema slike:", iid, choice[iid])
            continue
        im = Image.open(p).convert("RGBA")
        box = im.getchannel("A").point(lambda a: 255 if a > 12 else 0).getbbox()
        im = im.crop(box) if box else im
        im.thumbnail((SIZE, SIZE), Image.LANCZOS)
        dest = DEST / f"{iid}.webp"
        im.save(dest, "WEBP", quality=QUALITY, method=6)
        total += dest.stat().st_size
        done.append(iid)
    for old in DEST.glob("*.webp"):
        if old.stem not in done:
            print("visak (nije u izboru):", old.name)
    lines = [f"  '{i}': require('../../assets/ingredients/{i}.webp')," for i in done]
    TS.write_text("// GENERISANO: python tools/build_ingredient_images.py build - ne menjati rucno.\n"
                  "export const ingredientImages: Record<string, number> = {\n" + "\n".join(lines) + "\n};\n",
                  encoding="utf-8", newline="\n")
    missing = [i["id"] for i in ings if i["id"] not in done]
    print(f"{len(done)}/{len(ings)} slika, {total / 1024:.0f} KB; bez slike: {', '.join(missing)}")


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cmd", choices=["candidates", "build"])
    ap.add_argument("ids", nargs="*")
    a = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    globals()["cmd_" + a.cmd](a.ids, load(ROOT / "assets" / "seed" / "ingredients.json"), load(CHOICE, {}))


if __name__ == "__main__":
    main()
