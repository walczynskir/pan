import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chooseComputerMove, completionOrder, deal, finishAtMoveLimit, isFinished, legalMoves, OPENING_CARD, play, recordComputerChoice, showLastPlay, takeCards } from '../dist/engine.js';

test('all six setups deal equal hands and the owner of the lowest heart opens', () => {
  for (const players of [2, 3, 4]) {
    for (const lowestRank of [7, 9]) {
      const game = deal({ players, lowestRank }, () => .31);
      assert.equal(new Set(game.hands.map(hand => hand.length)).size, 1);
      assert.equal(new Set([...game.hands.flat(), ...game.removed]).size, lowestRank === 7 ? 32 : 24);
      assert.ok(game.hands[game.turn].includes(lowestRank + '♥'));
      assert.equal(takeCards(game), false);
      assert.ok(play(game, [lowestRank + '♥']));
      assert.equal(game.pile[0], lowestRank + '♥');
    }
  }
});

test('players can match ranks, play all four, take voluntarily, and finish with the last player holding cards', () => {
  const game = { hands: [['10♣', '9♣'], ['10♦', 'J♥']], pile: [OPENING_CARD, '10♠'], turn: 0, winner: null };
  assert.equal(play(game, ['9♣']), false);
  assert.ok(takeCards(game));
  assert.deepEqual(game.pile, [OPENING_CARD]);
  assert.ok(play(game, ['10♦']));
  const four = ['J♣', 'J♦', 'J♠', 'J♥'];
  game.hands[0] = four;
  assert.equal(play(game, four.slice(0, 2)), false);
  assert.ok(play(game, four));
  assert.equal(game.loser, 1);
  assert.ok(isFinished(game));
  assert.deepEqual(legalMoves(game), { plays: [], take: 0, takeAll: 0 });
});

test('taking three leaves the opener at the bottom and advances the turn', () => {
  const game = {
    hands: [['9♣'], ['A♣']], pile: [OPENING_CARD, '10♥', 'J♥', 'Q♥', 'A♥'], turn: 0, winner: null
  };
  assert.deepEqual(legalMoves(game), { plays: [], take: 3, takeAll: 4 });
  assert.ok(takeCards(game));
  assert.deepEqual(game.pile, [OPENING_CARD, '10♥']);
  assert.equal(game.turn, 1);
});

test('the longer deck starts at 7♥ and permits an equal or higher card', () => {
  const game = { hands: [['7♠', '8♥'], ['A♥']], pile: ['7♥'], turn: 0, winner: null };
  assert.ok(play(game, ['7♠']));
  assert.equal(game.pile[0], '7♥');
});

test('taking the whole pile leaves the opener and transfers exactly the other cards', () => {
  for (const openingCard of ['7♥', OPENING_CARD]) {
    const cards = ['10♥', 'J♥', 'Q♥', 'A♥'];
    const game = { hands: [['9♣'], ['A♣']], pile: [openingCard, ...cards], openingCard, turn: 0, winner: null };
    assert.ok(takeCards(game, true));
    assert.deepEqual(game.pile, [openingCard]);
    assert.deepEqual(game.hands[0], ['9♣', ...cards]);
    assert.equal(game.turn, 1);
    assert.equal(takeCards(game, true), false);
  }
});

test('hard searches without reading hidden hands or mutating the game', () => {
  const game = deal({ players: 4 }, () => .31);
  assert.ok(play(game, [game.openingCard]));
  const before = structuredClone(game);
  const choice = chooseComputerMove(game, 'hard', () => .31);
  assert.deepEqual(game, before);
  const { plays, take, takeAll } = legalMoves(game);
  if (choice.cards) assert.ok(plays.some(cards => cards.join() === choice.cards.join()));
  else assert.ok(choice.all ? takeAll : take);
  const first = (game.turn + 1) % game.hands.length;
  const second = (game.turn + 2) % game.hands.length;
  [game.hands[first], game.hands[second]] = [game.hands[second], game.hands[first]];
  assert.equal(chooseComputerMove(game, 'hard', () => .31).action, choice.action);
});

test('the last card of a finished player remains until the human plays a card', () => {
  const game = {
    hands: [['A♣'], [], ['K♣']],
    moves: [{ player: 1, cards: ['10♣'] }, { player: 2, cards: ['J♣'] }, { player: 0, take: 2 }]
  };
  assert.ok(showLastPlay(game, 1));
  game.moves.push({ player: 0, cards: ['A♣'] });
  assert.ok(!showLastPlay(game, 1));
  assert.ok(showLastPlay(game, 2));
});

