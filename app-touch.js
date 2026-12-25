// ============================================================
// ЖЕСТЫ И ПЕРЕХОДЫ: смена темы кругом, свайп и схлопывание строк,
// полёт лота в корзину, ряд лотов с глубиной, расшифровка имени
// победителя, перетаскивание лотов на витрине.
// «Меньше анимаций» (dgMotionCalm) — всё то же самое, но мгновенно.
// ============================================================

// ---------- смена темы: новая расходится кругом от кнопки ----------
function dgThemeWipe(btn, update){
if (dgMotionCalm() || typeof document.startViewTransition !== 'function'){ update(); return; }
const html = document.documentElement;
// Идёт другой переход (карточка лота, вход в мир) — просто меняем тему.
if (html.classList.contains('sp-vt') || html.classList.contains('lot-vt') || html.classList.contains('dg-theme-vt')){ update(); return; }
const r = btn.getBoundingClientRect();
const x = r.left + r.width / 2, y = r.top + r.height / 2;
const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
html.classList.add('dg-theme-vt');
let done = false;
const once = () => { if (!done){ done = true; update(); } };
let vt;
try { vt = document.startViewTransition(once); }
catch (e){ html.classList.remove('dg-theme-vt'); once(); return; }
vt.ready.then(() => html.animate(
{ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
{ duration: 620, easing: 'cubic-bezier(.5,0,.2,1)', pseudoElement: '::view-transition-new(root)' }
)).catch(() => {});
vt.finished.catch(() => {}).finally(() => html.classList.remove('dg-theme-vt'));
}

// ---------- строка схлопывается, соседние подъезжают ----------
function dgCollapse(el, done){
if (!el || dgMotionCalm() || typeof el.animate !== 'function'){ if (done) done(); return; }
const cs = getComputedStyle(el);
el.style.overflow = 'hidden';
el.style.pointerEvents = 'none';
el.animate([
{ height: el.offsetHeight + 'px', marginBottom: cs.marginBottom, paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom, opacity: 1 },
{ height: '0px', marginBottom: '0px', paddingTop: '0px', paddingBottom: '0px', opacity: 0 }
], { duration: 280, easing: 'cubic-bezier(.3,.9,.3,1)', fill: 'forwards' });
setTimeout(() => { if (done) done(); }, 290);
}
function dgExpand(el){
if (!el || dgMotionCalm() || typeof el.animate !== 'function') return;
const mb = getComputedStyle(el).marginBottom;
el.animate([{ height: '0px', marginBottom: '0px', opacity: 0 }, { height: el.offsetHeight + 'px', marginBottom: mb, opacity: 1 }],
{ duration: 300, easing: 'cubic-bezier(.3,.9,.3,1)' });
}

// ---------- свайп строки влево ----------
// Разметка: .dg-swipe > .dg-swipe-del + .dg-swipe-row. Дотянул до
// половины или резко бросил влево — onDelete(строка); чуть-чуть —
// остаётся открытой кнопка «Удалить».
const DG_SWIPE_OPEN = 92;
function dgSwipeList(list, onDelete){
let wrap = null, row = null, opened = null;
let x0 = 0, y0 = 0, base = 0, dx = 0, drag = false, lastX = 0, lastT = 0, v = 0, far = false;
const put = (w, x, animate) => {
const r = w.querySelector('.dg-swipe-row');
r.style.transition = animate && !dgMotionCalm() ? 'transform .3s cubic-bezier(.2,1.1,.35,1)' : 'none';
r.style.transform = x ? `translateX(${x}px)` : '';
if (x) w.classList.add('on');
else { w.classList.remove('far'); setTimeout(() => { if (!r.style.transform) w.classList.remove('on'); }, 300); }
};
const close = () => { if (opened && opened.isConnected) put(opened, 0, true); opened = null; };
list.addEventListener('pointerdown', (e) => {
const w = e.target.closest('.dg-swipe');
if (opened && opened !== w) close();
if (!w || e.target.closest('button') || (e.pointerType === 'mouse' && e.button)) return;
wrap = w; row = w.querySelector('.dg-swipe-row');
x0 = lastX = e.clientX; y0 = e.clientY; lastT = e.timeStamp; v = 0;
base = opened === w ? -DG_SWIPE_OPEN : 0; dx = base; drag = false; far = false;
});
list.addEventListener('pointermove', (e) => {
if (!wrap) return;
const m = e.clientX - x0;
if (!drag){
if (Math.abs(m) < 7 || Math.abs(m) < Math.abs(e.clientY - y0)) return;
drag = true;
try { row.setPointerCapture(e.pointerId); } catch (err) {}
}
if (e.timeStamp > lastT){ v = (e.clientX - lastX) / (e.timeStamp - lastT); lastX = e.clientX; lastT = e.timeStamp; }
dx = base + m;
if (dx > 0) dx = Math.sqrt(dx) * 2;
const now = dx < -wrap.offsetWidth * 0.5;
if (now !== far){ far = now; wrap.classList.toggle('far', far); if (typeof haptic === 'function') haptic('select'); }
put(wrap, dx, false);
});
list.addEventListener('pointerup', () => {
if (!wrap) return;
const w = wrap; wrap = null;
if (!drag){ if (opened === w) close(); return; }
if (dx < -w.offsetWidth * 0.5 || (v < -0.9 && dx < -60)){ opened = null; put(w, -w.offsetWidth - 10, true); onDelete(w); return; }
if (dx < -44 && v < 0.3){ put(w, -DG_SWIPE_OPEN, true); opened = w; }
else { put(w, 0, true); if (opened === w) opened = null; }
});
list.addEventListener('pointercancel', () => {
if (!wrap) return;
const w = wrap; wrap = null;
put(w, 0, true);
if (opened === w) opened = null;
});
}

// ---------- лот летит в корзину ----------
function dgFlyTo(img, target, done){
const from = img && img.getBoundingClientRect(), to = target && target.getBoundingClientRect();
if (dgMotionCalm() || !from || !to || !from.width || !to.width || !img.src){ if (done) done(); return; }
const f = document.createElement('img');
f.src = img.currentSrc || img.src;
f.alt = '';
f.className = 'dg-fly';
// Фото лота широкое — летит его уменьшенная копия из центра.
const w = Math.min(from.width, 170), h = from.height * w / from.width;
const left = from.left + (from.width - w) / 2, top = from.top + (from.height - h) / 2;
f.style.cssText = `left:${left}px;top:${top}px;width:${w}px;height:${h}px`;
document.body.appendChild(f);
const x = to.left + to.width / 2 - left - w / 2, y = to.top + to.height / 2 - top - h / 2;
f.animate([
{ transform: 'none', opacity: 1 },
{ transform: `translate(${x * 0.3}px,${y * 0.3 - 40}px) scale(.8)`, opacity: 1, offset: 0.35 },
{ transform: `translate(${x}px,${y}px) scale(.12) rotate(-20deg)`, opacity: 0.6 }
], { duration: 560, easing: 'cubic-bezier(.45,0,.6,1)', fill: 'forwards' });
setTimeout(() => { f.remove(); if (done) done(); }, 560);
}

// ---------- ряд лотов: карточка в центре крупнее, соседние уходят назад ----------
function dgDepthRow(row){
// Один-два лота — обычный ряд: «соседей» для глубины не хватает.
if (!row || row._dgDepth || row.children.length < 3) return;
row._dgDepth = true;
row.classList.add('dg-depth');
// Первый лот — самый важный: встаёт в центр, второй — слева от него.
row.insertBefore(row.children[1], row.children[0]);
let raf = 0, placed = false;
const paint = () => {
raf = 0;
const calm = dgMotionCalm(), mid = row.scrollLeft + row.clientWidth / 2;
[...row.children].forEach(c => {
const d = Math.max(-2, Math.min(2, (c.offsetLeft - row.offsetLeft + c.offsetWidth / 2 - mid) / (c.offsetWidth || 1)));
const a = Math.abs(d);
c.style.transform = calm ? '' : `perspective(700px) rotateY(${(-d * 16).toFixed(2)}deg) scale(${(1.06 - a * 0.12).toFixed(3)})`;
c.style.opacity = calm ? '' : (1 - a * 0.22).toFixed(3);
});
};
const start = () => {
if (!row.clientWidth) return;
if (!placed){ const c = row.children[1]; row.scrollLeft = c.offsetLeft - row.offsetLeft - (row.clientWidth - c.offsetWidth) / 2; }
placed = true;
paint();
};
row.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(paint); }, { passive: true });
if (typeof ResizeObserver === 'function') new ResizeObserver(start).observe(row); else start();
}

