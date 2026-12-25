// Связь с Telegram: запуск как Mini App из @dghostactivitybot и сохранение в облаке Telegram
// (CloudStorage): прогресс привязан к аккаунту и переезжает на другой телефон. Своего сервера нет.
const launch = /tgWebAppData=/.test(location.hash);
const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });

// Значение в облаке — до 4096 символов, поэтому режем на части. Пишем по очереди в набор a или b
// и только потом переключаем head: оборвалась запись — цело прошлое сохранение.
const PART = 3500, MAX_PARTS = 40, WAIT = 8000;

export function cloudSave(store) {
  const call = (method, ...args) => new Promise((ok, no) => {
    const t = setTimeout(() => no(new Error('cloud timeout')), WAIT);
    store[method](...args, (err, v) => { clearTimeout(t); err ? no(new Error(String(err))) : ok(v); });
  });
  let set = 'b', ready = false, busy = false, next = null, done = null;
  async function write(text) {
    const to = set === 'a' ? 'b' : 'a', n = Math.ceil(text.length / PART);
    if (n > MAX_PARTS) throw new Error('save too big');
    for (let i = 0; i < n; i++) await call('setItem', `tw_${to}${i}`, text.slice(i * PART, (i + 1) * PART));
    await call('setItem', 'tw_head', JSON.stringify({ set: to, n, len: text.length }));
    set = to; done = text;
  }
  return {
    // null — в облаке пусто; ошибка — облако недоступно, тогда ничего не перезаписываем
    async load() {
      const raw = await call('getItem', 'tw_head'); let text = null;
      if (raw) {
        const h = JSON.parse(raw), keys = Array.from({ length: h.n }, (_, i) => `tw_${h.set}${i}`), got = await call('getItems', keys);
        text = keys.map(k => got[k] ?? '').join(''); if (text.length !== h.len) throw new Error('save broken');
        set = h.set; done = text;
      }
      ready = true; return text;
    },
    // Сохранений много подряд: пишем последнее, предыдущие пропускаем
    async save(text) {
      if (!ready || text === done) return; next = text; if (busy) return; busy = true;
      try { while (next !== null) { const t = next; next = null; await write(t); } } catch { /* повторим при следующем сохранении */ } finally { busy = false; }
    },
  };
}

export async function connect() {
  if (!launch) return null;
  try { await script('https://telegram.org/js/telegram-web-app.js'); } catch { return null; }
  const app = globalThis.Telegram?.WebApp; if (!app?.initData) return null;
  app.ready(); app.expand(); try { app.disableVerticalSwipes?.(); app.setHeaderColor?.('#030406'); app.setBackgroundColor?.('#030406'); } catch { /* старый клиент */ }
  return app.isVersionAtLeast?.('6.9') && app.CloudStorage ? cloudSave(app.CloudStorage) : null;
}
