import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { deal } from '../dist/engine.js';

const engine = process.argv[2] || 'chromium';
const browser = await ({ chromium, webkit })[engine].launch(
  engine === 'chromium' ? { channel: process.env.GC_BROWSER_CHANNEL || undefined } : {}
);
const errors = [];
const page = await browser.newPage({ isMobile: true, hasTouch: true, reducedMotion: 'no-preference', serviceWorkers: 'block' });
page.setDefaultTimeout(4000);
page.on('pageerror', e => { console.error(e.message); errors.push(e.message); });
await page.route('**/*', route => {
  const url = new URL(route.request().url());
  if (url.hostname === 'games-chest.com' && /^\/[a-z0-9.-]+$/.test(url.pathname)) {
    return route.fulfill({ path: './dist/vendor/games-chest-ui/games-chest' + url.pathname,
      headers: { 'Access-Control-Allow-Origin': '*' } });
  }
  if (url.hostname !== 'pan.local') return route.abort();
  return route.fulfill({ path: './dist' + url.pathname });
});
const boardKey = 'games-chest-pan.board.v1';
const saved = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)).game, boardKey);
const events = () => page.evaluate(() => window.flights);
const portrait = { width: 320, height: 640 };
const landscape = { width: 568, height: 300 };
const suits = ['♣','♦','♠','♥'];
const four = rank => suits.map(s => rank + s);

function fixture(hand, pile = ['9♥'], players = 2) {
  const game = deal({ players });
  const remaining = game.hands.flat().filter(id => !hand.includes(id) && !pile.includes(id));
  game.hands = game.hands.map((_,i) => i ? remaining.filter((__,n) => n % (players - 1) === i - 1) : hand);
  game.pile = pile;
  game.turn = 0;
  return game;
}

async function toolbarAction(selector) {
  const menu = page.locator('.gc-toolbar-toggle[aria-expanded="false"]');
  if (await menu.isVisible()) await menu.tap();
  await page.tap(selector);
}

async function settle() {
  await page.waitForSelector('.gc-card-motion, [data-gc-motion-pending]', { state: 'detached' });
  assert.deepEqual(errors, []);
}

async function load(game, language, pace = 'slow', { finishInBackground = true } = {}) {
  const prefs = { players:game.hands.length, language, large:true, undo:true, pace,
    lowestRank:Number(game.openingCard[0]), handLayout:'fan', finishInBackground };
  await page.evaluate(({game,prefs,boardKey}) => {
    localStorage.setItem('games-chest-pan.profile.v1', JSON.stringify({prefs}));
    localStorage.setItem(boardKey, JSON.stringify({game}));
  }, { game, prefs, boardKey });
  await page.reload();
  await page.waitForSelector('#table-players [data-gc-card-seat]');
  assert.equal(await page.getAttribute('html','dir'), language === 'ar' ? 'rtl' : 'ltr');
  assert.ok(await page.isChecked('#large'));
  assert.deepEqual(await events(), [], 'loading a saved board should not deal again');
  if (await page.isVisible('#fullscreen')) await page.tap('#fullscreen');
  else {
    await page.tap('#gc-toolbar-more');
    const name = await page.getAttribute('#fullscreen','aria-label');
    await page.locator('#gc-toolbar-panel button').filter({ hasText:name }).tap();
  }
  await page.waitForSelector('#game-area.expanded');
}

async function expectFlight(mode, count) {
  const list = await events();
  const last = list.at(-1);
  assert.equal(last?.mode, mode, JSON.stringify(list));
  assert.equal(last.count, count, JSON.stringify(list));
  assert.ok(last.inert);
  assert.deepEqual(last.pile, (await saved()).pile, 'save before animation');
  return last;
}

