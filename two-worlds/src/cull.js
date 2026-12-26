// Какие куски карты попадают в кадр. Камера ортогональная и не поворачивается, поэтому хватает проекции коробки клетки.
import { CAM } from './camera.js';

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], reach = (h, a) => h[0] * Math.abs(a[0]) + h[1] * Math.abs(a[1]) + h[2] * Math.abs(a[2]);
const GAP = 400; // короткий пропуск дешевле нарисовать, чем начинать новый вызов

// center — точка в середине экрана, zx и zy — масштаб, mirror — мир перевёрнут под землю, limit — сколько символов рисуем всего
export function visible(cells, center, zx, zy, mirror = false, limit = Infinity) {
  const out = []; let last = null;
  for (const c of cells) {
    if (c.from >= limit) break;
    if (!c.free) {
      const q = [c.mid[0] - center[0], (mirror ? -c.mid[1] : c.mid[1]) - center[1], c.mid[2] - center[2]];
      if (Math.abs(dot(q, CAM.right)) - reach(c.half, CAM.right) > 1.04 / zx || Math.abs(dot(q, CAM.up)) - reach(c.half, CAM.up) > 1.04 / zy) continue;
    }
    if (last && c.from - (last.from + last.count) <= GAP) last.count = c.from + c.count - last.from; else out.push(last = { from: c.from, count: c.count });
  }
  return out;
}
