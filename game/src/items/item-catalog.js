// What a dew pod can hold, who is likely to get it, and what it looks like in the slot.
// Weights are [leader, midfield, last]: the further back you are, the wilder the draw.

export const ITEMS = {
  chilli: { name: 'Chilli Kick', hint: 'A burst of pepper-hot speed', color: '#ff4326', weights: [2, 4, 3], uses: 1 },
  honey: { name: 'Honey Spill', hint: 'Drop a sticky puddle behind you', color: '#ffb01f', weights: [5, 2, 0], uses: 1 },
  burr: { name: 'Thistle Burr', hint: 'Rolls down the road after the next kart', color: '#b04dff', weights: [1, 4, 2], uses: 1 },
  acorn: { name: 'Acorn Cap', hint: 'Shrugs off one hit', color: '#c98a3a', weights: [4, 2, 0.5], uses: 1 },
  dandelion: { name: 'Dandelion Gale', hint: 'Slows everyone ahead of you', color: '#e9f6ff', weights: [0, 1.2, 3], uses: 1 },
  bee: { name: 'Bumble Tow', hint: 'A bumblebee hauls you up the pack', color: '#ffd400', weights: [0, 0.3, 4], uses: 1 },
};

const icon = (body) => `<svg viewBox="0 0 64 64" aria-hidden="true">${body}</svg>`;

export const ITEM_ICONS = {
  chilli: icon('<path d="M44 14c10 14 2 36-26 40-6 1-8-3-3-5 14-5 16-17 17-28 0-8 7-12 12-7z" fill="#ff3b22" stroke="#7a1208" stroke-width="3"/><path d="M40 15c-1-6 3-10 9-10" stroke="#3fae3a" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M38 22c1 8-1 15-7 21" stroke="#ffb09a" stroke-width="4" fill="none" stroke-linecap="round"/>'),
  honey: icon('<path d="M14 26h36l-4 28H18z" fill="#ffb01f" stroke="#7a4304" stroke-width="3" stroke-linejoin="round"/><rect x="10" y="16" width="44" height="11" rx="5" fill="#fff1c9" stroke="#7a4304" stroke-width="3"/><path d="M20 27c0 12 7 12 7 3 1 15 9 13 9 0 1 7 6 7 7 0" fill="#ffe17a"/>'),
  burr: icon('<g stroke="#5b1794" stroke-width="5" stroke-linecap="round"><path d="M32 4v56M4 32h56M12 12l40 40M52 12L12 52"/></g><circle cx="32" cy="32" r="17" fill="#b04dff" stroke="#5b1794" stroke-width="3"/><circle cx="26" cy="26" r="5" fill="#e6c4ff"/>'),
  acorn: icon('<path d="M14 28c0 18 10 28 18 32 8-4 18-14 18-32z" fill="#e8b063" stroke="#5a3410" stroke-width="3"/><path d="M8 29c0-14 11-20 24-20s24 6 24 20c0 3-48 3-48 0z" fill="#9a6429" stroke="#5a3410" stroke-width="3"/><path d="M32 9V3" stroke="#5a3410" stroke-width="5" stroke-linecap="round"/>'),
  dandelion: icon('<path d="M32 34v26" stroke="#5fae3c" stroke-width="5" stroke-linecap="round"/><g stroke="#cfe9ff" stroke-width="3" stroke-linecap="round"><path d="M32 26V5M32 26L14 12M32 26l18-14M32 26L9 28M32 26l23 2M32 26L17 42M32 26l15 16"/></g><g fill="#fff" stroke="#7fb4da" stroke-width="1.5"><circle cx="32" cy="7" r="5"/><circle cx="15" cy="13" r="5"/><circle cx="49" cy="13" r="5"/><circle cx="10" cy="28" r="5"/><circle cx="54" cy="28" r="5"/><circle cx="18" cy="42" r="5"/><circle cx="46" cy="42" r="5"/></g><circle cx="32" cy="26" r="6" fill="#c9a25a"/>'),
  bee: icon('<ellipse cx="24" cy="18" rx="9" ry="14" fill="#dff4ff" stroke="#5a7f99" stroke-width="2" transform="rotate(-24 24 18)"/><ellipse cx="40" cy="18" rx="9" ry="14" fill="#dff4ff" stroke="#5a7f99" stroke-width="2" transform="rotate(24 40 18)"/><ellipse cx="32" cy="40" rx="22" ry="16" fill="#ffd400" stroke="#2b2530" stroke-width="3"/><path d="M26 25v30M37 25v30" stroke="#2b2530" stroke-width="6"/><circle cx="48" cy="37" r="3" fill="#2b2530"/>'),
};

/** Draw an item for a kart by race position. */
export function drawItem(random, place, field) {
  const t = field > 1 ? (place - 1) / (field - 1) : 0;
  const entries = Object.entries(ITEMS).map(([id, item]) => {
    const [lead, mid, last] = item.weights;
    return [id, t < 0.5 ? lead + (mid - lead) * t * 2 : mid + (last - mid) * (t - 0.5) * 2];
  });
  let roll = random() * entries.reduce((sum, [, w]) => sum + w, 0);
  for (const [id, w] of entries) {
    roll -= w;
    if (roll <= 0) return id;
  }
  return 'chilli';
}
