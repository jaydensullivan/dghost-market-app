// ============================================================
// ТРИ ПРОСТРАНСТВА: CS2 Скины · Подарки · Пополнения
// (docs/SPACES-NAVIGATION.md, этапы 1–4)
//
// HOME — экран «Выбери свой мир»: три карточки, без нижнего меню.
// Показываем при первом входе, по «Назад» из корня пространства и по
// тапу на логотип. Иначе сразу открываем последнее пространство
// (localStorage dg_space). Ссылки из бота и канала (?open=, startapp=)
// ведут сразу в нужное место, минуя HOME.
//
// У каждого пространства своя шапка («‹ 01 / MARKETPLACE — CS2 Скины»)
// и своё нижнее меню из трёх кнопок. Профиль — только значком в шапке
// (#headerAvatarBtn), в нижнем меню его нет. Кнопки меню те же
// (#bottomNav), меняются подписи и действия.
// ============================================================

(function(){
const SPACE_KEY = 'dg_space';
const SPACES = {
skins: { num: '01 / MARKETPLACE', title: 'sp_skins_title', desc: 'sp_skins_desc', root: 'shop',
nav: ['nav_market', 'nav_deals', 'nav_sell'] },
gifts: { num: '02 / GIFTS', title: 'sp_gifts_title', desc: 'sp_gifts_desc', root: 'gifts',
nav: ['gf_tab_buy', 'gf_tab_send', 'gf_tab_mine'] },
topup: { num: '03 / TOP-UP', title: 'sp_topup_title', desc: 'sp_topup_desc', root: 'topup',
nav: ['sp_nav_catalog', 'sp_nav_orders', 'sp_nav_support'] },
};
// Экран → пространство. Общие экраны (профиль, сделки, поддержка) не
// меняют текущее пространство: «Заказы» в Пополнениях — это «Сделки».
const SCREEN_SPACE = { shop: 'skins', welcome: 'skins', lots: 'skins', auctions: 'skins', buyRequests: 'skins', timer: 'skins', gifts: 'gifts', topup: 'topup' };
const ART = {
skins: 'https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyL8js_f_jdk4uL3V6JiL_SsDW-RyOBJveRtRjy-2x8i4zjcmIuoIHmSPFcjDMMjFO9Z4BSxlta1Yey2tgXYidlFmS6r3SpXrnE8w54dz2k/330x248',
gifts: ['https://nft.fragment.com/gift/madpumpkin-5101.medium.jpg', 'https://nft.fragment.com/gift/jesterhat-130869.medium.jpg'],
topup: 'https://arcadezy.com/covers/a27f611969e1668d128934d5fcb200d5.webp',
};

function d(){ return (typeof I18N !== 'undefined' && (I18N[currentLang] || I18N.ru)) || {}; }
function t(key){ return d()[key] || key; }
function remember(key){ try { localStorage.setItem(SPACE_KEY, key); } catch(e) {} }
function saved(){ try { const v = localStorage.getItem(SPACE_KEY); return SPACES[v] ? v : null; } catch(e) { return null; } }
// «Меньше анимаций» (dg-calm) или системное prefers-reduced-motion.
function calm(){ return typeof dgMotionCalm === 'function' ? dgMotionCalm() : document.documentElement.classList.contains('dg-calm'); }

let current = saved() || 'skins';

// ---------- шапки пространств ----------
function makeHead(key, id){
const head = document.createElement('div');
head.className = 'sp-head';
head.dataset.space = key;
head.innerHTML = `<button type="button" class="sp-back" id="spBack_${id || key}" data-i18n-aria-label="sp_all_spaces" aria-label="${escapeHtml(t('sp_all_spaces'))}">‹</button>`
+ `<div class="sp-head-txt"><span class="sp-num">${SPACES[key].num}</span><b data-i18n="${SPACES[key].title}">${escapeHtml(t(SPACES[key].title))}</b></div>`;
head.querySelector('.sp-back').addEventListener('click', () => {
// В Пополнениях внутри карточки сервиса «назад» — к каталогу.
if (key === 'topup' && !document.getElementById('gtDetailView').hidden && typeof showTopupView === 'function'){ showTopupView(false); return; }
showHome(true);
});
return head;
}

function mountHeads(){
const promo = document.getElementById('promo');
if (promo && !document.getElementById('spBack_skins')) promo.parentElement.insertBefore(makeHead('skins'), promo);
const gifts = document.getElementById('screenGifts');
if (gifts && !document.getElementById('spBack_gifts')) gifts.insertBefore(makeHead('gifts'), gifts.firstChild);
const topup = document.getElementById('screenTopup');
if (topup && !document.getElementById('spBack_topup')) topup.insertBefore(makeHead('topup'), topup.firstChild);
// «Заказы» Пополнений — это экран сделок: своя шапка пространства
// вместо старой «←» (видна только в Пополнениях, см. app.css).
const deals = document.getElementById('screenDeals');
if (deals && !document.getElementById('spBack_orders')){
const h = makeHead('topup', 'orders');
h.classList.add('sp-head-orders');
deals.insertBefore(h, deals.firstChild);
}
}

// ---------- нижнее меню ----------
function navButtons(){ return [...document.querySelectorAll('#bottomNav .nav-btn')]; }

// Нижнее меню одно на весь маркет: Маркет · Сделки · «+» · Хочу · Профиль
// (Витрина 2). Подписи не меняются по разделам; разделы — вкладками сверху.
const NAV_ACTIVE = { shop: 'tabShopBtn', gifts: 'tabShopBtn', topup: 'tabShopBtn', auctions: 'tabShopBtn', timer: 'tabShopBtn',
deals: 'tabDealsBtn', lots: 'tabLotsBtn', buyRequests: 'tabWantsBtn', profile: 'tabProfileBtn', pro: 'tabProfileBtn' };
function applyNav(screen){
const label = document.getElementById('brandSpace');
// Раздел видно по вкладкам сверху — у логотипа просто «DGhost».
if (label){ label.removeAttribute('data-i18n'); label.textContent = 'DGhost'; }
const on = NAV_ACTIVE[screen] || '';
navButtons().forEach(btn => btn.classList.toggle('active', btn.id === on));
syncSegs();
if (typeof dgNavPill === 'function') requestAnimationFrame(dgNavPill);
}

// ---------- вкладки маркета: Скины CS2 · NFT-подарки · Донат ----------
// Одна и та же полоска сверху экранов #screenShop, #screenGifts, #screenTopup:
// переключает раздел, не уходя из «Маркета».
const SEGS = [['skins', 'hm_seg_skins'], ['gifts', 'hm_seg_gifts'], ['topup', 'hm_seg_topup']];
function makeSeg(){
const nav = document.createElement('nav');
nav.className = 'mk-seg';
nav.setAttribute('role', 'tablist');
nav.innerHTML = SEGS.map(([key, l]) => `<button type="button" role="tab" data-mk-space="${key}"><span data-i18n="${l}">${escapeHtml(t(l))}</span></button>`).join('');
return nav;
}
const movedSearch = [];
function placeMovedSearch(){
const desk = document.documentElement.classList.contains('dg-desk');
movedSearch.forEach(({ search, home, seg }) => {
if (desk){ if (home.nextSibling !== search) home.after(search); }
else if (seg.previousSibling !== search) seg.before(search);
});
}
new MutationObserver(placeMovedSearch).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
function mountSegs(){
['screenShop', 'screenGifts', 'screenTopup'].forEach(id => {
const scr = document.getElementById(id);
if (!scr || scr.querySelector(':scope > .mk-seg')) return;
const head = scr.querySelector(':scope > .sp-head');
// Витрина 12 (эскиз «маркет с тремя вкладками»): сверху поиск раздела,
// под ним вкладки. Поиск Подарков и Доната переезжает из глубины экрана
// в начало (ID и обработчики те же); в Подарках он виден только во
// вкладке «Купить», в Донате — только в каталоге (app.css).
const gt = document.getElementById('gtSearch');
const search = id === 'screenShop' ? document.getElementById('shopSearchAnchor')
: id === 'screenGifts' ? scr.querySelector('.gf-search-row')
: (gt ? gt.closest('.shop-search') : null);
const top = head ? head.nextSibling : scr.firstChild;
const seg = makeSeg();
if (search && id !== 'screenShop'){
// На ПК (app-desktop.js, класс dg-desk) поиск остаётся на прежнем месте:
// там своя верхняя панель. Метка — куда вернуть при расширении окна.
search.classList.add('mk-search');
const home = document.createComment('mkSearchHome');
search.before(home);
scr.insertBefore(seg, top);
movedSearch.push({ search, home, seg });
} else if (search) search.after(seg);
else scr.insertBefore(seg, top);
});
placeMovedSearch();
}
let topupKnown = false;   // каталог доната ответил (renderTopupStrip)
function syncSegs(){
// «Донат» прячем, только когда сервер сказал, что раздел выключен.
const gtOff = topupKnown && typeof gtEnabled !== 'undefined' && !gtEnabled;
document.querySelectorAll('.mk-seg [data-mk-space]').forEach(b => {
const on = b.dataset.mkSpace === current;
b.classList.toggle('on', on);
b.setAttribute('aria-selected', on ? 'true' : 'false');
if (b.dataset.mkSpace === 'topup') b.hidden = gtOff;
});
}
document.addEventListener('click', (e) => {
const b = e.target.closest('[data-mk-space]');
if (!b) return;
const key = b.dataset.mkSpace;
if (typeof haptic === 'function') haptic('select');
if (key === current){
// Та же вкладка — к началу раздела.
goToScreen(SPACES[key].root);
if (key === 'topup' && typeof showTopupView === 'function') showTopupView(false);
window.scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' });
return;
}
saveSpace();
hideHome();
enter(key);
});

// ---------- вкладка «Донат»: Stars · Premium · Steam плитками и «Продай Stars» ----------
// Над разделами каталога (#gtTypeChips). Данные — каталог из памяти (gtItems).
function renderDonatTop(){
const view = document.getElementById('gtCatalogView');
if (!view) return;
let box = document.getElementById('mkDonatTop');
if (!box){
box = document.createElement('div');
box.id = 'mkDonatTop';
box.className = 'mk-donat';
view.insertBefore(box, document.getElementById('gtTypeChips'));
box.addEventListener('click', (e) => {
const tile = e.target.closest('[data-mk-gt]');
if (tile && typeof openTopupCategory === 'function'){ openTopupCategory(tile.dataset.mkGt); return; }
if (e.target.closest('[data-mk-stars]') && window.dgSellStars){ goToScreen('profile'); setTimeout(() => window.dgSellStars.open(), 300); }
});
}
const items = typeof gtItems !== 'undefined' ? gtItems : [];
const tgSvc = items.filter(c => c.type === 'telegram');
const tiles = [
[tgSvc.find(c => /stars/.test(c.slug || '')), 'st', '⭐', 'Telegram Stars'],
[tgSvc.find(c => /premium/.test(c.slug || '')), 'pm', '✦', 'Premium'],
[items.find(c => c.type === 'steam'), 'sm', '◎', 'Steam'],
].filter(x => x[0]);
const sell = window.dgSellStars && window.dgSellStars.available();
// Витрина 15: заголовок «Донат · Игры, Steam и Telegram» над плитками (только телефон).
const head = tiles.length || sell ? `<div class="mk-dn-head"><h2>${escapeHtml(t('gt_title'))}</h2><p>${escapeHtml(t('mk_dn_sub'))}</p></div>` : '';
box.innerHTML = head + (tiles.length ? `<div class="mk-dt-row">${tiles.map(([c, cls, ico, short]) => `<button type="button" class="mk-dt mk-dt-${cls}" data-mk-gt="${escapeHtml(c.slug)}" aria-label="${escapeHtml(c.name || short)}"><span class="mk-dt-ic" aria-hidden="true">${ico}</span><b>${short}</b><small>${c.from_uzs ? escapeHtml(t('hm_from').replace('{price}', formatCoins(c.from_uzs))) : ''}</small></button>`).join('')}</div>` : '')
+ (sell ? `<button type="button" class="hm-sellbtn mk-stars" data-mk-stars><span class="hm-sell-ico" aria-hidden="true">⭐</span><span><b>${escapeHtml(t('sp_sell_t'))}</b><small>${escapeHtml(t('sp_sell_s').replace('{rate}', formatCoins(window.dgSellStars.rate())))}</small></span><i aria-hidden="true">→</i></button>` : '');
}
document.addEventListener('dg-stars-info', renderDonatTop);

// «Поддержка» в строке доверия под каталогом.
const trustSupport = document.getElementById('mkTrustSupport');
if (trustSupport) trustSupport.addEventListener('click', () => { if (typeof openSupport === 'function') openSupport(); else goToScreen('support'); });

// ---------- «+»: шторка «Что продаём?» ----------
let sellSheet = null;
function openSellSheet(){
if (!sellSheet){
sellSheet = document.createElement('div');
sellSheet.className = 'edit-overlay mk-sell';
sellSheet.id = 'mkSellOverlay';
document.body.appendChild(sellSheet);
sellSheet.addEventListener('click', (e) => {
if (e.target === sellSheet || e.target.closest('[data-mk-close]')){ closeSellSheet(); return; }
const go = e.target.closest('[data-mk-sell]');
if (!go) return;
closeSellSheet();
const kind = go.dataset.mkSell;
if (kind === 'skin'){ goToScreen('lots'); setTimeout(() => { const btn = document.getElementById('addSkinBtn'); if (btn) btn.click(); }, 150); }
else if (kind === 'gift'){ saveSpace(); enter('gifts'); if (typeof setGiftsTab === 'function') setGiftsTab('mine'); }
else if (kind === 'link'){ if (typeof openLinkSell === 'function') openLinkSell(); }
else if (kind === 'stars'){ if (window.dgSellStars){ goToScreen('profile'); setTimeout(() => window.dgSellStars.open(), 300); } }
else goToScreen('lots');
});
}
const mine = typeof currentUserId !== 'undefined' && currentUserId && typeof lastSkins !== 'undefined' ? lastSkins.filter(x => x.seller_id === currentUserId).length : 0;
const stars = window.dgSellStars && window.dgSellStars.available();
// Картинка NFT-подарка для варианта «NFT-подарок» — первый подарок витрины, если она уже загружена.
const giftItem = typeof gfItems !== 'undefined' && Array.isArray(gfItems) ? gfItems.find(x => x && x.image) : null;
const giftPic = giftItem && typeof gfBg === 'function' ? { image: giftItem.image, bg: gfBg(giftItem) } : null;
sellSheet.innerHTML = `<div class="edit-sheet mk-sell-sheet" role="dialog" aria-modal="true" aria-labelledby="mkSellT">
<div class="mk-sell-grab" aria-hidden="true"></div>
<h2 id="mkSellT">${escapeHtml(t('mk_sell_t'))}</h2>
<p class="mk-sell-s">${escapeHtml(t('mk_sell_s'))}</p>
<button type="button" class="mk-sell-opt" data-mk-sell="skin"><span class="mk-sell-pic is-skin" aria-hidden="true"><img src="icons/cat-rifles.webp" alt="" width="66" height="44"></span><span><b>${escapeHtml(t('mk_sell_skin_t'))}</b><small>${escapeHtml(t('mk_sell_skin_s'))}</small></span><i aria-hidden="true">›</i></button>
<button type="button" class="mk-sell-opt" data-mk-sell="gift">${giftPic ? `<span class="mk-sell-pic" aria-hidden="true" style="background:${giftPic.bg}"><img src="${escapeHtml(giftPic.image)}" alt="" width="52" height="52"></span>` : '<span class="mk-sell-ico" aria-hidden="true">🎁</span>'}<span><b>${escapeHtml(t('mk_sell_gift_t'))}</b><small>${escapeHtml(t('gf_sell_note'))}</small></span><i aria-hidden="true">›</i></button>
${stars ? `<button type="button" class="mk-sell-opt" data-mk-sell="stars"><span class="mk-sell-ico" aria-hidden="true">⭐</span><span><b>${escapeHtml(t('sp_sell_t'))}</b><small>${escapeHtml(t('sp_sell_s').replace('{rate}', formatCoins(window.dgSellStars.rate())))}</small></span><i aria-hidden="true">›</i></button>` : ''}
<div class="mk-sell-row"><button type="button" class="mk-sell-lots" data-mk-sell="link"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1"/><path d="M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1"/></svg>${escapeHtml(t('mk_sell_link'))}</button>
<button type="button" class="mk-sell-lots" data-mk-sell="lots"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>${escapeHtml(t('mk_sell_lots'))}${mine ? ` · ${mine}` : ''}</button></div>
</div>`;
sellSheet.classList.add('show');
}
function closeSellSheet(){ if (sellSheet) sellSheet.classList.remove('show'); }

function route(i){
if (current === 'gifts'){
goToScreen('gifts');
if (typeof setGiftsTab === 'function') setGiftsTab(['buy', 'send', 'mine'][i]);
} else if (current === 'topup'){
if (i === 0){ goToScreen('topup'); if (typeof showTopupView === 'function') showTopupView(false); }
else if (i === 1) goToScreen('deals');
else if (i === 2){ if (typeof openSupport === 'function') openSupport(); else goToScreen('support'); }
}
applyNav(currentTab);
}

// Нижнее меню: «+» открывает шторку, «Хочу» — экран «Хочу», «Маркет» —
// открытый раздел маркета (Скины, Подарки или Донат). Перехватываем
// раньше обработчиков самих кнопок (app-navigation.js).
document.getElementById('bottomNav').addEventListener('click', (e) => {
const btn = e.target.closest('.nav-btn');
if (!btn) return;
if (btn.id === 'tabLotsBtn'){ e.stopImmediatePropagation(); e.preventDefault(); openSellSheet(); return; }
if (btn.id === 'tabWantsBtn'){ e.stopImmediatePropagation(); e.preventDefault(); goToScreen('buyRequests'); return; }
if (btn.id === 'tabShopBtn' && current !== 'skins'){
e.stopImmediatePropagation(); e.preventDefault();
goToScreen(SPACES[current].root);
if (current === 'topup' && typeof showTopupView === 'function') showTopupView(false);
}
}, true);

// ---------- переключение экранов ----------
const baseSwitchTab = switchTab;
switchTab = function(name){
baseSwitchTab(name);
const sp = SCREEN_SPACE[name];
if (sp && sp !== current){ current = sp; remember(sp); }
else if (sp) remember(sp);
document.documentElement.dataset.space = current;
if (name === 'deals') dealsForSpace();
applyNav(name);
// Перешли в Скины не через HOME (ссылка, ПК-шапка) — догоняем каталог.
if (current === 'skins' && typeof dgFlushSkins === 'function') dgFlushSkins();
if (typeof dgSyncTopupButton === 'function') dgSyncTopupButton();
};

// «Сделки» в Скинах — только сделки со скинами (заголовок «Мои сделки»),
// «Заказы» в Пополнениях — только заказы пополнений (заголовок «Заказы»,
// как кнопка меню). Переключатель «Скины / Пополнения» скрыт (app.css).
const dealsTitle = document.querySelector('#screenDeals [data-i18n="deals_screen_title"]');
function dealsForSpace(){
const topup = current === 'topup';
if (typeof setDealsSeg === 'function') setDealsSeg(topup ? 'topup' : 'skins');
if (dealsTitle){
const key = topup ? 'sp_nav_orders' : 'deals_screen_title';
dealsTitle.setAttribute('data-i18n', key);
dealsTitle.textContent = t(key);
}
}

if (typeof setGiftsTab === 'function'){
const baseGiftsTab = setGiftsTab;
setGiftsTab = function(tab){ baseGiftsTab(tab); if (current === 'gifts') applyNav(currentTab); };
}

// Состояние пространства при уходе на HOME: экран и прокрутка. Поиск,
// фильтры, вкладки и категории живут в самих экранах — их не пересоздаём,
// только прячем, так что при возврате они те же.
const memo = {};
function screenOf(key, screen){
if (SCREEN_SPACE[screen]) return SCREEN_SPACE[screen] === key;
// «Сделки» / «Заказы» есть и в Скинах, и в Пополнениях — это их кнопка меню.
return screen === 'deals' && key !== 'gifts';
}
function saveSpace(){
memo[current] = { screen: currentTab, y: window.scrollY };
}

function enter(key){
window.dgWorldEnter = true;   // app-motion.js: экран не въезжает сам, карточки — каскадом
try { enterSpace(key); } finally { window.dgWorldEnter = false; }
}
function enterSpace(key){
current = key;
remember(key);
document.documentElement.dataset.space = key;
if (key === 'skins' && typeof dgFlushSkins === 'function') setTimeout(dgFlushSkins, 0);
if (typeof dgSyncTopupButton === 'function') dgSyncTopupButton();
// Возвращаем только экран этого же пространства: «Продай Stars боту» и
// «Stars за друзей» на HOME открывают профиль, и без проверки следующий
// вход в Пополнения (или Подарки) показывал бы профиль скинов.
const m = memo[key];
if (m && !screenOf(key, m.screen)) delete memo[key];
if (memo[key]){
goToScreen(m.screen);
restoreScroll(m.y);
return;
}
goToScreen(SPACES[key].root);
if (key === 'gifts' && typeof setGiftsTab === 'function') setGiftsTab('buy');
if (key === 'topup' && typeof showTopupView === 'function') showTopupView(false);
window.scrollTo(0, 0);
maybeIntro(key);
}

// ---------- знакомство: 3 слайда при первом входе в раздел ----------
// Один раз на раздел (localStorage dg_intro_<раздел>). Тексты —
// sp_intro_<раздел>_<1..3>_t / _s в словарях.
const INTRO_ICONS = { skins: ['🎯', '🛡', '💰'], gifts: ['🎁', '✨', '💸'], topup: ['⚡', '🎮', '✅'] };
function introSeen(key){ try { return localStorage.getItem('dg_intro_' + key) === '1'; } catch(e) { return true; } }
function markIntro(key){ try { localStorage.setItem('dg_intro_' + key, '1'); } catch(e) {} }

function maybeIntro(key){
if (!INTRO_ICONS[key] || introSeen(key) || document.getElementById('spIntro')) return;
setTimeout(() => {
if (current !== key || document.documentElement.classList.contains('sp-home-open') || introSeen(key)) return;
// Поверх приветствия (app-withdraw.js) не открываем — оно само решит, нужен ли этот рассказ.
const onb = document.getElementById('onboardingOverlay');
if (onb && onb.classList.contains('show')) return;
showIntro(key);
}, 450);
}

function showIntro(key){
let step = 0;
const box = document.createElement('div');
box.id = 'spIntro';
box.className = 'sp-intro';
box.setAttribute('role', 'dialog');
box.setAttribute('aria-modal', 'true');
document.body.appendChild(box);
const close = () => { markIntro(key); box.classList.add('out'); setTimeout(() => box.remove(), calm() ? 0 : 220); };
const render = () => {
const dots = [0, 1, 2].map(i => `<i class="${i === step ? 'on' : ''}"></i>`).join('');
box.innerHTML = `<div class="sp-intro-card">
<button type="button" class="sp-intro-skip" data-intro="skip">${escapeHtml(t('sp_intro_skip'))}</button>
<div class="sp-intro-ico sp-intro-shady" aria-hidden="true">${typeof shadyPic === 'function' ? shadyPic(['welcome', 'hand', 'deal'][step]) : INTRO_ICONS[key][step]}</div>
<div class="sp-intro-num">${escapeHtml(SPACES[key].num)} · ${step + 1}/3</div>
<h2 class="sp-intro-t">${escapeHtml(t(`sp_intro_${key}_${step + 1}_t`))}</h2>
<p class="sp-intro-s">${escapeHtml(t(`sp_intro_${key}_${step + 1}_s`))}</p>
<div class="sp-intro-dots">${dots}</div>
<button type="button" class="sp-intro-next" data-intro="next">${escapeHtml(t(step < 2 ? 'sp_intro_next' : 'sp_intro_done'))}</button>
</div>`;
};
box.addEventListener('click', (e) => {
const b = e.target.closest('[data-intro]');
if (!b) return;
if (b.dataset.intro === 'skip' || step >= 2){ close(); return; }
step++;
render();
});
render();
}

// Список может дорисоваться позже (каталог обновляется с сервера) —
// пробуем ещё раз, если пользователь сам не успел прокрутить.
function restoreScroll(y){
window.scrollTo(0, y);
if (!y) return;
requestAnimationFrame(() => window.scrollTo(0, y));
setTimeout(() => { if (Math.abs(window.scrollY - y) > 4 && window.scrollY < 4) window.scrollTo(0, y); }, 400);
}

// ---------- переход HOME ⇄ пространство ----------
// View Transitions: выбранная карточка раскрывается в интерфейс
// пространства (новый экран открывается «окном» от её рамки до всего
// экрана), две другие уезжают в стороны. Назад — то же в обратную
// сторону. Без View Transitions — затухание за 240 мс, при «Меньше
// анимаций» — мгновенно.
const canVT = typeof document.startViewTransition === 'function';
function setCardRect(card){
const r = card.getBoundingClientRect();
const st = document.documentElement.style;
st.setProperty('--sp-ct', Math.max(0, r.top) + 'px');
st.setProperty('--sp-cl', Math.max(0, r.left) + 'px');
st.setProperty('--sp-cr', Math.max(0, window.innerWidth - r.right) + 'px');
st.setProperty('--sp-cb', Math.max(0, window.innerHeight - r.bottom) + 'px');
}
function nameOthers(key, on){
let n = 0;
home.querySelectorAll('[data-space-go]').forEach(c => {
c.style.viewTransitionName = (on && c.dataset.spaceGo !== key) ? 'sp-other-' + (++n) : '';
});
}
function runVT(dir, update){
const html = document.documentElement;
html.classList.add('sp-vt', 'sp-vt-' + dir);
let vt;
try { vt = document.startViewTransition(update); }
catch(e){ html.classList.remove('sp-vt', 'sp-vt-' + dir); update(); return; }
vt.finished.finally(() => {
html.classList.remove('sp-vt', 'sp-vt-' + dir);
if (home) nameOthers('', false);
});
}

function openSpace(card){
const key = card.dataset.spaceGo;
// Действие плитки после входа: открыть Stars, игры, лот… (homeAct).
const go = () => { enter(key); homeAct(card.dataset.act || ''); };
if (calm()){ hideHome(); go(); return; }
if (canVT){
setCardRect(card);
nameOthers(key, true);
runVT('in', () => { nameOthers(key, false); hideHome(); go(); });
return;
}
// Без View Transitions: выбранная приближается, остальные уезжают.
home.classList.add('sp-leaving');
card.classList.add('sp-pick');
go();
setTimeout(hideHome, 420);
}

// ---------- HOME: главная (вариант А) ----------
// Шапка (онлайн, баланс, профиль) · миры «Скины CS2 · NFT-подарки · Донат» · баннер-карусель (раздача, выгода дня,
// Stars за друзей, награды недели) · «Только что купили» · 6 категорий ·
// «Продай Stars» · категории CS2 картинками · популярные лоты · подарки · пополнения · доверие ·
// поддержка. Данные: /api/home (онлайн, популярное, счётчики — кэш минута),
// /api/recent_sales, /api/gifts/shop, каталог пополнений из памяти.
// Каталог скинов и 3D на HOME не грузим.
let home = null;
let homeData = null;

function buildHome(){
home = document.createElement('div');
home.id = 'spacesHome';
home.className = 'sp-home';
home.hidden = true;
home.innerHTML = `<div class="sp-home-in hm">
<div class="hm-top"><img class="hm-logo" src="logo-120.webp" alt="" width="40" height="40">
<div class="hm-brand"><b>DGhost</b><small id="hmOnline">DIGITAL MARKETPLACE</small></div>
<button type="button" class="hm-bal" id="hmBal" hidden><img src="coin.webp" alt="" width="18" height="18"><span></span><i>+</i></button>
<button type="button" class="hm-av" id="hmAv" aria-label="${escapeHtml(t('header_menu_profile'))}"><img src="icons/profile.webp" alt=""></button></div>
<button type="button" class="hm-search" data-space-go="skins" data-act="search"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><span data-i18n="hm_search">${escapeHtml(t('hm_search'))}</span></button>
<nav class="hm-seg" id="hmSeg">${[['skins', 'hm_seg_skins'], ['gifts', 'hm_seg_gifts'], ['topup', 'hm_seg_topup']].map(([key, label]) => `<button type="button" class="hm-seg-${key}" data-space-go="${key}" data-act=""><i aria-hidden="true"></i><span data-i18n="${label}">${escapeHtml(t(label))}</span></button>`).join('')}</nav>
<div class="hm-hero"><div class="hm-track" id="hmTrack"></div><div class="hm-dots" id="hmDots"></div></div>
<div class="hm-live" id="hmLive" hidden></div>
<div class="hm-h"><b data-i18n="hm_cats">${escapeHtml(t('hm_cats'))}</b></div>
<div class="hm-cats" id="hmCats"></div>
<div id="spPromoRow" class="hm-sell"></div>
<div class="hm-h"><b data-i18n="hm_wcats">${escapeHtml(t('hm_wcats'))}</b><button type="button" data-space-go="skins" data-act="" class="hm-all">${escapeHtml(t('hm_all'))} →</button></div>
<div class="hm-wcats" id="hmWcats">${['knives', 'gloves', 'rifles', 'pistols', 'snipers', 'smgs', 'heavy', 'stickers'].map(cat => `<button type="button" class="hm-wcat" data-space-go="skins" data-act="cat:${cat}"><span class="hm-wcat-im"><img src="icons/cat-${cat}.webp" alt="" width="132" height="88" loading="lazy" decoding="async"></span><span data-i18n="cat_${cat}">${escapeHtml(t('cat_' + cat))}</span></button>`).join('')}</div>
<div class="hm-h" id="hmPopH" hidden><b><span data-i18n="hm_popular">${escapeHtml(t('hm_popular'))}</span></b><button type="button" data-space-go="skins" data-act="" class="hm-all">${escapeHtml(t('hm_all'))} →</button></div>
<div class="hm-pop" id="hmPop"></div>
<div class="hm-h" id="hmGiftsH" hidden><b><span data-i18n="hm_gifts">${escapeHtml(t('hm_gifts'))}</span></b><button type="button" data-space-go="gifts" data-act="" class="hm-all">${escapeHtml(t('hm_all'))} →</button></div>
<div class="hm-strip" id="hmGifts"></div>
<div class="hm-h" id="hmTopH" hidden><b><span data-i18n="hm_topups">${escapeHtml(t('hm_topups'))}</span></b><button type="button" data-space-go="topup" data-act="" class="hm-all">${escapeHtml(t('hm_all'))} →</button></div>
<div class="hm-strip" id="hmTopups"></div>
<div class="hm-trust" id="hmTrust" hidden></div>
<button type="button" class="hm-help" id="hmHelp"><img src="logo-120.webp" alt="" width="52" height="52"><span><b data-i18n="hm_help_t">${escapeHtml(t('hm_help_t'))}</b><small data-i18n="hm_help_s">${escapeHtml(t('hm_help_s'))}</small></span><i data-i18n="hm_help_btn">${escapeHtml(t('hm_help_btn'))}</i></button>
</div>`;
document.body.appendChild(home);
renderHome();
refreshGiftsFrom();
loadPromo();
loadHomeData();
home.addEventListener('click', (e) => {
if (promoClick(e)) return;
const slide = e.target.closest('[data-hm-slide]');
if (slide){ heroAction(Number(slide.dataset.hmSlide)); return; }
if (e.target.closest('#hmBal, #hmAv')){ hideHome(); goToScreen('profile'); return; }
if (e.target.closest('#hmHelp')){ hideHome(); if (typeof openSupport === 'function') openSupport(); else goToScreen('support'); return; }
const card = e.target.closest('[data-space-go]');
if (card) openSpace(card);
});
const track = home.querySelector('#hmTrack');
track.addEventListener('scroll', () => {
const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
home.querySelectorAll('#hmDots i').forEach((d, j) => d.classList.toggle('on', j === i));
}, { passive: true });
track.addEventListener('touchstart', () => { heroPausedUntil = Date.now() + 8000; }, { passive: true });
}

// Действие плитки после входа в мир (openSpace).
function homeAct(act){
if (!act) return;
const [kind, arg] = act.split(':');
// Поиск с главной: каталог скинов и сразу поле поиска.
if (kind === 'search'){ setTimeout(() => { const s = document.getElementById('skinSearch'); if (s) s.focus(); }, 350); return; }
// Категория CS2 с главной: каталог скинов сразу с этим фильтром.
if (kind === 'cat' && typeof currentCategory !== 'undefined' && typeof applyFiltersAndRender === 'function'){
currentCategory = arg;
if (typeof renderCategoryChips === 'function') renderCategoryChips();
applyFiltersAndRender();
return;
}
if (kind === 'gt' && typeof openTopupCategory === 'function'){ openTopupCategory(arg); return; }
if (kind === 'gttype' && typeof renderTopupCatalog === 'function'){
gtType = arg === 'all' ? '' : arg; gtGenre = '';
goToScreen('topup');
if (typeof showTopupView === 'function') showTopupView(false);
renderTopupCatalog(gtItems);
return;
}
if (kind === 'lot' && homeData && typeof openBuySheet === 'function'){
const lot = (homeData.popular || []).find(x => String(x.id) === arg);
if (lot){ goToScreen('shop'); setTimeout(() => openBuySheet(lot), 60); }
}
}

// «N онлайн» под логотипом в шапке: /api/home (заходили за 15 минут), раз в 2 минуты, пока вкладка видна.
function renderBrandOnline(n){
const el = document.getElementById('brandOnline');
if (!el) return;
el.hidden = !(n >= 1);   // ты сам тоже онлайн — показываем всегда, когда сервер ответил
if (!el.hidden) el.textContent = t('hm_online').replace('{n}', shortCount(n));
}
function loadBrandOnline(){
if (document.hidden) return;
fetch(API_BASE + '/api/home')
.then(r => r.ok ? r.json() : null)
.then(data => { if (data && data.online != null){ if (Array.isArray(data.popular)){ data._at = Date.now(); homeData = data; } renderBrandOnline(data.online); } })
.catch(() => {});
}
loadBrandOnline();
setInterval(loadBrandOnline, 120000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) loadBrandOnline(); });

