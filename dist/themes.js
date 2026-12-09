export const themes = {
  sage: 'Klasyczny', garden: 'Ogród', tropics: 'Tropiki', beach: 'Plaża',
  porcelain: 'Porcelana', ink: 'Atrament i papier', herbal: 'Szałwia', studio: 'Pracownia', aurora: 'Zorza',
  forma: 'Forma', energy: 'Energia', tangerine: 'Mandarynka', ukraine: 'Ukraina', 'night-sky': 'Granat',
  'orange-grove': 'Pomarańcze', copper: 'Miedź i patyna', 'starry-sky': 'Nocne niebo'
};
export const featuredThemes = ['sage', 'porcelain', 'ink', 'ukraine'];
export const rewards = {
  garden: { goal: 1, wins: false },
  tropics: { goal: 1, wins: true },
  'orange-grove': { goal: 3, wins: false },
  beach: { goal: 5, wins: false },
  copper: { goal: 5, wins: true },
  'starry-sky': { goal: 10, wins: true }
};
const palettes = { sage: 'classic', garden: 'sage', herbal: 'sage', 'orange-grove': 'tangerine', 'starry-sky': 'night-sky' };

export function applyTheme(root, value, contrast = false) {
  root.dataset.theme = contrast ? 'contrast' : palettes[value] ?? value;
  root.dataset.gcPalette = contrast ? 'contrast' : ({ sage: 'classic', herbal: 'sage', 'night-sky': 'navy' })[value] ?? value;
  root.dataset.scenery = contrast ? 'contrast' : value === 'night-sky' ? 'navy' : value;
  if (!contrast && Object.hasOwn(rewards, value)) root.dataset.scenicReward = value;
  else delete root.dataset.scenicReward;
}
