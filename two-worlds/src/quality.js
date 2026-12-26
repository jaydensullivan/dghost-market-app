// Чёткость картинки: сама снижается, когда телефон не успевает, и возвращается, когда стало легче.
export const LEVELS = [
  { name: 'Высокая', scale: 1, mirror: 1, fx: 1 },
  { name: 'Средняя', scale: 0.8, mirror: 2, fx: 0.75 },
  { name: 'Низкая', scale: 0.64, mirror: 3, fx: 0.5 },
  { name: 'Экономная', scale: 0.5, mirror: 4, fx: 0.35 },
];
export const MODES = { auto: 'Авто', high: 'Высокая', mid: 'Средняя', low: 'Экономная' };
const FIXED = { high: 0, mid: 1, low: 3 };
const WINDOW = 45, SKIP = 12, SLOW = 1.28, CALM = 1.12, UP_AFTER = 12, REST = 180; // кадров в замере, кадров на разгон, пороги к норме, спокойных замеров до подъёма, секунд отдыха

export class Quality {
  constructor(mode = 'auto', fps = 60) { this.level = 0; this.rest = 0; this.wait = UP_AFTER; this.set(mode, fps); }
  set(mode, fps = 60) { this.mode = mode; this.norm = 1 / fps; if (mode in FIXED) this.level = FIXED[mode]; this.fall = null; this.clear(); }
  clear() { this.n = -SKIP; this.sum = 0; this.good = 0; }
  get now() { return LEVELS[this.level]; }
  // dt — сколько прошло между кадрами. Возвращает true, если уровень сменился.
  frame(dt) {
    this.rest = Math.max(0, this.rest - dt); if (this.mode !== 'auto' || dt > 0.2) return false; // пауза и смена карты — не замер
    if (++this.n <= 0) return false; this.sum += dt; if (this.n < WINDOW) return false;
    const mean = this.sum / this.n; this.n = 0; this.sum = 0; return this.judge(mean);
  }
  judge(mean) {
    const was = this.level;
    if (mean > this.norm * SLOW) {
      this.good = 0; if (this.rest > 0 && !this.fall) return false;
      this.fall ??= { from: this.level, mean };
      if (this.level < LEVELS.length - 1) this.level++;
      else if (mean > this.fall.mean * 0.92) { this.level = this.fall.from; this.fall = null; this.rest = REST; } // снижение не помогло: кадры держит сам телефон (энергосбережение), чёткость возвращаем
      else { this.fall = null; this.rest = REST; }
    } else {
      if (this.fall) { this.fall = null; this.rest = 20; }
      if (mean < this.norm * CALM && this.level > 0) { if (++this.good >= this.wait && this.rest <= 0) { this.level--; this.good = 0; this.wait = Math.min(120, this.wait * 2); } } else this.good = 0;
    }
    if (this.level !== was) { this.clear(); return true; } return false;
  }
}
