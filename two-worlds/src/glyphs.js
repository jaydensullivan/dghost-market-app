// Наборы символов. Строка = материал, слева тёмные символы, справа яркие.
export const ROW = { ground: 0, wall: 1, window: 2, roof: 3, grass: 4, cloth: 5, hat: 6, blade: 7, spark: 8, shadow: 9, leaf: 10, fence: 11, water: 12, straw: 13, rain: 14, mist: 15, halo: 16, kelp: 17, fish: 18, jelly: 19, bubble: 20, coral: 21, skin: 22, stone: 23, ray: 24, num: 25, sym: 26, rune: 27 }; // halo — мягкое пятно света, без символа
const RAMPS = [
  '.,;~+><=', '.:|=[]IH', ':+oOGH#0', ".'-~=\\/^", '.,\'"`vwy', '.:;csSZ#', '.:*o%8@&',
  '-=+xX%#N', ".'*^+x*#", '__-~-_~-', '.:;o&%8@', '.:|/H#NM', '..-~~-=~', '.,/\\|YXW', '|/|/|.oO', '~-.~-~.-',
  '        ', '.,;(){}S', '><()°o=@', '.:\'~oO0@', '..°ooO0O', '.:*%YX&#', '.:-~=+o0', '.:;=+&B#',
  '        ', '01234567', '89!=+-x.', '*+x#@&%$',
];
export const COLS = 8, ROWS = 32, CELL = 64;

export function drawAtlas() {
  const c = document.createElement('canvas');
  c.width = COLS * CELL; c.height = ROWS * CELL;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.font = `bold ${CELL * 0.86}px ui-monospace, Menlo, Consolas, "DejaVu Sans Mono", monospace`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  RAMPS.forEach((s, r) => [...s].forEach((ch, i) => g.fillText(ch, (i + 0.5) * CELL, (r + 0.53) * CELL)));
  return c;
}