function loadHomeData(){
fetch(API_BASE + '/api/home')
.then(r => r.ok ? r.json() : null)
.then(data => { if (data && Array.isArray(data.popular)){ data._at = Date.now(); homeData = data; renderHome(); } })
.catch(() => {});
fetch(API_BASE + '/api/recent_sales')
.then(r => r.ok ? r.json() : null)
.then(data => { liveItems = (data && data.items) || []; liveIndex = 0; renderLive(); })
.catch(() => {});
setTimeout(() => {
fetch(API_BASE + '/api/gifts/shop?lang=' + encodeURIComponent(currentLang || 'ru'))
.then(r => r.ok ? r.json() : null)
.then(data => {
homeGifts = ((data && data.enabled !== false && data.items) || []).filter(g => g.price_uzs > 0).sort((a, b) => a.price_uzs - b.price_uzs).slice(0, 8);
const from = homeGifts.length ? homeGifts[0].price_uzs : 0;
if (from) window.dgGiftsFrom(from);
renderHomeGifts();
})
.catch(() => {});
// Пополнения: каталог из памяти телефона; нет — подгружаем (тот же запрос, что и в Маркете).
if (typeof gtItems !== 'undefined' && !gtItems.length && typeof loadTopupCatalog === 'function') loadTopupCatalog().catch(() => {});
renderHomeTopups();
}, 700);
}

