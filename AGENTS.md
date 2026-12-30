# Pan

## Ikony gier · standard 3

- Rysuj na kwadracie SVG 96 × 96 z pełnym, nieprzezroczystym tłem do krawędzi. Znak ma być czytelny w 32 px także w skali szarości. Nie zmieniaj go z motywem gry. Zachowuj charakterystyczny element rozgrywki, kontrast i delikatną głębię.
- W pasjansach pokaż po lewej granatowo-złoty wzorzysty rewers spod odkrytej karty. Na awersie umieść rangę, kolor i motyw konkretnego pasjansa. W grach karcianych z przeciwnikiem pokazuj wyłącznie awersy w wachlarzu z czytelnymi indeksami. W grach planszowych i logicznych pokaż fragment planszy lub piony, w kościanych rozpoznawalny układ kości.
- Używaj tego samego PNG 192 × 192 w nagłówku (zwykle 40 px), katalogu (64 px) i „Innych grach” (32–64 px). Promień 19% nadaj w CSS, bez dodatkowego marginesu. Synchronizuj wersjonowane ikony i `games.json` z modułem `catalog` w Games Chest UI oraz sprawdzaj kopię offline. Podgląd Texas Hold’em pozostaje poza katalogiem.
- Przygotuj favicon SVG i PNG 16/32 px, dla iOS pełny PNG 180 × 180 jako `apple-touch-icon`. We wszystkich manifestach językowych i instalacyjnych podaj PNG 192 i 512 px z `purpose: any` oraz oddzielny PNG 512 px z `purpose: maskable`. W tym ostatnim zachowaj kluczowe szczegóły w środkowym kole o średnicy 80% boku. Nie zaokrąglaj plików instalacyjnych. Przy zmianie rysunku zmień adresy ikon, zachowaj adresy i tożsamość manifestów. Sprawdź maski i odczyt po aktualizacji bez sieci.

## Zasady projektu

- Od Games Chest UI 1.37.0 w Ustawieniach `editor.renderSettings(host, players)` z modułu `players` pokazuje pojedynczy profil w wierszu z portretem 40 px albo siatkę graczy z portretami 32 px. Przekaż identyfikatory edytowalnych graczy. Zachowaj wspólne style, sprawdź długie imiona, A+, RTL, obrót oraz powrót fokusu po zapisie i anulowaniu.

- Od Games Chest UI 1.35.0 moduł `dialog-window` automatycznie pokazuje przycisk ↓ do przewijania, gdy poniżej pozostała treść. Przycisk mieści się w wolnym miejscu stopki lub przy tytule. Używaj wspólnego obszaru treści, a niezależnie przewijaną listę oznaczaj `data-gc-dialog-scroll`. Zachowaj widoczność akcji. Sprawdź znikanie strzałki na końcu, powrót po przewinięciu w górę, obrót, A+ i RTL.

- Od Games Chest UI 1.34.0 `bindGamePageFullscreen` włącza Screen Wake Lock w widoku gry na pełnym ekranie. `mountSettingsDialog` dodaje lokalną opcję „Nie wygaszaj ekranu podczas gry” na obsługiwanych urządzeniach. Pauzę i koniec pomiaru zgłasza `game-clock`. Sprawdź zmianę opcji, pauzę, wznowienie, powrót z tła i wyjście z pełnego ekranu. Nie ponawiaj automatycznie żądania odrzuconego przez system.

