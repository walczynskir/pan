# Pan

Pan dla 2–4 graczy. W podglądzie jedna osoba gra z komputerami. Uruchom `python3 -m http.server 8877 --directory dist`, a testy silnika przez `node --test`.

- Domyślnie 24 karty od dziewiątki do asa. Opcjonalnie 32 karty od siódemki do asa. Przy trzech graczach w dłuższym wariancie odkładamy 7♣ i 7♦, aby rozdać po 10 kart.
- Rozpoczyna posiadacz najniższego kiera z używanej talii, czyli 9♥ lub 7♥. Wykłada tę kartę na spód stosu.
- W kolejce można dołożyć jedną kartę równą lub wyższą albo cztery karty tej samej wartości, równej lub wyższej. Kolor nie wpływa na dokładanie.
- Zamiast zagrywać można wziąć trzy wierzchnie karty albo wszystkie karty nad kartą otwarcia. Gdy dostępne są mniej niż trzy karty, bierze się wszystkie dostępne. Przy braku legalnego zagrania dobranie jest obowiązkowe.
- Gracze bez kart wypadają z kolejki. Partia kończy się, gdy tylko jeden gracz ma jeszcze karty. Ten gracz przegrywa.

Przytrzymaj stos, aby rozłożyć na stole wszystkie karty od wierzchu do karty otwarcia. Podgląd wstrzymuje ruch komputerów do zwolnienia przycisku, palca albo klawisza Spacja/Enter. Przy graczach zostaje widoczne ich ostatnie zagranie albo dobrane karty. W opcjach można wybrać poziom trudności (łatwy, średni lub trudny) i tempo szybkie, normalne albo wolne, i włączyć historię bieżącej partii. Imię można zmienić ołówkiem przy graczu na stole. Ustawienia imion zapisują się między partiami. Na stole każda kolejna karta stosu jest przesunięta o 1 px. Historia rejestruje ruchy od wersji 0.1.2.

## Wspólne elementy Games Chest

Palety, rewersy, ilustracje motywów, ikona ustawień, okno innych gier, stopka, postępy, kopie i efekt zwycięstwa pochodzą z Kierek. Pochodzenie ilustracji i pozostałych wspólnych materiałów opisują licencje Ośmiu Asów. Silnik, sterowanie oraz znak Pana są lokalne. Katalog `dist/` zawiera komplet zasobów potrzebnych do podglądu.

Dialog ustawień korzysta ze [wspólnego szablonu Games Chest](../projekt/szablon-gry/README.md).

Katalog motywów i ilustracje zaczerpnięto z Ośmiu Asów. Motywy z ilustracjami są nagrodami. Ogród odblokowuje pierwsza ukończona partia, Tropiki pierwsza wygrana, Pomarańczowy gaj trzy ukończenia, Plażę pięć ukończeń, Miedź i patynę pięć wygranych, a Nocne niebo dziesięć wygranych. Próg ukończeń uwzględnia także partie zamknięte po osiągnięciu limitu ruchów, a próg wygranych liczy tylko pierwsze miejsca. Reset widocznych statystyk zachowuje dorobek nagród.

Pierwsze miejsce daje wygraną i puchar. Miejsca pomiędzy pierwszym a ostatnim liczą się jako „Pozostałe miejsca”. Ostatnie miejsce oznacza przegraną.

Po pozbyciu się kart domyślnie komputery dogrywają w tle. W ustawieniach można włączyć oglądanie dalszych ruchów i wybrać limit 300, 600 lub brak limitu. Po osiągnięciu limitu przyznane miejsca zostają. Gdy karty mają już tylko komputery, jest 20% szans na remis między nimi. W pozostałych przypadkach losowanie wskazuje Pana z równą szansą dla każdego bota z kartami. Jeśli człowiek nadal ma karty, pozostali gracze kończą bez rozstrzygnięcia.

Dotknięcie karty zagrywa jedną kartę. Skrót ×4 nad ręką zagrywa cały komplet. Krótkie dotknięcie stosu pozwala dobrać trzy karty albo wszystkie nad kartą otwarcia, a przytrzymanie stosu pokazuje jego zawartość. W ocenie końcówki poziom Trudny uwzględnia dostępne czwórki po obu stronach.

Gdy na stosie leży tylko karta otwarcia, można dołożyć jednym ruchem pozostałe trzy dziewiątki po 9♥ albo trzy siódemki po 7♥.

## Wspólna galeria motywów

Gotowa gra w `dist/` zawiera galerię, palety i ilustracje z pakietu `@games-chest/ui`. Komplet tych plików generuje `npm run sync:ui` do świeżego katalogu `dist/vendor/games-chest-ui`. Przypięty commit pakietu zapisują `package.json`, `package-lock.json` i manifest publikacji. Pobrany pakiet można sprawdzić poleceniem `npm run check:ui`. `npm run test:gallery` uruchamia test przeglądarkowy po zainstalowaniu przeglądarki poleceniem `npx playwright install chromium`.
