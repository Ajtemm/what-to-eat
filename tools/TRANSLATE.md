# Prevod i čišćenje TheMealDB nacrta (uputstvo za Claude)

Ulaz: `tools/out/batch_N.json` (nacrti recepata: engleski tekst, `sr` polja prazna).
Izlaz: `tools/out/translated_N_a.json`, `translated_N_b.json`, ... (delovi od najviše 15 recepata,
da bi svaki fajl bio razumne veličine). Svaki deo je JSON niz `Recipe` objekata po `src/types.ts`,
UTF-8, `ensure_ascii=False`, uvlačenje 2.

Katalog namirnica: `assets/seed/ingredients.json` (polja `id`, `name.sr`, `name.en`). Svaki
`ingredientId` u izlazu MORA postojati u katalogu.

## Za svaki recept
1. **title**: `en` = očišćen engleski naziv (Title Case). `sr` = prirodan srpski naziv
   (latinica, sa kvačicama). Poznata strana imena jela zadrži, a dodaj objašnjenje ako
   pomaže: "Pierogi sa kiselim kupusom", "Piletina tikka masala", "Pita sa jabukama".
2. **steps**: napiši korake ponovo, i na engleskom i na srpskom, sa ISTIM brojem koraka (2–10).
   - Ukloni oznake "STEP 1", prazne redove, reklame i lične priče. Ispravi greške u kucanju.
   - Fahrenheit pretvori u °C, a inče/unce/funte u cm/g.
   - Srpski piši u obliku imperativa za množinu, prirodno, kao domaći kuvar ("Iseckajte luk i
     propržite ga na ulju 5 minuta."). Ne prevodi doslovno.
3. **ingredients[].amount**: napiši čistu količinu na oba jezika, u metričkom sistemu kad god
   ima smisla:
   - cup → ml (tečnosti) ili g (brašno 1 cup ≈ 125 g, šećer ≈ 200 g, pirinač ≈ 190 g,
     puter ≈ 225 g); tbsp → "2 kašike" / "2 tbsp"; tsp → "1 kašičica" / "1 tsp";
     oz → g; lb → g; pinch → "prstohvat" / "pinch".
   - Spojene vrednosti tipa "2 + 2" saberi ("4"). "1 tablespoon + For frying" →
     "1 kašika + za prženje" / "1 tbsp + for frying".
   - Komadi: "2 glavice" / "2 heads", "3 čena" / "3 cloves", "1 veza" / "1 bunch".
   - Prazna mera → "po ukusu" / "to taste" (začini) ili razumna količina.
   - Ukrasi i sastojci "za serviranje" (garnish, to serve) dobijaju `"optional": true`.
4. **ingredientId**: zadrži postojeći, osim ako je mapiranje očigledno pogrešno za ovaj recept.
   Tada izaberi tačan id iz kataloga. Ne izmišljaj nove id-jeve.
5. **Proveri metapodatke**:
   - `category` (breakfast, main, soup, salad, side, dessert, snack, bread, drink): salate su
     `salad`, hlebovi i peciva su `bread`, čorbe i supe su `soup`.
   - `timeMin`: realno ukupno vreme, zaokruženo na 5.
   - `difficulty`: 1–3.
   - `servings`: iz teksta ako se vidi, inače 4.
   - `tags`:
     - `vegetarian`: nema mesa ni ribe (ni temeljca od mesa).
     - `vegan`: nema ničeg životinjskog (meso, riba, mleko, jaja, med).
     - `posno`: isto što i `vegan`.
     - `gluten-free`: nema brašna, testenine, hleba, kus-kusa, prezli, ječma, soja sosa.
     - `quick`: `timeMin` ≤ 20.
     - `spicy`: jelo je izrazito ljuto.
   - `cuisine`: ostaje kakav jeste (mala slova, engleski pridev).
   - `imageUrl`, `id`, `source`, `createdAt`, `updatedAt` se ne menjaju.

## Kako raditi
- Čitaj ulaz u delovima (npr. Python skriptom ispiši po 15 recepata) i za svaki deo napiši
  izlazni fajl. Ne pokušavaj sve odjednom.
- Na kraju pokreni proveru i ispravi sve greške dok ne prođe:
  `python -I tools/validate.py tools/out/translated_N_*.json`