// ---------- имя победителя собирается из случайных символов ----------
// Один раз за открытие мини-аппа и только когда строка на экране.
// Настоящий текст стоит в разметке сразу: без анимации он просто виден.
const dgDecoded = new Set();
function dgDecodeOnce(el, key){
if (!el || dgDecoded.has(key) || dgMotionCalm() || typeof IntersectionObserver !== 'function') return;
const io = new IntersectionObserver((entries) => {
if (!entries.some(e => e.isIntersecting)) return;
io.disconnect();
if (dgDecoded.has(key)) return;
const word = [...el.textContent], abc = 'abcdefghkmnprstuvxyz0123456789#%$_';
el.setAttribute('aria-label', el.textContent);
const per = Math.max(1, Math.round(36 / word.length));
let t = 0;
const timer = setInterval(() => {
const k = Math.max(0, Math.floor((t++ - 10) / per));
// Страницу перерисовали на полпути — доиграет в новой разметке.
if (!el.isConnected){ clearInterval(timer); return; }
if (k >= word.length){
clearInterval(timer);
dgDecoded.add(key);
el.textContent = word.join('');
el.removeAttribute('aria-label');
dgReplay(el, 'dg-beat');
return;
}
el.textContent = word.slice(0, k).join('') + word.slice(k).map(c => c === ' ' ? ' ' : abc[Math.floor(Math.random() * abc.length)]).join('');
}, 40);
});
io.observe(el);
}

