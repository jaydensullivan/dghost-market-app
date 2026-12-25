// ============================================================
// КАТЕГОРИИ ОРУЖИЯ (для раздела «Купить»)
//
// weapon_type у лотов из инвентаря Steam обычно содержит
// конкретную модель ("AK-47"), а не общую категорию — сводим
// известные модели к категориям сами. Для лотов, выставленных
// вручную (свободный текст), категоризация может быть неточной —
// в таком случае лот просто попадёт в «Другое».
// ============================================================

const WEAPON_CATEGORY_MAP = {
'Glock-18':'pistols','USP-S':'pistols','P2000':'pistols','Dual Berettas':'pistols',
'P250':'pistols','CZ75-Auto':'pistols','Five-SeveN':'pistols','Tec-9':'pistols',
'Desert Eagle':'pistols','R8 Revolver':'pistols',
'AK-47':'rifles','M4A4':'rifles','M4A1-S':'rifles','FAMAS':'rifles',
'Galil AR':'rifles','AUG':'rifles','SG 553':'rifles',
'AWP':'snipers','SSG 08':'snipers','SCAR-20':'snipers','G3SG1':'snipers',
'MP9':'smgs','MAC-10':'smgs','MP7':'smgs','UMP-45':'smgs',
'P90':'smgs','PP-Bizon':'smgs','MP5-SD':'smgs',
'Nova':'heavy','XM1014':'heavy','Sawed-Off':'heavy','MAG-7':'heavy',
'M249':'heavy','Negev':'heavy',
};

const CATEGORY_ORDER = ['all','knives','rifles','pistols','snipers','smgs','heavy','gloves','stickers','other'];

// Иконки категорий на главном экране — простые линии, в цвет текста.
const CATEGORY_ICONS = {
all: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
knives: '<path d="M4 20 10 14"/><path d="M10 14 19.5 4.5c1 3-.5 6.5-3 9L13 17z"/><path d="M8.5 12.5l3 3"/>',
rifles: '<path d="M2 11h13l2-2h5v3h-4l-1 1h-3l-2 5H9l1.5-5H2z"/>',
pistols: '<path d="M3 7h16v4h-7l-1.5 2H9l-1 6H4.5L6 11H3z"/>',
snipers: '<path d="M2 12.5h20"/><path d="M8 12.5V9.5h7v3"/><path d="M5 12.5 4 17h3l1-4.5"/>',
smgs: '<path d="M3 9h13v3.5h-4V19H9v-6.5H3z"/><path d="M16 10h4"/>',
heavy: '<path d="M2 11h15l4-2v5l-4-1H9l-1.5 4.5H5L6.5 13H2z"/>',
gloves: '<path d="M8 21v-6l-2.5-3.5V6a1.2 1.2 0 0 1 2.4 0v4"/><path d="M8 10V3.6a1.2 1.2 0 0 1 2.4 0V10"/><path d="M10.4 10V4.6a1.2 1.2 0 0 1 2.4 0V10"/><path d="M12.8 10V6a1.2 1.2 0 0 1 2.4 0v8c0 3-1.2 5-2.2 7"/>',
stickers: '<path d="M4 4h12l4 4v12H4z"/><path d="M16 4v4h4"/>',
other: '<circle cx="6" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18" cy="12" r="1.3"/>',
sets: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
builder: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
};

// Категории и инструменты каталога — картинки (icons/cat-*.webp, ~2–3 КБ):
// оружие — базовые предметы CS2 без раскраски, остальное (Все, Наклейки,
// Другое, Сеты, Билдер) — наши значки в цветах бренда.
const CATEGORY_IMG_KEYS = ['all','knives','rifles','pistols','snipers','smgs','heavy','gloves','stickers','other','sets','builder'];

// Огонёк у «дешевле рынка» и «Выгоды дня» — наш значок (icons/fire.webp).
const FIRE_ICON = '<img class="fire-ico" src="icons/fire.webp" alt="" width="16" height="16">';

