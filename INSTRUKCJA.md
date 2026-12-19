# Douczki · Twoja próba chóru

## Pierwsze uruchomienie

Jeśli masz link od prowadzącego, otwórz go w przeglądarce. Nie potrzebujesz konta.

Jeśli masz paczkę **Douczki.zip**, rozpakuj ją w całości. Do uruchomienia lokalnego potrzebny jest [Node.js](https://nodejs.org/) w wersji co najmniej 24.2. Na Windowsie uruchom `Douczki.cmd`. W innym systemie przejdź w terminalu do rozpakowanego folderu i wykonaj `node scripts/serve.mjs`.

Otwórz [Douczki](http://127.0.0.1:4173/) w przeglądarce. Pozostaw okno serwera otwarte na czas próby. Po próbie zatrzymaj serwer klawiszami Ctrl+C. Po zainstalowaniu Node.js aplikacja działa bez internetu.

## Jak przygotować swoją partię

1. Kliknij **Otwórz utwór** i wybierz plik MuseScore z rozszerzeniem `.mscz` lub `.mscx`. Możesz też przeciągnąć plik na stronę. Na początek wystarczy wbudowany „Poranek”.
2. W sekcji **Twój głos** wybierz swoją partię. Na telefonie otwórz ustawienia przyciskiem pod nutami, a po wyborze zamknij je krzyżykiem.
3. Zacznij od **Tylko mój głos**. Usłyszysz na pianinie samą melodię swojej partii. Kliknij trójkąt na dole ekranu, aby rozpocząć. Fioletowy znacznik pokazuje aktualne miejsce.
4. Przesuń suwak **Tempo** w lewo, jeżeli trudno Ci nadążyć. Możesz to robić w czasie śpiewania. Kliknięcie liczby BPM przywraca tempo początkowe.
5. Gdy już znasz melodię, przełącz na **Mój głos głośniej**. Pozostałe partie usłyszysz ciszej. Na koniec włącz **Wszystkie równo** i sprawdź, czy umiesz utrzymać swoją linię.

Kliknięcie nuty przenosi do tego miejsca. Przyciski po bokach odtwarzania zmieniają takt. Dwie zakrzywione strzałki włączają powtarzanie całego utworu. Suwak z czasem pozwala wrócić do początku. Plus i minus zmieniają rozmiar zapisu. Ikona obok nich ukrywa panel, żeby zrobić więcej miejsca na nuty. Esc przywraca widok.

## Jak sprawdzić intonację

Załóż słuchawki, najlepiej przewodowe. Mikrofon może pomylić dźwięk głośników z Twoim głosem. Włącz **Ćwicz śpiew**, uruchom odtwarzanie i zezwól przeglądarce na dostęp do mikrofonu. Śpiewaj swoją partię. Jeśli wolisz próbę bez akompaniamentu, kliknij głośnik. Nuty nadal będą się przesuwać.

| Znak na nucie | Co słychać | Co zrobić |
| --- | --- | --- |
| Zielony ✓ | Dźwięk jest trafiony | Utrzymaj wysokość |
| Czerwony ↓ | Śpiewasz za nisko | Podnieś dźwięk |
| Pomarańczowy ↑ | Śpiewasz za wysoko | Obniż dźwięk |
| Brak znaku | Za mało wyraźnego dźwięku do oceny | Zwolnij tempo i spróbuj jeszcze raz |

W panelu obok nazwy nuty zobaczysz odchylenie w centach (ct). Półton ma 100 centów. Douczki uznają odchylenie do 40 centów w obie strony za trafienie. Jeśli w jednej partii widnieją dwie nuty jednocześnie, możesz wybrać którąkolwiek z nich. Mikrofon służy do sprawdzania jednej osoby.

Pauza wyłącza nasłuch. Gumka kasuje oceny. Zmiana głosu, rozpoczęcie kolejnego przebiegu po zakończeniu utworu albo otwarcie nowego pliku również je usuwa. Odświeżenie strony kończy próbę. Douczki nie zapisują nagrania i nie wysyłają otwartego przez Ciebie pliku.

## Gdy coś nie działa

- **Brak oceny**. Sprawdź uprawnienia do mikrofonu w pasku adresu. Wybierz właściwe wejście w ustawieniach urządzenia. Przy zdalnym dostępie użyj adresu HTTPS. Pozostaw kartę z nutami na pierwszym planie.
- **Nuty przesuwają się za szybko**. Tempo jest podane w ćwierćnutach na minutę. Przy zmianach tempa zapisanych w utworze aplikacja korzysta z jednego ustawienia. Skoryguj je suwakiem.
- **Nie można otworzyć utworu**. Poproś o plik z jedną pięciolinią na głos, od jednej do czterech pięciolinii, do 500 taktów i 16 MB. Najlepiej zapisać go ponownie w MuseScore 4.
- **Zapis wygląda inaczej**. Douczki pokazują uproszczone nuty i pierwszą zwrotkę. Repryzy i skoki są pomijane. Jeśli są istotne, poproś o wersję z rozpisanymi powtórkami.
