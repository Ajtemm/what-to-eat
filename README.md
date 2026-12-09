# Šta da jedem? 🍳

Mobilna aplikacija (Android + iPhone) koja od namirnica koje imaš predlaže jela, sa slikom i
uputstvom, šta fali i čime može da se zameni. Ima i sekciju **Otkrij**, omiljena jela, listu za
kupovinu i sopstvene recepte. Jezik je srpski (latinica), a engleski se bira u podešavanjima.

## Pokretanje (razvoj)

```powershell
npm install
npx expo start
```

- **Telefon:** instaliraj aplikaciju **Expo Go** (Play Store / App Store) i skeniraj QR kod iz terminala.
  Telefon i računar treba da budu na istoj Wi-Fi mreži (ili koristi `npx expo start --tunnel`).
- **Browser:** pritisni `w` u terminalu.

Provere:

```powershell
npm test
```

```powershell
npm run typecheck
```

## Recepti i online dopuna (Supabase, besplatno)

Aplikacija ima ugrađene recepte (`assets/seed/`) i radi bez interneta. Novi recepti stižu iz
Supabase baze pri svakom pokretanju.

Jednokratno podešavanje:
1. Napravi nalog na https://supabase.com i novi projekat (Free plan).
2. U **SQL Editor** nalepi sadržaj `supabase/schema.sql` i klikni **Run**.
3. U **Project Settings → API Keys** kopiraj:
   - `Project URL` i **Publishable key** (`sb_publishable_...`) u **`.env.local`** (po uzoru na `.env.example`);
   - `Project URL` i **Secret key** (`sb_secret_...`) u **`tools/.env`** (po uzoru na `tools/.env.example`).
     Ovaj ključ je tajan i ne deli se.
4. Pošalji recepte u bazu: `python tools/upload.py`.
5. Restartuj `npx expo start`. U aplikaciji, u Podešavanjima, klikni „Proveri nove recepte“.

Napomena: besplatni projekat se pauzira ako niko ne otvori aplikaciju 7 dana. Ponovo ga pokreneš
jednim klikom u Supabase panelu, a aplikacija u međuvremenu radi sa lokalnim receptima.

Kako se dodaju novi recepti (iz TheMealDB rezerve ili ručno): vidi `tools/README.md`.

## Instalacija na telefon i ažuriranja

- **Android aplikacija (APK):** pravi se u oblaku preko EAS-a (besplatan Expo nalog):
  `npm run build:android`. Link za instalaciju se vidi na expo.dev → projekat → Builds.
  Isti link šalješ prijateljima sa Androidom.
- **Ažuriranje bez reinstalacije:** posle izmene koda pokreni `npm run update -- "opis izmene"`.
  Telefoni preuzmu novu verziju pri otvaranju aplikacije, a primene je pri sledećem pokretanju
  (zatvori je i otvori ponovo).
- **Kada ipak treba nov APK:** nova biblioteka sa nativnim delom, promena ikonice, naziva ili
  dozvola u `app.json`, nova verzija Expo SDK-a. Tada povećaj `version` (npr. 1.1.0) i
  `android.versionCode` u `app.json`, pa pokreni `npm run build:android`.
- **Novi recepti** ne traže ni ažuriranje ni APK: stižu iz Supabase-a (vidi `tools/README.md`).
- **iPhone:** bez plaćenog Apple Developer naloga nema samostalne instalacije; prijatelji sa iPhone-om
  mogu koristiti Expo Go.

## Struktura

- `src/app/`: ekrani (Expo Router)
- `src/lib/matching.ts`: logika „šta mogu da skuvam“ (testovi su u `__tests__/`)
- `src/store/`: stanje (namirnice, omiljeno, kupovina, moji recepti, katalog)
- `src/i18n/`: prevodi interfejsa
- `assets/seed/`: ugrađeni recepti, namirnice i zamene
- `tools/`: Python skripte za preuzimanje, prevod, proveru i slanje recepata
- `supabase/schema.sql`: šema baze
