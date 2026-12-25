// Клавиатура, мышь и касания. Палец в любом свободном месте — джойстик, двумя пальцами — масштаб.
import { clamp } from './math.js';

const MOVE = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' };
const KEYS = { KeyJ: 'attack', KeyK: 'heavy', Space: 'dodge', ShiftLeft: 'dodge', Digit1: 'wave', Digit2: 'storm', Digit3: 'step', Digit4: 'call', Digit5: 'ult', Digit6: 'cls', KeyF: 'cls', KeyR: 'ult', KeyQ: 'potion', KeyL: 'parry', KeyC: 'parry', KeyE: 'use', KeyT: 'cycle', KeyI: 'menu', Tab: 'menu', Escape: 'menu' };

export function createInput(canvas, { stick, knob, buttons }) {
  const keys = new Set(), touches = new Map(), fire = new Set(), s = { zoom: 1, used: false };
  let lead = null, pinch = 0;
  const typing = e => /INPUT|TEXTAREA/.test(e.target?.tagName ?? '');
  addEventListener('keydown', e => {
    if (typing(e)) return;
    if (MOVE[e.code]) { keys.add(MOVE[e.code]); s.used = true; e.preventDefault(); }
    const a = KEYS[e.code]; if (a && !e.repeat) { if (e.target?.tagName === 'BUTTON' && e.code === 'Space') return; if (e.code === 'Tab' && document.querySelector('#menu:not([hidden])')) return; fire.add(a); s.used = true; e.preventDefault(); }
    if (e.code === 'Equal') s.zoom *= 0.85; if (e.code === 'Minus') s.zoom *= 1.18;
  });
  addEventListener('keyup', e => keys.delete(MOVE[e.code]));
  const release = () => { keys.clear(); touches.clear(); lead = null; pinch = 0; stick.hidden = true; };
  addEventListener('blur', release); document.addEventListener('visibilitychange', () => document.hidden && release());
  const spread = () => { const [a, b] = [...touches.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  canvas.addEventListener('pointerdown', e => {
    s.used = true;
    if (e.pointerType === 'mouse') { fire.add(e.button === 2 ? 'heavy' : 'attack'); return; }
    canvas.setPointerCapture(e.pointerId); touches.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY });
    if (touches.size === 1) { lead = e.pointerId; stick.style.left = e.clientX + 'px'; stick.style.top = e.clientY + 'px'; knob.style.transform = ''; stick.hidden = false; }
    if (touches.size === 2) { pinch = spread(); lead = null; stick.hidden = true; }
  });
  canvas.addEventListener('pointermove', e => {
    const t = touches.get(e.pointerId); if (!t) return; t.x = e.clientX; t.y = e.clientY;
    if (touches.size === 2 && pinch) { const d = spread(); if (d > 10) { s.zoom *= pinch / d; pinch = d; } }
    if (e.pointerId === lead) { const dx = t.x - t.x0, dy = t.y - t.y0, k = Math.min(1, 44 / (Math.hypot(dx, dy) || 1)); knob.style.transform = `translate(${dx * k}px,${dy * k}px)`; }
  });
  const end = e => { if (!touches.delete(e.pointerId)) return; pinch = 0; if (e.pointerId === lead) { lead = null; stick.hidden = true; } };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('wheel', e => { e.preventDefault(); s.zoom *= Math.exp(clamp(e.deltaY, -120, 120) * 0.0016); }, { passive: false });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  for (const b of buttons) { // касание срабатывает сразу, клавиатура — через click
    b.addEventListener('pointerdown', e => { e.preventDefault(); fire.add(b.dataset.key); s.used = true; });
    b.addEventListener('click', e => { if (e.detail === 0) fire.add(b.dataset.key); });
  }
  s.release = release;
  s.read = () => {
    let x = keys.has('r') - keys.has('l'), y = keys.has('u') - keys.has('d'); const t = touches.get(lead);
    if (t) { const dx = t.x - t.x0, dy = t.y0 - t.y, l = Math.hypot(dx, dy); if (l > 8) { const k = Math.min(1, l / 44) / l; x = dx * k; y = dy * k; } }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    const o = { x, y, zoom: s.zoom }; for (const k of fire) o[k] = true; fire.clear(); s.zoom = 1; return o;
  };
  return s;
}
