import { withPlayerTurnIndicator } from './vendor/games-chest-ui/player-avatar.js';
import { avatarEditingText, createAvatarEditor } from './vendor/games-chest-ui/shared-player-editor.js';
import { chooseComputerMove, completionOrder, deal, difficulties, finishAtMoveLimit, isFinished, legalMoves, play, recordComputerChoice, showLastPlay, takeCards } from './engine.js?v=0.9.0';
import { direction, languages, rankLabel } from './locale.js';
import { text } from './pan-copy.js?v=1.0.0';
import { mountSettingsDialog } from './vendor/games-chest-ui/shared-settings.js?v=0.58.1';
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
const defaults = { finishInBackground: true, moveLimit: 300, difficulty: 'medium', pace: 'normal', showMoveHistory: false, avatarEditingLocked: false, names: ['', '', '', ''], language: 'pl', theme: 'sage', contrast: false, large: false, undo: false, players: 4, lowestRank: 9 };
const profile = read(profileKey, {});
let prefs = { ...defaults, ...profile.prefs };
let results = profile.results ?? {};
const newId = () => globalThis.crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4)), value => value.toString(16)).join('-');
const saved = read(boardKey, {});
let { game = deal(prefs), id = newId(), past = [], future = [] } = saved;
let timer;
let saveFailed = false;
let moveChoice;
const t = key => text(key, prefs.language);
const defaultName = index => t(({
  2: ['Ty', 'Północ'], 3: ['Ty', 'Zachód', 'Wschód'], 4: ['Ty', 'Zachód', 'Północ', 'Wschód']
})[game.hands.length][index]);
const playerName = index => prefs.names[index] || defaultName(index);
const avatarEditor = createAvatarEditor({
  storageKey: 'games-chest-pan.avatar.v1', buttonPrefix: 'edit-avatar-',
  playerName, defaultName, language: () => prefs.language, translate: key => t(key),
  getName: player => prefs.names[player] ?? '',
  editing: {
    isLocked: () => prefs.avatarEditingLocked,
    save(player, { name, locked }) {
      const names = prefs.names.slice();
      names[player] = Array.from(name.trim()).slice(0, 16).join('');
      const next = { ...prefs, names, avatarEditingLocked: locked };
      try {
        localStorage.setItem(profileKey, JSON.stringify({ prefs: next, results }));
        prefs = next;
        return true;
      } catch { return false; }
    },
    focusWhenLocked: '#settings-button:not([data-gc-folded]), #gc-toolbar-more'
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
    localStorage.setItem(boardKey, JSON.stringify({ game, id, past, future }));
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

function themeAvailable(theme) {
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
    preview: ({ id, label }) => GamesChestThemeGallery.frame('theme-preview.html?theme=' + id + '&v=1.11.16', label),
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

function cardView(card, interactive = false) {
  const node = document.createElement(interactive ? 'button' : 'span');
  if (interactive) node.type = 'button';
  else node.setAttribute('role', 'img');
  node.className = 'playing-card';
  const suit = card.at(-1);
  node.classList.toggle('red', suit === '♥' || suit === '♦');
  const index = rankIndex(card);
  const value = rankLabel(index + 7, prefs.language);
  node.textContent = value + suit;
  node.setAttribute('aria-label', (index >= 4 ? t(ranks[index - 4]) : value) + ', ' + t(suitNames[suit]));
  return node;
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

function transact(move, human, source, paint = true) {
  const before = human ? structuredClone(game) : null;
  const player = game.turn;
  const origin = source?.getBoundingClientRect();
  const previousPile = game.pile.slice();
  if (!move()) return false;
  const count = game.pile.length - previousPile.length;
  game.moves ??= game.lastMove ? [game.lastMove] : [];
  game.lastMoves ??= game.lastMove ? { [game.lastMove.player]: game.lastMove } : {};
  game.lastMove = count > 0 ? { player, cards: game.pile.slice(-count) } : { player, take: -count, takenCards: previousPile.slice(count).reverse() };
  game.lastMoves[player] = game.lastMove;
  game.moves.push(game.lastMove);
  if (human) { past.push(before); future = []; }
  finishAtMoveLimit(game, prefs.moveLimit);
  recordResult();
  if (!paint) return true;
  save();
  render();
  if (count > 0 && origin?.width && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const duration = Math.min(340, paces[prefs.pace].move * .75);
    $('pile-cards').querySelectorAll('.just-played').forEach((card, index) => {
      const target = card.getBoundingClientRect();
      const x = origin.x + (origin.width - target.width) / 2 - target.x;
      const y = origin.y + (origin.height - target.height) / 2 - target.y;
      card.animate([{ translate: x + 'px ' + y + 'px', opacity: .55 }, { translate: '0 0', opacity: 1 }],
        { duration, delay: index * 14, fill: 'backwards', easing: 'ease-out' });
    });
  }
  return true;
}

function computerMove(paint = true) {
  const choice = chooseComputerMove(game, prefs.difficulty);
  const { cards, all } = choice;
  const source = paint ? $('opponents').children[game.turn - 1]?.querySelector('.mini-back') : null;
  return transact(() => {
    const moved = cards ? play(game, cards) : takeCards(game, all);
    if (moved) recordComputerChoice(game, choice);
    return moved;
  }, false, source, paint);
}

function computerBatch() {
  const deadline = performance.now() + 16;
  do {
    if (!computerMove(false)) { save(); return; }
  } while (!isFinished(game) && game.turn !== 0 && performance.now() < deadline);
  save();
  if (isFinished(game) || game.turn === 0) render();
  else scheduleComputer();
}

function handFan(hand, player) {
  const faceUp = player === 0;
  const fan = document.createElement('span');
  fan.className = 'hand-fan';
  fan.setAttribute('aria-hidden', 'true');
  const gaps = Math.max(1, hand.length - 1);
  const angle = Math.min(2.5, 30 / gaps);
  fan.style.setProperty('--fan-step', Math.min(faceUp ? 3 : 1.7, 32 / gaps) + 'px');
  hand.forEach((card, index) => {
    const tile = faceUp ? cardView(card) : document.createElement('i');
    if (!faceUp) tile.className = 'mini-back';
    tile.style.setProperty('--angle', (index - (hand.length - 1) / 2) * angle + 'deg');
    fan.append(tile);
  });
  return fan;
}

function renderAvatar(node, player, length) {
  if (!isFinished(game) && game.turn === player) node.setAttribute('aria-current', 'true');
  else node.removeAttribute('aria-current');
  node.replaceChildren(withPlayerTurnIndicator(avatarEditor.avatar(player), { minTouchTarget: true }));
  const badge = document.createElement('span');
  badge.className = 'card-count';
  badge.setAttribute('role', 'img');
  const place = game.winner === player ? 1 : completionOrder(game).indexOf(player) + 1;
  const loser = game.loser === player;
  badge.classList.toggle('remaining-cards', !loser && length > 0);
  const label = loser ? 'Pan' : length ? t('Karty: {count}').replace('{count}', length) :
    place ? t('Miejsce {place}').replace('{place}', place) : t('Bez kart');
  badge.textContent = loser ? 'Pan' : length || (['🥇', '🥈', '🥉'][place - 1] ?? '–');
  badge.setAttribute('aria-label', label);
  badge.title = label;
  if (loser) badge.classList.add('pan-loser-label');
  node.append(badge);
}

function renderLastMove(node, player) {
  const move = game.lastMoves?.[player] ?? (game.lastMove?.player === player ? game.lastMove : null);
  node.replaceChildren();
  if (!move || !showLastPlay(game, player)) return;
  node.title = t('Ostatni ruch');
  renderMove(node, move, player);
}

function renderMove(node, move, player) {
  if (move.cards) {
    node.append(...move.cards.map(card => cardView(card)));
    return;
  }
  const cards = (move.takenCards ?? []).slice().sort(compareRanks);
  const expandable = player !== undefined && cards.length > 3;
  const label = document.createElement(expandable ? 'button' : 'span');
  label.textContent = t('Wzięte karty') + ' · ' + move.take;
  label.className = 'taken-label';
  if (expandable) {
    label.type = 'button';
    label.setAttribute('aria-haspopup', 'dialog');
    label.setAttribute('aria-controls', 'taken-dialog');
    const count = move.take;
    const pattern = prefs.language === 'pl' && new Intl.PluralRules('pl').select(count) === 'few'
      ? 'Wziął {count} karty' : 'Wziął {count} kart';
    label.textContent = t(pattern).replace('{count}', count);
    label.setAttribute('aria-label', playerName(player) + ' · ' + label.textContent + ' · ' + t('Pokaż dobrane karty'));
    label.onclick = () => showTakenCards(player, cards);
  }
  node.append(label, ...(expandable ? cards.slice(0, 3) : cards).map(card => cardView(card)));
}

let takenPlayer;

function showTakenCards(player, cards) {
  takenPlayer = player;
  takenWindow.render({
    heading: playerName(player) + ' · ' + t('Wzięte karty') + ' · ' + cards.length,
    closeLabel: t('Zamknij'),
  });
  $('taken-list').replaceChildren(...cards.map(card => {
    const item = document.createElement('li');
    item.append(cardView(card));
    return item;
  }));
  clearTimeout(timer);
  takenWindow.open();
}

function cornerCard(card, interactive = false) {
  const node = cardView(card, interactive);
  const rank = document.createElement('span');
  const suit = document.createElement('span');
  rank.textContent = node.textContent.slice(0, -1);
  suit.textContent = card.at(-1);
  node.replaceChildren(rank, suit);
  return node;
}

function renderPile(canDraw) {
  const last = game.lastMove?.cards ?? [];
  const visible = game.pile.length ? game.pile : [game.openingCard];
  const cards = visible.map(card => {
    const node = cornerCard(card);
    node.classList.add('table-card');
    if (last.includes(card)) node.classList.add('just-played');
    return node;
  });
  $('pile-cards').replaceChildren(...cards);
  $('pile').parentElement.style.setProperty('--pile-half-width', (36 + visible.length - 1) / 2 + 'px');
  $('pile').disabled = !game.pile.length;
  $('pile').classList.toggle('waiting', !game.pile.length);
  const caption = t('Karty na stosie') + ' · ' + game.pile.length;
  $('pile-count').textContent = caption;
  $('pile-cue').hidden = !canDraw;
  $('pile-cue').textContent = t('Dotknij kart, aby dobrać') + ' · ' + game.pile.length;
  $('pile').setAttribute('aria-label', canDraw ? caption + ' · ' + t('Dotknij kart, aby dobrać') : caption);
}

function renderHistory() {
  const history = $('move-history');
  history.hidden = !prefs.showMoveHistory;
  if (history.hidden) history.open = false;
  if (!history.open) return;
  const moves = game.moves ?? (game.lastMove ? [game.lastMove] : []);
  $('history-empty').hidden = moves.length > 0;
  $('history-list').replaceChildren(...moves.slice().reverse().map(move => {
    const entry = document.createElement('li');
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
  const focusedAvatar = document.activeElement?.closest('#table .player-avatar-button');
  gameSettings.render(prefs.language);
  closeMoveChoice();
  clearTimeout(timer);
  if (finishAtMoveLimit(game, prefs.moveLimit)) { recordResult(); save(); }
  const root = document.documentElement;
  root.lang = prefs.language;
  root.dir = direction(prefs.language);
  if (!themeAvailable(prefs.theme)) prefs.theme = defaults.theme;
  applyTheme(root, prefs.theme, prefs.contrast);
  root.classList.toggle('large', prefs.large);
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
  $('lock-avatar-editing').checked = prefs.avatarEditingLocked === true;
  $('lock-avatar-editing-label').textContent = avatarEditingText('label', prefs.language);
  $('lock-avatar-editing-note').textContent = avatarEditingText('detail', prefs.language);
  $('difficulty').value = prefs.difficulty;
  $('finish-mode').value = prefs.finishInBackground ? 'background' : 'watch';
  $('move-limit').value = String(prefs.moveLimit);
  $('play-pace').value = prefs.pace;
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
  $('opponents').replaceChildren(...game.hands.slice(1).map((hand, offset) => {
    const seat = document.createElement('div');
    seat.className = 'seat';
    seat.classList.toggle('finished', !hand.length);
    seat.classList.toggle('pan-loser', game.loser === offset + 1);
    const caption = document.createElement('div');
    caption.className = 'seat-caption';
    const name = document.createElement('strong');
    name.dir = 'auto';
    name.textContent = playerName(offset + 1);
    const avatar = document.createElement('div');
    avatar.className = 'seat-avatar gc-theme-panel';
    renderAvatar(avatar, offset + 1, hand.length);
    const move = document.createElement('div');
    move.className = 'last-move';
    renderLastMove(move, offset + 1);
    caption.append(name);
    seat.append(avatar, caption, handFan(hand, offset + 1), move);
    return seat;
  }));
  renderPile(turn && take > 0);
  $('your-name').textContent = playerName(0);
  const orderedHand = game.hands[0].slice().sort(compareRanks);
  renderAvatar($('your-avatar'), 0, orderedHand.length);
  if (focusedAvatar) $(focusedAvatar.id)?.focus({ preventScroll: true });
  const yourSeat = $('your-fan').closest('.seat');
  yourSeat.classList.toggle('finished', !orderedHand.length);
  yourSeat.classList.toggle('pan-loser', game.loser === 0);
  $('your-fan').replaceChildren(handFan(orderedHand, 0));
  renderLastMove($('your-last-move'), 0);
  renderHistory();
  const hint = !game.pile.length ? 'Zagraj kartę otwarcia' : !plays.length ? 'Weź karty ze stosu' : 'Kliknij kartę poniżej stołu, aby ją zagrać.';
  let status = turn ? t(hint) : t('Gra {player}').replace('{player}', playerName(game.turn));
  if (!game.hands[0].length && !isFinished(game)) status = t('Nie masz już kart. Pozostali gracze kończą partię.');
  if (game.endReason === 'move-limit-draw') status = t('Remis między pozostałymi graczami');
  else if (game.endReason && game.loser == null) status = t('Bez rozstrzygnięcia');
  else if (game.loser != null) status = t('Koniec partii');
  else if (isFinished(game)) status = humanWon() ? t('Wygrywasz!') : t('Wygrywa') + ' · ' + playerName(game.winner);
  $('status').textContent = status;
  renderMatchResult();
  renderPlayableHand(orderedHand, plays, turn);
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

function renderPlayableHand(cards, plays, turn) {
  const row = $('hand');
  const half = (cards.length - 1) / 2;
  const legal = new Set(plays.filter(choice => choice.length === 1).flat());
  const sets = turn ? plays.filter(choice => choice.length > 1) : [];
  const shortcuts = $('quartet-shortcuts');
  shortcuts.hidden = !sets.length;
  shortcuts.replaceChildren(...sets.map((group, index) => {
    const control = document.createElement('button');
    control.type = 'button';
    control.className = 'quartet-shortcut';
    const rank = rankLabel(rankIndex(group[0]) + 7, prefs.language);
    control.textContent = group.length + '× ' + rank;
    const center = group.reduce((sum, card) => sum + cards.indexOf(card), 0) / group.length;
    control.style.setProperty('--group-offset', center - half);
    control.style.setProperty('--group-row', index % 2);
    control.setAttribute('aria-label', t(group.length === 3 ? 'Zagraj trzy' : 'Zagraj cztery') + ' · ' + rank);
    control.onclick = () => {
      closeMoveChoice();
      if (transact(() => play(game, group), true, control)) focusGameAction();
    };
    return control;
  }));
  row.parentElement.style.setProperty('--gaps', Math.max(1, cards.length - 1));
  shortcuts.classList.toggle('staggered', cards.length > 16 && sets.length > 1);
  row.classList.toggle('empty-hand', !cards.length);
  row.classList.toggle('dense-hand', cards.length > 16);
  row.classList.toggle('packed-hand', cards.length > 23);
  row.replaceChildren(...cards.map((card, index) => {
    const control = cornerCard(card, true);
    control.style.setProperty('--drop', 9 * ((index - half) / Math.max(1, half)) ** 2 + 'px');
    control.disabled = !turn || !legal.has(card);
    control.onclick = () => {
      closeMoveChoice();
      if (transact(() => play(game, [card]), true, control)) focusGameAction();
    };
    return control;
  }));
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
  if (!moveChoice && !pilePress && $('pile-preview').hidden && !document.querySelector('dialog[open]') && !isFinished(game) && game.turn !== 0) {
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
$('move-history').addEventListener('toggle', renderHistory);
$('show-move-history').onchange = event => updatePrefs({ showMoveHistory: event.target.checked });
$('difficulty').onchange = event => updatePrefs({ difficulty: event.target.value });
$('finish-mode').onchange = event => updatePrefs({ finishInBackground: event.target.value === 'background' });
$('move-limit').onchange = event => updatePrefs({ moveLimit: Number(event.target.value) });
$('play-pace').onchange = event => updatePrefs({ pace: event.target.value });
const gameSettings = mountSettingsDialog($('settings'), {
  sharedWindow: true,
  opener: $('settings-button'),
  restoreFocus: () => GamesChestToolbar.focus($('settings-button')),
  onOpen: () => clearTimeout(timer),
});
function closeMoveChoice(restoreFocus = false) {
  if (!moveChoice) return;
  moveChoice = null;
  $('move-choices').hidden = true;
  if (restoreFocus) $('pile').focus({ preventScroll: true });
}

function showDrawChoice() {
  const strip = $('move-choices');
  moveChoice = { openedAt: performance.now() };
  strip.setAttribute('aria-label', t('Dobierz'));
  strip.replaceChildren(...[false, true].map(all => {
    const control = document.createElement('button');
    control.type = 'button';
    control.textContent = t(all ? 'Wszystkie' : 'Trzy karty');
    control.onclick = event => {
      if (event.detail > 1) return;
      closeMoveChoice();
      if (transact(() => takeCards(game, all), true)) focusGameAction();
    };
    return control;
  }));
  strip.hidden = false;
  strip.querySelector('button').focus({ preventScroll: true });
}

document.addEventListener('click', event => {
  if (event.target.closest('.player-avatar-button')) { closeMoveChoice(); return; }
  if (!moveChoice || $('move-choices').contains(event.target) || event.target.closest('.quartet-shortcut, #hand button')) return;
  event.preventDefault();
  event.stopPropagation();
  // Keep the choice open when a second tap lands on the original control.
  if ($('pile').contains(event.target) && performance.now() - moveChoice.openedAt < 450) return;
  closeMoveChoice(true);
}, true);

function drawFromPile() {
  if (game.turn !== 0 || isFinished(game)) return;
  const { take, takeAll } = legalMoves(game);
  if (!take) return;
  if (takeAll === take) {
    if (transact(() => takeCards(game), true)) focusGameAction();
    return;
  }
  showDrawChoice();
}
function historyStep(source, destination) {
  if (!source.length || isFinished(game)) return;
  destination.push(game);
  game = source.pop();
  recordResult();
  save();
  render();
}
$('undo').onclick = () => historyStep(past, future);
$('redo').onclick = () => historyStep(future, past);
$('fullscreen').onclick = () => {
  const expanded = $('game-area').classList.toggle('expanded');
  document.body.toggleAttribute('data-gc-page-fullscreen', expanded);
  if (expanded) $('game-area').scrollTop = 0;
  render();
};
document.addEventListener('keydown', event => {
  if (event.defaultPrevented) return;
  if (event.key === 'Escape' && moveChoice) {
    event.preventDefault();
    closeMoveChoice(true);
    return;
  }
  if (event.key === 'Escape' && (pilePress || !$('pile-preview').hidden)) {
    finishPilePress(false);
    return;
  }
  if (event.key === 'Escape' && !document.querySelector('dialog[open]') && $('game-area').classList.contains('expanded')) $('fullscreen').click();
});

for (const dialog of document.querySelectorAll('dialog')) dialog.addEventListener('close', render);
const takenWindow = GamesChestDialogWindow.mount($('taken-dialog'), {
  accentHeader: true,
  headingId: 'taken-title',
  restoreFocus() {
    const seat = takenPlayer === 0 ? $('your-last-move') : $('opponents').children[takenPlayer - 1];
    seat?.querySelector('.taken-label')?.focus({ preventScroll: true });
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
  pilePreview.replaceChildren(...game.pile.slice().sort(compareRanks).map(card => {
    const item = document.createElement('li');
    const face = cornerCard(card);
    face.classList.add('table-card');
    item.append(face);
    return item;
  }));
  const cards = $('pile-cards').getBoundingClientRect();
  const panel = pilePreview.offsetParent ?? pile.parentElement;
  const origin = panel.getBoundingClientRect().top + panel.clientTop;
  pilePreview.style.setProperty('--pile-preview-center', (cards.top + cards.height / 2 - origin) + 'px');
  pilePreview.hidden = false;
  pile.setAttribute('aria-expanded', 'true');
}

function hidePile() {
  if (pilePreview.hidden) return;
  pilePreview.hidden = true;
  pile.setAttribute('aria-expanded', 'false');
  scheduleComputer();
}

function startPilePress(details) {
  if (pilePress || pile.disabled) return;
  clearTimeout(timer);
  pilePress = details;
  if (!$('pile-cue').hidden) pilePress.delay = setTimeout(showPile, 240);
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

const pileTable = pile.closest('.pile-panel');
pileTable.addEventListener('pointerdown', event => {
  if (moveChoice || !event.isPrimary || event.button !== 0 || pile.disabled) return;
  const insidePile = pile.contains(event.target);
  if (!insidePile && event.target.closest('button')) return;
  event.preventDefault();
  pilePointerClick = false;
  if (insidePile && event.pointerType === 'mouse') pile.focus({ preventScroll: true });
  (insidePile ? pile : pileTable).setPointerCapture(event.pointerId);
  startPilePress({ pointerId: event.pointerId, x: event.clientX, y: event.clientY,
    onCards: $('pile-cards').contains(event.target) });
});
pileTable.addEventListener('pointermove', event => {
  if (pilePress?.pointerId !== event.pointerId || !pilePreview.hidden) return;
  if (Math.hypot(event.clientX - pilePress.x, event.clientY - pilePress.y) > 12) finishPilePress(false);
});
pileTable.addEventListener('pointerup', event => {
  if (pilePress?.pointerId !== event.pointerId) return;
  const bounds = $('pile-cards').getBoundingClientRect();
  pilePointerClick = pilePress.onCards && pilePreview.hidden &&
    event.clientX >= bounds.left && event.clientX <= bounds.right &&
    event.clientY >= bounds.top && event.clientY <= bounds.bottom;
  finishPilePress(false);
});
for (const type of ['pointercancel', 'lostpointercapture']) {
  pileTable.addEventListener(type, event => {
    if (pilePress?.pointerId === event.pointerId) finishPilePress(false);
  });
}
pileTable.addEventListener('contextmenu', event => event.preventDefault());
pile.addEventListener('keydown', event => {
  if (event.key === ' ') {
    event.preventDefault();
    if (!event.repeat) startPilePress({ keyboard: true });
  }
});
pile.addEventListener('keyup', event => {
  if (event.key !== ' ' || !pilePress?.keyboard) return;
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
$('lock-avatar-editing').onchange = ({ target }) => updatePrefs({ avatarEditingLocked: target.checked });
function start() {
  game = deal(prefs);
  id = newId();
  past = [];
  future = [];
  $('move-history').open = false;
  save();
  render();
}
const showNewGameDialog = GamesChestNewGameDialog.mount($('new-dialog'), { sharedWindow: true });
function setup(showVariants, opener) {
  $('players').value = prefs.players;
  $('deck').value = prefs.lowestRank;
  $('variant-fields').hidden = !showVariants;
  $('new-warning').hidden = isFinished(game) || !game.pile.length;
  clearTimeout(timer);
  showNewGameDialog({ opener, initialFocus: showVariants ? $('players') : undefined });
}
$('new').onclick = () => !isFinished(game) && game.pile.length ? setup(false, $('new')) : start();
$('variants').onclick = () => setup(true, $('variants'));
$('new-form').onsubmit = event => {
  event.preventDefault();
  prefs = { ...prefs, players: Number($('players').value), lowestRank: Number($('deck').value) };
  $('new-dialog').close();
  start();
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
const schema = { ...moveLimitSchema, options: {
  ...moveLimitSchema.options, avatarEditingLocked: value => typeof value === 'boolean'
} };
function parseBackup(source) {
  for (const candidate of [schema, moveLimitSchema, difficultySchema, namesSchema, paceSchema, legacySchema]) {
    try {
      const backup = GamesChestBackup.parse(source, candidate);
      return { ...backup, preferences: { ...defaults, ...backup.preferences } };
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
render();
