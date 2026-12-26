import { applyTheme, themes } from './themes.js?v=1.6.5';
import { createCardTableSeat } from './vendor/games-chest-ui/card-table.js?v=1.26.0-174fc5413ca7';
import { renderCardPile } from './vendor/games-chest-ui/card-pile.js?v=1.26.0-174fc5413ca7';

const theme = new URLSearchParams(location.search).get('theme');
applyTheme(document.documentElement, Object.hasOwn(themes, theme) ? theme : 'sage');
const scene = document.createElement('main');
scene.className = 'gc-theme-preview-scene';
scene.dataset.gcPalette = document.documentElement.dataset.gcPalette;
scene.inert = true;
scene.innerHTML = `<div class="gc-card-table gc-theme-table" data-gc-card-shape="square">
  <div class="gc-card-table__seats">
    <div class="gc-card-table__felt gc-theme-panel gc-theme-felt">
      <button class="gc-card-pile"><span class="gc-card-pile__stack"></span><span class="gc-card-pile__spread" hidden></span></button>
    </div>
  </div>
</div>`;
renderCardPile(scene.querySelector('button'), ['9','10','J','Q'].map(rank => ({ rank, suit: '♥' })));
for (const [i, place] of ['south','west','north','east'].entries()) {
  const avatar = document.createElement('span');
  avatar.className = 'player-avatar-static';
  avatar.textContent = place[0].toUpperCase();
  scene.querySelector('.gc-card-table__seats').append(createCardTableSeat({
    place, avatar, name: avatar.textContent, cards: i ? 5 : 0, value: 5, showCount: true, active: !i
  }));
}
document.body.append(scene);
