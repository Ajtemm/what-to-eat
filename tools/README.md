# Alati za podatke (tools/)

Python skripte (samo standardna biblioteka). Format podataka je definisan u `src/types.ts`.

## Kako dodati nove recepte

Najlakše: u Claude Code sesiji u ovom folderu napiši **„dodaj 40 novih recepata“**. Claude
prolazi kroz korake ispod.

1. Osveži rezervu sa TheMealDB (u njoj ima ~790 jela; preskaču se ona koja su već u aplikaciji):
   ```
   python tools/fetch_mealdb.py
   ```
   Rezultat: `tools/out/mealdb_draft.json` i `tools/out/unmapped.txt` (sastojci koje mapa ne
   prepoznaje). Njih dodaj u `tools/mealdb_ingredient_map.json` (i po potrebi u
   `assets/seed/ingredients.json`), pa ponovo pokreni skriptu.
2. Izaberi raznovrsnu turu za prevod:
   ```
   python tools/select_batch.py --count 40 --chunks 1
   ```
   Rezultat: `tools/out/batch_1.json` …
3. Prevod: Claude prevodi po uputstvu `tools/TRANSLATE.md`
   (`batch_N.json` → `translated_N_*.json`).
4. Proveri:
   ```
   python tools/validate.py tools/out/translated_*.json
   ```
5. Spoji u ugrađenu bazu:
   ```
   python tools/merge.py assets/seed/domace.json tools/out/translated_*.json --out assets/seed/recipes.json
   ```
6. Pošalji na Supabase (prvo kopiraj `tools/.env.example` u `tools/.env` i popuni):
   ```
   python tools/upload.py            # ili --dry-run, --only recipes
   ```
   Telefoni preuzimaju nove recepte pri sledećem pokretanju aplikacije.

Domaća jela se drže u `assets/seed/domace.json` (pisana ručno, sa slikama sa Wikimedia Commons).

## Ručno dodavanje recepta (Supabase Table Editor)

1. Supabase dashboard → Table Editor → tabela `recipes` → Insert row.
2. `id`: jedinstven, npr. `domace-sarma`; `data`: ceo JSON objekat recepta po `src/types.ts`
   (isti `id`, `source: "domace"`, oba jezika, `ingredientId` mora postojati u `ingredients`).
3. `updated_at` se postavlja automatski; aplikacija preuzima izmene pri sledećoj sinhronizaciji.

Šema baze: `supabase/schema.sql` (pokreni jednom u SQL editoru).

## Napomena

Besplatan Supabase projekat se pauzira posle 7 dana bez aktivnosti – ponovo ga pokreni
u dashboardu (Restore/Resume project). Servisni ključ nikad ne ide u aplikaciju.