let liveItems = [], liveIndex = 0, homeGifts = [];
function liveAgo(iso){
const m = Math.max(1, Math.round((Date.now() - Date.parse(iso)) / 60000));
if (m < 60) return t('dt_ago_min').replace('{n}', m);
const h = Math.round(m / 60);
return h < 24 ? t('dt_ago_h').replace('{n}', h) : t('dt_ago_d').replace('{n}', Math.round(h / 24));
}
function renderLive(){
const box = home && home.querySelector('#hmLive');
if (!box) return;
if (!liveItems.length){ box.hidden = true; return; }
const it = liveItems[liveIndex % liveItems.length];
const img = it.photo_url && typeof steamImg === 'function' ? `<img src="${escapeHtml(steamImg(it.photo_url, 64, 48))}" alt="" onerror="this.remove()">` : '';
box.innerHTML = `<span class="hm-live-tag">LIVE</span>${img}<span class="hm-live-txt">${escapeHtml(t('hm_bought').replace('{title}', it.title).replace('{price}', formatCoins(it.price)))}</span><span class="hm-live-ago">${escapeHtml(liveAgo(it.sold_at))}</span>`;
box.hidden = false;
box.classList.remove('hm-live-in'); void box.offsetWidth; box.classList.add('hm-live-in');
}
setInterval(() => {
if (!home || home.hidden || document.hidden || liveItems.length < 2) return;
liveIndex++; renderLive();
}, 4500);