- [Games Chest UI 1.x](https://github.com/walczynskir/games-chest-ui/blob/v1.0.0/COMPATIBILITY.md) zachowuje udokumentowane interfejsy i sposób użycia komponentów. Wersję gry ustalaj niezależnie. Przypnij pełny SHA wydania UI w `package.json` i `package-lock.json`. Przy aktualizacji zachowaj profil, odtwórz zasoby z pakietu i uruchom `npm run check:ui` oraz testy gry i galerii. Sprawdź odczyt starszego zapisu i kopii, A+, RTL, obrót oraz tryb offline w PWA. Wspólne poprawki wprowadzaj w bibliotece. Wygenerowanych plików `vendor` nie edytuj ręcznie.

Obowiązują [wspólne zasady Games Chest](../projekt/AGENTS.md). Reguły gry opisuje [README.md](README.md).

- W „Innych grach” pobieraj listę tytułów i ikony z `https://games-chest.com/games.json`. Pokazuj od razu ostatnią kompletną kopię lub zasoby dołączone do aplikacji. Dodanie tytułu publikuj w katalogu Games Chest. W poziomie daj menu więcej kolumn, aby siedem ikon mieściło się w dwóch rzędach.

- W publicznej wersji gry używaj projektu Umami Games Chest i tagu `pan`. Uruchamiaj pomiar wyłącznie na publicznych adresach gry. Wyniki i zapisy partii pozostają na urządzeniu.

- Przy pierwszym uruchomieniu w sesji pokaż krótkie wprowadzenie z polem „Nie wyświetlaj więcej”. Zapisuj wybór lokalnie i pozwól ponownie otworzyć wprowadzenie w Ustawieniach. Korzystaj ze wspólnego modułu i stylów `shared-welcome` z szablonu Games Chest.

- W Kierkach, Tysiącu, Panie i 3–5–8 stosuj wspólny arkusz `progress-bar.css` z szablonu gier. W zwykłym widoku oddziel nagłówek, panel „Moje postępy”, pasek przycisków i główny panel gry odstępami 12 px. Panel „Moje postępy” ma promień narożników 10 px.

- Gra przekazuje miniatury, katalog i warunki odblokowania. Komponent obsługuje podział na motywy zwykłe i nagrody, postęp, wybór i fokus.

- Belkę gry i przycisk „Nowa gra” generuj z modułu `game-toolbar` pakietu `@games-chest/ui`. Gra podłącza akcje, zachowuje reguły rozpoczęcia partii i sprawdza powrót fokusu także po użyciu „Więcej opcji”.

## Wybór motywu i galeria

- Wspólny motyw strony włącz przez `data-gc-page-theme` na kontenerze `game-page`. Na `html` ustaw `data-gc-palette` z identyfikatorem palety oraz `data-scenic-reward` wyłącznie dla aktywnej ilustracji. Biblioteka ustala tło, kadrowanie i zachowanie w pełnym ekranie oraz w wysokim kontraście. Gra styluje stół i planszę.

- Palety motywów edytuj w `assets/base/shared-palettes.css` pakietu Games Chest UI. Rozgrywka i miniatury ustawiają `data-gc-palette` według katalogu. Style gry mapują wspólne zmienne na własne elementy planszy i stołu.

- W motywie Klasyczny kontrolki nagłówka, przyciski belki i pasek „Moje postępy” mają prostokątne narożniki (0 px). W Szałwii promień wspólnych kontrolek wynosi 8 px.

- Galeria motywów ma własne prostokątne kafelki, neutralną paletę i wariant wysokiego kontrastu. Kolory poszczególnych motywów pokazują miniatury plansz i stołów.
- Miniatura używa klasy `gc-theme-preview-scene` i identyfikatora `data-gc-palette`. Kadrowanie i pas koloru pochodzą z biblioteki UI. Gra dostarcza przykładowy układ kart lub planszy.

- Galeria motywów korzysta z `dialog-window` dla nagłówka, przewijania, powrotu fokusu i wspólnego × 44 × 44 px. Zachowuje neutralną paletę oraz osobny wariant wysokiego kontrastu.

- W nagłówku gry używaj przycisku `GamesChestThemeGallery.mountTrigger` z nazwą i próbką palety. Otwieraj galerię bezpośrednio i dopasuj wielkość tekstu do pola języka także z A+.

- Galerię, wspólne palety i ilustracje generuj z przypiętego pakietu `@games-chest/ui` przez `npm run sync:ui`. Przed publikacją lub przekazaniem podglądu uruchom `npm run check:ui` i test galerii.

- Galeria motywów we wszystkich grach zawiera sekcję standardową. **Standardowe** to dziesięć motywów bez ilustracji dostępnych od razu: Klasyczny, Porcelana, Atrament i papier, Ukraina, Szałwia, Zorza, Forma, Energia, Mandarynka i Granat. Klasyczny jest pierwszy i domyślny. Pracownia pozostaje dostępna w osobnej sekcji, jeśli wcześniej była zapisana jako aktywny motyw. Jeśli gra używa ilustrowanych nagród, sekcja **Za osiągnięcia** zawiera sześć ilustrowanych motywów zawsze w tej kolejności: Ogród, Tropiki, Plaża, Pomarańczowy gaj, Miedź i patyna, Nocne niebo. Gra określa warunek każdej nagrody i chroni zapisane odblokowania. Sudoku wyłącza ilustrowane nagrody opcją `illustratedRewards: false` i zachowuje zapis ich odblokowań. Wysoki kontrast pozostaje osobną opcją dostępności.

- Przycisk „Kontrast” w nagłówku korzysta z `contrast-control.css` z biblioteki `@games-chest/ui` i atrybutu `data-gc-contrast`. Promień narożników określa aktywna paleta, z osobną wartością dla włączonego wysokiego kontrastu.

- Pasek „Moje postępy” korzysta z tego samego promienia narożników co kontrolki nagłówka, przez `--palette-progress-radius` oparty na `--palette-control-radius`.

- Kolory nagłówka, jego selektorów i paska „Moje postępy” określa aktywna paleta `@games-chest/ui`. Klasyczny używa wspólnego jasnozielonego tła tych elementów.

- Wspólny moduł `new-game-dialog` z `@games-chest/ui` odpowiada za układ okna „Nowa gra”, zamykanie i powrót fokusu. Opcje oraz skutki rozpoczęcia nowej partii należą do gry. Reguły układu aktualizuj w bibliotece. Nagłówek zajmuje całą szerokość okna. Jego tło i tekst używają pary kolorów głównego przycisku z aktywnego motywu. Przycisk × ma tę samą geometrię, ikonę i kolory aktywnego motywu co „Ustawienia”. Widoczne akcje w stopce mają jednakową szerokość wyznaczaną przez najdłuższą etykietę. „Anuluj” zajmuje pierwszą pozycję. Wszystkie akcje mieszczą się w jednym wierszu albo przechodzą do jednej kolumny. Zachowują kolejność. Wiersz jest wyrównany do końca w LTR i RTL, a kolumna jest wyśrodkowana.

- Nagłówek korzysta z modułu `game-header` biblioteki `@games-chest/ui`. Zachowuj istniejące elementy marki, identyfikatory kontrolek i zapis preferencji gry. Układ i listę języków z flagami rozwijaj w bibliotece.

- Skrypt i style komunikatu o aktualizacji oraz skrypt instalacji generuj z modułu `pwa` przypiętej biblioteki `@games-chest/ui`. Gra wskazuje plik wersji względem strony i zachowuje własną obsługę service workera.

- Wprowadzenie korzysta z modułu `welcome` przypiętej biblioteki UI. Zachowuj treść gry, zapis wyboru „Nie wyświetlaj więcej” i przywracanie fokusu po zamknięciu.

- Ustawienia montuj przez `mountSettingsDialog(dialog, { opener, sharedWindow: true })` z pakietu `@games-chest/ui`. Wspólna baza `dialog-window` ustala pasek tytułowy w kolorach głównego przycisku motywu, ×, przewijanie i powrót fokusu.
- Przyciski akcji w tym samym wierszu stopki okna mają domyślnie równą szerokość i wysokość. Dopasuj je do najdłuższej etykiety, uwzględniając A+ i RTL. Inny rozmiar stosuj, gdy uzasadnia go funkcja kontrolki. Wspólne reguły rozwijaj w bibliotece UI.

- Etykiety aktywnych pól w Ustawieniach, ich wartości i tekst terminu zastosowania opcji korzystają z głównego koloru tekstu aktywnego motywu. Termin wyróżnia mniejsza czcionka. Arkusz `shared-settings.css` pochodzi z modułu `settings` w `@games-chest/ui`.


- Typografię, obramowania i kolory wspólnych kontrolek nagłówka, paska postępów, belki i okien określa `@games-chest/ui`. Arkusze gry mapują paletę na własną planszę, stół i kontrolki rozgrywki.

- HTML, style i tłumaczenia stopki generuj z modułu `footer` w `@games-chest/ui`. Gra podaje wersję i adres licencji oraz obsługuje błąd zapisu. Sprawdzaj zgodność pakietu, A+ i RTL.

- Efekt zwycięstwa pobieraj z modułu `victory` pakietu `@games-chest/ui`. Gra przekazuje tłumaczenie i element planszy lub stołu do `GameVictory`. Pliki modułu dołącz do pamięci offline.

- Kopie konfiguracji i postępów korzystają z modułu `backup` pakietu `@games-chest/ui`. Gra dostarcza adapter danych i zachowuje zgodność ze starszymi kopiami, bieżącą partię oraz historię ruchów.

- Wprowadzenie montuj przez `GamesChestWelcome.mount`. Moduł `welcome` korzysta z `dialog-window` dla nagłówka, przewijania, stopki i × 44 × 44 px. Zachowuj treść, klucz zapisu „Nie wyświetlaj więcej”, otwieranie z Ustawień i powrót fokusu.

- W module `progress-overview` pokazuj główny licznik z nazwą odpowiadającą jego znaczeniu, a dla gier z nagrodami 🎁 z liczbą odblokowanych i dostępnych nagród. Próg następnej nagrody jest widoczny w oknie „Moje postępy”. Gra przekazuje zapisane dane i własną treść.

- W oknie „Jak grać?” używaj modułu `help-dialog` z `@games-chest/ui`. Gra zachowuje własną treść i przykłady, a biblioteka ustala nagłówek, ×, przewijanie i opcjonalną stopkę. Sprawdzaj A+, RTL i powrót fokusu do belki.
- Okno „Jak grać?” zamykaj przez wspólny × lub Escape. Przywracaj fokus do belki także po otwarciu z „…”. Stopkę okna stosuj przy akcjach lub decyzjach. Przyciski interaktywnego pokazu umieszczaj przy pokazie.

- Okno „Nowa gra” montuj przez `GamesChestNewGameDialog.mount(dialog, { sharedWindow: true })`. Sprawdź warianty, ostrzeżenie i powrót fokusu w pionie oraz w niskim poziomie z A+ i RTL.

- W zwykłym widoku `game-page` ustala 12 px od widocznego paska „Moje postępy” do belki i 12 px od belki do panelu gry. Kontrola `npm run check:ui` sprawdza oba odstępy. Zachowuj układ pełnego ekranu podczas zmian zwykłego widoku.

- Okno „Moje postępy” z modułu `progress-overview` korzysta z bazy `dialog-window`. Nagłówek używa kolorów głównego przycisku motywu. Gra przekazuje dane i treść. Sprawdzaj ×, Escape, przewijanie i powrót fokusu z A+ i RTL.

- „Inne gry” korzystają z modułu `catalog` w `@games-chest/ui`. Gra przekazuje identyfikator przez `data-game` na skrypcie katalogu i udostępnia pusty `#game-picker`. Pakiet dostarcza okno, obsługę fokusu oraz katalog zapasowy z ikonami do pamięci offline.

## Kwadratowy stół i karty

Obsługę gestów stosu podłączaj do przycisku `#pile`. Wspólny `card-pile` od 1.2.2 ogranicza trafienia do widocznych kart. Testuj puste sukno wewnątrz i na zewnątrz pola zarezerwowanego na podgląd.

Od UI 0.86.0 Pan używa `card-table` z kwadratowym suknem, `playing-card`, `card-hand`, `card-pile` i `history-panel`. Miejsca graczy w LTR i RTL to S/N, S/W/E lub S/W/N/E. Przekazuj stos od spodu do wierzchu przez `renderCardPile`. Pan obsługuje podgląd po przytrzymaniu i wybór liczby kart po dotknięciu. Przy więcej niż 16 kartach w ręce pokazuj dwa rzędy bez zmiany zapisanej preferencji. Sprawdź `npm run test:table -- chromium` i `npm run test:table -- webkit` w repozytorium Pana.

- Od Games Chest UI 0.95.0 wybór poziomu przeciwnika w „Nowej grze” realizuj przez moduł `level-slider`. Przekazuj identyfikatory i przetłumaczone nazwy w kolejności od najłatwiejszego poziomu. Zatwierdzaj wybór przy udanym starcie. Zachowuj trudność rozpoczętej partii lub całej serii po wznowieniu i imporcie. Sprawdzaj klawiaturę, dotyk, powrót do poprzedniego wyboru po anulowaniu, A+ i RTL po obrocie.
- Od Games Chest UI 0.96.0 do wyboru obsady i poziomu komputera w „Nowej grze” używaj modułu `player-setup`. Wczytaj `level-slider` przed `player-setup`. Pierwszy suwak pokazuje liczbę wszystkich graczy razem z osobą przy urządzeniu. Gra podaje zakres i listę poziomów. Przy zapisie liczby przeciwników dodaj 1 na wejściu i odejmij 1 przy zatwierdzeniu. Anulowanie zachowuje ostatni wybór.

- W manifestach PWA zachowaj `display: fullscreen`. Obsługę ⛶ prowadź przez `bindGamePageFullscreen` z `game-page`. Start z ikony pokazuje pełną stronę. W PWA zmieniaj tylko widok gry. Sprawdź `npm run check:ui` z A+ i RTL po obrocie.

- Od Games Chest UI 0.106.0 w grach z ręką i stołem używaj `mountCardSettings` z modułu `settings` przed `mountSettingsDialog`. Załaduj `level-slider`. Zachowaj identyfikatory układu `fan` i `rows` oraz tempa `slow`, `normal` i `fast`. Podłącz `bindGamePageOrientation(document.body)` i dodaj `data-gc-settings-side` w Ustawieniach. Przy `data-gc-split-toolbar` w niskim pełnym ekranie ręka i górna belka zmieniają stronę razem. Sprawdź obie strony po obrocie z A+ i RTL, odtworzenie zapisu oraz dostęp do kart.

- Od UI 0.108.0 w Kierkach, 3–5–8, Tysiącu i Panu edycja graczy jest dostępna wyłącznie w Ustawieniach. Przed `mountSettingsDialog` użyj `mountSeatSettings` z kontenerem `[data-gc-settings-seats]` i funkcją `onVisible`. Przekaż `saveName(player, name)` do `createAvatarEditor`. Pomiń `editing` i `onLocked`. Wywołuj `seatSettings.render({ language, showAvatars }, playerIds)`. Na stole używaj `editor.thumbnail(player)`. Ukrycie portretów 24 px zachowuje zdjęcia i dostęp do edycji. Zapisuj widoczność portretów w profilu i kopii. Przy imporcie starszej kopii pomijaj dawną blokadę po sprawdzeniu jej typu i zachowuj bieżącą widoczność, gdy w kopii brakuje tej opcji. Sprawdź zapis, anulowanie, powrót fokusu i edycję po imporcie z dawną blokadą.

- Od Games Chest UI 0.110.1 w service workerze gry PWA ładuj `vendor/games-chest-ui/pwa-manifest.js` przez `importScripts`. Wywołaj obsługę z `self.createGameManifestHandler(cacheName, files)` przed odczytem pozostałych zasobów. Zachowuj adresy manifestów między wydaniami. Umieść wszystkie wersje językowe i skrypt w pamięci offline. Przed publikacją uruchom `npm run check:ui`, który przez `verifyGamePage` sprawdza aktualizację manifestów z sieci i ostatnią poprawną kopię po utracie połączenia, błędzie HTTP oraz błędnej odpowiedzi.

- W całym interfejsie gry, także w „Nowej grze” i „Ustawieniach”, nie używaj standardowych list rozwijanych przeglądarki (combobox, `<select>`). Korzystaj ze wspólnych kontrolek Games Chest UI dopasowanych do motywu. Dla kilku wariantów użyj przycisków radiowych lub kafelków z opcjami radiowymi, dla uporządkowanych wartości suwaka z widoczną wartością, a dla opcji tak/nie pola wyboru lub przełącznika. Przy długiej liście użyj wspólnego menu lub okna wyboru. Natywny `<select>` może pozostać wewnątrz komponentu, który wyświetla własne menu, jak wybór języka w nagłówku. Sprawdź obsługę klawiaturą i dotykiem, A+ oraz RTL.
- Reguły partii wybieraj przez strzałkę „Nowa gra”. Zapisuj je z partią i zachowuj przy wznowieniu, cofnięciu i imporcie kopii. Szybki start powtarza zapamiętane opcje. Zmieniaj je dopiero po udanym starcie lub imporcie. Widok, tempo i dostępność pozostają w Ustawieniach. Zapisuj limit ruchów w `activeMoveLimit` z partią. Dla wcześniejszych zapisów użyj dotychczasowego limitu z profilu. Opcja „Po pozbyciu się kart” pozostaje w Ustawieniach.
- W „Nowej grze” i „Ustawieniach” objaśnienia opcji umieszczaj pod ⓘ z modułu `settings`. Jedna grupa wyboru ma jedno ⓘ obok wspólnej etykiety. Przy niezależnych opcjach umieść je przy każdej objaśnianej opcji. Użyj `data-gc-info-for="id-opisu"` na wierszu z etykietą oraz `.setting-description#id-opisu[hidden]` w tym samym oknie. W „Nowej grze” po utworzeniu treści wywołaj `bindSettingsInfo(dialog)`, w „Ustawieniach” robi to `mountSettingsDialog`. Dla suwaków użyj `help` i `helpLabel`. Kafelki zawierają nazwy, wartości i postępy. Ostrzeżenia, terminy działania, błędy i bieżące instrukcje pozostają widoczne. Sprawdź `npm run check:ui`, dotyk, klawiaturę, ponowne otwarcie, A+ i RTL. Przykład w `@games-chest/ui/examples/starter/web` od 1.2.0.

- Od Pana 1.19.0 rozdaj karty przez `card-motion.transition`, a ruchy między rękami i stosem przez `card-motion.play`. Zapisz stan przed przelotem. Przy cofnięciu uwzględnij odpowiedzi komputerów. Gdy układ ukrywa wachlarz przeciwnika, kieruj rewersy do licznika. Sprawdzaj `npm run test:motion -- chromium` i `npm run test:motion -- webkit`.

Od Games Chest UI 1.11.1 opisy pod ⓘ w Ustawieniach i Nowej grze otwierają się i zwijają po kliknięciu, dotknięciu, Enter lub spacji. Najechanie i sam fokus zachowują stan. Używaj `bindSettingsInfo` oraz `help` i `helpLabel` suwaka. Wysokość okna i przewijanie obsługuje wspólna biblioteka. Sprawdź `npm run check:ui`.

- Od UI 1.15.0 uruchom `game-ui.mjs sync` po przygotowaniu plików strony i przed obliczeniem rewizji PWA. Polecenie ustawia `v` w adresach CSS, JS i MJS biblioteki według manifestu UI. Przy własnym budowaniu przez `games-chest-ui.mjs` wywołaj `versionUIAssets` z `@games-chest/ui/bin/asset-versions.mjs`. Zachowaj stabilne adresy manifestów PWA i klucze pamięci offline bez zapytania. Uruchom `npm run check:ui` i sprawdź ponowne otwarcie gry offline po aktualizacji.
- Od Games Chest UI 1.14.0 zachowaj typografię z `game-page`. Dłuższe podpowiedzi oznacz `data-gc-page-copy`. Do belki dołącz `shell`. Style lokalnych akcji ogranicz do ich kontenera. Z włączonym `gamesChestUI.pageLayout` uruchom `npm run check:ui` dla kontroli tekstu, ikon belki i edytowalnych awatarów.

- Od Games Chest UI 1.18.0 zachowaj `data-gc-settings-toolbar="pan"`, `data-gc-toolbar-default="auto"` i stały kontener `data-gc-toolbar-anchor`. Wspólna biblioteka obsługuje ☰, ⓘ, zapis trybu i powrót fokusu. Sprawdź `npm run check:ui`, dostęp do planszy po obrocie z A+ i RTL, zmianę trybu oraz ponowne otwarcie offline.

- Od Games Chest UI 1.18.3 przypięta belka w pionowym pełnym ekranie ma przezroczyste tło. Jej przyciski używają wypełnienia, obramowania i narożników aktywnej palety. Pola motywu i języka używają powierzchni z biblioteki. Sprawdzaj `npm run check:ui` po zmianie motywu i obrocie z A+ oraz RTL.

- Od Games Chest UI 1.31.0 moduł `pwa` pobiera aktualizacje w tle. Zachowaj `game-update.js`, `game-update.css`, `dialog-window`, stały adres `sw.js`, import `pwa-manifest.js`, osobną pamięć każdego wydania i instalację całego zestawu plików. Zwykle gotowa wersja zaczyna działać po zamknięciu ostatniej karty gry. Pięć szybkich dotknięć numeru w stopce (`#footer-version` lub `#app-version`) otwiera ukrytą diagnostykę. Tylko jawna akcja „Aktualizuj i uruchom ponownie” pozwala wcześniej zastosować gotową wersję, gdy pozostałe okna gry są zamknięte. Nie dodawaj stałego przycisku, automatycznego przeładowania ani aktywacji w `install`. Zachowaj `game-update-version`, obsługę `game-update-activate` dla starszych klientów oraz `clients.claim()`. Sprawdź `npm run check:ui`, przerwane pobieranie, powrót z tła, dwie karty, ręczny restart i zapis offline.

- Od Games Chest UI 1.22.0 zachowaj test aktualizacji PWA w `npm run check:ui`. W `gamesChestUI.pageLayout.pwaUpdate` lub w opcjach `verifyGamePage` podaj `saveKey` zapisu JSON, opcjonalne pole `field`, ruchy `moves` i czas na odpowiedź komputera `settleMs`. Sprawdź też aktualizację z prawdziwej poprzedniej wersji i starszą kopię.

- W edytorze gracza zachowaj `defaultPortraits: true` z Games Chest UI 1.26.0, język gry i dotychczasowy klucz awatarów. Sprawdź obie kolekcje, wczytanie starszego zdjęcia, ilustracji i inicjału oraz dostęp do `avatars/portraits.jpg` offline.

- Od Games Chest UI 1.27.1 filtry „Inne gry” dostarcza moduł `catalog`. Zachowaj `data-game`, pełny katalog z ikonami offline i stały rozmiar okna przy zmianie kategorii. Sprawdź A+, RTL i obrót także bez sieci.
