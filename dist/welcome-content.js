document.addEventListener('DOMContentLoaded', () => {
  const introduction = {
    pl: "Wybierz liczbę graczy z menu obok „+”. Dotknij karty pod stołem, aby zagrać kartę o tej samej lub wyższej wartości, albo dotknij stosu, by dobrać. Pozbądź się kart, zanim przy stole zostaniesz z nimi jako ostatni.",
    en: "Choose the player count from the menu next to “+”. Tap a card below the table to match or beat the top card, or tap the pile to pick up cards. Empty your hand before you are the last player holding cards.",
    de: "Wähle die Spielerzahl im Menü neben „+“. Tippe unter dem Tisch auf eine gleich hohe oder höhere Karte oder auf den Stapel, um Karten aufzunehmen. Lege alle Karten ab, bevor du als Letzter welche hast.",
    es: "Elige cuántos jugadores participan en el menú junto a «+». Toca una carta debajo de la mesa para igualar o superar la superior, o toca la pila para recoger cartas. Deshazte de tus cartas antes de ser el último con cartas.",
    fr: "Choisissez le nombre de joueurs dans le menu à côté de « + ». Touchez une carte sous la table pour égaler ou dépasser la carte du dessus, ou touchez la pile pour ramasser. Débarrassez-vous de vos cartes avant d’être le dernier à en avoir.",
    it: "Scegli il numero di giocatori dal menu accanto a «+». Tocca una carta sotto il tavolo per pareggiare o superare quella in cima, oppure tocca la pila per prendere carte. Finisci le carte prima di essere l’ultimo ad averne.",
    uk: "Виберіть кількість гравців у меню біля «+». Торкніться карти під столом, щоб покласти карту такого самого або вищого рангу, або торкніться стопки, щоб добрати. Позбудьтеся своїх карт до того, як лишитеся з ними останніми.",
    ar: "اختر عدد اللاعبين من القائمة بجوار «+». اضغط على بطاقة أسفل الطاولة لتلعب بطاقة مساوية للبطاقة العليا أو أعلى منها، أو اضغط على الكومة لتأخذ بطاقات. تخلّص من بطاقاتك قبل أن تكون آخر من يحمل بطاقات.",
    hi: "«+» के पास वाले मेनू से खिलाड़ियों की संख्या चुनें। मेज़ के नीचे से ऊपर वाले पत्ते के बराबर या उससे बड़ा पत्ता खेलें, या ढेर पर टैप करके पत्ते उठाएँ। अपने पत्ते खत्म करें ताकि आप पत्तों के साथ आख़िरी न रहें।",
    "zh-Hans": "用“+”旁的菜单选择人数。点桌下的牌，打出与牌堆顶牌同点数或更大的牌，也可以点牌堆取牌。尽量在成为最后一个还有手牌的人之前出完牌。",
  };

  window.GamesChestWelcome.mount({
    game: "pan",
    destination: document.querySelector("dialog.shared-settings .settings-body"),
    getContent: language => introduction[language] ?? introduction.en,
  });
});