// ---------- перетаскивание строк за ручку ----------
// Двигаем соседей, а не саму строку: при её переносе в DOM палец
// теряет захват. onDone(список id) — когда порядок изменился.
function dgSortable(list, onDone){
let el = null, handle = null, y0 = 0, y = 0, raf = 0, before = '';
const scroller = list.closest('.edit-sheet') || document.scrollingElement;
const ids = () => [...list.children].map(c => Number(c.dataset.sortId));
const glide = (n, from) => {
if (dgMotionCalm() || !from || typeof n.animate !== 'function') return;
n.animate([{ transform: `translateY(${from}px)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.9,.3,1)' });
};
const place = () => {
const step = el.offsetHeight + 8;
let d = y - y0;
while (d > step / 2 && el.nextElementSibling){ const n = el.nextElementSibling; el.before(n); glide(n, step); y0 += step; d -= step; if (typeof haptic === 'function') haptic('select'); }
while (d < -step / 2 && el.previousElementSibling){ const n = el.previousElementSibling; el.after(n); glide(n, -step); y0 -= step; d += step; if (typeof haptic === 'function') haptic('select'); }
if ((d > 0 && !el.nextElementSibling) || (d < 0 && !el.previousElementSibling)) d *= 0.3;
el.style.transform = `translateY(${d}px)`;
return d;
};
// Длинный список: у края окна прокручиваем сами.
const auto = () => {
if (!el) return;
const r = scroller.getBoundingClientRect(), was = scroller.scrollTop;
if (y < r.top + 60) scroller.scrollTop -= 7;
else if (y > Math.min(r.bottom, innerHeight) - 60) scroller.scrollTop += 7;
const moved = scroller.scrollTop - was;
if (moved){ y0 -= moved; place(); }
raf = requestAnimationFrame(auto);
};
const finish = () => {
if (!el) return;
cancelAnimationFrame(raf);
const d = place(), n = el;
el = null; handle = null;
n.style.transform = '';
n.classList.remove('lift');
glide(n, d);
if (ids().join() !== before) onDone(ids());
};
list.addEventListener('pointerdown', (e) => {
const h = e.target.closest('[data-sort-handle]');
if (!h || el) return;
e.preventDefault();
handle = h; el = h.closest('[data-sort-id]'); before = ids().join();
y0 = y = e.clientY;
try { h.setPointerCapture(e.pointerId); } catch (err) {}
el.classList.add('lift');
if (typeof haptic === 'function') haptic('light');
raf = requestAnimationFrame(auto);
});
list.addEventListener('pointermove', (e) => { if (el){ y = e.clientY; place(); } });
list.addEventListener('pointerup', finish);
list.addEventListener('pointercancel', finish);
// С клавиатуры: стрелки вверх и вниз на ручке.
list.addEventListener('keydown', (e) => {
const h = e.target.closest('[data-sort-handle]');
if (!h || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
e.preventDefault();
const row = h.closest('[data-sort-id]'), n = e.key === 'ArrowUp' ? row.previousElementSibling : row.nextElementSibling;
if (!n) return;
if (e.key === 'ArrowUp') row.after(n); else row.before(n);
h.focus();
onDone(ids());
});
}

// ============================================================
// ПОРЯДОК НА ВИТРИНЕ — продавец расставляет свои лоты; так их видят
// в его профиле. Хранится на сервере (POST /api/my_lots/order).
// ============================================================

// Расставленные продавцом — первыми, остальные (новые) — следом.
function sortByLotOrder(lots, order){
if (!Array.isArray(order) || !order.length) return lots;
const at = new Map(order.map((id, i) => [Number(id), i]));
return lots.map((s, i) => ({ s, i, k: at.has(s.id) ? at.get(s.id) : Infinity }))
.sort((a, b) => a.k === b.k ? a.i - b.i : a.k - b.k).map(x => x.s);
}

(function lotOrderSheet(){
const overlay = document.getElementById('lotOrderOverlay');
const list = document.getElementById('lotOrderList');
const status = document.getElementById('lotOrderStatus');
const openBtn = document.getElementById('lotOrderBtn');
if (!overlay || !list || !openBtn) return;
const dict = () => I18N[currentLang] || I18N.ru;
let saving = Promise.resolve(), turn = 0;

function render(order){
const mine = sortByLotOrder(lastSkins.filter(s => s.seller_id === currentUserId), order);
list.innerHTML = mine.map(s => `<div class="lot-order-row" data-sort-id="${s.id}">
${s.photo_url ? `<img class="cart-item-photo" src="${escapeHtml(steamImg(s.photo_url, 128, 96))}" alt="">` : '<div class="cart-item-photo"></div>'}
<div class="cart-item-info"><div class="cart-item-title">${escapeHtml(s.title || '')}</div><div class="cart-item-price">${formatCoins(s.price)}</div></div>
<button type="button" class="lot-order-handle" data-sort-handle aria-label="${escapeHtml(dict().lot_order_move)}: ${escapeHtml(s.title || '')}">☰</button>
</div>`).join('');
}

openBtn.addEventListener('click', () => {
if (!tg || !tg.initData || !currentUserId){ showAlert(errorMessage('unauthorized')); return; }
status.textContent = '';
list.innerHTML = skeletonRowsHtml(3);
overlay.classList.add('show');
fetch(API_BASE + '/api/sellers/' + currentUserId + '/profile')
.then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
.then(p => render(p.lot_order))
.catch(() => renderErrorState(list, dict().load_failed, () => openBtn.click()));
});
document.getElementById('lotOrderCloseBtn').addEventListener('click', () => overlay.classList.remove('show'));

dgSortable(list, (ids) => {
const my = ++turn;
status.textContent = '…';
// Запросы идут по очереди: последний порядок должен прийти последним.
saving = saving.then(() => my !== turn ? null : fetch(API_BASE + '/api/my_lots/order', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({ init_data: tg.initData, skin_ids: ids })
}).then(r => {
if (!r.ok) throw new Error(errorMessage('network'));
if (my === turn) status.textContent = dict().lot_order_saved;
})).catch(err => { if (my === turn) status.textContent = ''; showErrorToast(err); });
});
})();
