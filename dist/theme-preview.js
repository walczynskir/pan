import { applyTheme, themes } from './themes.js?v=1.6.5';

const theme = new URLSearchParams(location.search).get('theme');
applyTheme(document.documentElement, Object.hasOwn(themes, theme) ? theme : 'sage');

function element(tag, classes, text) {
  const node = document.createElement(tag);
  node.className = classes;
  if (text) node.textContent = text;
  return node;
}

function seat() {
  const player = element('div', 'seat gc-theme-panel');
  player.append(element('span', 'card-count', '5'));
  const fan = element('span', 'hand-fan');
  fan.style.setProperty('--fan-step', '4px');
  for (let index = 0; index < 5; index++) {
    const card = element('i', 'mini-back');
    card.style.setProperty('--angle', (index - 2) * 6 + 'deg');
    fan.append(card);
  }
  player.append(fan);
  return player;
}

const scene = element('main', 'gc-theme-preview-scene');
scene.dataset.gcPalette = document.documentElement.dataset.gcPalette;
scene.inert = true;
const table = element('div', 'preview-table gc-theme-panel');
const opponents = element('div', 'preview-opponents');
opponents.append(seat(), seat(), seat());
const pile = element('div', 'pile-panel gc-theme-panel gc-theme-felt');
pile.append(element('span', 'playing-card table-card red', 'Q♥'));
const hand = element('div', 'preview-hand');
hand.append(...['9♣', '10♦', 'J♠', 'K♣', 'A♥'].map(card =>
  element('span', 'playing-card' + ('♦♥'.includes(card.at(-1)) ? ' red' : ''), card)));
table.append(opponents, pile, hand);
scene.append(table);
document.body.append(scene);
