// Настройки игрока: громкость по видам звуков, картинка, управление, сложность. Лежат в сохранении.
export const SOUNDS = { music: 'Музыка', fight: 'Удары и навыки', foes: 'Враги и боссы', world: 'Мир: дождь, порталы', sys: 'Система и находки' };
export const LOUD = 10; // делений громкости
const FRESH = { music: 6, fight: 8, foes: 8, world: 7, sys: 7, gfx: 'auto', fps: 60, shake: true, buzz: true, big: false, left: false, hard: 1 };
const PICK = { gfx: ['auto', 'high', 'mid', 'low'], fps: [60, 30], hard: [0, 1, 2] };
export const options = () => ({ ...FRESH });
export function cleanOptions(o) {
  const src = o && typeof o === 'object' && !Array.isArray(o) ? o : {}, out = options();
  for (const k in out) { const v = src[k]; if (k in SOUNDS) { if (Number.isInteger(v) && v >= 0 && v <= LOUD) out[k] = v; } else if (k in PICK) { if (PICK[k].includes(v)) out[k] = v; } else if (typeof v === 'boolean') out[k] = v; }
  return out;
}
export function setOption(opt, key, value) { // значение приходит строкой с кнопки или ползунка
  if (!(key in FRESH)) return false; const was = opt[key], v = typeof was === 'boolean' ? value === true || value === 'true' : typeof was === 'number' ? Number(value) : value;
  const next = cleanOptions({ ...opt, [key]: v }); if (next[key] !== v) return false; opt[key] = v; return true;
}