function shortCount(n){ return Number(n || 0).toLocaleString('ru-RU'); }

function renderCats(){
const box = home && home.querySelector('#hmCats');
if (!box) return;
const sk = (homeData && homeData.skins) || {};
const gf = giftsFrom();
const gtOn = typeof gtEnabled !== 'undefined' && gtEnabled;
const items = typeof gtItems !== 'undefined' ? gtItems : [];
const games = items.filter(c => typeof gtIsService === 'function' && !gtIsService(c));
const stars = items.find(c => /stars/.test(c.slug || ''));
const steam = items.find(c => c.type === 'steam');
const cards = items.filter(c => c.type === 'giftcard');
const tiles = [
['skins', '', 'hm-c1', '🎯', 'hm_cat_skins', sk.count ? t('hm_cat_lots').replace('{n}', shortCount(sk.count)) : t('hm_cat_skins_s'), sk.count > 0],
['gifts', '', 'hm-c2', '🎁', 'hm_cat_gifts', gf ? t('hm_from').replace('{price}', formatCoins(gf.price)) : t('hm_cat_gifts_s')],
['topup', stars ? 'gt:' + stars.slug : 'gttype:services', 'hm-c3', '⭐', 'hm_cat_stars', stars && stars.from_uzs ? t('hm_from').replace('{price}', formatCoins(stars.from_uzs)) : t('hm_cat_fast')],
['topup', 'gttype:games', 'hm-c4', '🕹️', 'hm_cat_games', games.length ? t('hm_cat_games_n').replace('{n}', games.length) : t('hm_cat_fast')],
['topup', steam ? 'gt:' + steam.slug : 'gttype:services', 'hm-c6', '🖥️', 'hm_cat_steam', steam && steam.from_uzs ? t('hm_from').replace('{price}', formatCoins(steam.from_uzs)) : t('hm_cat_fast')],
['topup', 'gttype:services', 'hm-c5', '💳', 'hm_cat_cards', cards.length ? t('hm_cat_cards_n').replace('{n}', cards.length) : t('hm_cat_services')],
];
// Без пополнений (раздел выключен) — только скины и подарки, во всю ширину.
const shown = gtOn ? tiles : tiles.slice(0, 2);
box.classList.toggle('hm-cats-2', !gtOn);
// Переключатель миров сверху: «Донат» — только когда раздел включён.
const segTop = home.querySelector('#hmSeg .hm-seg-topup');
if (segTop) segTop.hidden = !gtOn;
box.innerHTML = shown.map(([key, act, cls, ico, title, sub, hot]) => `<button type="button" class="hm-cat ${cls}" data-space-go="${key}" data-act="${escapeHtml(act)}">${hot ? '<span class="hm-hot">HOT</span>' : ''}<span class="hm-cat-ico" aria-hidden="true">${ico}</span><b>${escapeHtml(t(title))}</b><small>${escapeHtml(sub || '')}</small></button>`).join('');
}