test('going out skips that player and leaves the other players in the game', () => {
  const game = {
    hands: [['10♣'], ['J♣'], ['9♦', 'A♠'], ['9♠', 'Q♣']],
    pile: [OPENING_CARD], turn: 0, loser: null
  };
  assert.ok(play(game, ['10♣']));
  assert.ok(!isFinished(game));
  assert.equal(game.turn, 1);
  assert.ok(play(game, ['J♣']));
  assert.ok(!isFinished(game));
  assert.equal(game.turn, 2);
  assert.ok(takeCards(game));
  assert.equal(game.turn, 3);
  assert.ok(play(game, ['9♠']));
  assert.equal(game.turn, 2);
  assert.ok(play(game, ['9♦']));
  assert.ok(play(game, ['Q♣']));
  assert.equal(game.loser, 2);
  assert.deepEqual(completionOrder(game), [0, 1, 3]);
  assert.ok(isFinished(game));
  assert.ok(!takeCards(game));
});

test('a completed game from the previous version stays completed', () => {
  assert.ok(isFinished({ winner: 0 }));
});

test('older saved games recover known places from their move history', () => {
  const game = { hands: [[], ['A♣'], [], []], moves: [
    { player: 0, cards: ['9♣'] }, { player: 2, cards: ['Q♠'] },
    { player: 0, cards: ['K♥'] }
  ] };
  assert.deepEqual(completionOrder(game), [null, 2, 0]);
});

test('computers try another legal action in a repeated position at all levels', () => {
  for (const difficulty of ['easy', 'medium', 'hard']) {
    const game = { hands: [['10♣', 'J♣', 'Q♣'], ['A♣']], pile: [OPENING_CARD, '10♥'], turn: 0 };
    const first = chooseComputerMove(game, difficulty, () => .42);
    recordComputerChoice(game, first);
    const repeated = chooseComputerMove(game, difficulty, () => .42);
    assert.notEqual(repeated.action, first.action);
  }
});

test('limits preserve places already earned and unlimited games continue', () => {
  const game = { hands: [[], ['10♣'], ['A♣']], finishOrder: [0], moves: Array(300).fill({ take: 1 }) };
  assert.ok(!finishAtMoveLimit(game, 0));
  assert.ok(!finishAtMoveLimit(game, 600));
  assert.ok(finishAtMoveLimit(game, 300, () => .1));
  assert.ok(isFinished(game));
  assert.deepEqual(completionOrder(game), [0]);
  assert.equal(game.loser, undefined);
});

function tacticalDuel(hand, opponent, pile) {
  const deck = ['9', '10', 'J', 'Q', 'K', 'A'].flatMap(value => ['♣', '♦', '♠', '♥'].map(suit => value + suit));
  const visible = new Set([...hand, ...opponent, ...pile]);
  return { hands: [hand, opponent], turn: 0, pile, loser: null, finishOrder: [],
    removed: deck.filter(card => !visible.has(card)) };
}

test('medium and hard block the last ten and leave a chance to play the stranded nine', () => {
  const game = tacticalDuel(['9♠', 'J♣'], ['10♣'], [OPENING_CARD, '9♣', '9♦']);
  assert.deepEqual(chooseComputerMove(game, 'medium').cards, ['J♣']);
  const choice = chooseComputerMove(game, 'hard');
  assert.deepEqual(choice.cards, ['J♣']);
  assert.ok(play(game, choice.cards));
  assert.deepEqual(legalMoves(game).plays, []);
  assert.ok(takeCards(game));
  assert.ok(play(game, ['9♠']));
  assert.equal(game.loser, 1);
});

test('hard may take three to keep the opponent blocked when taking all would free them', () => {
  const game = tacticalDuel(['9♠', 'A♣'], ['10♣', '10♦'], [OPENING_CARD, '9♣', '9♦', 'J♥', 'Q♥', 'K♥']);
  const choice = chooseComputerMove(game, 'hard');
  assert.equal(choice.cards, undefined);
  assert.equal(choice.all, false);
  const all = structuredClone(game);
  assert.ok(takeCards(all, true));
  assert.ok(legalMoves(all).plays.length);
});

test('hard can use a set of four to keep the pile high even after the opponent draws three', () => {
  const four = ['J♣', 'J♦', 'J♠', 'J♥'];
  const game = tacticalDuel([...four, 'Q♣', '9♠'], ['10♣', '10♦'], [OPENING_CARD, '9♣', '9♦']);
  const choice = chooseComputerMove(game, 'hard');
  assert.deepEqual(choice.cards, four);
  assert.ok(play(game, choice.cards));
  assert.deepEqual(legalMoves(game).plays, []);
  assert.ok(takeCards(game));
  assert.equal(game.pile.at(-1), 'J♣');
  assert.ok(play(game, ['Q♣']));
});

