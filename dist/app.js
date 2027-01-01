import { bindGamePageFullscreen, bindGamePageOrientation } from './vendor/games-chest-ui/game-page.js?v=1.51.3-e3a428a6dd27';
import { createCardTableSeat } from './vendor/games-chest-ui/card-table.js?v=1.51.3-e3a428a6dd27';
import { renderCardPile } from './vendor/games-chest-ui/card-pile.js?v=1.51.3-e3a428a6dd27';
import { mountHistoryPanel } from './vendor/games-chest-ui/history-panel.js?v=1.51.3-e3a428a6dd27';
import { avatarEditingText, createAvatarEditor } from './vendor/games-chest-ui/shared-player-editor.js?v=1.51.3-e3a428a6dd27';
import { chooseComputerMove, completionOrder, deal, difficulties, finishAtMoveLimit, isFinished, legalMoves, play, recordComputerChoice, showLastPlay, takeCards } from './engine.js?v=0.9.0';
import { direction, languages, rankLabel } from './locale.js';
import { text } from './pan-copy.js?v=1.24.0';
import { bindSettingsInfo, mountCardSettings, mountSeatSettings, mountSettingsDialog } from './vendor/games-chest-ui/shared-settings.js?v=1.51.3-e3a428a6dd27';
import { applyTheme, featuredThemes, rewards, themes } from './themes.js?v=1.6.5';