function lotCard(s){
const market = Number(s.market_price_uzs || s.market_price) || 0;
const pct = market > 0 && s.price > 0 ? Math.round((1 - s.price / market) * 100) : 0;
const meta = [s.wear || '', s.float_value != null ? Number(s.float_value).toFixed(3) : ''].filter(Boolean).join(' · ');
const img = s.photo_url && typeof steamImg === 'function' ? steamImg(s.photo_url, 192, 144) : (s.photo_url || '');
return `<button type="button" class="hm-lot" data-space-go="skins" data-act="lot:${s.id}">
<span class="hm-lot-im">${img ? `<img src="${escapeHtml(img)}" alt="" loading="lazy" onerror="this.remove()">` : ''}${s.view_count ? `<span class="hm-lot-views">👁 ${shortCount(s.view_count)}</span>` : ''}</span>
<span class="hm-lot-b"><span class="hm-lot-n">${escapeHtml(s.title || '')}</span><span class="hm-lot-w">${escapeHtml(meta)}</span>
<span class="hm-lot-p">${escapeHtml(formatCoins(s.price))}${pct >= 3 ? `<em>−${pct}%</em>` : ''}</span></span></button>`;
}

function renderPopular(){
const box = home && home.querySelector('#hmPop');
if (!box) return;
const list = ((homeData && homeData.popular) || []).slice(0, 4);
home.querySelector('#hmPopH').hidden = !list.length;
box.innerHTML = list.map(lotCard).join('');
}