test('the remaining three nines can be played together over the lone opening nine', () => {
  const nines = ['9♣', '9♦', '9♠'];
  const game = { hands: [nines, ['A♣']], pile: [OPENING_CARD], turn: 0, loser: null };
  assert.deepEqual(chooseComputerMove(game, 'hard').cards, nines);
  assert.equal(play({ ...game, pile: [OPENING_CARD, '10♣'] }, nines), false);
  assert.equal(play({ ...game, pile: ['7♥'], openingCard: '7♥' }, nines), false);
  assert.ok(play(game, nines));
  assert.deepEqual(game.pile, [OPENING_CARD, ...nines]);
});

test('the three sevens rule follows the opening card in the longer deck', () => {
  const sevens = ['7♣', '7♦', '7♠'];
  const game = { hands: [sevens, ['A♣']], openingCard: '7♥', pile: ['7♥'], turn: 0, loser: null };
  assert.deepEqual(chooseComputerMove(game, 'hard').cards, sevens);
  assert.ok(play(game, sevens));
  assert.deepEqual(game.pile, ['7♥', ...sevens]);
});

test('hard takes high cards when drawing three still blocks the opponent’s low cards', () => {
  const game = tacticalDuel(['K♦', 'A♦', 'A♠', 'A♣', 'K♠'], ['A♥', '9♦', 'J♥', 'J♣'],
    ['9♥', '9♠', '9♣', '10♣', '10♥', '10♠', '10♦', 'J♠', 'J♦', 'Q♣', 'Q♦', 'Q♥', 'Q♠', 'K♥', 'K♣']);
  const choice = chooseComputerMove(game, 'hard');
  assert.equal(choice.cards, undefined);
  assert.equal(choice.all, false);
  assert.ok(takeCards(game));
  assert.deepEqual(game.pile.slice(-1), ['Q♥']);
  assert.deepEqual(legalMoves(game).plays, [['A♥']]);
});

test('hard saves its kings and aces when a queen already puts pressure on the opponent', () => {
  const game = tacticalDuel(['K♥', 'Q♣', 'K♦', 'Q♥', 'A♦', '10♣', 'J♠', '10♠', 'A♠', 'A♣', 'K♠'],
    ['A♥', 'K♣', 'J♦', 'Q♦', '10♥', '9♦', 'Q♠', 'J♥', 'J♣', '10♦'], ['9♥', '9♠', '9♣']);
  assert.deepEqual(chooseComputerMove(game, 'hard').cards, ['Q♣']);
});

test('hard can pick up two exposed aces instead of offering a third after a player goes out', () => {
  const game = {
    hands: [['K♥', 'A♠'], [],
      ['9♣', '9♦', '9♠', '10♣', '10♦', '10♠', 'J♣', 'J♦', 'J♥', 'Q♣', 'Q♦', 'K♣', 'A♥'],
      ['J♠', 'Q♠', 'K♦', 'K♠']],
    pile: ['9♥', '10♥', 'Q♥', 'A♦', 'A♣'], turn: 2, finishOrder: [1], loser: null
  };
  for (const sample of [0, .3, .7, .99]) {
    const choice = chooseComputerMove(game, 'hard', () => sample);
    assert.equal(choice.cards, undefined);
    const next = structuredClone(game);
    assert.ok(takeCards(next, choice.all));
    assert.ok(next.hands[2].includes('A♦') && next.hands[2].includes('A♣'));
  }
});

test('hard takes three with two kings while leaving the opponents’ lowest cards blocked', () => {
  const game = {
    hands: [['A♥', 'K♠'], [],
      ['9♣', '9♦', '9♠', '10♣', '10♦', '10♠', 'J♣', 'J♦', 'J♥', 'Q♣', 'A♣', 'K♥'],
      ['J♠', 'Q♠', 'A♦', 'A♠']],
    pile: ['9♥', '10♥', 'Q♦', 'Q♥', 'K♦', 'K♣'], turn: 2, finishOrder: [1], loser: null,
    moves: [{ player: 0, takenCards: ['K♠'] }, { player: 3, takenCards: ['J♠'] }]
  };
  for (const sample of [0, .3, .7, .99]) {
    const choice = chooseComputerMove(game, 'hard', () => sample);
    assert.equal(choice.cards, undefined);
    assert.equal(choice.all, false);
  }
});

