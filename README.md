# Pan

Pan dla 2–4 graczy. W podglądzie jedna osoba gra z komputerami. Uruchom `python3 -m http.server 8877 --directory dist`, a testy silnika przez `node --test`.

W „Nowej grze” suwaki określają liczbę graczy (2–4 razem z Tobą) i poziom przeciwników. Talię i limit ruchów wybierasz przyciskami radiowymi. Strzałka otwiera wybór, a główny przycisk powtarza zapisaną konfigurację. Poziom i limit ruchów obowiązują przez całą partię, także po imporcie kopii.

- Domyślnie 24 karty od dziewiątki do asa. Opcjonalnie 32 karty od siódemki do asa. Przy trzech graczach w dłuższym wariancie odkładamy 7♣ i 7♦, aby rozdać po 10 kart.
- Rozpoczyna posiadacz najniższego kiera z używanej talii, czyli 9♥ lub 7♥. Wykłada tę kartę na spód stosu.
- W kolejce można dołożyć jedną kartę równą lub wyższą albo cztery karty tej samej wartości, równej lub wyższej. Kolor nie wpływa na dokładanie.
- Zamiast zagrywać można wziąć trzy wierzchnie karty albo wszystkie karty nad kartą otwarcia. Gdy dostępne są mniej niż trzy karty, bierze się wszystkie dostępne. Przy braku legalnego zagrania dobranie jest obowiązkowe.
- Gracze bez kart wypadają z kolejki. Partia kończy się, gdy tylko jeden gracz ma jeszcze karty. Ten gracz przegrywa.

Przytrzymaj stos palcem, myszą, spacją lub klawiszem Enter. Karty rozłożą się w harmonijkę w kolejności zagrania, od lewej do prawej. Dłuższe stosy zajmują kilka rzędów. Złota ramka wskazuje kartę z wierzchu. Podgląd wstrzymuje ruchy komputera. Przy graczu widać do trzech kart z ostatniego zagrania lub dobrania. Stuknij „4×”, aby zobaczyć cały zagrany komplet, lub licznik ze znakiem plus, aby zobaczyć wszystkie dobrane karty.

W Ustawieniach można wybrać dwa rzędy zamiast wachlarza. Gdy w ręce jest więcej niż 16 kart, gra tymczasowo pokazuje dwa rzędy. Po zmniejszeniu ręki wraca do zapisanego układu. Opcja „Historia ruchów” włącza wysuwany panel pod ręką.

## Wspólne elementy Games Chest

Kwadratowy stół, miejsca graczy, karty, stos i historia korzystają z Games Chest UI. Reguły, kolejność ruchów i zapis partii należą do Pana. Testy układu i dobierania uruchamiają polecenia `npm run test:table -- chromium` oraz `npm run test:table -- webkit`.

Wspólny moduł `card-motion` pokazuje rozdanie, zagranie pojedynczych kart i kompletów, dobieranie oraz cofanie i przywracanie ruchów. Gra zapisuje ruch od razu. Obrót ekranu przerywa przelot i pokazuje aktualny układ kart. Wznowienie partii pomija rozdanie. Systemowe ograniczenie ruchu wyłącza animacje.

Testy `npm run test:motion -- chromium` i `npm run test:motion -- webkit` obejmują A+, arabski RTL, pełny ekran, obrót i dobieranie wymuszające przejście z wachlarza do dwóch rzędów.

Dialog ustawień korzysta ze [wspólnego szablonu Games Chest](../projekt/szablon-gry/README.md).

Katalog motywów i ilustracje zaczerpnięto z Ośmiu Asów. Motywy z ilustracjami są nagrodami. Ogród odblokowuje pierwsza ukończona partia, Tropiki pierwsza wygrana, Pomarańczowy gaj trzy ukończenia, Plażę pięć ukończeń, Miedź i patynę pięć wygranych, a Nocne niebo dziesięć wygranych. Próg ukończeń uwzględnia także partie zamknięte po osiągnięciu limitu ruchów, a próg wygranych liczy tylko pierwsze miejsca. Reset widocznych statystyk zachowuje dorobek nagród.