function renderHomeGifts(){
const box = home && home.querySelector('#hmGifts');
if (!box) return;
home.querySelector('#hmGiftsH').hidden = !homeGifts.length;
box.innerHTML = homeGifts.map(g => `<button type="button" class="hm-gift" data-space-go="gifts" data-act=""><img src="${escapeHtml(API_BASE + g.img)}" alt="" loading="lazy" onerror="this.replaceWith(document.createTextNode('${escapeHtml(g.emoji || '🎁')}'))"><b>${escapeHtml(formatCoins(g.price_uzs))}</b><small>${escapeHtml(g.name || '')}</small></button>`).join('');
}

function renderHomeTopups(){
const box = home && home.querySelector('#hmTopups');
if (!box) return;
const on = typeof gtEnabled !== 'undefined' && gtEnabled && typeof gtItems !== 'undefined';
const items = on ? gtItems : [];
const services = items.filter(c => typeof gtIsService === 'function' && gtIsService(c));
const popular = items.filter(c => typeof gtGenreOf === 'function' && !gtIsService(c) && gtGenreOf(c, 'popular'));
const list = services.concat(popular).slice(0, 8);
home.querySelector('#hmTopH').hidden = !list.length;
box.innerHTML = list.map(c => `<button type="button" class="hm-svc" data-space-go="topup" data-act="gt:${escapeHtml(c.slug)}">${typeof gtCoverHtml === 'function' ? gtCoverHtml(c, 'hm-svc-ic') : ''}<b>${escapeHtml(c.name || '')}</b><small>${c.from_uzs ? escapeHtml(t('hm_from').replace('{price}', formatCoins(c.from_uzs))) : '⏱ 1–5'}</small></button>`).join('');
renderCats();
}

function renderTrust(){
const box = home && home.querySelector('#hmTrust');
const tr = homeData && homeData.trust;
if (!box) return;
box.hidden = !(tr && tr.deals >= 10);
if (box.hidden) return;
box.innerHTML = `<div><b>${shortCount(tr.deals)}</b><small>${escapeHtml(t('hm_trust_deals'))}</small></div>`
+ (tr.no_dispute_pct != null ? `<div><b>${tr.no_dispute_pct}%</b><small>${escapeHtml(t('hm_trust_clean'))}</small></div>` : '')
+ `<div><b>${escapeHtml(t('hm_trust_garant'))}</b><small>${escapeHtml(t('hm_trust_garant_s'))}</small></div>`;
}

function renderHead(){
if (!home) return;
const online = homeData && homeData.online;
const el = home.querySelector('#hmOnline');
el.classList.toggle('on', online >= 3);
el.textContent = online >= 3 ? t('hm_online').replace('{n}', shortCount(online)) : 'DIGITAL MARKETPLACE';
const bal = document.getElementById('balanceAmount');
const pill = document.getElementById('balancePill');
const btn = home.querySelector('#hmBal');
btn.hidden = !(bal && pill && pill.style.display !== 'none' && bal.textContent.trim() && bal.textContent.trim() !== '—');
if (!btn.hidden) btn.querySelector('span').textContent = bal.textContent.trim();
const av = document.querySelector('#headerAvatarBtn img');
if (av && av.src) home.querySelector('#hmAv img').src = av.src;
}

function renderHome(){
renderHead(); renderCats(); renderPopular(); renderHomeGifts(); renderHomeTopups(); renderTrust(); renderLive(); renderPromo();
}

// HOME больше не показываем (Витрина 2): главная — сам маркет с вкладками.
// Логотип, «‹» в шапке раздела и ПК-логотип ведут в «Скины CS2».
// Старый экран оставлен как showSpacesHome — на случай возврата.
function showHome(){
hideHome();
if (current !== 'skins') saveSpace();
enter('skins');
}
function showSpacesHome(animate){
if (!home) buildHome();
if (!home.hidden) return;
saveSpace();
if (animate && !calm() && canVT){
runVT('out', () => {
openHome(false);
const card = home.querySelector('[data-space-go="' + current + '"]');
if (card){ setCardRect(card); nameOthers(current, true); }
});
return;
}
openHome(animate);
}

function openHome(animate){
home.hidden = false;
renderPromo();
renderHead();
// Вернулись на HOME спустя время — цифры и популярное обновим (кэш сервера — минута).
if (homeData && Date.now() - (homeData._at || 0) > 120000) loadHomeData();
home.classList.remove('sp-leaving');
home.querySelectorAll('.sp-pick').forEach(c => c.classList.remove('sp-pick'));
home.classList.toggle('sp-enter', !!animate && !calm());
document.documentElement.classList.add('sp-home-open');
home.scrollTop = 0;
}

function hideHome(){
if (!home) return;
home.hidden = true;
home.classList.remove('sp-leaving', 'sp-enter');
document.documentElement.classList.remove('sp-home-open');
if (typeof dgFlushSkins === 'function') dgFlushSkins();
}

// ---------- подпись Подарков на HOME: «Подарки от 3 200 сум и уникальные NFT» ----------
// Цену «от» даёт магазин обычных подарков (app-gifts.js → dgGiftsFrom).
// Кэш на сутки (localStorage dg_gs_from); нет кэша — один лёгкий запрос
// магазина после показа HOME (без картинок), до ответа — подпись без цены.
const GS_FROM_KEY = 'dg_gs_from';
function giftsFrom(){
try { const v = JSON.parse(localStorage.getItem(GS_FROM_KEY) || 'null'); return v && v.price > 0 ? v : null; } catch(e) { return null; }
}
function renderGiftsDesc(){ renderCats(); }
window.dgGiftsFrom = function(price){
try { localStorage.setItem(GS_FROM_KEY, JSON.stringify({ price: price, at: Date.now() })); } catch(e) {}
renderGiftsDesc();
};
function refreshGiftsFrom(){
const v = giftsFrom();
if (v && Date.now() - (v.at || 0) < 864e5) return;
setTimeout(() => {
fetch(API_BASE + '/api/gifts/shop?lang=' + encodeURIComponent(currentLang || 'ru'))
.then(r => r.ok ? r.json() : null)
.then(data => {
const items = (data && data.enabled !== false && data.items) || [];
const from = items.reduce((m, it) => (it.price_uzs > 0 && (!m || it.price_uzs < m) ? it.price_uzs : m), 0);
if (from) window.dgGiftsFrom(from);
})
.catch(() => {});
}, 1200);
}
// Смена языка: подпись с ценой и ряд подарков собираются кодом — обновляем сами.
if (typeof setLanguage === 'function'){
const baseSetLanguage = setLanguage;
setLanguage = function(lang){
baseSetLanguage(lang);
if (home){ heroKey = ''; renderHome(); }
if (typeof renderGiftStrip === 'function') renderGiftStrip();
// Каталог Пополнений и Подарков тоже собирается кодом (вкладки, жанры,
// подписи, «от … сум», пустой список) — перерисовываем на новом языке.
if (typeof gtItems !== 'undefined' && gtItems.length){
if (typeof renderTopupStrip === 'function') renderTopupStrip();
if (typeof renderTopupCatalog === 'function') renderTopupCatalog(gtItems);
}
if (typeof gtCurrent !== 'undefined' && gtCurrent && typeof renderTopupOffers === 'function') renderTopupOffers();
if (typeof gfLoaded !== 'undefined' && gfLoaded){
if (typeof renderGiftChips === 'function') renderGiftChips();
if (typeof renderGiftHero === 'function') renderGiftHero();
if (typeof renderGiftsGrid === 'function') renderGiftsGrid();
if (typeof renderGiftsHow === 'function') renderGiftsHow();
}
if (typeof renderGiftShop === 'function') renderGiftShop();
};
}

