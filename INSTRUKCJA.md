# Douczki · Twoja próba chóru

## Mac (macOS)

Rozpakuj **Douczki-macOS.zip**. W Finderze kliknij **Douczki.html** prawym przyciskiem myszy i wybierz **Otwórz w programie** → **Google Chrome**. Jeśli masz już sam plik HTML, wystarczy go otworzyć. Program działa bez serwera i internetu. Kliknij **Otwórz utwór** i wybierz plik MuseScore.

Do ćwiczeń ze śpiewem zezwól przeglądarce na dostęp do mikrofonu. W razie problemów sprawdź **Ustawienia systemowe** → **Prywatność i ochrona** → **Mikrofon**. Jeśli Safari nie udostępnia mikrofonu, otwórz plik w Chrome.

## Windows 10 lub 11, wersja 64-bitowa x64

Jeśli masz plik **Douczki.exe**, kliknij go dwukrotnie. Jeśli masz **Douczki-Windows-x64.zip**, najpierw rozpakuj paczkę. Do ćwiczenia wystarczy sam plik EXE. Program działa we własnym oknie, bez serwera, konta, Node.js i dostępu do internetu.

Kliknij **Otwórz utwór**. Możesz też przeciągnąć plik MuseScore do okna aplikacji lub bezpośrednio na ikonę **Douczki.exe**. Po próbie po prostu zamknij okno. Program nie zapisuje postępów.