try {
  // Observe actual WAAPI flights, excluding the stationary card under an incoming set.
  await page.addInitScript(key => {
    window.flights = [];
    new MutationObserver(records => {
      for (const r of records) for (const node of r.addedNodes) {
        if (!node.matches?.('.gc-card-motion')) continue;
        const flying = Array.from(node.children).filter(el => el.getAnimations().length);
        window.flights.push({
          mode:node.dataset.motion, count:flying.length, inert:node.inert,
          hands:flying.filter(el => el.querySelector('.gc-pc-hand')).length,
          backs:flying.filter(el => el.querySelector('.gc-pc-back')).length,
          starts:new Set(flying.map(el => el.style.transform)).size,
          pile:JSON.parse(localStorage.getItem(key)).game.pile
        });
      }
    }).observe(document, { subtree:true, childList:true });
  }, boardKey);
  await page.setViewportSize(portrait);
  await page.goto('http://pan.local/index.html', { waitUntil:'networkidle' });
  await page.waitForSelector('.gc-welcome[open]');
  assert.deepEqual(await events(), []);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.flights.length);
  await expectFlight('deal', 24);
  await settle();
  await page.evaluate(() => localStorage.setItem('games-chest-pan-hide-welcome','true'));

  for (const language of ['pl','ar']) for (const size of [portrait,landscape]) {
    await page.setViewportSize(size);
    const players = size === portrait ? 3 : 4;
    const game = deal({players, lowestRank:7});
    game.turn = 0;
    await load(game, language);
    await toolbarAction('#new');
    const pack = players === 3 ? 30 : 32;
    const dealt = await expectFlight('deal', pack);
    assert.equal(dealt.hands, pack / players);
    assert.equal(dealt.backs, pack);
    await settle();
    assert.deepEqual((await saved()).pile, []);

    const set = fixture([...four('10'), 'Q♠'], ['9♥'], players);
    await load(set, language);
    await page.locator('#hand [data-card="10♣"]').tap({ position:{ x:6, y:20 } });
    assert.deepEqual(await saved(), set);
    await page.tap('#hand [data-play-count="4"] .play-count');
    const group = await expectFlight('move', 4);
    assert.equal(group.starts, 4);
    assert.equal(group.pile.length, 5);
    await toolbarAction('#undo');
    await expectFlight('undo', 4);
    assert.deepEqual(await saved(), set);
    await settle();
    await toolbarAction('#redo');
    await expectFlight('redo', 4);
    await settle();

    const pile = ['9♥','9♣','9♦','10♠','10♥','J♣','A♠'];
    const hand = deal().hands.flat().filter(c => !pile.includes(c)).slice(0,12);
    const draw = fixture(hand,pile);
    await load(draw, language);
    for (const all of [false,true]) {
      await page.tap('#pile');
      await page.locator('#draw-spread [data-draw="' + (all ? 'all' : 'three') + '"] .draw-count').tap();
      const count = all ? 6 : 3;
      assert.equal((await saved()).pile.length, pile.length-count, 'selected draw');
      await expectFlight('collect',count);
      await settle();
      assert.equal(await page.locator('#hand .gc-hand-row').count(),all ? 2 : 1);
      assert.deepEqual((await saved()).hands[0],hand.concat(pile.slice(-count)));
      await toolbarAction('#undo');
      await expectFlight('undo',count);
      await settle();
      assert.deepEqual(await saved(),draw);
    }

    // Only the human has aces, so the computer must take this one.
    const ace = fixture([...four('A'),'K♠']);
    await load(ace, language,'fast');
    await page.tap('#hand [data-card="A♥"]');
    await page.tap('#hand [data-play-count="1"] .play-count');
    await expectFlight('move',1);
    await page.waitForFunction(() => window.flights.length === 2);
    assert.equal((await expectFlight('collect',1)).backs,1);
    await settle();
    await toolbarAction('#undo');
    assert.equal((await expectFlight('undo',1)).backs,1);
    assert.deepEqual(await saved(),ace);
    await settle();
    await toolbarAction('#new');
    await page.tap('#new-form button[type=submit]');
    await expectFlight('deal',24);
    const snapshot = await saved();
    await page.setViewportSize(size === portrait ? landscape : portrait);
    await settle();
    assert.deepEqual(await saved(),snapshot);
    console.log(engine, language, size.width, 'A+ deal, quartet, draws, undo/redo, reply, rotation OK');
  }
  // The computer holds an ace and a queen. Only its ace can beat the king.
  const reply = fixture(deal().hands.flat().filter(c => !['9♥','A♥','Q♦'].includes(c)));
  await load(reply, 'ar', 'fast');
  await page.locator('#hand [data-card="K♥"]').press('Enter');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.flights.length === 2);
  assert.equal((await expectFlight('move',1)).backs,1);
  await settle();
  await toolbarAction('#undo');
  await expectFlight('undo',2);
  assert.deepEqual(await saved(),reply);
  await settle();

  const ending = fixture(['10♣'], ['9♥'], 4);
  ending.hands = [['10♣'], ['10♦','J♣'], ['10♠','J♦'], ['10♥','J♠']];
  await load(ending, 'pl', 'fast');
  await page.tap('#hand [data-card="10♣"]');
  assert.equal(await page.locator('#status').textContent(),'Komputery dogrywają…');
  await page.waitForSelector('#match-result:visible');
  await settle();
  const endMoves = (await saved()).moves;
  assert.equal(endMoves.length,6);
  assert.deepEqual((await events()).map(flight => flight.mode),Array(4).fill('move'));
  assert.deepEqual((await events()).slice(1).map(flight => flight.backs),[1,1,1]);

  await load(ending, 'pl', 'fast', {finishInBackground:false});
  await page.tap('#hand [data-card="10♣"]');
  await page.waitForSelector('#match-result:visible');
  await settle();
  assert.deepEqual((await events()).map(flight => flight.mode),Array(endMoves.length).fill('move'));
  assert.deepEqual((await saved()).moves,endMoves);

  await page.emulateMedia({ reducedMotion:'reduce' });
  await load(ending, 'ar', 'fast');
  await page.tap('#hand [data-card="10♣"]');
  await page.waitForSelector('#match-result:visible');
  assert.deepEqual(await events(),[]);
  assert.deepEqual((await saved()).moves,endMoves);
  console.log(engine, 'background finish: three animated moves, full watch and reduced motion OK');

  await load(fixture(['9♣','9♦','9♠','Q♥']), 'ar');
  await page.locator('#hand [data-card="9♣"]').press('Enter');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  assert.equal((await saved()).pile.length,4);
  await toolbarAction('#undo');
  assert.deepEqual(await events(),[]);
  await settle();
  console.log(engine, 'reduced motion OK');
} finally {
  await page.unrouteAll({ behavior: "wait" });
  await page.close();
  await browser.close();
}