// ---------- HOME: розыгрыш, награды недели чата, Stars за друзей ----------
// Что привлекает людей — над разделами. Розыгрыш — из /api/giveaway (лёгкий
// JSON), есть только пока идёт; «Stars за друзей» — внутри Telegram и если
// программа включена (/api/stars_ref/info). Каталоги и 3D на HOME не грузим.
const CHAT_URL = 'https://t.me/+Xz_xwetAULY2MjFi';
let promoRaffle = null, promoStarRef = null, promoLoaded = false;
// «Награды недели» — только если включены в админке «Донат» (маркет-бот
// /api/activity/rewards/info). До ответа карточку не показываем.
let promoRewardsOn = false;
function plural(n, one, few, many){
const a = Math.abs(n) % 100, b = a % 10;
if (a > 10 && a < 20) return many;
if (b > 1 && b < 5) return few;
return b === 1 ? one : many;
}
function promoLeft(endsAt){
const ms = new Date(endsAt).getTime() - Date.now();
if (!(ms > 0)) return '';
const days = Math.floor(ms / 864e5);
if (days >= 1) return t('sp_raffle_left_days').replace('{n}', days).replace('{w}', plural(days, t('sp_day_1'), t('sp_day_2'), t('sp_day_5')));
return t('sp_raffle_left_hours').replace('{n}', Math.max(1, Math.ceil(ms / 36e5)));
}
// Баннер-карусель: раздача → выгода дня → Stars за друзей → награды недели → о маркете.
let heroSlides = [], heroKey = '', heroPausedUntil = 0;
function heroDeal(){
let best = null, bestPct = 0;
((homeData && homeData.popular) || []).forEach(s => {
const market = Number(s.market_price_uzs || s.market_price) || 0;
const pct = market > 0 && s.price > 0 ? Math.round((1 - s.price / market) * 100) : 0;
if (s.photo_url && pct >= 5 && pct > bestPct){ best = s; bestPct = pct; }
});
return best ? { lot: best, pct: bestPct } : null;
}
function renderPromo(){
if (!home) return;
const slides = [];
const deal = heroDeal();
if (deal){
slides.push({ key: 'deal' + deal.lot.id, kicker: t('hm_deal'), title: deal.lot.title, em: '−' + deal.pct + '%',
text: t('hm_deal_s').replace('{price}', formatCoins(deal.lot.price)), btn: t('hm_look'),
img: typeof steamImg === 'function' ? steamImg(deal.lot.photo_url, 256, 192) : deal.lot.photo_url, act: ['skins', 'lot:' + deal.lot.id] });
}
const r = promoRaffle;
const left = r ? promoLeft(r.ends_at) : '';
if (r && left){
const w = Number(r.winners_count) || 1;
const img = r.gif_url || (r.prize_skin && r.prize_skin.photo_url) || (r.prize_gift && r.prize_gift.image) || '';
slides.push({ key: 'raffle' + r.id, kicker: t('sp_raffle_tag') + ' · ⏳ ' + left, title: r.title || '', em: t('hm_free'),
text: t('sp_raffle_meta').replace('{w}', w).replace('{ww}', plural(w, t('sp_winner_1'), t('sp_winner_2'), t('sp_winner_5'))).replace('{p}', Number(r.participants) || 0),
btn: t('sp_raffle_btn'), img, go: () => { hideHome(); goToScreen('timer'); } });
}
if (promoStarRef && promoStarRef.enabled && promoStarRef.reward){
slides.push({ key: 'starref', kicker: t('sp_starref_t'), title: t('hm_starref_t'), em: '+' + promoStarRef.reward + ' ⭐',
text: t('sp_starref_s').replace('{n}', promoStarRef.reward), btn: t('hm_invite'), shady: true, promo: 'stars' });
}
if (promoRewardsOn){
slides.push({ key: 'rewards', kicker: t('sp_rewards_t'), title: t('hm_rewards_t'), em: '', text: t('sp_rewards_s'), btn: t('hm_to_chat'), shady: true, promo: 'chat' });
}
slides.push({ key: 'brand', kicker: '✦ DGHOST MARKET', title: t('hm_brand_t'), em: t('hm_brand_em'), text: t('hm_brand_s'), btn: t('hm_to_catalog'), shady: true, act: ['skins', ''] });
const key = slides.map(x => x.key + (x.title || '')).join('|') + currentLang;
if (key !== heroKey){
heroKey = key;
heroSlides = slides;
const track = home.querySelector('#hmTrack');
track.innerHTML = slides.map((x, i) => `<button type="button" class="hm-slide hm-s-${x.key.replace(/\d+/g, '')}" data-hm-slide="${i}"${x.act ? ` data-space-go="${x.act[0]}" data-act="${escapeHtml(x.act[1])}"` : ''}>
<span class="hm-k">${escapeHtml(x.kicker)}</span>
<b class="hm-t">${escapeHtml(x.title)}${x.em ? ` <em>${escapeHtml(x.em)}</em>` : ''}</b>
<span class="hm-s">${escapeHtml(x.text || '')}</span>
<span class="hm-btn">${escapeHtml(x.btn)} →</span>
${x.img ? `<img class="hm-pic" src="${escapeHtml(x.img)}" alt="" loading="lazy" onerror="this.remove()">` : ''}
${x.shady || !x.img ? '<img class="hm-shady" src="logo.webp" alt="">' : ''}
<i class="hm-spark" style="right:44%;top:18%"></i><i class="hm-spark" style="right:12%;top:12%"></i></button>`).join('');
home.querySelector('#hmDots').innerHTML = slides.length > 1 ? slides.map((_, i) => `<i class="${i === 0 ? 'on' : ''}"></i>`).join('') : '';
track.scrollLeft = 0;
}
// «Продай Stars боту» — отдельной полосой под категориями.
const sell = window.dgSellStars;
home.querySelector('#spPromoRow').innerHTML = sell && sell.available()
? `<button type="button" class="hm-sellbtn" data-sp-promo="sell"><span class="hm-sell-ico" aria-hidden="true">⭐</span><span><b>${escapeHtml(t('sp_sell_t'))}</b><small>${escapeHtml(t('sp_sell_s').replace('{rate}', formatCoins(sell.rate())))}</small></span><i aria-hidden="true">→</i></button>` : '';
}
function heroAction(i){
const x = heroSlides[i];
if (!x) return;
if (x.go) x.go();
else if (x.act) openSpace(home.querySelector(`[data-hm-slide="${i}"]`));
else if (x.promo){
const fake = home.querySelector('[data-hm-promo-proxy]') || Object.assign(document.createElement('span'), { hidden: true });
fake.setAttribute('data-sp-promo', x.promo);
fake.setAttribute('data-hm-promo-proxy', '');
if (!fake.parentNode) home.appendChild(fake);
promoClick({ target: fake });
}
}
// Сам листается раз в 6 с, пока HOME открыт и палец не трогал баннер.
setInterval(() => {
if (!home || home.hidden || document.hidden || heroSlides.length < 2 || Date.now() < heroPausedUntil || calm()) return;
const track = home.querySelector('#hmTrack');
const i = (Math.round(track.scrollLeft / Math.max(1, track.clientWidth)) + 1) % heroSlides.length;
track.scrollTo({ left: i * track.clientWidth, behavior: 'smooth' });
}, 6000);
function loadPromo(){
if (promoLoaded) { renderPromo(); return; }
// Данные приходят по одному — после каждого перерисовываем и баннер «Скинов».
const baseRender = renderPromo;
renderPromo = function(){ baseRender(); if (typeof window.renderPromo === 'function') window.renderPromo(); };
promoLoaded = true;
renderPromo();
fetch(API_BASE + '/api/giveaway')
.then(r => r.ok ? r.json() : null)
.then(d => { const c = d && d.current; promoRaffle = c && c.status === 'active' ? c : null; renderPromo(); })
.catch(() => {});
fetch(API_BASE + '/api/activity/rewards/info')
.then(r => r.ok ? r.json() : null)
.then(d => { promoRewardsOn = !!(d && d.enabled); renderPromo(); })
.catch(() => {});
if (typeof tg !== 'undefined' && tg && tg.initData){
fetch(API_BASE + '/api/stars_ref/info?init_data=' + encodeURIComponent(tg.initData))
.then(r => r.ok ? r.json() : null)
.then(d => { promoStarRef = d; renderPromo(); })
.catch(() => {});
}
}
document.addEventListener('dg-stars-info', () => { if (promoLoaded) renderPromo(); });
// Баннер «Скинов» (app-home.js: promoSlides) берёт отсюда слайды бывшей
// главной: «Stars за друзей» и «Награды недели» (Витрина 2).
window.dgPromoExtra = function(){
const out = [];
if (promoStarRef && promoStarRef.enabled && promoStarRef.reward){
out.push({ key: 'starref' + promoStarRef.reward, kicker: t('sp_starref_t'), title: t('hm_starref_t') + ' +' + promoStarRef.reward + ' ⭐',
text: t('sp_starref_s').replace('{n}', promoStarRef.reward), btn: t('hm_invite'), image: 'shady/full/shady-hand.webp',
action: () => { goToScreen('profile'); setTimeout(() => { const b = document.getElementById('starRefBox'); if (b && !b.hidden) b.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }); }, 350); } });
}
if (promoRewardsOn){
out.push({ key: 'rewards', kicker: t('sp_rewards_t'), title: t('hm_rewards_t'), text: t('sp_rewards_s'), btn: t('hm_to_chat'), image: 'shady/full/shady-trophy.webp',
action: () => { if (typeof tg !== 'undefined' && tg && typeof tg.openTelegramLink === 'function') tg.openTelegramLink(CHAT_URL); else window.open(CHAT_URL, '_blank', 'noopener'); } });
}
return out;
};
function promoClick(e){
if (e.target.closest('#spRaffle')){ hideHome(); goToScreen('timer'); return true; }
const mini = e.target.closest('[data-sp-promo]');
if (!mini) return false;
if (mini.dataset.spPromo === 'chat'){
if (typeof tg !== 'undefined' && tg && typeof tg.openTelegramLink === 'function') tg.openTelegramLink(CHAT_URL);
else window.open(CHAT_URL, '_blank', 'noopener');
} else if (mini.dataset.spPromo === 'sell'){
hideHome();
goToScreen('profile');
setTimeout(() => { if (window.dgSellStars) window.dgSellStars.open(); }, 300);
} else {
hideHome();
goToScreen('profile');
setTimeout(() => { const b = document.getElementById('starRefBox'); if (b && !b.hidden) b.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }); }, 350);
}
return true;
}