Jeśli program zgłosi brak WebView2, zainstaluj [WebView2 Runtime od Microsoftu](https://developer.microsoft.com/microsoft-edge/webview2/) i uruchom Douczki ponownie. W oknie zgody na mikrofon możesz zobaczyć wewnętrzną nazwę `douczki.invalid`. Jeśli mikrofon jest zablokowany, sprawdź dostęp dla aplikacji klasycznych w ustawieniach prywatności Windows.

Ta wersja pliku EXE nie ma podpisu cyfrowego. Windows może wyświetlić ostrzeżenie o nieznanym wydawcy. Korzystaj z kopii pochodzącej z zaufanego źródła.

## Wersja przeglądarkowa

Otwórz [douczki.pages.dev](https://douczki.pages.dev/) lub link od prowadzącego. Nie potrzebujesz konta. Aby ćwiczyć bez internetu, wybierz **Pobierz** i swój system.

Jeśli masz paczkę **Douczki.zip**, rozpakuj ją w całości. Do uruchomienia lokalnego potrzebny jest [Node.js](https://nodejs.org/) w wersji co najmniej 24.2. Na Windowsie uruchom `Douczki.cmd`. W innym systemie przejdź w terminalu do rozpakowanego folderu i wykonaj `node scripts/serve.mjs`.

Otwórz [Douczki](http://127.0.0.1:4173/) w przeglądarce. Pozostaw okno serwera otwarte na czas próby. Po próbie zatrzymaj serwer klawiszami Ctrl+C. Po zainstalowaniu Node.js aplikacja działa bez internetu.

## Jak przygotować swoją partię

1. Kliknij **Otwórz utwór** i wybierz plik MuseScore (`.mscz` lub `.mscx`). Możesz też przeciągnąć plik na stronę lub zacząć od wbudowanego „Poranka”. Masz adres pliku? Wybierz **Otwórz z linku** (ikona łańcucha) i wklej bezpośredni adres HTTPS. Jeśli serwer blokuje dostęp, pobierz plik na urządzenie. W wersji WWW przycisk **Kopiuj link do próby** tworzy adres Douczek, który od razu otwiera tę partyturę. Udostępniaj tylko publiczne adresy.
2. W sekcji **Twój głos** wybierz swoją partię. Na telefonie otwórz ustawienia przyciskiem pod nutami, a po wyborze zamknij je krzyżykiem.
3. Zacznij od **Tylko mój głos**. Usłyszysz na pianinie samą melodię swojej partii. Kliknij trójkąt na dole ekranu, aby rozpocząć. Fioletowy znacznik pokazuje aktualne miejsce.
4. Przesuń suwak **Tempo** w lewo, jeżeli trudno Ci nadążyć. Możesz to robić w czasie śpiewania. Kliknięcie liczby BPM przywraca tempo początkowe.
5. Gdy już znasz melodię, przełącz na **Mój głos głośniej**. Pozostałe partie usłyszysz ciszej. Na koniec włącz **Wszystkie równo** i sprawdź, czy umiesz utrzymać swoją linię.

Kliknięcie nuty przenosi do tego miejsca. Przyciski po bokach odtwarzania zmieniają takt. Suwak z czasem pozwala wrócić do początku. Plus i minus zmieniają rozmiar zapisu. Ikona obok nich ukrywa panel, żeby zrobić więcej miejsca na nuty. Esc przywraca widok.

## Jak układają się nuty

Jeśli słyszysz dźwięk, zanim podświetli się nuta, w ustawieniach wybierz **Pokaż nuty wcześniej**. Zacznij od 50 ms. Jeśli podświetlenie nadal się spóźnia, zwiększ wartość. Ustawienie 0 ms wyłącza korektę. Tempo i ocena śpiewu pozostają bez zmian.

Douczki dobierają liczbę taktów w wierszu do szerokości ekranu i powiększenia. Starają się kończyć wiersz na granicy frazy i unikać dzielenia słowa lub łuku. Wszystkie głosy mają wspólny podział.

Jeśli w MuseScore ręcznie wstawisz koniec wiersza, strony lub sekcji, kolejny takt zacznie się w nowym wierszu. Zmiana metrum może pojawić się w środku wiersza. Na telefonie lub przy dużym powiększeniu mogą pojawić się dodatkowe podziały. Pojedynczy bardzo szeroki takt można przewinąć w poziomie.

## Powtórki i skoki zapisane w nutach

Gdy utwór zawiera repryzę lub skok, nad nutami pojawia się zaznaczone pole **Powtórki i skoki**. Odznacz je, żeby ćwiczyć wszystkie takty po kolei. Po otwarciu nowego pliku znaki znów są włączone.

- Przy repryzie kursor wraca do początku powtarzanego fragmentu. Numery nad woltami wskazują, za którym razem śpiewasz dane zakończenie. Na przykład za pierwszym razem śpiewasz takty 1, 2 i 3, a za drugim takty 1, 2 i 4.
- **D.C.** oznacza powrót do początku części, a **D.S.** do znaku **Segno**. Po powrocie **al Fine** kończy część w miejscu **Fine**. Przy **al Coda** śpiewaj do **To Coda**, a następnie przejdź do **Coda**. Kursor wykona te przejścia sam.
- **Takt 2 z 8 · wykonanie 2/3** oznacza, że w tym fragmencie drugi raz śpiewasz takt 2, a łącznie zaśpiewasz go trzy razy. Suwak czasu przesuwa się do przodu również wtedy, gdy kursor wraca. Strzałki zmieniają takt zgodnie z kolejnością wykonania. Kliknięcie nuty wybiera bieżące lub najbliższe wykonanie jej taktu.
- Podczas ćwiczenia każda powracająca nuta dostaje nową ocenę. Przy skoku ani repryzie nie ma dodatkowego odliczania. Metronom wraca przed kolejnym obiegiem ręcznie ustawionej pętli.
- Znaki powtórzenia jednego, dwóch lub czterech taktów w pojedynczej partii są od razu rozpisane na nuty. Pozostają widoczne również po wyłączeniu skoków.

Jeśli widzisz ostrzeżenie o skoku rozpoznanym z tekstu, sprawdź kolejność strzałkami. Gdy brakuje potrzebnego znacznika, aplikacja pomija skok i pokazuje ostrzeżenie. Przy nietypowych skokach możesz wyłączyć tę funkcję lub poprosić prowadzącego o sprawdzenie oznaczeń w MuseScore.

## Jak powtarzać trudny fragment

Użyj numerów wydrukowanych nad nutami. Pętla obejmuje tylko wybrane takty. Repryza z woltami lub skok zadziałają, jeżeli mieszczą się w całości w zaznaczeniu. Możesz więc zaznaczyć samą drugą woltę i śpiewać ją w kółko.

1. Kliknij **Pętla** nad nutami. Wpisz numery w polach **Od taktu** i **Do taktu**. Oba takty wchodzą do pętli. Aby powtarzać tylko takt 5, wpisz 5 w obu polach.
2. Wybierz **Włącz pętlę**. Fioletowy pasek nad nutami wskazuje zaznaczone takty. Jeśli muzyka była zatrzymana, włącz odtwarzanie. Możesz słuchać lub ćwiczyć z mikrofonem.
3. Suwak czasu i przyciski zmiany taktu działają teraz w obrębie fragmentu. Kliknięcie nuty w pętli pozwala zacząć od niej. Kolejne powtórzenie zacznie się od pierwszego wybranego taktu.
4. Kliknij ponownie **Pętla**, żeby zmienić zakres lub wybrać **Wyłącz pętlę**. Przycisk **Cały utwór** ustawia pierwszy i ostatni takt utworu. Potwierdź przyciskiem **Włącz pętlę**. Dwie strzałki przy odtwarzaczu szybko wyłączają i włączają ostatnio wybrany zakres.

## Jak sprawdzić intonację

Załóż słuchawki, najlepiej przewodowe. Mikrofon może pomylić dźwięk głośników z Twoim głosem. Włącz **Ćwicz śpiew**, uruchom odtwarzanie i zezwól na dostęp do mikrofonu.

Przed wejściem usłyszysz pierwszy dźwięk swojej partii przez pełny takt. Metronom odliczy go w ustawionym tempie, np. cztery ćwierćnuty w 4/4 albo sześć ósemek w 6/8. Podczas odliczania możesz spróbować zaśpiewać podany dźwięk bez oceny. Po ostatnim uderzeniu poczekaj do końca taktu i wejdź zgodnie z nutami. Jeśli na początku są pauzy, odczekaj je. Jeśli cały fragment jest dla Twojego głosu pauzą, usłyszysz sam metronom na przygotowanie.

Odliczenie wraca po wznowieniu próby i przed każdym powtórzeniem pętli. Kliknięcie głośnika wycisza również dźwięk przygotowawczy i metronom. Odliczenie nadal widać na ekranie.

| Znak na nucie | Co słychać | Co zrobić |
| --- | --- | --- |
| Zielony ✓ | Dźwięk jest trafiony | Utrzymaj wysokość |
| Czerwony ↓ | Śpiewasz za nisko | Podnieś dźwięk |
| Pomarańczowy ↑ | Śpiewasz za wysoko | Obniż dźwięk |
| Brak znaku | Za mało wyraźnego dźwięku do oceny | Zwolnij tempo i spróbuj jeszcze raz |

W panelu obok nazwy nuty zobaczysz odchylenie w centach (ct). Półton ma 100 centów. Douczki uznają odchylenie do 40 centów w obie strony za trafienie. Jeśli w jednej partii widnieją dwie nuty jednocześnie, możesz wybrać którąkolwiek z nich. Mikrofon służy do sprawdzania jednej osoby.

**Brak znaku nie oznacza fałszu.** Aplikacja potrzebuje dwóch wiarygodnych pomiarów wysokości w czasie jednej nuty. Pomija początek dźwięku, najwyżej 78 ms lub połowę długości nuty, jeśli to krócej. Krótka nuta, oddech, długa spółgłoska, cichy śpiew, szum albo inny głos mogą utrudnić pomiar. Rozpoznawany zakres to 60–1200 Hz. Pojedynczymi brakami nie musisz się przejmować. Jeśli znikają także oceny długich samogłosek, sprawdź mikrofon i spróbuj wolniej, w słuchawkach.

Pauza wyłącza nasłuch. Gumka kasuje oceny. W pętli poprzednie oceny pozostają widoczne do chwili, gdy ponownie dojdziesz do danej nuty. Zmiana głosu, ponowny start po zakończeniu utworu albo otwarcie nowego pliku usuwa oceny. Odświeżenie strony kończy próbę. Douczki nie zapisują nagrania i nie wysyłają otwartego przez Ciebie pliku.

## Wersja programu i licencja

Otwórz **Jak ćwiczyć?** i przewiń pomoc do dołu. Przy przycisku **Historia wersji** znajdziesz numer swojej wersji. Kliknij go, żeby zobaczyć listę zmian. Przycisk **Wróć do pomocy** lub klawisz Esc zamknie historię.

Obok rozwiń **Źródła i licencje**. Douczki są dostępne na licencji MIT. Możesz ich używać, zmieniać je i przekazywać innym, także komercyjnie. Przy rozpowszechnianiu zachowaj informację o prawach autorskich i tekst licencji. Próbki fortepianu, fonty i biblioteki mają własne warunki użytkowania. Prawa do utworów, które otwierasz, pozostają odrębną sprawą.

## Gdy coś nie działa

- **Cisza w słuchawkach Bluetooth na Androidzie**. Jeśli po włączeniu mikrofonu muzyka znika, zaznacz **Tryb Bluetooth** w sekcji **Ćwicz śpiew**.
- **Brak oceny**. Sprawdź uprawnienia do mikrofonu w pasku adresu. Wybierz właściwe wejście w ustawieniach urządzenia. Przy zdalnym dostępie użyj adresu HTTPS. Pozostaw kartę z nutami na pierwszym planie.
- **Nuty przesuwają się za szybko**. Tempo jest podane w ćwierćnutach na minutę. Przy zmianach tempa zapisanych w utworze aplikacja korzysta z jednego ustawienia. Skoryguj je suwakiem.
- **Nie można otworzyć utworu**. Poproś o plik z jedną pięciolinią na głos, od jednej do czterech pięciolinii, do 500 taktów i 16 MB. Najlepiej zapisać go ponownie w MuseScore 4.
- **Zapis wygląda inaczej**. Douczki pokazują uproszczone nuty i pierwszą zwrotkę. Przy powrocie do tego samego taktu tekst pozostaje ten sam.
