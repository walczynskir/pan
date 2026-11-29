import { chooseComputerMove, completionOrder, deal, difficulties, finishAtMoveLimit, isFinished, legalMoves, play, recordComputerChoice, showLastPlay, takeCards } from './engine.js?v=0.9.0';
import { direction, languages, rankLabel } from './locale.js';
import { text } from './pan-copy.js?v=0.9.8';
import { bindSettingsDialog } from './shared-settings.js';
import { applyTheme, featuredThemes, rewards, themes } from './themes.js?v=0.1.14';

const $ = id => document.getElementById(id);
const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
};
const boardKey = 'games-chest-pan.board.v1';
const profileKey = 'games-chest-pan.profile.v1';
const avatarKey = 'games-chest-pan.avatar.v1';
const installedAvatars = read(avatarKey, '');
let avatars = Array.isArray(installedAvatars) ? installedAvatars : [installedAvatars];
const avatarPresets = ['♠', '♥', '♦', '♣', '♛', '★'];
const avatarPortraits = {
  dragon: 'Smok', ninja: 'Ninja', detective: 'Detektyw',
  astronaut: 'Astronauta', artist: 'Artysta', robot: 'Robot'
};
let cropImage;
let cropDrag;
let avatarPlayer = 0;
let draftPhoto = '';
let photoRequest = 0;
const playerCounts = [2, 3, 4];
const lowestRanks = [7, 9];
const paces = {
  fast: { move: 280, take: 1100 },
  normal: { move: 700, take: 1700 },
  slow: { move: 1200, take: 2400 }
};
const moveLimits = [300, 600, 0];
const defaults = { finishInBackground: true, moveLimit: 300, difficulty: 'medium', pace: 'normal', showMoveHistory: false, names: ['', '', '', ''], language: 'pl', theme: 'sage', contrast: false, large: false, undo: false, players: 4, lowestRank: 9 };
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

