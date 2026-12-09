// Меню профиля: карточки сгруппированы в строки-аккордеон (index.html, #pfMenu).
// Открыта одна строка, остальные закрываются — как способы оплаты в пополнении.
// Справа у строки короткая подсказка: Stars за друзей, защита, статус продавца,
// язык и тема. Подсказки берём из уже отрисованных карточек, сами данные
// не запрашиваем.
(function(){
const menu = document.getElementById('pfMenu');
if (!menu) return;
const items = [...menu.querySelectorAll('.pf-acc[data-pfacc]')];
// Карточки строки: у строк-страниц они на время переезжают в #pfPage, поэтому ссылку держим здесь.
const inners = new Map(items.map(it => [it, it.querySelector('.pf-acc-in')]));
const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function pfmSetOpen(target){
items.forEach(it => {
const open = it === target;
it.classList.toggle('open', open);
it.querySelector('.pf-acc-hd').setAttribute('aria-expanded', open ? 'true' : 'false');
});
if (!target) return;
// Если раскрытая строка уходит за низ экрана — плавно подкручиваем к ней.
setTimeout(() => {
const r = target.getBoundingClientRect();
const bottom = window.innerHeight - 90;
if (r.bottom > bottom && r.top > 70){
window.scrollBy({ top: Math.min(r.bottom - bottom, r.top - 70), behavior: reduce ? 'auto' : 'smooth' });
}
}, reduce ? 0 : 380);
}

menu.addEventListener('click', (e) => {
const hd = e.target.closest('.pf-acc-hd');
if (!hd || hd.id === 'openWantsBtn' || hd.id === 'pfAdminBtn') return;
const it = hd.closest('.pf-acc');
if (typeof haptic === 'function') haptic('select');
if (it.hasAttribute('data-pf-page')){ pfOpenPage(it); return; }
pfmSetOpen(it.classList.contains('open') ? null : it);
});

// ---------- строка-страница (Витрина 17): «DGhost PRO», «Продавцу» ----------
// Карточки строки (с их id и обработчиками) переезжают в #pfPage, остальной
// профиль прячется (CSS: #screenProfile.pf-page-on). «←» и «Назад» Telegram
// (app-telegram.js, pfPageBack) возвращают карточки на место.
const screen = document.getElementById('screenProfile');
const page = document.getElementById('pfPage');
const pageBody = document.getElementById('pfPageBody');
const pageTitle = document.getElementById('pfPageTitle');
let pageItem = null, pageScroll = 0;

function pfOpenPage(it){
if (!page || !it || pageItem === it) return;
if (pageItem) pfClosePage(false);
pfmSetOpen(null);
pageItem = it;
pageScroll = window.scrollY;
const t = it.querySelector('.pf-acc-t');
pageTitle.textContent = t ? t.textContent : '';
if (t && t.dataset.i18n) pageTitle.dataset.i18n = t.dataset.i18n;
pageBody.appendChild(inners.get(it));
it.querySelector('.pf-acc-hd').setAttribute('aria-expanded', 'true');
page.hidden = false;
screen.classList.add('pf-page-on');
window.scrollTo(0, 0);
}

function pfClosePage(restore){
if (!pageItem) return;
const it = pageItem;
pageItem = null;
it.querySelector('.pf-acc-bd').appendChild(inners.get(it));
it.querySelector('.pf-acc-hd').setAttribute('aria-expanded', 'false');
page.hidden = true;
screen.classList.remove('pf-page-on');
if (restore !== false) window.scrollTo(0, pageScroll);
}

if (page){
document.getElementById('pfPageBack').addEventListener('click', () => {
if (typeof haptic === 'function') haptic('select');
pfClosePage();
});
// Ушли с профиля (вкладка внизу, переход из уведомления) — страницу закрываем.
new MutationObserver(() => {
if (pageItem && screen.style.display === 'none') pfClosePage(false);
}).observe(screen, { attributes: true, attributeFilter: ['style'] });
}
// Открыть строку-страницу снаружи: «Мой тариф» из меню (app-navigation.js).
window.pfOpenPage = key => {
const it = items.find(x => x.dataset.pfacc === key);
if (!it || it.hidden) return false;
pfOpenPage(it);
return true;
};

// ---------- углы шапки профиля (Витрина 19) ----------
// «Поделиться» — та же ссылка-приглашение, что и кнопка в «Пригласить друзей»;
// пока ссылки нет — раскрываем саму строку. «Настройки» — раскрывает строку меню.
function pfmOpenRow(key){
const it = items.find(x => x.dataset.pfacc === key);
if (!it || it.hidden) return;
if (pageItem) pfClosePage(false);
pfmSetOpen(it);
it.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
}
const heroShare = document.getElementById('pfHeroShare');
if (heroShare) heroShare.addEventListener('click', () => {
if (typeof referralLinkRaw !== 'undefined' && referralLinkRaw) document.getElementById('referralShareBtn').click();
else pfmOpenRow('ref');
});
const heroSet = document.getElementById('pfHeroSettings');
if (heroSet) heroSet.addEventListener('click', () => pfmOpenRow('set'));

// ---------- подсказки справа ----------
const $ = id => document.getElementById(id);
const shown = el => !!el && !el.hidden && el.style.display !== 'none';

function pfmHints(){
const dict = I18N[currentLang] || I18N.ru;
const hints = {};
const starBox = $('starRefBox'), starVal = $('starRefValue'), wallet = $('referralWalletValue');
if (shown(starBox) && starVal && starVal.textContent !== '—') hints.ref = '⭐ ' + starVal.textContent;
// Денежный кошелёк — только если он показан (рефералка со Stars прячет его).
else if (wallet && wallet.textContent !== '—' && shown(wallet.closest('.pf-wallet'))) hints.ref = wallet.textContent;
const totp = $('totpSummaryStatus');
hints.sec = totp && totp.classList.contains('ok')
? '<span class="pf-acc-ok">🔒 ' + (dict.pfm_sec_on || '') + '</span>'
: '<span class="pf-acc-dot"></span>' + (dict.pfm_sec_off || '');
if (shown($('sellerStatusVerified')) || shown($('profileVerified'))) hints.seller = '<span class="pf-acc-ok">' + (dict.pfm_seller_verified || '✓') + '</span>';
else if (shown($('sellerStatusPending'))) hints.seller = '⏳';
// PRO: подписка — её бейдж (тариф / «активна»), иначе цена «от …».
const proBadge = $('proBadge');
if (proBadge && proBadge.textContent.trim()) hints.pro = '<span class="pf-acc-pro-on">' + proBadge.textContent.trim().replace(/[<>&]/g, '') + '</span>';
else if (typeof proMinPrice === 'function' && typeof formatCoins === 'function' && typeof proStatus !== 'undefined' && proStatus){
const price = proMinPrice();
if (price) hints.pro = (dict.pfm_pro_from || '{price}').replace('{price}', formatCoins(price));
}
const theme = document.querySelector('#themeSwitch .theme-btn.active');
hints.set = String(currentLang || 'ru').toUpperCase() + (theme ? ' · ' + theme.textContent.trim() : '');
items.forEach(it => {
const key = it.dataset.pfacc;
const el = $('pfmHint_' + key);
const html = hints[key] || '';
if (el && el.innerHTML !== html) el.innerHTML = html;
});
// Строка без видимых карточек (у проверенного покупателя нечего показать продавцу) — прячем.
items.forEach(it => {
const cards = [...inners.get(it).children];
const empty = cards.length > 0 && !cards.some(c => !c.hidden && c.style.display !== 'none');
if (it.hidden !== empty){
it.hidden = empty;
if (empty && it.classList.contains('open')) pfmSetOpen(null);
if (empty && pageItem === it) pfClosePage();
}
});
}

let pfmQueued = false;
function pfmQueue(){
if (pfmQueued) return;
pfmQueued = true;
requestAnimationFrame(() => { pfmQueued = false; pfmHints(); });
}
// Карточки обновляют сами себя (рефералы, 2FA, KYC, PRO); следим и пересчитываем.
const pfmObs = { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['style', 'hidden', 'class'] };
new MutationObserver(pfmQueue).observe(menu, pfmObs);
if (pageBody) new MutationObserver(pfmQueue).observe(pageBody, pfmObs);
const verified = $('profileVerified');
if (verified) new MutationObserver(pfmQueue).observe(verified, { attributes: true, attributeFilter: ['style'] });
pfmQueue();
})();
