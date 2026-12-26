// Вибрация: в Telegram — его отклик (работает и на iPhone), в браузере Android — короткий толчок.
const KIND = { tap: ['light', 8], hit: ['medium', 14], hurt: ['heavy', 28], big: ['rigid', 45] };
let on = true, last = 0;
export const haptics = {
  set(v) { on = v; },
  get able() { return !!(globalThis.Telegram?.WebApp?.HapticFeedback && globalThis.Telegram.WebApp.initData) || !!navigator.vibrate; },
  buzz(kind) {
    const now = performance.now(); if (!on || now - last < 70 || !(kind in KIND)) return; last = now; const [style, ms] = KIND[kind], tg = globalThis.Telegram?.WebApp;
    try { if (tg?.initData && tg.HapticFeedback) tg.HapticFeedback.impactOccurred(style); else navigator.vibrate?.(ms); } catch { /* не умеет — без отклика */ }
  },
};
