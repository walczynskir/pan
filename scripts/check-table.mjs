import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { deal } from '../dist/engine.js';

const engine = process.argv[2] || 'chromium';
const browser = await ({ chromium, webkit })[engine].launch(
  engine === 'chromium' ? { channel: process.env.GC_BROWSER_CHANNEL || undefined } : {}
);
const errors = [];
const page = await browser.newPage({ isMobile: true, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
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
const waitLayout = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
async function load(players, language, size, big, showMoveHistory = true) {
  const game = deal({ players, lowestRank: size > 8 ? 7 : 9 });
  const deck = game.hands.flat().sort((a,b) => ['7','8','9','10','J','Q','K','A'].indexOf(a.slice(0,-1)) -
    ['7','8','9','10','J','Q','K','A'].indexOf(b.slice(0,-1)));
  deck.unshift(...deck.splice(deck.indexOf(game.openingCard), 1));
  game.turn = 0;
  game.pile = deck.splice(0, size);
  game.hands = game.hands.map((_, i) => deck.filter((_, n) => n % players === i));
  game.moves = game.pile.map((id,i) => ({ player: (i+players*32-size)%players, cards:[id] }));
  game.lastMoves = Object.fromEntries(game.moves.map(m => [m.player,m]));
  const prefs = { players, language, large:big, undo:true, showMoveHistory, pace:'slow',
    handLayout:big ? 'rows' : 'fan', theme:big ? 'energy' : 'sage' };
  await page.evaluate(({game,prefs,boardKey}) => {
    localStorage.setItem('games-chest-pan.profile.v1', JSON.stringify({prefs}));
    localStorage.setItem(boardKey, JSON.stringify({game}));
  }, { game, prefs, boardKey });
  await page.reload();
  await page.waitForSelector('#table-players [data-gc-card-seat]');
  assert.equal(await page.locator('html').getAttribute('dir'), language === 'ar' ? 'rtl' : 'ltr');
  assert.deepEqual(await page.locator('[data-gc-card-seat]').evaluateAll(nodes => nodes.map(n => n.dataset.gcCardSeat)),
    [,,['south','north'],['south','west','east'],['south','west','north','east']][players]);
  return game;
}
async function undoMove() {
  // Landscape fullscreen can hide the toolbar after rotating the table.
  if (!await page.locator('#undo').isVisible()) await page.tap('.gc-toolbar-toggle');
  await page.tap('#undo');
}
async function check(full) {
  await waitLayout();
  const issues = await page.evaluate(full => {
    const rect = n => n.getBoundingClientRect();
    const $ = sel => document.querySelector(sel);
    const problems = [];
    const felt = rect($('.gc-card-table__felt'));
    if (felt.width < 75 || Math.abs(felt.width - felt.height) > 1) problems.push('felt '+felt.width+'×'+felt.height);
    if (document.documentElement.scrollWidth > innerWidth) problems.push('page overflow');
    const main = $('#game-area');
    if (full && (main.scrollHeight > innerHeight + 1 || main.scrollWidth > innerWidth + 1)) problems.push('scroll '+main.scrollWidth+'×'+main.scrollHeight);
    for (const n of document.querySelectorAll('#pile:not([hidden]) > :not([hidden]) > *, #pile-choices:not([hidden]) .gc-playing-card')) {
      const r = rect(n);
      if (r.left < felt.left || r.right > felt.right || r.top < felt.top || r.bottom > felt.bottom) problems.push('outside pile');
    }
    for (const n of document.querySelectorAll('.gc-card-table .player-avatar-thumbnail,.gc-player-name,.gc-player-value,.gc-player-seat__status')) {
      const r = rect(n);
      const rim = felt.width * .065 + 1;
      if (r.right > felt.left + rim && r.left < felt.right - rim && r.bottom > felt.top + 1 && r.top < felt.bottom - 1) problems.push('overlap '+n.className);
      if (r.width && (r.left < rect($('#table')).left - 1 || r.right > rect($('#table')).right + 1)) problems.push('clipped player');
    }
    if (full) for (const n of document.querySelectorAll('#pile > :not([hidden]) > :last-child, .gc-hand-slot, #history-label')) {
      const r = rect(n);
      if (!r.width) continue;
      const x = r.x + (n.classList.contains('gc-hand-slot') ? 7 : r.width/2);
      const y = r.y + r.height/2;
      if (!n.contains(document.elementFromPoint(x,y))) problems.push('covered '+(n.id||n.dataset.card||n.className));
    }
    const parts = [...document.querySelectorAll('.gc-card-table .player-avatar-thumbnail,.gc-player-name bdi,.gc-player-value,.gc-player-seat__status,.gc-card-table__back')].filter(n => n.offsetWidth && getComputedStyle(n).visibility !== 'hidden');
    for (const [i,a] of parts.entries()) for (const b of parts.slice(i+1)) {
      if (a.closest('[data-gc-card-seat]') === b.closest('[data-gc-card-seat]')) continue;
      const x = rect(a), y = rect(b);
      if (x.right > y.left+1 && y.right > x.left+1 && x.bottom > y.top+1 && y.bottom > x.top+1) {
        problems.push('collision ' + a.className + ' / ' + b.className);
      }
    }
    for (const n of document.querySelectorAll('.game-toolbar button')) {
      const r = rect(n);
      if (r.width && (r.left < -1 || r.right > innerWidth+1)) problems.push('toolbar clipping');
    }
    return problems;
  }, full);
  if (issues.length) console.log(page.viewportSize(),issues);
  assert.deepEqual(issues, []);
}
async function checkEmptyFelt() {
  // Probe both the old felt listener and the transparent margin reserved for the spread.
  const points = await page.evaluate(() => {
    const felt = document.querySelector('.gc-card-table__felt').getBoundingClientRect();
    const box = document.querySelector('#pile').getBoundingClientRect();
    const points = [(felt.left + box.left)/2, box.left + box.width*.12,
      box.right - box.width*.12, (box.right + felt.right)/2].map(x => ({x, y:box.top + box.height/2}));
    for (const {x,y} of points) {
      const hit = document.elementFromPoint(x,y);
      if (!hit.closest('.gc-card-table__felt') || hit.closest('#pile')) throw Error('Empty felt targets pile');
    }
    const preview = document.querySelector('#pile-preview');
    window.previewChanges = 0;
    new MutationObserver(() => window.previewChanges++).observe(preview, {attributes:true, attributeFilter:['hidden']});
    return points;
  });
  const before = await saved();
  for (const {x,y} of points) await page.touchscreen.tap(x,y);
  if (engine === 'chromium') {
    const session = await page.context().newCDPSession(page);
    for (const point of points.slice(0,2)) {
      await session.send('Input.dispatchTouchEvent', {type:'touchStart',touchPoints:[point]});
      await page.waitForTimeout(330); // beyond the 240 ms hold threshold
      await session.send('Input.dispatchTouchEvent', {type:'touchEnd',touchPoints:[]});
    }
    await session.detach();
  }
  assert.equal(await page.evaluate(() => window.previewChanges),0);
  assert.equal(await page.isVisible('#pile-choices'),false);
  assert.deepEqual(await saved(),before);
}

try {
  await page.addInitScript(() => localStorage.setItem('games-chest-pan-hide-welcome','true'));
  // Let the catalog finish loading its icons before the first fixture reload.
  await page.goto('http://pan.local/index.html', { waitUntil: 'networkidle' });
  for (const count of [2,3,4]) for (const lang of ['pl','ar']) for (const size of [4,8,24]) {
    const big = lang === 'ar' || size !== 8;
    await page.setViewportSize({width:394,height:774});
    const game = await load(count,lang,size,big);
    await check(false);
    await page.tap('#fullscreen');
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/'+engine+count+lang+size+'-closed.png'});
    await page.focus('#pile');
    await page.keyboard.down('Space');
    await page.waitForSelector('#pile-preview:visible');
    for (const [width,height] of [[394,774],[774,394],[568,300],[320,568]]) {
      await page.setViewportSize({width,height});
      await waitLayout();
      await waitLayout();
      if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/'+engine+count+lang+size+'-'+width+'.png'});
      await check(true);
      const preview = await page.locator('#pile-preview > *').evaluateAll(nodes => {
        const rects = nodes.map(card => card.getBoundingClientRect());
        return {
          count:nodes.length, rows:new Set(rects.map(r => r.top)).size,
          overlaps:rects.slice(1).every((r,i) => r.top >= rects[i].bottom ||
            (r.top === rects[i].top && r.left > rects[i].left && r.left < rects[i].right)),
          top:getComputedStyle(nodes.at(-1)).outlineStyle,
          indices:nodes.map(n => n.querySelector('.gc-pc-index b')?.textContent)
        };
      });
      assert.equal(preview.count,size);
      assert.equal(preview.rows,size === 4 ? 1 : size === 8 ? 2 : 3);
      assert.ok(preview.overlaps);
      assert.notEqual(preview.top,'none');
      assert.ok(preview.indices.every(Boolean));
    }
    await page.keyboard.up('Space');
    await page.waitForSelector('#pile-preview', {state:'hidden'});
    assert.equal((await saved()).pile.length,size);
    await page.tap('#history-label');
    await page.waitForSelector('#history-panel:visible');
    await page.tap('[data-gc-history-close]');
    if (lang === 'ar') await page.setViewportSize({width:640,height:320});
    await page.tap('#pile');
    if (size > 4) {
      await page.waitForSelector('#pile-choices:visible');
      await check(true);
      assert.deepEqual(await saved(),game);
      const choice = size === 8 ? 'three' : 'all';
      const target = page.locator('#draw-spread [data-draw="'+choice+'"]');
      await target.locator('.draw-count').tap();
    }
    const after = await saved();
    const amount = size === 8 ? 3 : size-1;
    assert.deepEqual(after.pile,game.pile.slice(0,-amount));
    assert.deepEqual(after.hands[0],game.hands[0].concat(game.pile.slice(-amount)));
    await check(true);
    const south = page.locator('[data-gc-card-seat="south"]');
    assert.equal(await south.locator('.move-preview .gc-playing-card').count(),Math.min(3,amount));
    if (amount > 3) {
      await south.locator('.move-count').tap();
      await page.waitForSelector('#move-cards-dialog[open]');
      assert.equal(await page.locator('#move-cards-list li').count(),amount);
      const cardLabels = cards => cards.evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label')));
      const details = await cardLabels(page.locator('#move-cards-list .gc-playing-card'));
      assert.deepEqual(await cardLabels(south.locator('.move-preview .gc-playing-card')),details.slice(0,3));
      await page.keyboard.press('Escape');
      await page.waitForSelector('[data-gc-card-seat="south"] button.gc-player-seat__status:focus');
    } else {
      assert.equal(await south.locator('button.gc-player-seat__status').count(),0);
    }
    await undoMove();
    assert.deepEqual((await saved()).pile,game.pile);
    console.log(engine,count,lang,size,'OK');
  }
  await load(4,'pl',3,false,false);
  await page.tap('#fullscreen');
  await checkEmptyFelt();
  await page.tap('#pile');
  assert.equal((await saved()).pile.length,1);
  assert.equal(await page.locator('[data-gc-card-seat="south"] .move-preview .gc-playing-card').count(),2);

  await page.setViewportSize({width:394,height:774});
  const manyDraws = await load(4,'ar',4,true,false);
  manyDraws.lastMoves = Object.fromEntries(manyDraws.hands.map((hand, player) => {
    const take = [1,3,2,4][player];
    return [player, {player,take,takenCards:hand.slice(0,take)}];
  }));
  await page.evaluate(({game,boardKey}) => localStorage.setItem(boardKey, JSON.stringify({game})), {game:manyDraws,boardKey});
  await page.reload();
  await page.waitForSelector('.move-preview');
  await page.tap('#fullscreen');
  for (const size of [{width:320,height:640},{width:568,height:300}]) {
    await page.setViewportSize(size);
    await check(true);
    assert.deepEqual(await page.locator('.move-preview').evaluateAll(previews => previews.map(preview => preview.children.length)),[1,3,2,3]);
    const east = page.locator('[data-gc-card-seat="east"]');
    await east.getByRole('button').press('Enter');
    await page.waitForSelector('#move-cards-dialog[open]');
    assert.equal(await page.locator('#move-cards-list li').count(),4);
    await page.keyboard.press('Escape');
  }
  // Only the opening card remains. The preview opens immediately on press.
  await page.setViewportSize({width:394,height:774});
  await load(4,'ar',1,true,false);
  await page.tap('#fullscreen');
  for (const size of [{width:320,height:640},{width:568,height:300}]) {
    await page.setViewportSize(size);
    await waitLayout();
    await checkEmptyFelt();
    await page.tap('#pile');
    assert.ok(await page.evaluate(() => window.previewChanges > 0));
    assert.equal(await page.isVisible('#pile-preview'),false);
  }
  await page.setViewportSize({width:394,height:774});
  await load(4,'pl',8,false,false);
  await page.tap('#fullscreen');
  await checkEmptyFelt();
  await page.focus('#pile');
  await page.keyboard.down('Enter');
  await page.waitForSelector('#pile-preview:visible');
  await page.keyboard.up('Enter');
  await page.waitForSelector('#pile-preview', {state:'hidden'});
  if (engine === 'chromium') {
    const session = await page.context().newCDPSession(page);
    const {x,y,width,height} = await page.locator('#pile').boundingBox();
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x+width/2,y:y+height/2}]});
    await page.waitForSelector('#pile-preview:visible');
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await page.waitForSelector('#pile-preview',{state:'hidden'});
    assert.equal((await saved()).pile.length,8);
    assert.equal(await page.isVisible('#pile-choices'),false);
  }
  await page.locator('#pile').press('Enter');
  await page.waitForSelector('#pile-choices:visible');
  assert.equal(await page.locator(':focus').getAttribute('data-draw'),'all');
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator(':focus').getAttribute('data-draw'),'three');
  await page.keyboard.press('Escape');
  assert.equal((await saved()).pile.length,8);
  assert.equal(await page.isVisible('#pile-choices'),false);
  assert.equal(await page.locator(':focus').getAttribute('id'),'pile');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#pile-choices:visible');
  await page.keyboard.press('Enter');
  assert.equal((await saved()).pile.length,1);
  await undoMove();
  assert.equal((await saved()).pile.length,8);
  await page.tap('#settings-button');
  await page.locator('#hand-layout input[value="rows"]').check();
  await page.keyboard.press('Escape');
  await page.reload();
  await page.waitForSelector('#hand[data-layout="rows"]');
  assert.equal((await saved()).pile.length,8);
  await load(4,'ar',1,true);
  await page.setViewportSize({width:320,height:640});
  const shortDeck = page.getByRole('radio', { name: /24.*9–A/ });
  const longDeck = page.getByRole('radio', { name: /32.*7–A/ });
  await page.tap('#variants');
  assert.deepEqual(await page.locator('.deck-preview text').allTextContents(), ['9','9','A','A','7','7','A','A']);
  assert.deepEqual(await page.locator('.deck-count').allTextContents(), ['24 ورقة','32 ورقة']);
  assert.equal(await shortDeck.isChecked(),true);
  await longDeck.locator('..').tap();
  assert.equal(await longDeck.isChecked(),true);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#variants').evaluate(button => button === document.activeElement),true);
  await page.setViewportSize({width:568,height:300});
  await page.tap('#variants');
  assert.equal(await shortDeck.isChecked(),true);
  await shortDeck.press('ArrowDown');
  assert.equal(await longDeck.isChecked(),true);
  await page.tap('#new-form button[type=submit]');
  assert.equal((await saved()).openingCard,'7♥');
  await page.reload();
  await page.tap('#variants');
  assert.equal(await longDeck.isChecked(),true);
  await page.keyboard.press('Escape');

  await load(4,'pl',1,false);
  await page.setViewportSize({width:1280,height:900});
  for (const players of [2,3,4]) {
    await page.tap('#variants');
    assert.deepEqual(await page.locator('.deck-count').allTextContents(), ['24 karty','32 karty']);
    await page.locator('#player-count').press('Home');
    for (let n = 2; n < players; n++) await page.locator('#player-count').press('ArrowUp');
    await (players===4 ? shortDeck : longDeck).locator('..').tap();
    await page.tap('#new-form button[type=submit]');
    const game = await saved();
    assert.equal(game.hands.length,players);
    assert.equal(game.openingCard,players===4?'9♥':'7♥');
    await check(false);
  }
  await load(2,'pl',1,false,false);
  const state = await saved();
  const deck = state.hands.flat();
  state.hands = [deck.filter(id => id.startsWith('9') || id.startsWith('J') || id === 'A♥')];
  state.hands.push(deck.filter(id => !state.hands[0].includes(id)));
  await page.evaluate(({state,boardKey}) => localStorage.setItem(boardKey, JSON.stringify({game:state})),{state,boardKey});
  await page.reload();
  const south = page.locator('[data-gc-card-seat="south"]');
  const hand = page.locator('#hand');
  const opening = hand.locator('[data-card="9♠"]');
  const jack = hand.locator('[data-card="J♣"]');
  const option = count => hand.locator('[data-play-count="' + count + '"]');
  await opening.tap({ position:{ x:6, y:20 } });
  assert.deepEqual(await saved(), state, 'opening the choice does not play a card');
  assert.match(await page.locator('#status').textContent(), /1 .* 3 .* komplet/);
  assert.equal(await option(1).getAttribute('data-card'), '9♠');
  await option(3).locator('.play-count').tap();
  assert.equal((await saved()).pile.length,4);
  assert.equal(await south.locator('.move-preview .gc-playing-card').count(),3);
  assert.equal(await south.locator('.move-count').count(),0);
  await undoMove();
  await jack.press('Enter');
  assert.deepEqual(await saved(), state);
  await page.keyboard.press('Escape');
  await page.waitForSelector('#hand [data-card="J♣"]:focus');
  assert.equal(await hand.locator('[data-play-count]').count(),0);
  await jack.press('Enter');
  await page.keyboard.press('Enter');
  assert.deepEqual((await saved()).pile, ['9♥','J♣']);
  await undoMove();
  await jack.press('Enter');
  await page.keyboard.press('ArrowRight');
  await page.waitForSelector('#hand [data-play-count="4"]:focus');
  await page.keyboard.press('Enter');
  assert.equal((await saved()).pile.length,5);
  assert.equal(await south.locator('.move-preview .gc-playing-card').count(),3);
  assert.equal(await south.locator('.move-count').textContent(),'4×');
  await south.locator('.move-count').tap();
  await page.waitForSelector('#move-cards-dialog[open]');
  assert.match(await page.locator('#move-cards-title').textContent(),/Zagrane karty/);
  assert.equal(await page.locator('#move-cards-list li').count(),4);
  await page.keyboard.press('Escape');
  await page.waitForSelector('[data-gc-card-seat="south"] button.gc-player-seat__status:focus');
  await undoMove();
  await page.locator('#hand button:enabled').last().press('Enter');
  assert.equal((await saved()).pile.length,2);
  assert.equal(await south.locator('.move-preview .gc-playing-card').count(),1);
  assert.equal(await south.locator('.move-count').count(),0);
  assert.deepEqual(errors,[]);
  console.log(engine,'Gesty, wznowienie, ustawienia, nowe rozdania, komplety i klawiatura OK');
} finally {
  if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/'+engine+'-last.png'});
  await browser.close();
}