test('at the move limit only remaining bots enter the draw or the equal lottery', () => {
  for (const [hands, rolls] of [
    [[[], [], ['10♣'], ['A♣']], [[.19, undefined], [.2, 2], [.61, 3]]],
    [[[], ['K♣'], ['10♣'], ['A♣']], [[.19, undefined], [.2, 1], [.5, 2], [.75, 3]]],
    [[['Q♣'], [], ['10♣'], ['A♣']], [[.99, undefined]]]
  ]) {
    const places = hands.flatMap((hand, player) => hand.length ? [] : [player]);
    for (const [roll, loser] of rolls) {
      const game = { hands, finishOrder: places.slice(), moves: [{}] };
      assert.ok(finishAtMoveLimit(game, 1, () => roll));
      assert.equal(game.loser, loser);
      assert.equal(game.endReason, roll < .2 ? 'move-limit-draw' : 'move-limit');
      assert.deepEqual(completionOrder(game), places);
      assert.equal(finishAtMoveLimit(game, 1, () => assert.fail('reroll')), false);
    }
  }
});

test('hard keeps its last ace when playing it would offer the opponent a quartet', () => {
  const opponent = ['A♣', 'A♦', 'A♠', '10♦'];
  const pile = ['9♥', '9♠', 'Q♥'];
  assert.deepEqual(chooseComputerMove(tacticalDuel(['9♣', 'K♣', 'A♥'], opponent, pile), 'hard').cards, ['K♣']);
  assert.equal(chooseComputerMove(tacticalDuel(['J♣', 'A♥'], opponent, pile), 'hard').cards, undefined);
  assert.deepEqual(chooseComputerMove(tacticalDuel(['A♥'], opponent, pile), 'hard').cards, ['A♥']);
});

test('hard sheds its single nine before raising when the rival still holds two nines', () => {
  const game = tacticalDuel(['9♣', '10♣', 'K♣'], ['9♦', '9♠', 'J♣'], ['9♥']);
  const choice = chooseComputerMove(game, 'hard');
  assert.deepEqual(choice.cards, ['9♣']);
  assert.ok(play(game, choice.cards));
  assert.ok(play(game, ['9♦']));
  assert.ok(play(game, ['10♣']));
  assert.ok(!legalMoves(game).plays.some(cards => cards.includes('9♠')));
});

test('hard takes kings instead of adding an ace that can be collected without freeing a ten', () => {
  const game = tacticalDuel(['9♣', 'A♥'], ['K♥', 'J♣'], ['9♥', 'Q♥', 'K♣', 'K♦', 'K♠']);
  game.hands.push(['10♣']);
  game.removed = game.removed.filter(card => card !== '10♣');
  game.moves = [{ player: 1, takenCards: ['K♥', 'J♣'] }, { player: 2, takenCards: ['10♣'] }];

  const offered = structuredClone(game);
  assert.ok(play(offered, ['A♥']));
  assert.ok(takeCards(offered));
  assert.equal(offered.pile.at(-1), 'K♣');
  assert.deepEqual(legalMoves(offered).plays, []);

  const choice = chooseComputerMove(game, 'hard', () => .5);
  assert.equal(choice.cards, undefined);
  assert.equal(choice.all, false);
});

test('hard interrupts a free run with an ace when picking it up also strands two jacks', () => {
  const game = {
    hands: [
      ['Q♠', 'Q♣', 'Q♥', 'K♥', 'K♣', 'K♦', 'A♥', 'A♦', 'A♠'],
      [],
      ['9♠', 'J♣', 'J♠', 'Q♦', 'K♠', 'A♣'],
      []
    ],
    pile: ['9♥', '9♣', '9♦', '10♦', '10♥', '10♠', '10♣', 'J♦', 'J♥'],
    finishOrder: [1, 3],
    turn: 2
  };
  const move = chooseComputerMove(game, 'hard');
  assert.deepEqual(move.cards, ['A♣']);
  assert.ok(play(game, move.cards));
  assert.ok(takeCards(game));
  assert.ok(play(game, ['Q♦']));
  const replies = legalMoves(game).plays.flat();
  assert.ok(!replies.includes('J♦') && !replies.includes('J♥'));
});

test('hard picks up two jacks to complete its quartet instead of offering the opponent two queens', () => {
  const game = tacticalDuel(['J♠', 'J♥', 'Q♦', '10♦'], ['9♠', 'Q♥', 'K♣', 'A♣'],
    ['9♥', '9♣', '10♣', 'J♣', 'J♦', 'Q♣']);
  const alternative = structuredClone(game);
  assert.ok(play(alternative, ['Q♦']));
  assert.ok(takeCards(alternative));
  assert.equal(alternative.pile.at(-1), 'J♣');
  assert.ok(!legalMoves(alternative).plays.flat().includes('10♦'));

  const choice = chooseComputerMove(game, 'hard');
  assert.equal(choice.cards, undefined);
  assert.equal(choice.all, false);
  assert.ok(takeCards(game));
  assert.equal(game.hands[0].filter(card => card.startsWith('J')).length, 4);
});
