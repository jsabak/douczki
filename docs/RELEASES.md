# Jak wydać Douczki

Strona [douczki.pages.dev](https://douczki.pages.dev/) aktualizuje się po scaleniu do `main`. Paczki dla chórzystów trafiają do [GitHub Releases](https://github.com/jsabak/douczki/releases) po oddzielnej decyzji o wydaniu.

## Przygotowanie zmiany

1. Utwórz gałąź z aktualnego `main`. Przy wydaniu zmień wersję przez `npm version patch --no-git-tag-version` (lub `minor` albo `major`). Uzupełnij `src/releases.json` po polsku i [odśwież PDF](../README.md#refresh-the-pdf). Wersje do 0.3.0 mają już lokalne tagi.
2. Otwórz PR do `main`. Sprawdź podgląd Cloudflare, wyniki **Windows x64** i **macOS offline** oraz rozwiąż wątki przeglądu. Po zmianie podstawy zaktualizuj gałąź i zaczekaj na ponowne testy.
3. Scal PR. Poczekaj na zielony [Douczki CI](https://github.com/jsabak/douczki/actions/workflows/ci.yml) dla zdarzenia `push` na `main`. Skopiuj pełny 40-znakowy SHA tego commitu. Przy squashu SHA różni się od tego na gałęzi PR.

## Próba i publikacja

W [Douczki release](https://github.com/jsabak/douczki/actions/workflows/release.yml) wybierz **Run workflow** z gałęzi `main`. Wpisz `tag` w formacie `vMAJOR.MINOR.PATCH` zgodny z package.json oraz sprawdzony SHA w polu `commit`. Workflow sam tworzy tag przy publikacji. Nie twórz go wcześniej.

- Zostaw **publish** wyłączone, żeby przeprowadzić próbę. Pobierz artefakt `verified-<numer próby>` z podsumowania uruchomienia. Zawiera obie paczki, `provenance.json` i `SHA256SUMS`. Jest dostępny przez 7 dni. Próba nie tworzy tagu ani wydania.
- Rozpakuj paczki. Na Windows uruchom niepodpisany `Douczki.exe` z zainstalowanym WebView2 Runtime. Na Macu otwórz `Douczki.html` w Chrome. Sprawdź własną partyturę, pianino oraz mikrofon w słuchawkach. Automaty używają symulowanego wejścia.
- Po decyzji o publikacji uruchom całość ponownie z tym samym SHA i tagiem oraz włączonym **publish**. Ta próba od nowa buduje i testuje pliki, weryfikuje pobrany szkic, publikuje wydanie i sprawdza jego pobrania. Jeśli `main` się przesunął, przejrzyj nowy commit i ponów próbę. Dla każdej pełnej próby użyj nowego uruchomienia lub **Re-run all jobs**.
- Po publikacji porównaj SHA tagu i sumy pobranych ZIP-ów z podsumowaniem tego samego uruchomienia. Na Windows użyj `Get-FileHash .\Douczki-Windows-x64.zip`, na Macu `shasum -a 256 Douczki-macOS.zip`.

Przed ponowieniem nieudanego wydania sprawdź, czy został szkic, tag lub opublikowane wydanie. Jeśli został tylko szkic, sprawdź jego zawartość i usuń go ręcznie przed nową próbą publikacji. Po publikacji przygotuj poprawkę z nowym numerem. Nie przesuwaj tagów.

## Ustawienia GitHuba

Reguły działają w repozytorium `jsabak/douczki`. Przy przenoszeniu odtwórz je osobno i dostosuj kontrolę nazwy repozytorium w workflow i skrypcie.

- `main` wymaga PR, rozwiązania dyskusji, aktualnej gałęzi i obu testów GitHub Actions. Właściciel może sam scalić PR. Usunięcie gałęzi oraz wymuszony push są zablokowane.
- Tagi `v*` mają blokadę zmiany i usunięcia. Osoby z prawem zapisu mogą utworzyć tag ręcznie, ale samo wypchnięcie tagu nie uruchamia publikacji.
- Bez sekretów Cloudflare w Actions. Ustawienia strony opisuje [DR-013](dr/DR-013-cloudflare-pages.md). [DR-014](dr/DR-014-github-releases.md) opisuje testy i uprawnienia.
