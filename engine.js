export const OPENING_CARD = '9♥';
const suits = ['♣', '♦', '♠', '♥'];
const ranks = ['7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const rank = card => ranks.indexOf(card.slice(0, -1));

export function deal({ players = 4, lowestRank = 9 } = {}, random = Math.random) {
  if (![2, 3, 4].includes(players) || ![7, 9].includes(lowestRank)) {
    throw new RangeError('Unsupported player count or deck');
  }
  const deck = ranks.slice(rank(String(lowestRank) + '♣')).flatMap(value => suits.map(suit => value + suit));
  const removed = players === 3 && lowestRank === 7 ? deck.splice(0, 2) : [];
  const openingCard = lowestRank + '♥';
  for (let index = deck.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [deck[index], deck[other]] = [deck[other], deck[index]];
  }
  const handSize = deck.length / players;
  const hands = Array.from({ length: players }, (_, index) => deck.slice(index * handSize, (index + 1) * handSize));
  return { hands, removed, pile: [], turn: hands.findIndex(hand => hand.includes(openingCard)), openingCard, loser: null, finishOrder: [] };
}

export function isFinished(state) {
  return state.loser != null || state.winner != null || Boolean(state.endReason);
}

export function completionOrder(state) {
  if (state.finishOrder) return state.finishOrder;
  const lastPlay = new Map();
  state.moves?.forEach((move, index) => {
    if (move.cards?.length) lastPlay.set(move.player, index);
  });
  const completed = state.hands.flatMap((hand, player) => hand.length ? [] : [player]);
  const known = completed.filter(player => lastPlay.has(player))
    .sort((a, b) => lastPlay.get(a) - lastPlay.get(b));
  return Array(completed.length - known.length).fill(null).concat(known);
}

function nextActivePlayer({ hands, turn }) {
  for (let offset = 1; offset <= hands.length; offset++) {
    const player = (turn + offset) % hands.length;
    if (hands[player].length) return player;
  }
}

export function legalMoves(state) {
  const { hands, pile, turn, openingCard = OPENING_CARD } = state;
  if (isFinished(state) || !hands[turn].length) return { plays: [], take: 0, takeAll: 0 };
  if (!pile.length) return { plays: [[openingCard]], take: 0, takeAll: 0 };

  const minimum = rank(pile.at(-1));
  const playable = hands[turn].filter(card => rank(card) >= minimum);
  const plays = playable.map(card => [card]);
  for (let value = minimum; value < ranks.length; value++) {
    const matching = playable.filter(card => rank(card) === value);
    const openingSet = matching.length === 3 && value === rank(openingCard) &&
      pile.length === 1 && pile[0] === openingCard;
    if (matching.length === 4 || openingSet) plays.push(matching);
  }
  const takeAll = pile.length - 1;
  return { plays, take: Math.min(3, takeAll), takeAll };
}

export function play(state, cards) {
  const { plays } = legalMoves(state);
  if (!Array.isArray(cards) || new Set(cards).size !== cards.length ||
      !plays.some(legal => legal.length === cards.length && cards.every(card => legal.includes(card)))) return false;
  const { turn, hands, pile } = state;
  state.finishOrder ??= completionOrder(state);
  hands[turn] = hands[turn].filter(card => !cards.includes(card));
  pile.push(...cards);
  if (!hands[turn].length) {
    state.finishOrder.push(turn);
    const active = hands.flatMap((hand, player) => hand.length ? [player] : []);
    if (active.length === 1) {
      state.loser = active[0];
      return true;
    }
  }
  state.turn = nextActivePlayer(state);
  return true;
}

export function takeCards(state, all = false) {
  const { take, takeAll } = legalMoves(state);
  const count = all ? takeAll : take;
  if (!count) return false;
  state.hands[state.turn].push(...state.pile.splice(-count));
  state.turn = nextActivePlayer(state);
  return true;
}

export const difficulties = ['easy', 'medium', 'hard'];

function lowPlay(plays) {
  return plays.reduce((best, cards) => cards.length > best.length ||
    (cards.length === best.length && rank(cards[0]) < rank(best[0])) ? cards : best);
}

function knownDraws(state, pool) {
  const owner = new Map();
  for (const move of state.moves ?? []) {
    for (const card of move.takenCards ?? []) owner.set(card, move.player);
    for (const card of move.cards ?? []) owner.delete(card);
  }
  const known = state.hands.map(() => []);
  for (const [card, player] of owner) {
    if (player !== state.turn && pool.has(card)) known[player].push(card);
  }
  return known.map((cards, player) => cards.length <= state.hands[player].length ? cards : []);
}

function tacticalMoves(state) {
  const { plays, take, takeAll } = legalMoves(state);
  const finish = plays.find(cards => cards.length === state.hands[state.turn].length);
  if (finish) return [finish];
  const moves = uniqueRankPlays(plays);
  if (take) moves.push(null);
  if (takeAll > take) moves.push([]);
  return moves;
}

function simulate(state, move) {
  const next = { ...state, hands: state.hands.map(hand => hand.slice()), pile: state.pile.slice(), finishOrder: state.finishOrder.slice() };
  if (move?.length) play(next, move);
  else takeCards(next, move !== null);
  return next;
}

function playableQuartets(hand, top) {
  const counts = Array(ranks.length).fill(0);
  for (const card of hand) counts[rank(card)]++;
  return counts.slice(top).filter(count => count === 4).length;
}

function evaluatePosition(state, player) {
  const hand = state.hands[player];
  const place = state.finishOrder.indexOf(player);
  if (place >= 0) return 20;
  if (state.loser === player) return -20;
  const top = rank(state.pile.at(-1) ?? state.openingCard);
  const strength = cards => cards.reduce((sum, card) => sum + rank(card), 0);
  const blocked = hand.filter(card => rank(card) < top).length;
  const opponents = state.hands.filter((cards, index) => index !== player && cards.length);
  const smallest = Math.min(...opponents.map(cards => cards.length));
  const ready = hand.length === 1 && blocked === 0;
  const quartetValue = playableQuartets(hand, top) - Math.max(...opponents.map(cards => playableQuartets(cards, top)));
  const estimate = (smallest - hand.length) * .55 + strength(hand) * .075 - blocked * .26 + quartetValue * .45
    + (ready ? (state.turn === player ? 4 : 1) : 0);
  return Math.max(-14, Math.min(6, estimate));
}

function duelValue(state, player, depth, budget, alpha, beta) {
  const value = evaluatePosition(state, player);
  if (!depth || --budget.nodes < 0 || isFinished(state)) return value;
  const moves = tacticalMoves(state);
  if (!moves.length) return value;
  const maximize = state.turn === player;
  let best = maximize ? -Infinity : Infinity;
  for (const move of moves) {
    const score = duelValue(simulate(state, move), player, depth - 1, budget, alpha, beta);
    if (maximize) {
      best = Math.max(best, score);
      alpha = Math.max(alpha, best);
    } else {
      best = Math.min(best, score);
      beta = Math.min(beta, best);
    }
    if (alpha >= beta) break;
  }
  return best;
}

function highCardValue(cards) {
  return cards.reduce((sum, card) => sum + Math.max(0, rank(card) - 4), 0);
}

function drawValue(state, count) {
  const top = rank(state.pile.at(-1));
  const exposed = rank(state.pile.at(-1 - count));
  const opponents = state.hands.filter((hand, index) => index !== state.turn && hand.length);
  let stillBlocked = 0;
  let freed = 0;
  for (const hand of opponents) {
    const lowest = Math.min(...hand.map(rank));
    if (lowest < exposed) stillBlocked++;
    else if (lowest < top) freed++;
  }
  const drawn = state.pile.slice(-count);
  const hand = state.hands[state.turn];
  const newSets = playableQuartets(hand.concat(drawn), exposed) - playableQuartets(hand, exposed);
  const strength = highCardValue(drawn);
  return newSets * 4 + strength * (.38 + .48 * stillBlocked / opponents.length) - count * .35
    - 7 * freed / opponents.length;
}

function controlValue(state, move, next) {
  const player = state.turn;
  if (next.finishOrder.includes(player)) return 0;
  if (!move?.length) return drawValue(state, state.pile.length - next.pile.length);

  const minimum = rank(next.pile.at(-1));
  const spent = Math.max(0, rank(move[0]) - 5) * move.length;
  const reply = next.hands[next.turn];
  if (rank(move[0]) < ranks.length - 3) {
    const hand = next.hands[player];
    // Unload a low singleton before trying to strand the opponent's copies.
    const lowest = Math.min(...state.hands[player].map(rank));
    const opponentCopies = reply.filter(card => rank(card) === minimum).length;
    const canRaise = hand.some(card => rank(card) === minimum + 1);
    return minimum === lowest && !hand.some(card => rank(card) === minimum) &&
      opponentCopies >= 2 && canRaise ? 2 : 0;
  }
  const canPlay = reply.some(card => rank(card) >= minimum);
  const offered = highCardValue(next.pile.slice(-3));
  // A forced pickup is attractive only if we are not handing over control.
  const gift = Math.max(0, offered - 2) * (canPlay ? .65 : 1);
  const hand = next.hands[player];
  const lastAce = rank(move[0]) === ranks.length - 1 && !hand.some(card => rank(card) === ranks.length - 1);
  const lastHigh = !hand.some(card => rank(card) >= ranks.length - 2);
  const reserveCost = (lastAce ? 1.5 : 0) + (lastHigh ? 2 : 0);
  const { take, takeAll } = legalMoves(next);
  // Score both forms of pickup from the receiving player's perspective.
  const pickupValue = Math.max(0, ...[take, takeAll].filter(Boolean).map(count => {
    const exposed = rank(next.pile.at(-1 - count));
    const collected = reply.concat(next.pile.slice(-count));
    const newSets = playableQuartets(collected, exposed) - playableQuartets(reply, exposed);
    return Math.max(newSets * 5, drawValue(next, count));
  }));
  const giveaway = pickupValue + (!canPlay ? spent : .35 * spent);
  const cost = gift + reserveCost + giveaway;
  if (!canPlay) return .45 * spent - cost;
  const cheapest = Math.min(...reply.map(rank).filter(value => value >= minimum));
  const lower = state.hands[player].some(card => rank(card) < minimum && rank(card) >= rank(state.pile.at(-1)));
  // Keeping a cheaper play in hand only pays when the higher card buys control.
  return (cheapest > minimum && reply.length > 1 ? -.2 * spent : -(lower ? 1.1 : .65) * spent) - cost;
}

function duelPressure(state, next, move) {
  if (!move?.length || rank(move[0]) !== ranks.length - 1) return 0;
  const opponent = next.hands[next.turn];
  const previousTop = rank(state.pile.at(-1));
  if (opponent.some(card => rank(card) < previousTop)) return 0;
  const replies = opponent.filter(card => rank(card) === ranks.length - 1).length;
  if (replies < 2 || replies * 2 >= opponent.length) return 0;

  const { take, takeAll } = legalMoves(next);
  if (take < 3) return 0;
  // An ace can interrupt a free run even if the opponent chooses to collect it.
  // Check that either pickup leaves them with low cards we can cover immediately.
  const trapped = Math.min(...[take, takeAll].map(count => {
    const drawn = next.pile.slice(-count);
    const exposed = rank(next.pile.at(-1 - count));
    const followUps = next.hands[state.turn].map(rank)
      .filter(value => value >= exposed && value < ranks.length - 2);
    const ceiling = Math.max(...followUps);
    return drawn.filter(card => rank(card) < ceiling).length;
  }));
  return trapped >= 2 ? 9 * trapped : 0;
}

function rolloutMove(state, plays, take, takeAll) {
  const hand = state.hands[state.turn];
  const usual = plays.length ? lowPlay(plays) : null;
  if (!take || usual?.length === hand.length) return usual;

  const counts = Array(ranks.length).fill(0);
  for (const card of hand) counts[rank(card)]++;
  const top = rank(state.pile.at(-1));
  const stranded = counts.slice(0, top).reduce((sum, count) => sum + count, 0);
  let best = usual;
  let bestValue = usual ? usual.length - stranded * .7 : -2;
  for (const count of new Set([take, takeAll])) {
    const newTop = rank(state.pile.at(-1 - count));
    const unlocked = counts.slice(newTop, top).reduce((sum, cards) => sum + cards, 0);
    const value = unlocked * 1.25 + drawValue(state, count);
    if (value > bestValue) {
      best = count > take ? [] : null;
      bestValue = value;
    }
  }
  return best;
}

function bestSampledMove(state, candidates, random) {
  const { turn, pile, hands, openingCard = OPENING_CARD } = state;
  const visible = new Set([...hands[turn], ...pile, ...(state.removed ?? [])]);
  const pool = new Set(ranks.slice(rank(openingCard)).flatMap(value =>
    suits.map(suit => value + suit)).filter(card => !visible.has(card)));
  const known = knownDraws(state, pool);
  const assigned = new Set(known.flat());
  const hidden = [...pool].filter(card => !assigned.has(card));
  const wins = candidates.map(() => 0);
  const duel = hands.filter(hand => hand.length).length === 2 &&
    hidden.length === hands.reduce((sum, hand, player) => sum + (player === turn ? 0 : hand.length - known[player].length), 0);
  for (let trial = 0; trial < (duel ? 1 : 12); trial++) {
    const deck = hidden.slice();
    for (let index = duel ? 0 : deck.length - 1; index > 0; index--) {
      const other = Math.floor(random() * (index + 1));
      [deck[index], deck[other]] = [deck[other], deck[index]];
    }
    let cursor = 0;
    const sampled = hands.map((hand, player) => {
      if (player === turn) return hand;
      const length = hand.length - known[player].length;
      const cards = known[player].concat(deck.slice(cursor, cursor + length));
      cursor += length;
      return cards;
    });
    const position = { hands: sampled, pile, turn, openingCard, loser: null, finishOrder: completionOrder(state) };
    candidates.forEach((move, index) => {
      const sim = simulate(position, move);
      const control = controlValue(position, move, sim);
      if (duel) {
        const outcome = duelValue(sim, turn, 5, { nodes: 150 }, -Infinity, Infinity);
        const pressure = outcome > -20 ? duelPressure(position, sim, move) : 0;
        wins[index] = outcome + control + pressure;
        return;
      }
      let earlyPosition = 0;
      let ownTurnSeen = false;
      let donatedStrength = 0;
      const playedHigh = Boolean(move?.length && highCardValue(move));
      for (let step = 0; step < 44 && !isFinished(sim) && sim.hands[turn].length; step++) {
        const { plays: replies, take, takeAll } = legalMoves(sim);
        if (sim.turn === turn && !ownTurnSeen) {
          const hand = sim.hands[turn];
          const minimum = rank(sim.pile.at(-1));
          const blocked = hand.filter(card => rank(card) < minimum).length;
          earlyPosition = -blocked * .4 + playableQuartets(hand, minimum) * .65;
          if (!replies.length) earlyPosition -= hand.length === 1 ? 2 : .65;
          ownTurnSeen = true;
        }
        const reply = sim.turn === turn || trial % 2
          ? rolloutMove(sim, replies, take, takeAll)
          : replies.length ? lowPlay(replies) : null;
        if (reply?.length) play(sim, reply);
        else {
          const count = reply === null ? take : takeAll;
          if (count && playedHigh && !ownTurnSeen) {
            donatedStrength += highCardValue(sim.pile.slice(-count));
          }
          if (!takeCards(sim, reply !== null)) break;
        }
      }
      const place = sim.finishOrder.indexOf(turn);
      const outcome = place >= 0 ? 8 :
        sim.loser === turn ? -28 : 2 - sim.hands[turn].length / 3 +
          playableQuartets(sim.hands[turn], rank(sim.pile.at(-1))) * .35;
      wins[index] += outcome + earlyPosition + control - .5 * donatedStrength;
    });
  }
  const best = Math.max(...wins);
  return candidates[wins.indexOf(best)];
}

function uniqueRankPlays(plays) {
  return plays.slice().sort((a, b) => b.length - a.length || rank(a[0]) - rank(b[0]))
    .filter((cards, index, sorted) => index === 0 ||
      cards.length !== sorted[index - 1].length || rank(cards[0]) !== rank(sorted[index - 1][0]));
}

function computerPosition({ turn, pile, hands }) {
  const encode = cards => cards.map(card => 'abcdefghijklmnopqrstuvwxyzABCDEF'[rank(card) * 4 + suits.indexOf(card.at(-1))]).join('');
  return [turn, encode(pile), ...hands.map(hand => encode(hand.slice().sort()))].join('/');
}

function mediumDuelBlock(state, plays, take, takeAll) {
  // In a duel the only unseen card belongs to the last opponent.
  const active = state.hands.filter(hand => hand.length);
  if (active.length !== 2 || active.find(hand => hand !== state.hands[state.turn]).length !== 1) return undefined;
  const visible = new Set([...state.hands[state.turn], ...state.pile, ...(state.removed ?? [])]);
  const firstRank = rank(state.openingCard ?? OPENING_CARD);
  const unseen = ranks.slice(firstRank).flatMap(value => suits.map(suit => value + suit))
    .filter(card => !visible.has(card));
  if (unseen.length !== 1) return undefined;
  const rivalRank = rank(unseen[0]);
  const block = plays.find(cards => rank(cards[0]) > rivalRank);
  if (block) return block;
  if (take && rank(state.pile.at(-1 - take)) > rivalRank) return null;
  if (takeAll > take && rank(state.pile.at(-1 - takeAll)) > rivalRank) return [];
  return undefined;
}

function pickComputerMove(state, difficulty, seen, random) {
  const { plays, take, takeAll } = legalMoves(state);
  const finish = plays.find(cards => cards.length === state.hands[state.turn].length);
  if (finish) return finish;

  let candidates = uniqueRankPlays(plays);
  if (difficulty === 'medium' && !seen.length) {
    const block = mediumDuelBlock(state, candidates, take, takeAll);
    if (block !== undefined) return block;
  }

  // null takes three; an empty array takes every card above the opener.
  if (take && (difficulty === 'hard' || seen.length || !candidates.length)) candidates.push(null);
  if (takeAll > take && (difficulty === 'hard' || seen.length)) candidates.push([]);
  const alternatives = candidates.filter(move => !seen.includes(JSON.stringify(move)));
  if (alternatives.length) candidates = alternatives;
  if (candidates.length < 2) return candidates[0];
  if (difficulty === 'easy') return candidates[Math.floor(random() * candidates.length)];
  return difficulty === 'hard' ? bestSampledMove(state, candidates, random) : candidates[0];
}

export function chooseComputerMove(state, difficulty, random = Math.random) {
  const position = computerPosition(state);
  const tried = state.computerChoices?.find(entry => entry.position === position)?.tried ?? [];
  const move = pickComputerMove(state, difficulty, tried, random);
  if (move === undefined) return {};
  return { ...(move?.length ? { cards: move } : { all: move !== null }), position, action: JSON.stringify(move) };
}

export function recordComputerChoice(state, { position, action }) {
  const recent = state.computerChoices ?? [];
  const tried = recent.find(entry => entry.position === position)?.tried ?? [];
  // Keep only recent positions so long games and undo snapshots stay bounded.
  state.computerChoices = [...recent.filter(entry => entry.position !== position).slice(-95),
    { position, tried: tried.includes(action) ? [action] : [...tried, action] }];
}

export function finishAtMoveLimit(state, limit, random = Math.random) {
  if (!isFinished(state) && limit > 0 && (state.moves?.length ?? 0) >= limit) {
    state.endReason = 'move-limit';
    const remaining = state.hands.flatMap((hand, player) => hand.length ? [player] : []);
    if (!state.hands[0].length && remaining.length >= 2) {
      const roll = random();
      if (roll < .2) state.endReason = 'move-limit-draw';
      else state.loser = remaining[Math.min(remaining.length - 1, Math.floor((roll - .2) / .8 * remaining.length))];
    }
    return true;
  }
  return false;
}

export function showLastPlay(state, player) {
  if (state.hands[player].length) return true;
  const moves = state.moves ?? [];
  const lastPlay = moves.findLastIndex(move => move.player === player && move.cards?.length);
  return lastPlay < 0 || !moves.slice(lastPlay + 1).some(move => move.player === 0 && move.cards?.length);
}
