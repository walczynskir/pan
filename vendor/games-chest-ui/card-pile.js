// The game supplies cards in play order, bottom first, and controls gestures.
export function renderCardPile(button, cards, open = false) {
  const stack = button.querySelector('.gc-card-pile__stack');
  const spread = button.querySelector('.gc-card-pile__spread');
  const count = cards.length;
  const dense = count > 8;
  const columns = dense ? 4 : Math.max(1, Math.ceil(count / 2));
  stack.hidden = open;
  spread.hidden = !open;
  button.setAttribute('aria-expanded', String(open));
  if (open) {
    spread.classList.toggle('dense', dense);
    spread.style.setProperty('--columns', columns);
    spread.style.setProperty('--rows', Math.ceil(count / columns));
    spread.replaceChildren(...cards.map(card =>
      GamesChestPlayingCard.face(card, dense ? 'mini' : 'hand', { exposed: true })));
  } else {
    stack.replaceChildren(...cards.map((card, i) => {
      const node = i === count - 1 ? GamesChestPlayingCard.face(card) : document.createElement('span');
      node.style.setProperty('--depth', (i - (count - 1) / 2) * Math.min(1, 14 / count) + 'px');
      return node;
    }));
    spread.replaceChildren();
  }
}