// Каталог пополнений пришёл (Маркет его тоже рисует) — обновим плитки и ленту на HOME.
if (typeof renderTopupStrip === 'function'){
const baseTopupStrip = renderTopupStrip;
renderTopupStrip = function(){ baseTopupStrip(); topupKnown = true; syncSegs(); const had = document.querySelectorAll('#mkDonatTop [data-mk-gt]').length; renderDonatTop(); if (home) renderHomeTopups();
// Плитки появились впервые — перерисуем каталог, чтобы «Сервисы» их не повторяли (Витрина 15).
if (!had && document.querySelector('#mkDonatTop [data-mk-gt]') && typeof renderTopupCatalog === 'function' && gtItems.length && !(document.getElementById('gtSearch').value || '').trim()) renderTopupCatalog(gtItems); };
}
// Баланс в шапке HOME — тот же, что в шапке мини-аппа (приходит позже, с профилем).
(function watchBalance(){
const bal = document.getElementById('balanceAmount');
if (bal && typeof MutationObserver === 'function') new MutationObserver(() => { if (home) renderHead(); }).observe(bal, { childList: true, characterData: true, subtree: true });
})();

window.dgShowSpaces = showHome;
window.dgShowSpacesHome = showSpacesHome;

// Для ПК-шапки (app-desktop.js): текущее пространство, его разделы,
// переход в раздел и переключение пространства без HOME.
window.dgSpace = {
current: () => current,
nav: () => SPACES[current].nav.slice(),
go(i){
if (current === 'skins'){ const b = navButtons()[i]; if (b) b.click(); }
else route(i);
},
enter(key){
if (!SPACES[key]) return;
if (key !== current) saveSpace();
hideHome();
enter(key);
},
};

// Логотип — к выбору пространства.
document.addEventListener('click', (e) => {
if (e.target.closest('.brand-tl .brand-logo')) showHome(true);
});

// ---------- свайп от левого края → назад ----------
// Не перехватываем жест в горизонтальных лентах (карусели, чипы),
// в 3D-просмотрщике и на полях ввода.
function ownsSwipe(el){
for (; el && el !== document.body; el = el.parentElement){
if (el.matches('canvas, input, textarea, select, .viewer3d, [class*="viewer3d"], model-viewer')) return true;
if (el.scrollWidth > el.clientWidth + 1){
const ox = getComputedStyle(el).overflowX;
if (ox === 'auto' || ox === 'scroll') return true;
}
}
return false;
}
(function edgeSwipe(){
let x0 = null, y0 = 0;
document.addEventListener('touchstart', (e) => {
const tch = e.touches[0];
x0 = (e.touches.length === 1 && tch.clientX <= 20 && !document.documentElement.classList.contains('sp-home-open') && !ownsSwipe(e.target)) ? tch.clientX : null;
y0 = tch.clientY;
}, { passive: true });
document.addEventListener('touchend', (e) => {
if (x0 === null) return;
const tch = e.changedTouches[0];
const dx = tch.clientX - x0, dy = Math.abs(tch.clientY - y0);
x0 = null;
if (dx < 60 || dy > 30) return;
// Только из корня пространства (видна его «‹»), когда ничего не открыто поверх.
const back = [...document.querySelectorAll('.sp-back')].find(b => b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden');
if (back && !document.querySelector('.edit-overlay.show, .buy-overlay.show')) back.click();
}, { passive: true });
})();

// ---------- старт ----------
mountHeads();
mountSegs();
loadPromo();
document.documentElement.dataset.space = current;

let target = null;
try { target = new URLSearchParams(location.search).get('open'); } catch(e) {}
if (!target && typeof tg !== 'undefined' && tg && tg.initDataUnsafe && typeof tg.initDataUnsafe.start_param === 'string') target = tg.initDataUnsafe.start_param;
const spaceLink = target && /^space_(skins|gifts|topup)$/.exec(target);

// Каждое новое открытие мини-аппа — с HOME (выбор мира), а не с последнего
// раздела. Ссылка на раздел или экран (?open=…, startapp) — сразу туда.
if (spaceLink) enter(spaceLink[1]);
else if (target) { /* openScreenFromLaunch откроет нужный экран сам */ }
else enter('skins');
mountSegs();
applyNav(typeof currentTab !== 'undefined' ? currentTab : 'shop');
})();
