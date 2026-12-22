// The game supplies cards in play order, bottom first, and controls gestures.
export function renderCardPile(button, cards, open = false) {
  const stack = button.querySelector('.gc-card-pile__stack');
  const spread = button.querySelector('.gc-card-pile__spread');
  const count = cards.length;
  stack.hidden = open;
  spread.hidden = !open;
  button.setAttribute('aria-expanded', String(open));
  if (open) {
    // Keep the bottom-to-top order in the DOM. Balance rows so the last
    // card never sits alone on a new line. The hand uses the same physical
    // direction in every language, with indices on the left.
    const rows = count <= 6 ? 1 : count <= 14 ? 2 : Math.ceil(count / 8);
    const perRow = Math.floor(count / rows);
    const extra = count % rows;
    spread.style.setProperty('--rows', rows);
    spread.style.setProperty('--steps', Math.max(0, Math.ceil(count / rows) - 1));
    const faces = [];
    for (let row = 0; row < rows; row++) {
      const length = perRow + (row < extra ? 1 : 0);
      for (let i = 0; i < length; i++) {
        const exposed = i === length - 1;
        const face = GamesChestPlayingCard.face(cards[faces.length], 'hand', { exposed });
        face.style.gridRow = row + 1;
        face.style.setProperty('--offset', i - (length - 1) / 2);
        face.toggleAttribute('data-row-end', exposed);
        faces.push(face);
      }
    }
    spread.replaceChildren(...faces);
  } else {
    stack.replaceChildren(...cards.map((card, i) => {
      const node = i === count - 1 ? GamesChestPlayingCard.face(card) : document.createElement('span');
      node.style.setProperty('--depth', (i - (count - 1) / 2) * Math.min(1, 14 / count) + 'px');
      return node;
    }));
    spread.replaceChildren();
  }
}