const $ = id => document.getElementById(id);
const updateNewGame = GamesChestNewGame.mount($('new-game-controls'), {
  startId: 'new', dialog: $('new-dialog'), optionsId: 'variants'
});
const refreshToolbar = GamesChestToolbar.mount(document.querySelector('.game-toolbar'));
const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
};
const boardKey = 'games-chest-pan.board.v1';
const profileKey = 'games-chest-pan.profile.v1';
const playerCounts = [2, 3, 4];
const lowestRanks = [7, 9];
const paces = {
  fast: { move: 280, take: 1100 },
  normal: { move: 700, take: 1700 },
  slow: { move: 1200, take: 2400 }
};
const moveLimits = [300, 600, 0];
const defaults = { handLayout: 'fan', finishInBackground: true, moveLimit: 300, difficulty: 'medium', pace: 'normal', showMoveHistory: false, showAvatars: true, names: ['', '', '', ''], language: 'pl', theme: 'sage', contrast: false, large: false, undo: false, players: 4, lowestRank: 9 };
const profile = read(profileKey, {});
let prefs = { ...defaults, ...profile.prefs };
delete prefs.avatarEditingLocked;
if (!Object.hasOwn(paces, prefs.pace)) prefs.pace = defaults.pace;
if (prefs.handLayout !== 'rows') prefs.handLayout = defaults.handLayout;
let results = profile.results ?? {};
const newId = () => globalThis.crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4)), value => value.toString(16)).join('-');
const saved = read(boardKey, {});
let { game = deal(prefs), id = newId(), past = [], future = [] } = saved;
// Older boards used the profile level until the first save with this version.
if (!difficulties.includes(prefs.difficulty)) prefs.difficulty = defaults.difficulty;
let activeDifficulty = difficulties.includes(saved.activeDifficulty) ? saved.activeDifficulty : prefs.difficulty;
if (!moveLimits.includes(prefs.moveLimit)) prefs.moveLimit = defaults.moveLimit;
// Legacy boards inherited the profile limit. Freeze it before any later import.
let activeMoveLimit = moveLimits.includes(saved.activeMoveLimit) ? saved.activeMoveLimit : prefs.moveLimit;
let timer;
let saveFailed = false;
let moveChoice;
const t = key => text(key, prefs.language);
const defaultName = index => t(({
  2: ['Ty', 'Północ'], 3: ['Ty', 'Zachód', 'Wschód'], 4: ['Ty', 'Zachód', 'Północ', 'Wschód']
})[game.hands.length][index]);
const playerName = index => prefs.names[index] || defaultName(index);
const avatarEditor = createAvatarEditor({
  defaultPortraits: true,
  storageKey: 'games-chest-pan.avatar.v1', buttonPrefix: 'edit-avatar-',
  playerName, defaultName, language: () => prefs.language, translate: key => t(key),
  getName: player => prefs.names[player] ?? '',
  saveName(player, name) {
    const names = prefs.names.slice();
    names[player] = Array.from(name.trim()).slice(0, 16).join('');
    const next = { ...prefs, names };
    try {
      localStorage.setItem(profileKey, JSON.stringify({ prefs: next, results }));
      prefs = next;
      return true;
    } catch { return false; }
  },
  onSave: render, onOpen: () => clearTimeout(timer), onClose: scheduleComputer
});
const rankOrder = ['7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const rankIndex = card => rankOrder.indexOf(card.slice(0, -1));
const compareRanks = (a, b) => rankIndex(a) - rankIndex(b);
const suitNames = { '♣': 'Trefle', '♦': 'Kara', '♠': 'Piki', '♥': 'Kiery' };
const ranks = ['Walet', 'Dama', 'Król', 'As'];
const copy = () => progressTransferStrings[prefs.language] ?? progressTransferStrings.en;

function save() {
  try {
    localStorage.setItem(profileKey, JSON.stringify({ prefs, results }));
    localStorage.setItem(boardKey, JSON.stringify({ game, id, past, future, activeDifficulty, activeMoveLimit }));
    saveFailed = false;
  } catch { saveFailed = true; }
  $('save-note').textContent = saveFailed ? t('Nie udało się zapisać partii.') : '';
}

const paintProgressOverview = GamesChestProgressOverview.mount({
  trigger: $('my-progress'), dialog: $('progress-dialog'),
  metricsList: $('progress-metrics'),
});
const reset = createStatisticsReset('games-chest-pan.statistics.v1', '#progress-dialog .gc-progress-overview__body',
  () => ({ ids: Object.keys(results) }), renderProgress);
function rewardProgress(theme) {
  const { goal, wins } = rewards[theme];
  const outcomes = Object.values(results);
  return { goal, wins, count: wins ? outcomes.filter(outcome => outcome === 'win').length : outcomes.length };
}

// Resolve an already selected paid theme before the first paint.
const coinSkyKey = profileKey + '.coin-sky';
let coinSky = read(coinSkyKey,false) === true;
function themeAvailable(theme) {
  if (theme === 'starry-sky' && coinSky) return true;
  if (!Object.hasOwn(themes, theme)) return false;
  if (!Object.hasOwn(rewards, theme)) return true;
  const { count, goal } = rewardProgress(theme);
  return count >= goal;
}

const themeName = id => GamesChestThemeGallery.catalogue.name(
  ({ sage: 'classic', herbal: 'sage', 'night-sky': 'navy' })[id] ?? id, prefs.language);

function openGallery() {
  clearTimeout(timer);
  GamesChestThemeGallery.open($('theme-gallery'), {
    entries: Object.keys(themes).map(id => {
      const progress = Object.hasOwn(rewards, id) ? rewardProgress(id) : undefined;
      return {
        id, label: themeName(id), available: themeAvailable(id),
        reward: progress && { ...progress, description: progress.wins ? copy()[9] : t('Ukończone partie') }
      };
    }),
    featured: featuredThemes, current: prefs.theme, trigger: $('theme'),
    preview: ({ id, label }) => GamesChestThemeGallery.frame('theme-preview.html?theme=' + id + '&v=1.12.0', label),
    choose: id => updatePrefs({ theme: id }), onClose: scheduleComputer
  });
}

function renderProgress() {
  const data = reset.records(Object.entries(results));
  const rewardIds = Object.keys(rewards);
  const next = rewardIds.find(theme => !themeAvailable(theme));
  const reward = next ? { name: themeName(next), ...rewardProgress(next) } : null;
  paintProgressOverview({
    language: prefs.language,
    primary: { kind: 'completed', count: data.length },
    rewards: {
      unlocked: rewardIds.filter(themeAvailable).length, total: rewardIds.length,
      next: reward && { ...reward, detail: reward.wins ? copy()[9] : t('Ukończone partie') }
    },
    metrics: () => [
      [t('Ukończone partie'), data.length],
      [copy()[9], data.filter(([, outcome]) => outcome === 'win').length],
      [t('Pozostałe miejsca'), data.filter(([, outcome]) => outcome === 'placed').length],
      [copy()[10], data.filter(([, outcome]) => outcome === 'loss').length],
      [t('Bez rozstrzygnięcia'), data.filter(([, outcome]) => outcome === 'unresolved').length]
    ]
  });
}

function cardData(id) {
  const suit = id.at(-1);
  const position = rankIndex(id);
  const index = rankLabel(position + 7, prefs.language);
  const label = (position >= 4 ? t(ranks[position - 4]) : index) + ', ' + t(suitNames[suit]);
  return { id, suit, index, rank: id.slice(0, -1), label };
}

function cardView(id) {
  return GamesChestPlayingCard.face(cardData(id), 'mini');
}

function humanWon() {
  return game.winner === 0 || completionOrder(game)[0] === 0;
}

function recordResult() {
  if (!isFinished(game) || Object.hasOwn(results, id)) return;
  let outcome = 'loss';
  if (humanWon()) outcome = 'win';
  else if (game.endReason && game.hands[0].length) outcome = 'unresolved';
  else if ((game.loser != null && game.loser !== 0) || game.endReason) outcome = 'placed';
  results = { ...results, [id]: outcome };
}

const motion = GamesChestCardMotion.mount(document.querySelector('.gc-card-panel'));
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const backgroundPreviewLimit = 3;
let backgroundPreviews = 0;
let moving;
function backs(player) {
  const seat = $('table-players').children[player];
  const fan = seat.querySelectorAll('.gc-card-table__back');
  // On low screens the north seat shows a count instead of a fan.
  return fan[0]?.getClientRects().length ? fan : seat.querySelectorAll('.gc-player-value');
}

function dealCards() {
  const hands = game.hands.map((cards, player) => ({
    id: player, back: player !== 0,
    cards: player ? cards : cards.slice().sort(compareRanks),
    nodes: () => player ? backs(player) : $('hand').querySelectorAll('.gc-pc-hand')
  }));
  animate(() => motion.transition([], hands, render, { mode: 'deal', dealer: () => $('pile-cards') }));
}

// The engine mutates the hands in place. Keep only the identities needed to
// compare zones, including all computer replies undone in a single step.
function locations() {
  const map = new Map();
  game.hands.forEach((hand, player) => hand.forEach((card, index) => map.set(card, { player, index })));
  game.pile.forEach((card, index) => map.set(card, { index }));
  return map;
}

function snapshot(card, { player, index }) {
  if (player === undefined) {
    const visiblePile = !$('pile-choices').hidden ? $('draw-spread') : pilePreview.hidden ? $('pile-cards') : pilePreview;
    const layer = visiblePile.children[index];
    if (!layer) return null;
    // The closed pile renders only its top face. Covered cards are plain layers.
    const view = motion.capture(layer);
    view.copy ??= GamesChestPlayingCard.face(cardData(card));
    view.copy.querySelector('.draw-count')?.remove();
    return { ...view, target: layer };
  }
  if (player === 0) {
    const face = $('hand').querySelector('[data-card="' + card + '"] .gc-pc-hand');
    return face && { ...motion.capture(face), target: face };
  }
  const fan = backs(player);
  const back = fan[Math.min(index, fan.length - 1)];
  return back && { ...motion.captureBack(back), target: fan[index] };
}

function animate(run) {
  const current = run();
  moving = current;
  clearTimeout(timer);
  current.finally(() => {
    if (moving !== current) return;
    moving = null;
    scheduleComputer();
  });
}

function renderMoveCards(before, mode) {
  motion.cancel();
  const transfers = [];
  for (const [card, dest] of locations()) {
    const src = before.get(card);
    if (!src || src.player === dest.player) continue;
    transfers.push({ card, dest, from: snapshot(card, src), flip: (src.player > 0) !== (dest.player > 0) });
  }
  // The new pile contains blank layers underneath its top card. Keep the
  // former top visible until the incoming cards land.
  const first = transfers.findIndex(t => t.dest.player === undefined);
  const under = first >= 0 && transfers[first].dest.index > 0 && pilePreview.hidden
    ? motion.capture($('pile-cards').lastElementChild) : null;
  animate(() => {
    render();
    const moves = transfers.map(({ card, dest, from, flip }) => ({
      from, to: snapshot(card, dest), flip
    }));
    if (under) moves[first].under = under;
    return motion.play(moves, mode);
  });
}

function transact(move, human, paint = true) {
  const before = human ? structuredClone(game) : null;
  const player = game.turn;
  const zones = paint && locations();
  const previousPile = game.pile.slice();
  if (!move()) return false;
  const count = game.pile.length - previousPile.length;
  game.moves ??= game.lastMove ? [game.lastMove] : [];
  game.lastMoves ??= game.lastMove ? { [game.lastMove.player]: game.lastMove } : {};
  game.lastMove = count > 0 ? { player, cards: game.pile.slice(-count) } : { player, take: -count, takenCards: previousPile.slice(count).reverse() };
  game.lastMoves[player] = game.lastMove;
  game.moves.push(game.lastMove);
  if (human) { past.push(before); future = []; }
  finishAtMoveLimit(game, activeMoveLimit);
  if (isFinished(game) && !Object.hasOwn(results,id)) window.GamesChestCoins?.submit(id,{result:'natural',won:humanWon()});
  recordResult();
  if (!paint) return true;
  save();
  renderMoveCards(zones, count > 0 ? 'move' : 'collect');
  return true;
}

function computerMove(paint = true) {
  const choice = chooseComputerMove(game, activeDifficulty);
  const { cards, all } = choice;
  return transact(() => {
    const moved = cards ? play(game, cards) : takeCards(game, all);
    if (moved) recordComputerChoice(game, choice);
    return moved;
  }, false, paint);
}

function computerBatch() {
  if (!document.hidden && !reducedMotion.matches && backgroundPreviews < backgroundPreviewLimit) {
    backgroundPreviews++;
    computerMove();
    return;
  }
  const deadline = performance.now() + 16;
  do {
    if (!computerMove(false)) { save(); return; }
  } while (!isFinished(game) && game.turn !== 0 && performance.now() < deadline);
  save();
  if (isFinished(game) || game.turn === 0) render();
  else scheduleComputer();
}

const places = {
  2: ['south', 'north'],
  3: ['south', 'west', 'east'],
  4: ['south', 'west', 'north', 'east']
};
const movePreviewLimit = 3;

function lastAction(player) {
  const move = game.lastMoves?.[player] ?? (game.lastMove?.player === player ? game.lastMove : null);
  if (!move || !showLastPlay(game, player)) return;
  const played = Boolean(move.cards?.length);
  const cards = played ? move.cards : (move.takenCards ?? []).slice().sort(compareRanks);
  const count = played ? cards.length : move.take;
  const heading = t(played ? 'Zagrane karty' : 'Wzięte karty');
  const label = played ? count + '×' : '+' + count;
  const action = { type: played ? 'card' : 'pass', label, cards, heading };
  if (count > movePreviewLimit && cards.length) {
    action.inspectLabel = playerName(player) + ' · ' + t(played ? 'Pokaż zagrane karty' : 'Pokaż dobrane karty') + ' · ' + count;
    action.onInspect = () => showMoveCards(player, heading, cards);
  }
  return action;
}

function renderSeat(hand, player) {
  const place = game.winner === player ? 1 : completionOrder(game).indexOf(player) + 1;
  const loser = game.loser === player;
  const valueLabel = loser ? 'Pan' : hand.length ? t('Karty: {count}').replace('{count}', hand.length) :
    place ? t('Miejsce {place}').replace('{place}', place) : t('Bez kart');
  const move = lastAction(player);
  const seat = createCardTableSeat({
    place: places[game.hands.length][player], name: playerName(player), avatar: avatarEditor.thumbnail(player),
    active: !isFinished(game) && game.turn === player,
    cards: player ? Math.min(hand.length, 7) : 0, move,
    showCount: !!hand.length && !loser, valueLabel,
    value: loser ? 'Pan' : hand.length || (['🥇', '🥈', '🥉'][place - 1] ?? '–')
  });
  if (move?.cards.length) {
    const status = seat.querySelector('.gc-player-seat__status');
    const preview = document.createElement('span');
    preview.className = 'move-preview';
    preview.dir = 'ltr';
    const faces = move.cards.slice(0, movePreviewLimit).map(cardView);
    preview.append(...faces);
    status.replaceChildren(preview);
    if (move.onInspect) {
      const count = document.createElement('span');
      count.className = 'move-count';
      count.textContent = move.label;
      preview.setAttribute('aria-hidden', 'true');
      status.setAttribute('aria-controls', 'move-cards-dialog');
      status.append(count);
    } else {
      const group = seat.querySelector('.gc-player-seat__player');
      const labels = faces.map(face => face.getAttribute('aria-label'));
      group.setAttribute('aria-label', [playerName(player), valueLabel, move.heading, ...labels].join(' · '));
    }
  }
  if (loser) seat.classList.add('pan-loser');
  return seat;
}

function renderMove(node, move) {
  if (move.cards) return node.append(...move.cards.map(cardView));
  const cards = (move.takenCards ?? []).slice().sort(compareRanks);
  node.append(t('Wzięte karty') + ' · ' + move.take, ...cards.map(cardView));
}

let inspectedPlayer;

function showMoveCards(player, heading, cards) {
  inspectedPlayer = player;
  moveCardsWindow.render({
    heading: playerName(player) + ' · ' + heading + ' · ' + cards.length,
    closeLabel: t('Zamknij'),
  });
  $('move-cards-list').replaceChildren(...cards.map(card => {
    const item = document.createElement('li');
    item.append(cardView(card));
    return item;
  }));
  clearTimeout(timer);
  moveCardsWindow.open();
}

function renderPile() {
  const count = game.pile.length;
  $('deck-info').textContent = t('Talia') + ' · ' + (count + game.hands.reduce((n, hand) => n + hand.length, 0));
  $('pile-count').textContent = t('Karty na stosie') + ' · ' + count;
  pile.disabled = !count;
  displayPile(false);
}

function displayPile(open) {
  const cards = (game.pile.length ? game.pile : [game.openingCard ?? '9♥']).map(cardData);
  renderCardPile(pile, cards, open);
  const info = open ? cards.map(card => card.label).join(' · ') :
    cards.at(-1).label + (canDrawCards() ? ' · ' + t('Dotknij kart, aby dobrać') : '');
  pile.setAttribute('aria-label', $('pile-count').textContent + ' · ' + info);
}

const historyPanel = mountHistoryPanel($('move-history'), { layout: $('game-area') });
function renderHistory() {
  const root = $('move-history');
  root.hidden = !prefs.showMoveHistory;
  root.toggleAttribute('data-gc-history-joined', !root.hidden);
  if (root.hidden) return historyPanel.reset();
  historyPanel.update('history-panel', paintMoves);
}

function paintMoves() {
  const moves = game.moves ?? (game.lastMove ? [game.lastMove] : []);
  $('history-empty').hidden = moves.length > 0;
  $('history-list').replaceChildren(...moves.slice().reverse().map((move, i) => {
    const entry = document.createElement('li');
    entry.dataset.gcHistoryAnchor = moves.length - i;
    const name = document.createElement('bdi');
    name.textContent = playerName(move.player);
    const detail = document.createElement('span');
    detail.className = 'last-move';
    renderMove(detail, move);
    entry.append(name, detail);
    return entry;
  }));
}

function render() {
  motion.cancel();
  if (game.hands[0].length) backgroundPreviews = 0;
  gameSettings.render(prefs.language);
  cardSettings.render({
    language: prefs.language, handLayout: prefs.handLayout, pace: prefs.pace,
    handHelp: t('Powyżej 16 kart zawsze pokazujemy dwa rzędy.'), paceHelp: t('Opis tempa Pana')
  });
  closeMoveChoice();
  clearTimeout(timer);
  if (finishAtMoveLimit(game, activeMoveLimit)) { recordResult(); save(); }
  const root = document.documentElement;
  root.lang = prefs.language;
  root.dir = direction(prefs.language);
  if (!themeAvailable(prefs.theme)) prefs.theme = defaults.theme;
  applyTheme(root, prefs.theme, prefs.contrast);
  root.classList.toggle('large', prefs.large);
  root.classList.toggle('larger', prefs.large);
  for (const node of document.querySelectorAll('[data-t]')) node.textContent = t(node.dataset.t);
  for (const node of document.querySelectorAll('[data-label]')) {
    node.setAttribute('aria-label', t(node.dataset.label));
    if (node.tagName === 'BUTTON') node.title = t(node.dataset.label);
  }
  $('contrast').textContent = t('Kontrast');
  $('contrast').setAttribute('aria-label', t('Wysoki kontrast'));
  $('contrast').setAttribute('aria-pressed', prefs.contrast);
  $('large').checked = prefs.large;
  $('show-history').checked = prefs.undo;
  $('show-move-history').checked = prefs.showMoveHistory;
  seatSettings.render(prefs, game.hands.map((_, player) => player));
  $('finish-mode').value = prefs.finishInBackground ? 'background' : 'watch';
  $('language').value = prefs.language;
  updateThemeTrigger(themeName(prefs.theme), t('Motyw'));
  const full = $('game-area').classList.contains('expanded');
  const fullLabel = t(full ? 'Wyjdź z pełnego ekranu' : 'Pełny ekran');
  $('fullscreen').setAttribute('aria-label', fullLabel);
  $('fullscreen').setAttribute('aria-pressed', full);
  $('fullscreen-label').textContent = fullLabel;
  $('undo').hidden = $('redo').hidden = !prefs.undo;
  $('undo').disabled = !past.length || isFinished(game);
  $('redo').disabled = !future.length || isFinished(game);
  updateNewGame({
    label: t('Nowa gra'), optionsLabel: t('Wybierz wariant'),
    confirmStart: !isFinished(game) && game.pile.length > 0
  });
  refreshToolbar();
  const turn = !isFinished(game) && game.turn === 0;
  const { plays, take } = legalMoves(game);
  const sets = turn ? plays.filter(cards => cards.length > 1) : [];
  $('table-players').replaceChildren(...game.hands.map(renderSeat));
  renderPile();
  const orderedHand = game.hands[0].slice().sort(compareRanks);
  renderHistory();
  const hint = !game.pile.length ? 'Zagraj kartę otwarcia' : !plays.length ? 'Stuknij stos, by dobrać. Przytrzymaj, by podejrzeć.' :
    sets.length ? (take ? 'Stuknij kartę lub stos. Przy komplecie wybierzesz liczbę.' : 'Stuknij kartę. Przy komplecie wybierzesz liczbę.') :
    take ? 'Zagraj kartę lub stuknij stos.' : 'Kliknij kartę poniżej stołu, aby ją zagrać.';
  let status = turn ? t(hint) : t('Gra {player}').replace('{player}', playerName(game.turn));
  if (!game.hands[0].length && !isFinished(game)) {
    status = t(prefs.finishInBackground ? 'Komputery dogrywają…' : 'Nie masz już kart. Pozostali gracze kończą partię.');
  }
  if (game.endReason === 'move-limit-draw') status = t('Remis między pozostałymi graczami');
  else if (game.endReason && game.loser == null) status = t('Bez rozstrzygnięcia');
  else if (game.loser != null) status = t('Koniec partii');
  else if (isFinished(game)) status = humanWon() ? t('Wygrywasz!') : t('Wygrywa') + ' · ' + playerName(game.winner);
  $('status').textContent = status;
  renderMatchResult();
  renderPlayableHand(orderedHand, plays, sets, turn);
  $('backup-title').textContent = copy()[0];
  $('backup-note').textContent = t('Zakres kopii Kierek');
  $('export').textContent = copy()[1];
  $('import').textContent = copy()[2];
  renderProgress();
  window.GameVictory?.(isFinished(game) && humanWon(), t('Wygrywasz!'), $('pile'));
  scheduleComputer();
}

function focusGameAction() {
  ($('hand').querySelector('button:enabled') ?? (!$('pile').disabled ? $('pile') : $('variants'))).focus({ preventScroll: true });
}

function renderPlayableHand(cards, plays, sets, turn) {
  const row = $('hand');
  const legal = new Set(plays.filter(choice => choice.length === 1).flat());
  const groupByCard = new Map(sets.flatMap(group => group.map(id => [id, group])));
  row.hidden = isFinished(game);
  GamesChestCardHand.render(row, cards.map(id => {
    const card = cardData(id);
    if (groupByCard.has(id)) card.label += ' · ' + t('Wybierz liczbę kart');
    return { ...card, disabled: !turn || !legal.has(id) };
  }), {
    layout: cards.length > 16 ? 'rows' : prefs.handLayout,
    onChoose(id) {
      const selectedPlay = moveChoice?.plays?.get(id);
      closeMoveChoice();
      const group = groupByCard.get(id);
      if (group && !selectedPlay) return showPlayChoice(row, id, group);
      if (transact(() => play(game, selectedPlay ?? [id]), true)) focusGameAction();
    }
  });
}

function showPlayChoice(hand, id, group) {
  const slots = [...hand.querySelectorAll('button[data-card]')].filter(slot => group.includes(slot.dataset.card));
  const single = slots.find(slot => slot.dataset.card === id);
  const set = single === slots.at(-1) ? slots[0] : slots.at(-1);
  const plays = new Map([[id, [id]], [set.dataset.card, group]]);
  const labels = [single, set].map(slot => slot.getAttribute('aria-label'));
  for (const slot of slots) slot.toggleAttribute('data-play-group', true);
  const badges = [single, set].map((slot, index) => {
    const count = plays.get(slot.dataset.card).length;
    const action = t(count === 1 ? 'Zagraj jedną kartę' : count === 3 ? 'Zagraj trzy' : 'Zagraj cztery');
    slot.setAttribute('data-play-count', count);
    slot.setAttribute('aria-label', action + ' · ' + cardData(slot.dataset.card).label);
    const badge = document.createElement('span');
    badge.className = 'play-count';
    badge.textContent = count;
    badge.setAttribute('aria-hidden', 'true');
    slot.append(badge);
    return badge;
  });
  moveChoice = {
    root: hand, opener: single, plays, prompt: $('status').textContent,
    cleanup() {
      for (const slot of slots) slot.removeAttribute('data-play-group');
      [single, set].forEach((slot, index) => {
        slot.removeAttribute('data-play-count');
        slot.setAttribute('aria-label', labels[index]);
        badges[index].remove();
      });
    }
  };
  $('status').textContent = t('1 – ta karta. {count} – cały komplet.').replace('{count}', group.length);
  single.focus({ preventScroll: true });
}

function renderResultPlayer(row, player, label) {
  const caption = document.createElement('span');
  caption.textContent = label;
  row.replaceChildren(caption);
  if (player != null) row.prepend(avatarEditor.thumbnail(player));
}

function renderMatchResult() {
  const finished = isFinished(game);
  $('match-result').hidden = !finished;
  if (!finished) return;
  const order = completionOrder(game);
  const winner = game.winner ?? order[0];
  const place = game.loser === 0 ? game.hands.length : game.winner === 0 ? 1 : order.indexOf(0) + 1;
  renderResultPlayer($('match-result-winner'), winner, winner == null ? t('Bez rozstrzygnięcia') :
    winner === 0 ? t('Wygrywasz!') : t('Wygrywa') + ' · ' + playerName(winner));
  $('match-result-player').textContent = place ? t('Twoje miejsce') + ' · ' + place : t('Twoje miejsce') + ' · ' + t('Bez rozstrzygnięcia');
  $('match-result-pan').hidden = game.loser == null;
  renderResultPlayer($('match-result-pan'), game.loser,
    game.loser == null ? '' : t('Pan: {player}').replace('{player}', playerName(game.loser)));
  const limitNote = $('match-result-limit');
  limitNote.hidden = !game.endReason;
  limitNote.textContent = t(game.endReason === 'move-limit-draw' ? 'Remis między pozostałymi graczami' :
    game.loser != null ? 'Osiągnięto limit ruchów. Przegranego wylosowano.' :
      'Osiągnięto limit ruchów. Przyznane miejsca zostają.');
}

document.addEventListener('gc-welcome-open', () => clearTimeout(timer));
document.addEventListener('gc-welcome-close', scheduleComputer);
function scheduleComputer() {
  clearTimeout(timer);
  if (!moving && !moveChoice && !pilePress && $('pile-preview').hidden && !document.querySelector('dialog[open]') && !isFinished(game) && game.turn !== 0) {
    if (!game.hands[0].length && prefs.finishInBackground) timer = setTimeout(computerBatch, 16);
    else timer = setTimeout(computerMove, paces[prefs.pace][game.lastMove?.take ? 'take' : 'move']);
  }
}

function updatePrefs(changes) { prefs = { ...prefs, ...changes }; save(); render(); }
$('language').onchange = event => updatePrefs({ language: event.target.value });
const updateThemeTrigger = GamesChestThemeGallery.mountTrigger($('theme'), { dialog: $('theme-gallery'), open: openGallery });
$('contrast').onclick = () => updatePrefs({ contrast: !prefs.contrast });
$('large').onchange = event => updatePrefs({ large: event.target.checked });
$('show-history').onchange = event => updatePrefs({ undo: event.target.checked });
$('show-move-history').onchange = event => updatePrefs({ showMoveHistory: event.target.checked });
$('finish-mode').onchange = event => updatePrefs({ finishInBackground: event.target.value === 'background' });
const seatSettings = mountSeatSettings($('settings'), {
  table: document.querySelector('.gc-card-panel > .gc-card-table'), editor: avatarEditor, avatarEditingText,
  onVisible: value => updatePrefs({ showAvatars: value })
});
const cardSettings = mountCardSettings($('settings'), {
  onLayout: value => updatePrefs({ handLayout: value }),
  onPace: value => updatePrefs({ pace: value })
});
const gameSettings = mountSettingsDialog($('settings'), {
  sharedWindow: true,
  opener: $('settings-button'),
  restoreFocus: () => GamesChestToolbar.focus($('settings-button')),
  onOpen: () => clearTimeout(timer),
});
function closeMoveChoice(restoreFocus = false) {
  if (!moveChoice) return;
  const { prompt, opener, cleanup } = moveChoice;
  moveChoice = null;
  $('status').textContent = prompt;
  cleanup();
  if (restoreFocus) opener.focus({ preventScroll: true });
}

function showDrawChoice(take, takeAll) {
  const picker = $('pile-choices');
  const spread = $('draw-spread');
  const cards = game.pile.map(cardData);
  moveChoice = {
    root: picker, opener: pile, prompt: $('status').textContent,
    cleanup() {
      picker.hidden = true;
      spread.replaceChildren();
      pile.hidden = false;
    }
  };
  $('status').textContent = t('Wybierz kartę z ramką. Dobierzesz od niej do wierzchu.');
  renderCardPile(picker, cards, true);
  picker.removeAttribute('aria-expanded');
  for (const face of spread.children) face.setAttribute('aria-hidden', 'true');
  for (const [all, count] of [[false, take], [true, takeAll]]) {
    const index = cards.length - count;
    const face = spread.children[index];
    const control = document.createElement('button');
    control.type = 'button';
    control.className = face.className;
    control.style.cssText = face.style.cssText;
    control.toggleAttribute('data-row-end', face.hasAttribute('data-row-end'));
    control.dataset.draw = all ? 'all' : 'three';
    const action = all ? t('Dobierz wszystkie karty') + ' (' + count + ')' : t('Dobierz trzy karty');
    control.setAttribute('aria-label', action + ' · ' + cards[index].label);
    const amount = document.createElement('span');
    amount.className = 'draw-count';
    amount.textContent = count;
    amount.setAttribute('aria-hidden', 'true');
    control.append(...face.childNodes, amount);
    face.replaceWith(control);
    control.onclick = () => {
      if (moveChoice && canDrawCards() && transact(() => takeCards(game, all), true)) focusGameAction();
    };
  }
  pile.hidden = true;
  picker.hidden = false;
  spread.querySelector('button').focus({ preventScroll: true });
  if (!$('game-area').classList.contains('expanded')) $('status').scrollIntoView({ block: 'nearest' });
}

document.addEventListener('click', event => {
  if (moveChoice && !moveChoice.root.contains(event.target)) {
    closeMoveChoice(!event.target.closest('button, a, input, select'));
  }
}, true);

function canDrawCards() {
  return game.turn === 0 && legalMoves(game).take > 0;
}

function drawFromPile() {
  if (moveChoice?.root === $('pile-choices') || game.turn !== 0) return;
  closeMoveChoice();
  const { take, takeAll } = legalMoves(game);
  if (!take) return;
  if (takeAll === take) {
    if (transact(() => takeCards(game), true)) focusGameAction();
    return;
  }
  showDrawChoice(take, takeAll);
}
function historyStep(source, destination) {
  if (!source.length || isFinished(game)) return;
  const zones = locations();
  destination.push(game);
  game = source.pop();
  recordResult();
  save();
  renderMoveCards(zones, source === past ? 'undo' : 'redo');
}
$('undo').onclick = () => historyStep(past, future);
$('redo').onclick = () => historyStep(future, past);
bindGamePageOrientation(document.body);
bindGamePageFullscreen(document.body, {
  useNative: () => false,
  onChange(active) {
    $('game-area').classList.toggle('expanded', active);
    if (active) $('game-area').scrollTop = 0;
    render();
  },
});
document.addEventListener('keydown', event => {
  if (event.defaultPrevented || historyPanel.active) return;
  if (event.key === 'Escape' && moveChoice) {
    event.preventDefault();
    closeMoveChoice(true);
    return;
  }
  if (event.key === 'Escape' && (pilePress || !$('pile-preview').hidden)) {
    finishPilePress(false);
    hidePile();
    return;
  }
  if (event.key === 'Escape' && !document.querySelector('dialog[open]') && $('game-area').classList.contains('expanded')) $('fullscreen').click();
});
for (const [root, targets] of [[$('pile-choices'), '#draw-spread button'], [$('hand'), 'button[data-play-count]']]) {
  root.addEventListener('keydown', event => {
    if (moveChoice?.root !== root || !event.target.matches(targets) ||
        !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    root.querySelector(targets + ':not(:focus)')?.focus({ preventScroll: true });
  }, true);
}

for (const dialog of document.querySelectorAll('dialog')) {
  // Submitting the new-game form has already painted the new deal.
  dialog.addEventListener('close', dialog.id === 'new-dialog' ? scheduleComputer : render);
}
const moveCardsWindow = GamesChestDialogWindow.mount($('move-cards-dialog'), {
  accentHeader: true,
  headingId: 'move-cards-title',
  restoreFocus() {
    $('table-players').children[inspectedPlayer]?.querySelector('button.gc-player-seat__status')?.focus({ preventScroll: true });
  },
});
for (const button of document.querySelectorAll('[data-close]')) button.onclick = () => button.closest('dialog').close();
const pile = $('pile');
const pilePreview = $('pile-preview');
let pilePress;
let pilePointerClick;

function showPile() {
  if (pile.disabled || !pilePreview.hidden) return;
  clearTimeout(timer);
  displayPile(true);
}

function hidePile() {
  if (pilePreview.hidden) return;
  displayPile(false);
  scheduleComputer();
}

function startPilePress(details) {
  if (pilePress || pile.disabled) return;
  clearTimeout(timer);
  pilePress = details;
  if (canDrawCards()) pilePress.delay = setTimeout(showPile, 240);
  else showPile();
}

function finishPilePress(activate) {
  const press = pilePress;
  if (!press) return;
  pilePress = null;
  clearTimeout(press.delay);
  if (!pilePreview.hidden) hidePile();
  else {
    if (activate) drawFromPile();
    scheduleComputer();
  }
}

// card-pile targets only visible cards. Capture the gesture on the stable
// button because its child cards are replaced when the preview opens.
pile.addEventListener('pointerdown', event => {
  if (moveChoice?.root === $('pile-choices') || !event.isPrimary || event.button !== 0 || pile.disabled) return;
  closeMoveChoice();
  event.preventDefault();
  pilePointerClick = false;
  if (event.pointerType === 'mouse') pile.focus({ preventScroll: true });
  pile.setPointerCapture(event.pointerId);
  startPilePress({ pointerId:event.pointerId, x:event.clientX, y:event.clientY });
});
pile.addEventListener('pointermove', event => {
  if (pilePress?.pointerId !== event.pointerId || !pilePreview.hidden) return;
  if (Math.hypot(event.clientX - pilePress.x, event.clientY - pilePress.y) > 12) finishPilePress(false);
});
pile.addEventListener('pointerup', event => {
  if (pilePress?.pointerId !== event.pointerId) return;
  pilePointerClick = pilePreview.hidden && pile.contains(document.elementFromPoint(event.clientX, event.clientY));
  finishPilePress(false);
});
for (const type of ['pointercancel', 'lostpointercapture']) {
  pile.addEventListener(type, event => {
    if (pilePress?.pointerId === event.pointerId) finishPilePress(false);
  });
}
pile.addEventListener('contextmenu', event => event.preventDefault());
pile.addEventListener('keydown', event => {
  if (event.key === ' ' || event.key === 'Enter') {
    event.preventDefault();
    if (!event.repeat) {
      closeMoveChoice();
      startPilePress({ keyboard: true });
    }
  }
});
pile.addEventListener('keyup', event => {
  if (![' ', 'Enter'].includes(event.key) || !pilePress?.keyboard) return;
  event.preventDefault();
  finishPilePress(true);
});
pile.addEventListener('click', event => {
  // Keyboard Enter and assistive technology can activate a button without pointer events.
  const pointer = event.detail !== 0 || Boolean(event.pointerType);
  if (pointer ? pilePointerClick : true) drawFromPile();
  pilePointerClick = false;
});
pile.addEventListener('blur', () => finishPilePress(false));
window.addEventListener('blur', () => finishPilePress(false));

const renderHelp = GamesChestHelpDialog.mount($('help'), {
  opener: $('help-button'),
  beforeOpen: () => {
    clearTimeout(timer);
    renderHelp({ heading: t('Jak grać'), closeLabel: t('Zamknij') });
  },
  restoreFocus: () => GamesChestToolbar.focus($('help-button')),
});
function start(next = prefs) {
  const nextGame = deal(next);
  const nextId = newId();
  // Commit the board first. If the profile write fails, keep the old deal.
  try {
    const previous = localStorage.getItem(boardKey);
    localStorage.setItem(boardKey, JSON.stringify({
      game: nextGame, id: nextId, past: [], future: [],
      activeDifficulty: next.difficulty, activeMoveLimit: next.moveLimit
    }));
    try {
      localStorage.setItem(profileKey, JSON.stringify({ prefs: next, results }));
    } catch (error) {
      if (previous === null) localStorage.removeItem(boardKey);
      else localStorage.setItem(boardKey, previous);
      throw error;
    }
  } catch {
    saveFailed = true;
    $('save-note').textContent = t('Nie udało się zapisać partii.');
    scheduleComputer();
    return;
  }
  saveFailed = false;
  $('save-note').textContent = '';
  prefs = next;
  game = nextGame;
  activeDifficulty = prefs.difficulty;
  activeMoveLimit = prefs.moveLimit;
  id = nextId;
  past = [];
  future = [];
  historyPanel.reset();
  dealCards();
}
const playerSetup = GamesChestPlayerSetup.mount($('player-setup'), { minPlayers: playerCounts[0], maxPlayers: playerCounts.at(-1) });
const showNewGameDialog = GamesChestNewGameDialog.mount($('new-dialog'), { sharedWindow: true });
const newGameForm = $('new-form');
const deck = newGameForm.elements.deck;
const moveLimit = newGameForm.elements.namedItem('move-limit');
bindSettingsInfo($('new-dialog'));
function setup(showVariants, opener) {
  $('variant-fields').hidden = !showVariants;
  if (showVariants) {
    moveLimit.value = String(prefs.moveLimit);
    deck.value = lowestRanks.includes(Number(prefs.lowestRank)) ? prefs.lowestRank : defaults.lowestRank;
    playerSetup.set({
      players: prefs.players, difficulty: prefs.difficulty,
      levels: difficulties.map((value, i) => ({ value, label: t(['Łatwy', 'Średni', 'Trudny'][i]) })),
      help: t('Opis trudności Pana'), helpLabel: t('Informacje o ustawieniu')
    });
    for (const radio of deck) {
      const first = cardData(radio.value + '♥');
      const last = cardData('A♠');
      const [option] = radio.labels;
      const count = t('{count} karty').replace('{count}', option.dataset.deckCount);
      option.querySelector('.deck-count').textContent = count;
      radio.setAttribute('aria-label', `${count} (${first.index}–${last.index})`);
      option.querySelector('.deck-preview').replaceChildren(
        GamesChestPlayingCard.face(first), GamesChestPlayingCard.face(last)
      );
    }
  }
  $('new-warning').hidden = isFinished(game) || !game.pile.length;
  clearTimeout(timer);
  showNewGameDialog({ opener, initialFocus: showVariants ? playerSetup.countInput : undefined });
}
$('new').onclick = () => !isFinished(game) && game.pile.length ? setup(false, $('new')) : start();
$('variants').onclick = () => setup(true, $('variants'));
newGameForm.onsubmit = event => {
  event.preventDefault();
  const next = $('variant-fields').hidden ? prefs : {
    ...prefs, players: playerSetup.players, lowestRank: Number(deck.value),
    difficulty: playerSetup.difficulty, moveLimit: Number(moveLimit.value)
  };
  $('new-dialog').close();
  start(next);
};

const legacySchema = {
  game: 'pan', languages,
  options: { undo: value => typeof value === 'boolean', players: value => playerCounts.includes(value), lowestRank: value => lowestRanks.includes(value) },
  validProgress: value => value && Object.keys(value).length === 1 && value.results && typeof value.results === 'object'
    && !Array.isArray(value.results) && Object.entries(value.results).every(([key, result]) => key.length > 0 && key.length <= 200 && ['win', 'placed', 'loss', 'unresolved'].includes(result))
};
const paceSchema = { ...legacySchema, options: { ...legacySchema.options, pace: value => Object.hasOwn(paces, value) } };
const namesSchema = {
  ...paceSchema,
  options: {
    ...paceSchema.options,
    showMoveHistory: value => typeof value === 'boolean',
    names: value => Array.isArray(value) && value.length === 4
      && value.every(name => typeof name === 'string' && name.length <= 16)
  }
};
const difficultySchema = { ...namesSchema, options: { ...namesSchema.options, difficulty: value => difficulties.includes(value) } };
const moveLimitSchema = { ...difficultySchema, options: {
  ...difficultySchema.options,
  finishInBackground: value => typeof value === 'boolean',
  moveLimit: value => moveLimits.includes(value)
} };
const avatarSchema = { ...moveLimitSchema, options: {
  ...moveLimitSchema.options, avatarEditingLocked: value => typeof value === 'boolean'
} };
const layoutSchema = { ...avatarSchema, options: {
  ...avatarSchema.options, handLayout: value => ['fan', 'rows'].includes(value)
} };
const lockedSchema = { ...layoutSchema, options: {
  ...layoutSchema.options, showAvatars: value => typeof value === 'boolean'
} };
const { avatarEditingLocked, ...currentOptions } = lockedSchema.options;
const schema = { ...lockedSchema, options: currentOptions };
function parseBackup(source) {
  for (const candidate of [schema, lockedSchema, layoutSchema, avatarSchema, moveLimitSchema, difficultySchema, namesSchema, paceSchema, legacySchema]) {
    try {
      const backup = GamesChestBackup.parse(source, candidate);
      delete backup.preferences.avatarEditingLocked;
      return { ...backup, preferences: { ...defaults, showAvatars: prefs.showAvatars, ...backup.preferences } };
    } catch (error) {
      if (error.code !== 'invalid' || candidate === legacySchema) throw error;
    }
  }
}
$('export').onclick = () => {
  try {
    const url = URL.createObjectURL(new Blob([GamesChestBackup.stringify(prefs, { results }, schema)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'pan-backup.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch { $('backup-status').textContent = preferencesTransferStrings[prefs.language][13]; }
};
$('import').onclick = () => $('backup-file').click();
const openImportConfirmation = GamesChestDialogWindow.mountConfirmation($('confirm-import'));
let pending;
$('backup-file').onchange = async event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  const status = $('backup-status');
  status.textContent = '';
  try {
    if (file.size > GamesChestBackup.maxBytes) throw new Error('size');
    let text;
    try { text = await file.text(); } catch { throw Object.assign(new Error(), { code: 'read' }); }
    pending = parseBackup(text);
    const labels = copy();
    $('import-note').textContent = labels[6];
    $('restore').textContent = labels[8];
    clearTimeout(timer);
    openImportConfirmation({ opener: $('import'), heading: labels[5], closeLabel: t('Zamknij') });
  } catch (error) {
    status.textContent = preferencesTransferStrings[prefs.language][({ game: 9, version: 10, read: 11 })[error.code] ?? 8];
  }
};
$('confirm-import').addEventListener('close', () => {
  if ($('confirm-import').returnValue === 'confirm' && pending) {
    results = { ...pending.progress.results, ...results };
    const config = pending.preferences;
    updatePrefs({ ...config, theme: themeAvailable(config.theme) ? config.theme : prefs.theme });
    $('backup-status').textContent = saveFailed ? preferencesTransferStrings[prefs.language][12] : copy()[4];
  }
  pending = null;
});
save();
if (saved.game) render();
else {
  // The introduction mounts on document DOMContentLoaded. Deal once it is dismissed.
  window.addEventListener('DOMContentLoaded', () => {
    if (document.querySelector('.gc-welcome[open]')) {
      render();
      document.addEventListener('gc-welcome-close', dealCards, { once: true });
    } else dealCards();
  }, { once: true });
}

window.GamesChestCoins?.configure({
  sky:()=>({available:themeAvailable('starry-sky'),reward:{...rewardProgress('starry-sky'),description:copy()[9]}}),
  saved:()=>Object.values(read(profileKey,{}).results??{}).filter(x=>x==='win').length>=rewards['starry-sky'].goal,
  grant() {
    if (coinSky) return;
    coinSky=true;
    try { localStorage.setItem(coinSkyKey,'true'); } catch {}
    renderProgress();
  },
  use:()=>updatePrefs({theme:'starry-sky',contrast:false})
});
