# Poprawki i koszty — aplikacja

Samodzielna aplikacja do zgłaszania poprawek do tooli (AI Tracker, Price Tracker, PlanMaster PlayBook, Digital Monitoring), z kartami projektów, komentarzami, archiwum, godzinami i kosztami oraz automatycznymi mailami do kodera.

- **Adres:** GitHub Pages (np. `https://TWOJ-LOGIN.github.io/poprawki/`), działa w każdej przeglądarce, bez konta Claude.
- **Baza i logowanie:** Supabase (Postgres). Każdy z linkiem widzi zadania i komentarze; edytować, odklikiwać i komentować mogą tylko osoby z tabeli `editors` (logowanie linkiem z maila). Koszty, ustawienia i karty tooli widzą tylko edytorzy.
- **Automaty:** GitHub Actions — poranny mail do kodera i co godzinę sprawdzanie zamkniętych zadań (awans priorytetów + mail).

| Plik | Co robi |
|---|---|
| `index.html` | cała aplikacja (jeden plik) |
| `config.js` | adres projektu Supabase i publiczny klucz `anon` |
| `supabase/schema.sql` | tabele i uprawnienia bazy |
| `scripts/digest.mjs` | poranny mail |
| `scripts/watch.mjs` | awans priorytetów po zamknięciu zadań + mail |
| `.github/workflows/*.yml` | harmonogram automatów |

## Uruchomienie (jednorazowo, ok. 15 minut)

### 1. GitHub — repozytorium i adres
1. Załóż konto na [github.com](https://github.com) (można przez „Continue with Google”).
2. **New repository** → nazwa `poprawki` → **Public** → *Create repository*.
3. Kliknij **uploading an existing file** i przeciągnij **całą zawartość folderu `repo`** (razem z folderem `.github`) → *Commit changes*.
   Sprawdź, czy w repo jest folder `.github/workflows` — jeśli przeglądarka go pominęła: *Add file → Create new file*, nazwa `.github/workflows/daily.yml`, wklej zawartość pliku i zapisz (to samo dla `watch.yml`).
   *Albo:* podłącz GitHub w Claude (claude.ai → Ustawienia → Konektory → GitHub) i napisz Claude'owi — wypchnie pliki sam.
4. **Settings → Pages** → Source: *Deploy from a branch* → `main` / `(root)` → *Save*. Po minucie aplikacja jest pod `https://TWOJ-LOGIN.github.io/poprawki/`.

### 2. Supabase — baza i logowanie
1. [supabase.com](https://supabase.com) → *Start your project* → zaloguj się przez GitHub.
2. **New project**: nazwa `poprawki`, region **Central EU (Frankfurt)**, hasło bazy wygeneruj i zapisz w menedżerze haseł.
3. **SQL Editor → New query** → wklej `supabase/schema.sql` → *Run*.
4. Nowe query → wklej `supabase-dane/seed.sql` (z paczki, **nie wrzucaj go na GitHuba**) → *Run*. To przenosi wszystkie zadania, edytorów (Darek, Marcin) i projekty.
5. **Authentication → URL Configuration**: *Site URL* = adres z GitHub Pages; w *Redirect URLs* dodaj ten sam adres.
6. **Project Settings → API**: skopiuj *Project URL* i klucz **anon public** → na GitHubie otwórz `config.js` → ikona ołówka → wklej w miejsce `TWOJ-PROJEKT…` i `TWOJ_ANON_KEY` → *Commit*.

### 3. Automaty (maile do kodera)
1. Na koncie Google włącz weryfikację dwuetapową, potem [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords) → utwórz hasło aplikacji „Poprawki”.
2. Repo → **Settings → Secrets and variables → Actions**:
   - zakładka *Secrets* → *New repository secret*:
     - `SUPABASE_URL` — Project URL z Supabase
     - `SUPABASE_SERVICE_ROLE_KEY` — klucz **service_role** (Supabase → Project Settings → API). Jest tajny: wpisuj go tylko tutaj, nigdy do `config.js`.
     - `GMAIL_USER` — Twój Gmail, z którego idą maile
     - `GMAIL_APP_PASSWORD` — hasło aplikacji z kroku 1
   - zakładka *Variables*: `APP_URL` = adres aplikacji z GitHub Pages (opcjonalnie `CODER_EMAIL`, jeśli inny niż w Ustawieniach aplikacji).
3. **Actions** → włącz workflowy → *Poranny mail do kodera* → **Run workflow**, żeby sprawdzić, że mail dochodzi.

### 4. Przełączenie
1. Otwórz aplikację → **Zaloguj** → wpisz swój e-mail → kliknij link z maila.
2. Daj link Marcinowi — loguje się swoim mailem (jest już edytorem).
3. Napisz Claude'owi, żeby wyłączył stare automaty w Claude (inaczej maile się zdublują).

## Na co dzień
- **Nowy edytor:** Supabase → *Table editor* → `editors` → *Insert row* (`email`, `name`).
- **Karta toola** (adres, repozytorium, baza danych, hosting): wybierz projekt w zakładkach → *Edytuj kartę*. Nie wpisuj tam haseł ani kluczy.
- **Godziny automatów** są w UTC: latem maile przychodzą godzinę później (8:47). Zmiana: pliki w `.github/workflows`.
- **Ręczne uruchomienie automatu:** Actions → wybierz workflow → *Run workflow*.

## Czego (jeszcze) nie ma w tej wersji
- „Wyślij koderowi” i „Raport” otwierają Twój program pocztowy z gotową treścią (zamiast wysyłać przez konektor Gmaila w Claude).
- „Wklej z WhatsApp” (rozbijanie czatu na zadania przez AI) i „Ulepsz z Claude” są wyłączone — wymagają klucza API Anthropic. Można je dodać jako funkcję Supabase.