const reset = createStatisticsReset('games-chest-pan.statistics.v1', '#progress-dialog',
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

function openGallery() {
  const countFormat = new Intl.NumberFormat(prefs.language);
  const tile = value => {
    const wrapper = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.disabled = !themeAvailable(value);
    if (prefs.theme === value) button.setAttribute('aria-current', 'true');
    const thumbnail = document.createElement('span');
    thumbnail.className = 'theme-thumbnail';
    thumbnail.setAttribute('aria-hidden', 'true');
    const frame = document.createElement('iframe');
    frame.tabIndex = -1;
    frame.loading = 'lazy';
    frame.title = t(themes[value]);
    frame.src = 'theme-preview.html?theme=' + value;
    thumbnail.append(frame);
    const name = document.createElement('strong');
    name.textContent = t(themes[value]);
    button.append(thumbnail, name);
    if (Object.hasOwn(rewards, value)) {
      const { goal, count, wins } = rewardProgress(value);
      const detail = document.createElement('small');
      const progress = countFormat.format(Math.min(goal, count)) + '/' + countFormat.format(goal);
      detail.textContent = progress + ' · ' + (wins ? copy()[9] : t('Ukończone partie')) + ' · ' +
        t(button.disabled ? 'Zablokowany' : 'Odblokowany');
      button.append(detail);
    }
    button.onclick = () => {
      updatePrefs({ theme: value });
      $('theme-gallery').close();
    };
    wrapper.append(button);
    return wrapper;
  };
  $('gallery-ordinary').replaceChildren(...Object.keys(themes).filter(value => !Object.hasOwn(rewards, value)).map(tile));
  $('gallery-rewards').replaceChildren(...Object.keys(rewards).map(tile));
  openDialog('theme-gallery');
}

function renderProgress() {
  const data = reset.records(Object.entries(results));
  const next = Object.keys(rewards).find(theme => !themeAvailable(theme));
  const reward = next ? { name: t(themes[next]), ...rewardProgress(next) } : null;
  GamesChestProgressBar(prefs.language, data.length, reward, () => [
    [t('Ukończone partie'), data.length],
    [copy()[9], data.filter(([, outcome]) => outcome === 'win').length],
    [t('Pozostałe miejsca'), data.filter(([, outcome]) => outcome === 'placed').length],
    [copy()[10], data.filter(([, outcome]) => outcome === 'loss').length],
    [t('Bez rozstrzygnięcia'), data.filter(([, outcome]) => outcome === 'unresolved').length]
  ], true);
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

function avatarFace(player, choice) {
  const photo = choice?.startsWith('data:image/');
  const portrait = Object.hasOwn(avatarPortraits, choice);
  const face = document.createElement(photo || portrait ? 'img' : 'span');
  face.setAttribute('aria-hidden', 'true');
  if (photo) {
    face.src = choice;
    face.alt = '';
  } else if (portrait) {
    face.src = 'avatars/' + choice + '.png';
    face.className = 'avatar-portrait';
    face.alt = '';
  } else if (avatarPresets.includes(choice)) {
    face.className = 'avatar-emblem';
    face.dataset.emblem = choice;
    face.textContent = choice;
  } else face.textContent = Array.from(playerName(player))[0]?.toLocaleUpperCase(prefs.language) ?? '';
  return face;
}

function renderAvatarPreview() {
  $('avatar-crop-controls').hidden = !cropImage;
  $('avatar-preview').classList.toggle('cropping', Boolean(cropImage));
  if (cropImage) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 192;
    $('avatar-preview').replaceChildren(canvas);
    drawAvatarCrop();
  } else $('avatar-preview').replaceChildren(avatarFace(avatarPlayer, draftPhoto));
  $('avatar-reset').disabled = !draftPhoto && !cropImage;
  for (const button of $('avatar-presets').children) {
    if (Object.hasOwn(avatarPortraits, button.dataset.emblem)) {
      button.setAttribute('aria-label', t(avatarPortraits[button.dataset.emblem]));
    }
    button.setAttribute('aria-pressed', String(button.dataset.emblem === draftPhoto));
  }
}

function chooseAvatarPreset(choice) {
  photoRequest++;
  cropImage = cropDrag = null;
  $('avatar-form').querySelector('[type=submit]').disabled = false;
  draftPhoto = choice;
  $('avatar-file').value = '';
  $('avatar-error').textContent = '';
  renderAvatarPreview();
}

function renderAvatar(node, player, length) {
  const edit = document.createElement('button');
  edit.type = 'button';
  edit.id = 'edit-avatar-' + player;
  edit.className = 'edit-avatar';
  edit.setAttribute('aria-label', t('Zmień awatar') + ' · ' + playerName(player));
  edit.setAttribute('aria-haspopup', 'dialog');
  edit.setAttribute('aria-controls', 'avatar-dialog');
  edit.append(avatarFace(player, avatars[player]));
  edit.onclick = () => {
    avatarPlayer = player;
    $('avatar-title').textContent = t('Zmień awatar') + ' · ' + playerName(player);
    chooseAvatarPreset(avatars[player] ?? '');
    openDialog('avatar-dialog');
  };
  node.replaceChildren(edit);
  const badge = document.createElement('span');
  badge.className = 'card-count';
  badge.setAttribute('role', 'img');
  const place = game.winner === player ? 1 : completionOrder(game).indexOf(player) + 1;
  const loser = game.loser === player;
  const label = loser ? 'Pan' : length ? t('Karty: {count}').replace('{count}', length) :
    place ? t('Miejsce {place}').replace('{place}', place) : t('Bez kart');
  badge.textContent = loser ? 'Pan' : length || (['🥇', '🥈', '🥉'][place - 1] ?? '–');
  badge.setAttribute('aria-label', label);
  badge.title = label;
  if (loser) badge.classList.add('pan-loser-label');
  node.append(badge);
}

function configureNameButton(button, player) {
  button.setAttribute('aria-label', t('Zmień imię gracza') + ' · ' + playerName(player));
  button.onclick = () => {
    editingPlayer = player;
    $('player-name-label').textContent = defaultName(player);
    const input = $('player-name-input');
    input.placeholder = defaultName(player);
    input.value = prefs.names[player];
    openDialog('name-dialog');
    input.select();
  };
}

let editingPlayer;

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
  $('taken-title').textContent = playerName(player) + ' · ' + t('Wzięte karty') + ' · ' + cards.length;
  $('taken-list').replaceChildren(...cards.map(card => {
    const item = document.createElement('li');
    item.append(cardView(card));
    return item;
  }));
  openDialog('taken-dialog');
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
  $('contrast').textContent = '◐ ' + t('Kontrast');
  $('contrast').setAttribute('aria-label', t('Wysoki kontrast'));
  $('contrast').setAttribute('aria-pressed', prefs.contrast);
  $('large').checked = prefs.large;
  $('show-history').checked = prefs.undo;
  $('show-move-history').checked = prefs.showMoveHistory;
  $('difficulty').value = prefs.difficulty;
  $('finish-mode').value = prefs.finishInBackground ? 'background' : 'watch';
  $('move-limit').value = String(prefs.moveLimit);
  $('play-pace').value = prefs.pace;
  $('language').value = prefs.language;
  const visibleThemes = featuredThemes.includes(prefs.theme) ? featuredThemes : [...featuredThemes, prefs.theme];
  $('theme').replaceChildren(...visibleThemes.map(key => new Option(t(themes[key]), key)), new Option(t('Więcej motywów…'), 'more'));
  $('theme').value = prefs.theme;
  const full = $('game-area').classList.contains('expanded');
  const fullLabel = t(full ? 'Wyjdź z pełnego ekranu' : 'Pełny ekran');
  $('fullscreen').setAttribute('aria-label', fullLabel);
  $('fullscreen').setAttribute('aria-pressed', full);
  $('fullscreen').querySelector('.fullscreen-label').textContent = fullLabel;
  $('undo').hidden = $('redo').hidden = !prefs.undo;
  $('undo').disabled = !past.length || isFinished(game);
  $('redo').disabled = !future.length || isFinished(game);
  const turn = !isFinished(game) && game.turn === 0;
  const { plays, take } = legalMoves(game);
  $('opponents').replaceChildren(...game.hands.slice(1).map((hand, offset) => {
    const seat = document.createElement('div');
    seat.className = 'seat';
    seat.classList.toggle('finished', !hand.length);
    seat.classList.toggle('pan-loser', game.loser === offset + 1);
    seat.classList.toggle('current', !isFinished(game) && game.turn === offset + 1);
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
    const edit = document.createElement('button');
    edit.id = 'edit-name-' + (offset + 1);
    edit.type = 'button';
    edit.className = 'edit-name';
    edit.textContent = '✎';
    edit.setAttribute('aria-haspopup', 'dialog');
    edit.setAttribute('aria-controls', 'name-dialog');
    configureNameButton(edit, offset + 1);
    caption.append(name, edit);
    seat.append(avatar, caption, handFan(hand, offset + 1), move);
    return seat;
  }));
  renderPile(turn && take > 0);
  $('your-name').textContent = playerName(0);
  configureNameButton($('edit-name-0'), 0);
  const orderedHand = game.hands[0].slice().sort(compareRanks);
  renderAvatar($('your-avatar'), 0, orderedHand.length);
  const yourSeat = $('your-fan').closest('.seat');
  yourSeat.classList.toggle('finished', !orderedHand.length);
  yourSeat.classList.toggle('current', turn);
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
  window.GameVictory?.(isFinished(game) && humanWon(), t('Wygrywasz!'), $('table'));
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

function renderMatchResult() {
  const finished = isFinished(game);
  $('match-result').hidden = !finished;
  if (!finished) return;
  const order = completionOrder(game);
  const winner = game.winner ?? order[0];
  const place = game.loser === 0 ? game.hands.length : game.winner === 0 ? 1 : order.indexOf(0) + 1;
  $('match-result-winner').textContent = winner == null ? t('Bez rozstrzygnięcia') :
    winner === 0 ? t('Wygrywasz!') : t('Wygrywa') + ' · ' + playerName(winner);
  $('match-result-player').textContent = place ? t('Twoje miejsce') + ' · ' + place : t('Twoje miejsce') + ' · ' + t('Bez rozstrzygnięcia');
  $('match-result-pan').hidden = game.loser == null;
  $('match-result-pan').textContent = game.loser == null ? '' : t('Pan: {player}').replace('{player}', playerName(game.loser));
  const limitNote = $('match-result-limit');
  limitNote.hidden = !game.endReason;
  limitNote.textContent = t(game.endReason === 'move-limit-draw' ? 'Remis między pozostałymi graczami' :
    game.loser != null ? 'Osiągnięto limit ruchów. Przegranego wylosowano.' :
      'Osiągnięto limit ruchów. Przyznane miejsca zostają.');
}

function scheduleComputer() {
  clearTimeout(timer);
  if (!moveChoice && !pilePress && $('pile-preview').hidden && !document.querySelector('dialog[open]') && !isFinished(game) && game.turn !== 0) {
    if (!game.hands[0].length && prefs.finishInBackground) timer = setTimeout(computerBatch, 16);
    else timer = setTimeout(computerMove, paces[prefs.pace][game.lastMove?.take ? 'take' : 'move']);
  }
}

function updatePrefs(changes) { prefs = { ...prefs, ...changes }; save(); render(); }
$('language').onchange = event => updatePrefs({ language: event.target.value });
$('theme').onchange = event => {
  const value = event.target.value;
  if (value === 'more') {
    event.target.value = prefs.theme;
    openGallery();
  } else if (themeAvailable(value)) updatePrefs({ theme: value });
};
$('contrast').onclick = () => updatePrefs({ contrast: !prefs.contrast });
$('large').onchange = event => updatePrefs({ large: event.target.checked });
$('show-history').onchange = event => updatePrefs({ undo: event.target.checked });
$('move-history').addEventListener('toggle', renderHistory);
$('show-move-history').onchange = event => updatePrefs({ showMoveHistory: event.target.checked });
$('difficulty').onchange = event => updatePrefs({ difficulty: event.target.value });
$('finish-mode').onchange = event => updatePrefs({ finishInBackground: event.target.value === 'background' });
$('move-limit').onchange = event => updatePrefs({ moveLimit: Number(event.target.value) });
$('play-pace').onchange = event => updatePrefs({ pace: event.target.value });
bindSettingsDialog($('settings'), $('settings-button'));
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
  if (event.target.closest('.edit-avatar')) { closeMoveChoice(); return; }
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
  if (expanded) $('game-area').scrollTop = 0;
  render();
};
document.addEventListener('keydown', event => {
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

function openDialog(dialog) { clearTimeout(timer); $(dialog).showModal(); }
for (const dialog of document.querySelectorAll('dialog')) dialog.addEventListener('close', render);
$('taken-dialog').addEventListener('close', () => {
  const seat = takenPlayer === 0 ? $('your-last-move') : $('opponents').children[takenPlayer - 1];
  seat?.querySelector('.taken-label')?.focus({ preventScroll: true });
});
for (const button of document.querySelectorAll('[data-close]')) button.onclick = () => button.closest('dialog').close();
$('theme-gallery').addEventListener('close', () => $('theme').focus({ preventScroll: true }));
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

$('help-button').onclick = () => openDialog('help');
$('settings-button').onclick = () => openDialog('settings');
function avatarCropGeometry() {
  const { naturalWidth: width, naturalHeight: height } = cropImage;
  const size = Math.min(width, height) * 100 / $('avatar-zoom').valueAsNumber;
  return { size, horizontal: width - size, vertical: height - size };
}

function drawAvatarCrop() {
  const canvas = $('avatar-preview').firstElementChild;
  const { size, horizontal, vertical } = avatarCropGeometry();
  canvas.getContext('2d').drawImage(cropImage,
    horizontal * $('avatar-x').valueAsNumber / 100, vertical * $('avatar-y').valueAsNumber / 100,
    size, size, 0, 0, canvas.width, canvas.height);
}

for (const id of ['avatar-zoom', 'avatar-x', 'avatar-y']) $(id).oninput = drawAvatarCrop;
const cropPreview = $('avatar-preview');
cropPreview.onpointerdown = event => {
  if (!cropImage || !event.isPrimary || event.button !== 0) return;
  cropDrag = { id: event.pointerId, x: event.clientX, y: event.clientY };
  cropPreview.setPointerCapture(event.pointerId);
};
cropPreview.onpointermove = event => {
  if (cropDrag?.id !== event.pointerId) return;
  const { size, horizontal, vertical } = avatarCropGeometry();
  const scale = size / cropPreview.clientWidth;
  if (horizontal) $('avatar-x').valueAsNumber -= (event.clientX - cropDrag.x) * scale * 100 / horizontal;
  if (vertical) $('avatar-y').valueAsNumber -= (event.clientY - cropDrag.y) * scale * 100 / vertical;
  cropDrag = { id: event.pointerId, x: event.clientX, y: event.clientY };
  drawAvatarCrop();
};
cropPreview.onlostpointercapture = () => { cropDrag = null; };

$('avatar-file').onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  const request = ++photoRequest;
  const submit = $('avatar-form').querySelector('[type=submit]');
  submit.disabled = true;
  const extension = file.name.split('.').at(-1).toLowerCase();
  const fileTypes = { jpg: 'jpeg', jpeg: 'jpeg', jfif: 'jpeg', png: 'png', webp: 'webp',
    gif: 'gif', avif: 'avif', heic: 'heic', heif: 'heif', bmp: 'bmp' };
  const type = Object.hasOwn(fileTypes, extension) ? fileTypes[extension] : '';
  const source = type && !file.type.startsWith('image/') ? file.slice(0, file.size, 'image/' + type) : file;
  const url = URL.createObjectURL(source);
  try {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
      image.src = url;
    });
    if (request !== photoRequest) return;
    cropImage = image;
    draftPhoto = '';
    $('avatar-zoom').value = 100;
    $('avatar-x').value = $('avatar-y').value = 50;
    $('avatar-error').textContent = '';
    renderAvatarPreview();
  } catch {
    if (request === photoRequest) {
      $('avatar-file').value = '';
      $('avatar-error').textContent = t('Nie udało się wczytać tego pliku. Spróbuj użyć JPG lub PNG.');
    }
  } finally {
    URL.revokeObjectURL(url);
    if (request === photoRequest) submit.disabled = false;
  }
};
$('avatar-presets').replaceChildren(...[...Object.keys(avatarPortraits), ...avatarPresets].map(emblem => {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.emblem = emblem;
  if (Object.hasOwn(avatarPortraits, emblem)) {
    button.append(avatarFace(0, emblem));
    button.setAttribute('aria-label', t(avatarPortraits[emblem]));
  } else button.textContent = emblem;
  button.onclick = () => chooseAvatarPreset(emblem);
  return button;
}));
$('avatar-reset').onclick = () => chooseAvatarPreset('');
$('avatar-form').onsubmit = event => {
  event.preventDefault();
  try {
    if (cropImage) draftPhoto = cropPreview.firstElementChild.toDataURL('image/webp', .82);
    const next = Array.from({ length: 4 }, (_, index) => index === avatarPlayer ? draftPhoto : (avatars[index] ?? ''));
    localStorage.setItem(avatarKey, JSON.stringify(next));
    avatars = next;
    $('avatar-dialog').close();
    render();
  } catch { $('avatar-error').textContent = t('Nie udało się zapisać partii.'); }
};
$('avatar-dialog').addEventListener('close', () => {
  photoRequest++;
  cropImage = cropDrag = null;
  $('avatar-form').querySelector('[type=submit]').disabled = false;
  $('edit-avatar-' + avatarPlayer)?.focus({ preventScroll: true });
  scheduleComputer();
});