function categoryIconSvg(key){
if (CATEGORY_IMG_KEYS.includes(key)) return `<img class="cat-ico" src="icons/cat-${key}.webp" alt="" width="44" height="29" decoding="async">`;
return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${CATEGORY_ICONS[key] || ''}</svg>`;
}

// Вкладка над товарами: popular | new | discounts (auctions — отдельный экран).
let currentShopTab = 'popular';

function categorizeSkin(skin){
const wt = (skin.weapon_type || '').trim();
const title = skin.title || '';

if (WEAPON_CATEGORY_MAP[wt]) return WEAPON_CATEGORY_MAP[wt];
if (/sticker/i.test(wt) || /^sticker/i.test(title)) return 'stickers';
if (/glove|wraps/i.test(wt) || /glove|wraps/i.test(title)) return 'gloves';
if (/knife/i.test(wt) || /knife/i.test(title) || title.startsWith('★')) return 'knives';
return 'other';
}

let currentCategory = 'all';

function renderCategoryChips(){
const dict = I18N[currentLang] || I18N.ru;
const chipsEl = document.getElementById('categoryChips');
if (!chipsEl) return;
chipsEl.innerHTML = CATEGORY_ORDER.map(cat => {
const active = cat === currentCategory ? ' active' : '';
return `<button type="button" class="category-chip${active}" data-cat="${cat}">${categoryIconSvg(cat)}<span>${dict['cat_' + cat]}</span></button>`;
}).join('')
// Сеты и билдер — инструменты каталога, в конце того же ряда.
+ `<button type="button" class="category-chip tool" data-tool="sets">${categoryIconSvg('sets')}<span>${dict.shop_tool_sets}</span></button>`
+ `<button type="button" class="category-chip tool" data-tool="builder">${categoryIconSvg('builder')}<span>${dict.shop_tool_builder}</span></button>`;
}

const categoryChipsEl = document.getElementById('categoryChips');
if (categoryChipsEl){
categoryChipsEl.addEventListener('click', (e) => {
const btn = e.target.closest('.category-chip');
if (!btn) return;
if (btn.dataset.tool){
document.getElementById(btn.dataset.tool === 'sets' ? 'openSetsBtn' : 'openBuilderBtn').click();
return;
}
currentCategory = btn.dataset.cat;
renderCategoryChips();
applyFiltersAndRender();
});
}

document.getElementById('shopTabs').addEventListener('click', (e) => {
const btn = e.target.closest('[data-shop-tab]');
if (!btn) return;
if (btn.dataset.shopTab === 'auctions'){
goToScreen('auctions');
return;
}
currentShopTab = btn.dataset.shopTab;
document.querySelectorAll('#shopTabs [data-shop-tab]').forEach(b => b.classList.toggle('active', b === btn));
applyFiltersAndRender();
});

// ---------- ❤️ «Следить» ----------
// Сердечко на карточке сразу добавляет скин в «Хочу» (уведомление,
// когда такой скин появится или подешевеет) и убирает повторным
// нажатием. Заполнено, если скин уже в списке. Название → id записи.
let favQueries = new Map();

function isFavSkin(skin){
return favQueries.has(String(skin.title || '').trim().toLowerCase());
}

function loadFavQueries(){
if (!tg || !tg.initData) return;
fetch(API_BASE + '/api/wishlist?init_data=' + encodeURIComponent(tg.initData))
.then(r => r.json())
.then(data => {
favQueries = new Map((data.items || []).map(it => [String(it.query || '').trim().toLowerCase(), it.id]));
applyFiltersAndRender();
})
.catch(() => {});
}

renderCategoryChips();

const RARITY_CLASS = {
'Consumer Grade': 'rarity-consumer',
'Industrial Grade': 'rarity-industrial',
'Mil-Spec Grade': 'rarity-milspec',
'Restricted': 'rarity-restricted',
'Classified': 'rarity-classified',
'Covert': 'rarity-covert',
'Contraband': 'rarity-contraband',
'Extraordinary': 'rarity-extraordinary',
// Кейсы и капсулы.
'Base Grade': 'rarity-consumer',
'Stock': 'rarity-consumer',
// Наклейки, брелоки, граффити — своя лестница названий, цвета
// те же, что у оружейных редкостей.
'High Grade': 'rarity-milspec',
'Remarkable': 'rarity-restricted',
'Exotic': 'rarity-classified',
// Агенты — синий/фиолетовый/розовый/красный.
'Distinguished': 'rarity-milspec',
'Exceptional': 'rarity-restricted',
'Superior': 'rarity-classified',
'Master': 'rarity-covert',
};

const RARITY_GLOW = {
'Consumer Grade': 'rgba(174,194,209,0.26)',
'Industrial Grade': 'rgba(95,147,199,0.26)',
'Mil-Spec Grade': 'rgba(90,111,214,0.26)',
'Restricted': 'rgba(140,95,214,0.26)',
'Classified': 'rgba(193,91,201,0.26)',
'Covert': 'rgba(216,84,84,0.26)',
'Contraband': 'rgba(219,184,79,0.26)',
'Extraordinary': 'rgba(219,184,79,0.26)',
'Base Grade': 'rgba(174,194,209,0.26)',
'Stock': 'rgba(174,194,209,0.26)',
'High Grade': 'rgba(90,111,214,0.26)',
'Remarkable': 'rgba(140,95,214,0.26)',
'Exotic': 'rgba(193,91,201,0.26)',
'Distinguished': 'rgba(90,111,214,0.26)',
'Exceptional': 'rgba(140,95,214,0.26)',
'Superior': 'rgba(193,91,201,0.26)',
'Master': 'rgba(216,84,84,0.26)',
};

const RARITY_GLOW_STRONG = {
'Consumer Grade': 'rgba(174,194,209,0.6)',
'Industrial Grade': 'rgba(95,147,199,0.6)',
'Mil-Spec Grade': 'rgba(90,111,214,0.6)',
'Restricted': 'rgba(140,95,214,0.6)',
'Classified': 'rgba(193,91,201,0.6)',
'Covert': 'rgba(216,84,84,0.6)',
'Contraband': 'rgba(219,184,79,0.6)',
'Extraordinary': 'rgba(219,184,79,0.6)',
'Base Grade': 'rgba(174,194,209,0.6)',
'Stock': 'rgba(174,194,209,0.6)',
'High Grade': 'rgba(90,111,214,0.6)',
'Remarkable': 'rgba(140,95,214,0.6)',
'Exotic': 'rgba(193,91,201,0.6)',
'Distinguished': 'rgba(90,111,214,0.6)',
'Exceptional': 'rgba(140,95,214,0.6)',
'Superior': 'rgba(193,91,201,0.6)',
'Master': 'rgba(216,84,84,0.6)',
};

// Те же самые фоны, что бот подставляет в посты канала
// (RARITY_BACKGROUND_URLS в bot.py) — чтобы лот в мини-аппе и лот в
// канале выглядели одинаково. Файлы лежат рядом с index.html в том
// же репозитории GitHub Pages, поэтому путь относительный.
// Мини-апп берёт сжатые .webp (≈17 КБ вместо 1,5 МБ PNG); PNG остаются для бота.
const RARITY_BG = {
'Consumer Grade': 'bg-consumer.webp',
'Base Grade': 'bg-consumer.webp',
'Stock': 'bg-consumer.webp',
'Industrial Grade': 'bg-industrial.webp',
'Mil-Spec Grade': 'bg-mil-spec.webp',
'High Grade': 'bg-mil-spec.webp',
'Distinguished': 'bg-mil-spec.webp',
'Restricted': 'bg-restricted.webp',
'Remarkable': 'bg-restricted.webp',
'Exceptional': 'bg-restricted.webp',
'Classified': 'bg-classified.webp',
'Exotic': 'bg-classified.webp',
'Superior': 'bg-classified.webp',
'Covert': 'bg-covert.webp',
'Master': 'bg-covert.webp',
'Contraband': 'bg-contraband.webp',
'Extraordinary': 'bg-contraband.webp',
};

// ---------- темы оформления и вид карточек ----------
// Выбор хранится в localStorage (dg_theme / dg_card_view); если
// хранилище недоступно — работаем с значениями по умолчанию.
const THEMES = [
{ id: 'midnight', dot: '#7B2CFF' },
{ id: 'neon', dot: '#C77DFF' },
{ id: 'emerald', dot: '#34D399' },
{ id: 'sunset', dot: '#FB923C' },
{ id: 'ice', dot: '#7DD3FC' },
{ id: 'gold', dot: '#FBBF24' },
{ id: 'rose', dot: '#F472B6' },
{ id: 'lime', dot: '#A3E635' },
{ id: 'graphite', dot: '#D4D4D8' },
];
const DEFAULT_THEME = 'midnight';

// Бейдж «Трейдер»: показываем, если цена лота отличается от рыночной
// не меньше чем на столько процентов.
const TRADER_BADGE_MIN_PCT = 3;
const HOT_DEAL_PCT = 10;

function storageGet(key){
try { return localStorage.getItem(key); } catch(e) { return null; }
}
function storageSet(key, val){
try { localStorage.setItem(key, val); } catch(e) {}
}

let currentTheme = THEMES.some(t => t.id === storageGet('dg_theme')) ? storageGet('dg_theme') : DEFAULT_THEME;
let currentCardView = storageGet('dg_card_view') === 'showcase' ? 'showcase' : 'normal';

// Вид карточек каталога: '' (обычная сетка) или 'large' (крупные карточки:
// на телефоне 2 в ряд, на планшете 2, на ПК — шире обычных). Выбор хранится
// в localStorage (dg_card_layout), класс layout-large ставится на body.
// Раньше был и 'compact' — на телефоне он совпадал с обычной сеткой,
// сохранённый 'compact' читается как обычный вид.
const CARD_LAYOUTS = ['large'];
let currentCardLayout = CARD_LAYOUTS.includes(storageGet('dg_card_layout')) ? storageGet('dg_card_layout') : '';

function applyCardLayout(layout){
currentCardLayout = CARD_LAYOUTS.includes(layout) ? layout : '';
document.body.classList.remove('layout-compact');
CARD_LAYOUTS.forEach(l => document.body.classList.toggle('layout-' + l, currentCardLayout === l));
storageSet('dg_card_layout', currentCardLayout);
renderLayoutCycleBtn();
}

// Одна кнопка у поиска: переключает обычную сетку и крупные карточки.
// Значок — вид, который включится по нажатию.
const LAYOUT_ICONS = {
'': '<svg class="gi" width="20" height="20" aria-hidden="true"><use href="#gi-lay2"/></svg>',
large: '<svg class="gi" width="20" height="20" aria-hidden="true"><use href="#gi-lay3"/></svg>',
};

function renderLayoutCycleBtn(){
const btn = document.getElementById('layoutCycleBtn');
if (!btn) return;
const d = I18N[currentLang] || I18N.ru;
const isLarge = currentCardLayout === 'large';
// Подпись — что включится по нажатию; aria-pressed — включены ли крупные.
const next = isLarge ? d.layout_normal_hint : d.layout_large_hint;
btn.innerHTML = LAYOUT_ICONS[currentCardLayout] || LAYOUT_ICONS[''];
btn.setAttribute('aria-label', (d.layout_cycle || '') + ': ' + (next || ''));
btn.setAttribute('aria-pressed', isLarge ? 'true' : 'false');
btn.title = next || '';
btn.classList.remove('active');
}

function applyTheme(id){
if (!THEMES.some(t => t.id === id)) id = DEFAULT_THEME;
currentTheme = id;
document.documentElement.setAttribute('data-theme', id);
storageSet('dg_theme', id);
renderThemeSwitch();
// Шапка Telegram — в цвет фона новой темы.
if (typeof applyTelegramChrome === 'function') applyTelegramChrome();
}

function applyCardView(view){
currentCardView = view === 'showcase' ? 'showcase' : 'normal';
document.body.classList.toggle('card-showcase', currentCardView === 'showcase');
storageSet('dg_card_view', currentCardView);
document.querySelectorAll('[data-card-view]').forEach(b => {
b.classList.toggle('active', b.dataset.cardView === currentCardView);
});
}

function renderThemeSwitch(){
const box = document.getElementById('themeSwitch');
if (!box) return;
const dict = I18N[currentLang] || I18N.ru;
box.innerHTML = THEMES.map(t => `<button type="button" class="theme-btn${t.id === currentTheme ? ' active' : ''}" data-theme-id="${t.id}"><span class="theme-dot" style="background:${t.dot}"></span>${dict['theme_' + t.id] || t.id}</button>`).join('');
}

document.addEventListener('click', (e) => {
const tb = e.target.closest ? e.target.closest('[data-theme-id]') : null;
if (tb) {
const id = tb.dataset.themeId;
if (id !== currentTheme && typeof dgThemeWipe === 'function') dgThemeWipe(tb, () => applyTheme(id)); else applyTheme(id);
return;
}
const lb = e.target.closest ? e.target.closest('[data-layout-cycle]') : null;
if (lb) {
applyCardLayout(currentCardLayout === 'large' ? '' : 'large');
// «Крупная» берёт фото в полном размере (cardPhotoUrl) — перерисовать.
if (typeof lastSkins !== 'undefined' && lastSkins.length) applyFiltersAndRender();
const d = I18N[currentLang] || I18N.ru;
if (typeof showToast === 'function') showToast(currentCardLayout === 'large' ? d.layout_large_hint : d.layout_normal_hint, { key: 'layout' });
return;
}
const vb = e.target.closest ? e.target.closest('[data-card-view]') : null;
if (vb) {
applyCardView(vb.dataset.cardView);
}
});

applyTheme(currentTheme);
applyCardView(currentCardView);
applyCardLayout(currentCardLayout);

// Лоты в 1,5+ раза дороже рынка в обычной сортировке уходят в конец:
// покупатель сначала видит то, что реально купить. Сортировка по цене
// не меняется. Без рыночной цены лот остаётся на своём месте.
const OVERPRICED_SINK_RATIO = 1.5;
function overpricedRank(skin){
const market = Number(skin.market_price_uzs || skin.market_price) || 0;
return market > 0 && skin.price > market * OVERPRICED_SINK_RATIO ? 1 : 0;
}

// Витрина «Все» без поиска: наклейки и мелочь дешевле 3 000 сум уходят
// в самый конец — на главной они забивают место дорогим лотам. Их
// по-прежнему видно в категории «Наклейки», в поиске и при сортировке
// по цене. Во вкладке «Популярное» первыми идут лоты дешевле рынка.
const SHOWCASE_FILLER_PRICE = 3000;
function showcaseRank(skin, boostDeals, sinkFiller){
if (sinkFiller && (categorizeSkin(skin) === 'stickers' || skin.price < SHOWCASE_FILLER_PRICE)) return 3;
if (overpricedRank(skin)) return 2;
const market = Number(skin.market_price_uzs || skin.market_price) || 0;
return boostDeals && market > 0 && skin.price < market ? 0 : 1;
}

function skinCardHtml(skin){
const photo = skin.photo_url
? `<img class="skin-photo" src="${escapeHtml(cardPhotoUrl(skin.photo_url))}" alt="" loading="lazy" decoding="async" onerror="showPlaceholderIcon(this)">`
: `<div class="skin-photo placeholder">${TARGET_ICON}</div>`;

const wearBadge = skin.wear && WEAR_LABELS[skin.wear]
? `<div class="skin-badge wear">${WEAR_LABELS[skin.wear]}${(skin.float_value !== null && skin.float_value !== undefined) ? `<span class="skin-badge-float"> ${Number(skin.float_value).toFixed(4)}</span>` : ''}</div>`
: '';

const stBadge = skin.stattrak
? `<div class="skin-badge stattrak">ST™</div>`
: '';

// Карточка в сетке компактная: float, наклейки и доверие к продавцу
// показываются в окне лота.
const rarityClass = RARITY_CLASS[skin.rarity] || '';

// В плотной сетке карточек цветная рамка сверху уже говорит о
// редкости — фоновая картинка поверх неё дублирует тот же сигнал
// и только добавляет визуального шума (плюс сами файлы тяжёлые).
// Фон-атмосфера остаётся там, где предмет один на весь экран —
// buyHero и компактное окно "Выставить лот".
const rarityBg = '';

const isOwn = currentUserId && skin.seller_id === currentUserId;

// Трейд-бан Steam: на фото — таймер; в лоте вместо «Купить» —
// «В «Хочу»», без корзины.
const lockUntil = tradeLockUntil(skin);
const lockBadge = lockUntil
? `<div class="skin-lock-badge">🔒 <span data-unlock="${lockUntil}">${tradeLockLeft(lockUntil)}</span></div>`
: '';

// Своему лоту — «Управлять», чужому — «Купить» (в трейд-бане —
// «Открыть»: купить пока нельзя). Тап по карточке тоже открывает лот.
const cardDict = I18N[currentLang] || I18N.ru;
const actionBtn = isOwn
? `<button class="skin-action own" data-open="${skin.id}" type="button">${cardDict.btn_manage}</button>`
: `<button class="skin-action buy" data-open="${skin.id}" type="button">${lockUntil ? cardDict.btn_open : cardDict.btn_buy}</button>`;

const favBtn = isOwn ? ''
: `<button type="button" class="skin-fav${isFavSkin(skin) ? ' on' : ''}" data-fav="${skin.id}" aria-label="${escapeHtml((I18N[currentLang] || I18N.ru).fav_aria || 'Хочу')}"><svg class="gi" width="18" height="18" aria-hidden="true"><use href="#gi-heart"/></svg></button>`;

const weaponType = skin.weapon_type
? `<div class="skin-weapon-type">${escapeHtml(skin.weapon_type)}</div>`
: '';

// В заголовке — только название раскраски: оружие уже строкой выше.
const bareTitle = String(skin.title || '').replace(/^★\s*/, '');
const shortTitle = skin.weapon_type && bareTitle.startsWith(skin.weapon_type + ' | ')
? bareTitle.slice(skin.weapon_type.length + 3)
: skin.title;
const title = skin.stattrak
? `StatTrak™ ${escapeHtml(shortTitle)}`
: escapeHtml(shortTitle);

const priceHtml = skin.original_price
? `<div class="skin-price has-discount"><span class="skin-price-old">${formatCoins(skin.original_price)}</span><span class="skin-price-now">${formatCoins(skin.price)}</span> <span class="skin-price-off">-${skin.discount_type === 'percent' ? skin.discount_value + '%' : formatCoins(skin.discount_value)}</span></div>`
: `<div class="skin-price${String(Math.round(skin.price)).length >= 9 ? ' long' : ''}">${formatCoins(skin.price)}</div>`;

// Строка «Рынок X» с чипом «−N%» (как на GamerPay): только если рыночная
// цена уже пришла в данных лота (market_price_uzs / market_price).
let traderBadge = '';
let marketLine = '';
let hotBadge = '';
const marketPrice = Number(skin.market_price_uzs || skin.market_price) || 0;
if (marketPrice > 0 && skin.price > 0){
const pct = Math.round((skin.price / marketPrice - 1) * 100);
// «Дешевле рынка» — всем; «дороже рынка» — только продавцу на его лоте
// (покупателей это отпугивает, а продавцу — подсказка снизить цену).
const ownLot = currentUserId && skin.seller_id === currentUserId;
const d = I18N[currentLang] || I18N.ru;
if (pct <= 0 || ownLot){
marketLine = `<span class="skin-market-price" title="${escapeHtml(d.card_market)}"><span class="skin-market-lbl">${d.card_market} </span>${Number(marketPrice).toLocaleString('ru-RU')}<span class="skin-market-cur"> ${d.currency_sum || 'сум'}</span></span>`;
}
if (pct <= -TRADER_BADGE_MIN_PCT || (ownLot && pct >= TRADER_BADGE_MIN_PCT)){
// От −10% к рынку — «Горячее»: яркая плашка, такие лоты разбирают первыми.
const hot = pct <= -HOT_DEAL_PCT;
if (hot) hotBadge = `<div class="skin-hot-badge">${FIRE_ICON}${d.hot_badge}</div>`;
// Рядом с ценой рынка — короткий чип «−6%»; «Горячее» (от −10%) — тот же
// чип, только яркий: строка «Рынок» всегда в одну строку, карточки ровные.
const label = pct < 0 ? '−{p}%' : '+{p}%';
traderBadge = `<div class="trader-badge ${pct < 0 ? 'below' : 'above'}${hot ? ' hot' : ''}">${pct < 0 ? FIRE_ICON : ''}${label.replace('{p}', Math.abs(pct))}</div>`;
}
}
const marketHtml = (marketLine || traderBadge)
? `<div class="skin-market${traderBadge ? ' has-badge' : ''}">${marketLine}${traderBadge}</div>`
: '';

// Износ цветной точкой + float справа — одной строкой под названием.
const metaFloat = (skin.float_value !== null && skin.float_value !== undefined)
? `<span class="skin-meta-float">${Number(skin.float_value).toFixed(4)}</span>`
: '';
const metaHtml = (skin.wear || metaFloat)
? `<div class="skin-meta">${skin.wear ? `<span class="wear-dot wear-${escapeHtml(String(skin.wear).toLowerCase())}"></span>${escapeHtml(WEAR_LABELS[skin.wear] || skin.wear)}` : ''}${metaFloat}</div>`
: '';

// Float и наклейки видны только в шаблонах «Компакт»/«Крупная» (см. app.css).
const floatLine = (skin.float_value !== null && skin.float_value !== undefined)
? `<div class="skin-float">${formatFloat(skin.float_value)}</div>`
: '';
const stickersMini = stickersHtml(skin.stickers, 'mini');
const stickerStrip = stickersMini
? `<div class="skin-stickers">${stickersMini}</div>`
: '';

// Витрина 13 (эскиз «Главная»): полное название одной строкой и подпись
// «Пистолет · Тайное» с float справа. На телефоне вместо строки оружия,
// короткого названия и строки износа (износ — значком на фото); на ПК и в
// «Моих лотах» прежняя раскладка (app.css).
const subDict = I18N[currentLang] || I18N.ru;
const cat = categorizeSkin(skin);
const catLabel = cat !== 'other' ? (subDict['card_cat_' + cat] || '') : '';
const rarityMapCard = currentLang === 'uz' ? (typeof RARITY_LABEL_UZ !== 'undefined' ? RARITY_LABEL_UZ : null)
: currentLang === 'en' ? null : (typeof RARITY_LABEL_RU !== 'undefined' ? RARITY_LABEL_RU : null);
// Нет перевода (агенты, наклейки) — английское название только в EN-версии.
const rarityLabel = skin.rarity ? (rarityMapCard ? (rarityMapCard[skin.rarity] || '') : (currentLang === 'en' ? skin.rarity : '')) : '';
const fullName = (skin.stattrak ? 'StatTrak™ ' : '') + String(skin.title || '');
const subFloat = (skin.float_value !== null && skin.float_value !== undefined)
? `<span class="skin-sub-float">${Number(skin.float_value).toFixed(4)}</span>` : '';
const subText = [catLabel ? `<span class="skin-sub-cat">${escapeHtml(catLabel)}</span>` : '', rarityLabel ? `<span class="skin-sub-rar">${escapeHtml(rarityLabel)}</span>` : ''].filter(Boolean).join('');
const nameHtml = `<div class="skin-name">${escapeHtml(fullName)}</div>`;
// Подпись есть всегда (пустая — у агентов без перевода редкости): цены в ряду на одной линии.
const subHtml = `<div class="skin-sub"><span class="skin-sub-t">${subText}</span>${subFloat}</div>`;

// Продвижение (бот: promo): Highlight — рамка, любое — пометка «Продвижение».
const promo = Array.isArray(skin.promo) ? skin.promo : [];
const promoCls = promo.length ? ' is-promo' + (promo.includes('highlight') ? ' promo-hl' : '') : '';
const promoTag = promo.length ? `<span class="promo-tag">${escapeHtml((I18N[currentLang] || I18N.ru).promo_tag)}</span>` : '';

return `
<div class="skin-card ${rarityClass}${promoCls}" data-card="${skin.id}">
<div class="skin-photo-wrap"${rarityBg}>
${photo}
${promoTag}
${(wearBadge || stBadge) ? `<div class="skin-badges">${wearBadge}${stBadge}</div>` : ''}
${favBtn}
${lockBadge || hotBadge}
</div>
${weaponType}
<div class="skin-title">${title}</div>
${nameHtml}
${subHtml}
${metaHtml}
${floatLine}
${stickerStrip}
${priceHtml}
${marketHtml}
${actionBtn}
</div>`;
}

// Карточке в две колонки хватает 330×248 (≈35% легче оригинала 512×384);
// в «Крупной» раскладке карточка во всю ширину — оставляем оригинал.
function cardPhotoUrl(url){
if (document.body.classList.contains('layout-large')) return String(url || '');
return steamImg(url, 330, 248);
}

// ---------- наклейки ----------
// Картинки приходят с бэкенда (stickers: [{name, image, wear}]).
// size: 'mini' — полоска в карточке каталога, 'full' — ряд с
// названиями в окне покупки и в инвентаре.
function stickersHtml(stickers, size){
const list = (stickers || []).filter(st => st && st.image).slice(0, 5);
if (!list.length) return '';
const dict = I18N[currentLang] || I18N.ru;

if (size === 'mini'){
return `<div class="st-strip">${list.map(st => `
<img class="st-mini" src="${escapeHtml(st.image)}" alt="" loading="lazy" title="${escapeHtml(st.name || '')}">`).join('')}</div>`;
}

return `<div class="st-row">${list.map(st => {
const wear = st.wear ? dict.st_wear.replace('{p}', Math.round(st.wear * 100)) : dict.st_fresh;
return `<div class="st-item">
<div class="st-img"><img src="${escapeHtml(st.image)}" alt="" loading="lazy"></div>
<div class="st-name">${escapeHtml(st.name || '')}</div>
<div class="st-wear">${wear}</div>
</div>`;
}).join('')}</div>`;
}


let lastSkins = [];

let cart = [];

let activeFilters = {
priceMin: null,
priceMax: null,
floatMin: null,
floatMax: null,
stickers: 'any',
// ПК-версия (app-desktop.js): редкости списком значений skin.rarity, только StatTrak.
rarities: null,
stattrak: null,
};

let deepLinkSkinId = null;
if (tg && tg.initDataUnsafe && typeof tg.initDataUnsafe.start_param === 'string' && tg.initDataUnsafe.start_param.startsWith('skin_')){
// skin_<id> или skin_<id>_r<пригласивший> (ссылка из «Поделиться» с GIF).
deepLinkSkinId = (tg.initDataUnsafe.start_param.match(/^skin_(\d+)/) || [])[1] || null;
}
// ?open=skin_<id> — web_app-кнопка бота (подписка на продавца).
if (!deepLinkSkinId){
try { deepLinkSkinId = (String(new URLSearchParams(location.search).get('open') || '').match(/^skin_(\d+)$/) || [])[1] || null; } catch (e) {}
}

// seller_<id> — пост-подборка продавца в канале: «Смотреть все».
let deepLinkSellerId = null;
if (tg && tg.initDataUnsafe && typeof tg.initDataUnsafe.start_param === 'string'){
deepLinkSellerId = Number((tg.initDataUnsafe.start_param.match(/^seller_(\d+)$/) || [])[1]) || null;
}

let deepLinkAuctionId = null;
if (tg && tg.initDataUnsafe && typeof tg.initDataUnsafe.start_param === 'string' && tg.initDataUnsafe.start_param.startsWith('auction_')){
deepLinkAuctionId = Number(tg.initDataUnsafe.start_param.slice(8));
}

// «giveaway» — из поста в канале; ref_<id> — друг позвал по приглашению
// в розыгрыш, сразу показываем, куда его звали.
const deepLinkGiveaway = !!(tg && tg.initDataUnsafe && typeof tg.initDataUnsafe.start_param === 'string'
&& (tg.initDataUnsafe.start_param === 'giveaway' || tg.initDataUnsafe.start_param.startsWith('ref_')));

// Top — первые места раздела; бот держит не больше 4 одновременно, а
// порядок внутри меняем каждый час, чтобы ни у кого не было вечного первого
// места. withFeatured — Featured сразу за Top (вкладка «Популярное»).
function dgPromoOrder(list, withFeatured){
const has = (x, k) => Array.isArray(x.promo) && x.promo.includes(k);
const hour = Math.floor(Date.now() / 3600000);
const top = list.filter(x => has(x, 'top')).sort((a, b) => ((a.id + hour) % 97) - ((b.id + hour) % 97));
const featured = withFeatured ? list.filter(x => !has(x, 'top') && has(x, 'featured')) : [];
if (!top.length && !featured.length) return list;
const first = new Set(top.concat(featured));
return top.concat(featured, list.filter(x => !first.has(x)));
}

function applyFiltersAndRender(){
const q = skinSearch.value.trim().toLowerCase();
const sort = skinSort.value;

let filtered = lastSkins;

if (currentCategory && currentCategory !== 'all'){
filtered = filtered.filter(s => categorizeSkin(s) === currentCategory);
}

if (q){
filtered = filtered.filter(s =>
(s.title || '').toLowerCase().includes(q) ||
(s.weapon_type || '').toLowerCase().includes(q)
);
}

if (activeFilters.priceMin !== null){
filtered = filtered.filter(s => s.price >= activeFilters.priceMin);
}
if (activeFilters.priceMax !== null){
filtered = filtered.filter(s => s.price <= activeFilters.priceMax);
}
if (activeFilters.floatMin !== null){
filtered = filtered.filter(s => s.float_value !== null && s.float_value !== undefined && s.float_value >= activeFilters.floatMin);
}
if (activeFilters.floatMax !== null){
filtered = filtered.filter(s => s.float_value !== null && s.float_value !== undefined && s.float_value <= activeFilters.floatMax);
}
if (activeFilters.stickers === 'yes'){
filtered = filtered.filter(s => !!s.has_stickers);
} else if (activeFilters.stickers === 'no'){
filtered = filtered.filter(s => !s.has_stickers);
}

if (activeFilters.rarities){
filtered = filtered.filter(s => activeFilters.rarities.includes(s.rarity));
}
if (activeFilters.stattrak){
filtered = filtered.filter(s => !!s.stattrak);
}

if (currentShopTab === 'discounts'){
filtered = filtered.filter(s => !!s.original_price);
}

filtered = filtered.slice();

if (sort === 'price_asc'){
filtered.sort((a, b) => a.price - b.price);
} else if (sort === 'price_desc'){
filtered.sort((a, b) => b.price - a.price);
} else if (sort === 'deal'){
// Выгоднее к рынку: по отношению цены лота к рынку; без рыночной цены — в конце.
const ratio = s => {
const market = Number(s.market_price_uzs || s.market_price) || 0;
return market > 0 ? s.price / market : Infinity;
};
filtered.sort((a, b) => ratio(a) - ratio(b) || b.id - a.id);
} else if (sort === 'auto'){
const sinkFiller = currentCategory === 'all' && !q;
const popular = currentShopTab === 'popular';
const rank = s => showcaseRank(s, popular, sinkFiller);
// Популярное — выгодные первыми, дальше по просмотрам; при равенстве новые выше.
filtered.sort((a, b) => rank(a) - rank(b)
|| (popular ? (b.view_count || 0) - (a.view_count || 0) : 0)
|| b.id - a.id);
} else {
filtered.sort((a, b) => b.id - a.id);
}

// Продвижение — только при витринной сортировке (сам выбрал «дешевле» —
// порядок его): Top — первыми, Featured — следом в «Популярном».
if (sort === 'auto' || !sort){
filtered = dgPromoOrder(filtered, currentShopTab === 'popular');
}

if (!filtered.length){
const dict = I18N[currentLang] || I18N.ru;
// Искали конкретный скин и не нашли — сразу предлагаем заявку «Ищу»:
// продавцы её видят, а бот подсказывает тем, у кого он лежит в Steam.
const query = (document.getElementById('skinSearch') || {}).value || '';
const seek = query.trim().length >= 3 && lastSkins.length
? `<button type="button" class="skins-empty-seek" data-seek-query="${escapeHtml(query.trim())}">${escapeHtml(dict.shop_empty_seek)}</button>`
: '';
skinsList._html = '';
// Поиск без результата — Shady думает; лотов нет совсем — выглядывает.
skinsList.innerHTML = `<div class="skins-empty shady-empty">${shadyPic(lastSkins.length ? 'think' : 'peek')}<b class="shady-empty-t">${!lastSkins.length ? dict.shop_empty_all
: currentShopTab === 'discounts' ? dict.shop_empty_discounts : dict.shop_empty_filtered}</b>${seek}</div>`;
return;
}

// Тот же набор карточек (пришёл свежий ответ сервера без изменений) — не
// перерисовываем: иначе картинки мигали бы сразу после входа в «Скины».
const html = filtered.map(skinCardHtml).join('');
if (skinsList._html === html) return;
skinsList._html = html;
skinsList.innerHTML = html;
}

function renderSkins(list){
// Сервер отдаёт массив; при ошибке (лимит запросов, сбой) приходит
// объект {error} — тогда считаем, что лотов нет, а не падаем.
lastSkins = Array.isArray(list) ? list : [];
applyFiltersAndRender();
if (typeof restoreCart === 'function') restoreCart();
if (typeof renderMyLots === 'function') renderMyLots();
if (typeof uploadOwnLotAngles === 'function') uploadOwnLotAngles(lastSkins);
if (typeof renderPromo === 'function') renderPromo();
if (deepLinkSellerId){
const sellerId = deepLinkSellerId;
deepLinkSellerId = null;
if (typeof openSellerProfile === 'function') openSellerProfile(sellerId);
}
if (deepLinkSkinId){
const targetId = deepLinkSkinId;
deepLinkSkinId = null;
const skin = lastSkins.find(s => String(s.id) === targetId);
if (skin){
openBuySheet(skin);
} else {
// Лот не в обычном каталоге — например, он уже
// зарезервирован (принятое предложение цены, победа в
// аукционе, отклик на buy-заявку). Запрашиваем его отдельно.
fetch(API_BASE + '/api/skins/' + targetId)
.then(r => r.json())
.then(data => {
if (data && data.skin) openBuySheet(data.skin);
})
.catch(() => {});
}
}
}

// Каталог скинов (и его ~10 фото из Steam) грузим, только когда человек в
// «Скинах»: на HOME и в Подарках / Пополнениях он не нужен. Отложенный
// вызов догоняет dgFlushSkins() — при входе в Скины (app-spaces.js).
let skinsPending = false, skinsLoadedOnce = false;
function skinsWanted(){
if (skinsLoadedOnce) return true;
const html = document.documentElement;
if (html.classList.contains('sp-home-open')) return false;
// До старта app-spaces (раньше него каталог зовут app-auctions и запуск):
// без ссылки на экран откроется HOME — каталог не нужен.
if (!html.dataset.space){
let target = '';
try { target = new URLSearchParams(location.search).get('open') || (tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param) || ''; } catch(e) {}
// Ссылка в Подарки или Пополнения — каталог скинов тоже не нужен.
return !!target && !/^space_(gifts|topup)$/.test(target);
}
return html.dataset.space === 'skins';
}
function dgFlushSkins(){
if (!skinsPending || !skinsWanted()) return;
skinsPending = false;
loadSkins();
if (typeof ensure3DScript === 'function') setTimeout(() => ensure3DScript().catch(() => {}), 300);
}
window.dgFlushSkins = dgFlushSkins;

// Запрос уже идёт (при старте его зовут и app-auctions, и switchTab) —
// второй не шлём: ответ всё равно свежий.
let skinsInflight = false;
function loadSkins(){
if (!skinsWanted()){ skinsPending = true; return; }
if (skinsInflight) return;
skinsLoadedOnce = true;
skinsInflight = true;
fetch(API_BASE + '/api/skins')
.then(r => r.json())
.then(data => { skinsInflight = false; renderSkins(data); })
.catch(() => {
skinsInflight = false;
// Если каталог уже был показан (повторная подгрузка упала) —
// оставляем старые лоты на месте и сообщаем тостом, а не
// затираем экран ошибкой.
if (lastSkins.length){
showErrorToast(new TypeError('network'), loadSkins);
return;
}
const dict = I18N[currentLang] || I18N.ru;
if (typeof haptic === 'function') haptic('error');
renderErrorState(skinsList, dict.catalog_load_failed, () => {
skinsList._html = '';
skinsList.innerHTML = skeletonCardsHtml(6, 'lot');
loadSkins();
});
});
}

skinSearch.addEventListener('input', applyFiltersAndRender);
skinSort.addEventListener('change', () => {
applyFiltersAndRender();
if (typeof updateFiltersBadge === 'function') updateFiltersBadge();
});

function onSkinGridClick(e){
const favBtn = e.target.closest('[data-fav]');
if (favBtn){
const skin = lastSkins.find(s => String(s.id) === favBtn.dataset.fav);
if (skin) openWatchSheet(skin);
return;
}
const openBtn = e.target.closest('[data-open]');
if (openBtn){
const skin = lastSkins.find(s => String(s.id) === openBtn.dataset.open);
if (skin) dgOpenLot(skin, openBtn.closest('[data-card]'));
return;
}
// Нажатие на саму карточку (не на кнопку внутри) открывает лот —
// не нужно целиться в маленькую кнопку.
const card = e.target.closest('[data-card]');
if (card && !e.target.closest('button, a, input, select')){
const skin = lastSkins.find(s => String(s.id) === card.dataset.card);
if (skin) dgOpenLot(skin, card);
}
}

// Карточка раскрывается в окно лота: фото карточки перелетает в шапку
// окна (View Transitions). Нет поддержки или «Меньше анимаций» — как раньше.
function dgOpenLot(skin, card){
const from = card && card.querySelector('.skin-photo-wrap');
const calm = typeof dgMotionCalm === 'function' && dgMotionCalm();
if (!from || calm || typeof document.startViewTransition !== 'function'){ openBuySheet(skin); return; }
const html = document.documentElement;
const hero = () => document.getElementById('buyHero');
from.style.viewTransitionName = 'dg-lot';
html.classList.add('lot-vt');
let vt;
try {
vt = document.startViewTransition(() => {
from.style.viewTransitionName = '';
openBuySheet(skin);
const to = hero();
if (to) to.style.viewTransitionName = 'dg-lot';
});
} catch (e){
from.style.viewTransitionName = '';
html.classList.remove('lot-vt');
openBuySheet(skin);
return;
}
vt.finished.finally(() => {
html.classList.remove('lot-vt');
const to = hero();
if (to) to.style.viewTransitionName = '';
});
}

skinsList.addEventListener('click', onSkinGridClick);
document.getElementById('myLotsList').addEventListener('click', onSkinGridClick);

loadFavQueries();