Pierwsze miejsce daje wygraną i puchar. Miejsca pomiędzy pierwszym a ostatnim liczą się jako „Pozostałe miejsca”. Ostatnie miejsce oznacza przegraną.

Po pozbyciu się kart komputery domyślnie dogrywają w tle. Gra animuje do trzech pierwszych ruchów dogrywki przed pokazaniem wyniku. Limit ruchów (300, 600 lub bez limitu) wybierasz w „Nowej grze”. W Ustawieniach nadal możesz wybrać, czy oglądać dogrywkę. Po osiągnięciu limitu przyznane miejsca zostają. Gdy karty mają już tylko komputery, jest 20% szans na remis między nimi. W pozostałych przypadkach losowanie wskazuje Pana z równą szansą dla każdego bota z kartami. Jeśli człowiek nadal ma karty, pozostali gracze kończą bez rozstrzygnięcia.

Stuknięcie karty z grywalnego kompletu oznacza dwie karty w ręce. Wybierz „1”, aby zagrać wskazaną kartę, lub „4”, aby zagrać cały komplet. Przy komplecie otwarcia pojawia się „3”. Pozostałe grywalne karty zagrywasz jednym stuknięciem. Stuknięcie stosu odsłania wybór dobierania. Wybierz kartę z ramką, aby wziąć ją i wszystkie karty nad nią. Gdy do wzięcia są najwyżej trzy karty, stuknięcie od razu je dobiera. Klawiaturą przechodzisz między kartami strzałkami, zatwierdzasz klawiszem Enter i anulujesz klawiszem Escape. Puste sukno nie reaguje na dotknięcie ani przytrzymanie. W ocenie końcówki poziom Trudny uwzględnia dostępne czwórki po obu stronach.

Gdy na stosie leży tylko karta otwarcia, można dołożyć jednym ruchem pozostałe trzy dziewiątki po 9♥ albo trzy siódemki po 7♥.

## Wspólna galeria motywów

Gotowa gra w `dist/` zawiera galerię, palety i ilustracje z pakietu `@games-chest/ui`. Komplet tych plików generuje `npm run sync:ui` do świeżego katalogu `dist/vendor/games-chest-ui`. Przypięty commit pakietu zapisują `package.json`, `package-lock.json` i manifest publikacji. Pobrany pakiet można sprawdzić poleceniem `npm run check:ui`. `npm run test:gallery` uruchamia test przeglądarkowy po zainstalowaniu przeglądarki poleceniem `npx playwright install chromium`.

## Karty i sterowanie

W Ustawieniach wybierz „Wachlarz” lub „Dwa rzędy”. Suwak „Tempo gry” reguluje przerwy między ruchami komputerów. Przy ponad 16 kartach gra automatycznie pokazuje dwa rzędy i zachowuje wybrany układ na później.

W niskim poziomym pełnym ekranie opcja „Sterowanie w poziomie” przenosi rękę i górną belkę na wybraną stronę. Stół zajmuje drugą stronę. Po zmianie języka gra zachowuje wybraną stronę na tym urządzeniu.

## Gracze przy stole

W Ustawieniach opcja „Pokazuj awatary przy stole” przełącza między portretami 24 px i samymi podpisami. Aby zmienić imię lub awatar, wybierz gracza w Ustawieniach. Domyślnie widzisz portrety. Możesz wybrać jeden z dziewięciu portretów lub sześciu rysunków, wczytać zdjęcie albo przywrócić inicjał. Ukrycie portretów zachowuje zdjęcia i dostęp do edycji.

## Chest Coins

W oknie „Moje postępy” znajdziesz saldo Chest Coins (GC), zasady i pięć ostatnich operacji. Za ukończenie partii otrzymasz 75 GC, a za wygraną dodatkowe 75 GC.

Ramka „Szmaragd” kosztuje 500 GC, a „Północ” 1500 GC. Nocne niebo można odblokować za 1000 GC lub zdobyć za osiągnięcie w grze. Saldo jest lokalne i oddzielne dla każdej gry. Monety działają offline. Odtworzenie kopii postępów nie przyznaje monet. Wyczyszczenie danych witryny może usunąć saldo.