$('name-form').onsubmit = event => {
  event.preventDefault();
  const names = prefs.names.slice();
  names[editingPlayer] = $('player-name-input').value.trim();
  prefs = { ...prefs, names };
  save();
  $('name-dialog').close();
};
$('name-dialog').addEventListener('close', () => {
  $('edit-name-' + editingPlayer)?.focus({ preventScroll: true });
});

function start() {
  game = deal(prefs);
  id = newId();
  past = [];
  future = [];
  $('move-history').open = false;
  save();
  render();
}
function setup(showVariants) {
  $('players').value = prefs.players;
  $('deck').value = prefs.lowestRank;
  $('variant-fields').hidden = !showVariants;
  $('new-warning').hidden = isFinished(game) || !game.pile.length;
  openDialog('new-dialog');
}
$('new').onclick = () => !isFinished(game) && game.pile.length ? setup(false) : start();
$('variants').onclick = () => setup(true);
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
const schema = { ...difficultySchema, options: {
  ...difficultySchema.options,
  finishInBackground: value => typeof value === 'boolean',
  moveLimit: value => moveLimits.includes(value)
} };
function parseBackup(source) {
  for (const candidate of [schema, difficultySchema, namesSchema, paceSchema, legacySchema]) {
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
let pending;
$('backup-file').onchange = async event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  try {
    if (file.size > GamesChestBackup.maxBytes) throw new Error('size');
    pending = parseBackup(await file.text());
    $('import-title').textContent = copy()[5];
    $('import-note').textContent = copy()[6];
    $('restore').textContent = copy()[8];
    openDialog('confirm-import');
  } catch { $('backup-status').textContent = preferencesTransferStrings[prefs.language][8]; }
};
$('confirm-import').addEventListener('close', () => {
  if ($('confirm-import').returnValue === 'restore' && pending) {
    results = { ...pending.progress.results, ...results };
    const config = pending.preferences;
    updatePrefs({ ...config, theme: themeAvailable(config.theme) ? config.theme : prefs.theme });
    $('backup-status').textContent = saveFailed ? preferencesTransferStrings[prefs.language][12] : copy()[4];
  }
  pending = null;
  $('confirm-import').returnValue = '';
});
save();
render();
