// ============================================================
// ПАНЕЛЬ АДМИНИСТРАТОРА
// ============================================================

function adminApiFetch(path, opts){
opts = opts || {};
if (!tg || !tg.initData){
return Promise.reject(new Error(errorMessage('unauthorized')));
}
const isGet = !opts.method || opts.method === 'GET';
const url = isGet
? API_BASE + path + (path.includes('?') ? '&' : '?') + 'init_data=' + encodeURIComponent(tg.initData)
: API_BASE + path;
const fetchOpts = {
method: opts.method || 'GET',
};
if (!isGet){
fetchOpts.headers = { 'Content-Type': 'application/json' };
fetchOpts.body = JSON.stringify(Object.assign({ init_data: tg.initData }, opts.body || {}));
}
return fetch(url, fetchOpts).then(async r => {
if (!r.ok){
const data = await r.json().catch(() => ({}));
// Код ошибки и тело ответа — для обработчиков, которым важна причина
// (dispute_ack_required, early_ack_required, already_closed).
const err = new Error(errorMessage(data.error) || 'Ошибка');
err.code = data.error || null;
err.status = r.status;
err.data = data;
throw err;
}
return r.json();
});
}

const ADMIN_ONLY_SECTIONS = new Set([
'adminKycSection','adminTopupsSection','adminP2pSection','adminDepositsSection','adminWithdrawalsSection','adminTopupDetailsSection',
'adminCommissionSection','adminFinanceSummarySection','adminPromoSection','adminReferralSection',
'adminPeopleSection','adminDealsSection','adminBalanceSection',
'adminHoldsSection','adminReportSection','adminDisputesSection',
'adminClientsSection','adminFraudSection',
'adminStatusSection','adminGiveawaySection','adminReelsSection','adminNowRfSection','adminRfHistorySection'
]);

function hasChipPermission(chip){
if (isOwner) return true;
// «Поддержка» — и операторам поддержки (роль support_admins, не полные админы); сервер решает сам.
if (chip === 'support' && isSupportStaff) return true;
if (!isAdmin) return false;
// Владелец видит все чипы всегда. Организатор аукционов
// (isAuctioneer, не полный админ) — только "Аукцион", без
// системы прав (это отдельная, более старая роль).
if (!adminPermissions.length && isAuctioneer && !isAdmin) return chip === 'auction';
return adminPermissions.includes(chip);
}

// Раздел админки (кнопка сверху) и права — разные вещи: блок лежит в
// разделе data-view, а доступ к нему даёт право data-group (как на
// сервере). Например, «Витрина» собирает аукционы, раздачу и сеты —
// у каждого своё право; кнопка видна, если доступен хоть один блок.
// ---------- Миры админки: CS2 · Подарки · Пополнения · «Все» ----------
// Блок — в своём мире; common — общее (кошелёк, клиенты, команда, поддержка,
// платёжки) — только во «Все»; any — во всех мирах (Обзор, «Ждут тебя»).
const SECTION_WORLD = {
adminTodaySection: 'any', adminOverviewSection: 'any', adminPnlSection: 'any', adminClassifiedsSection: 'any', adminQueueFilterSection: 'cs2',
adminP2pSection: 'cs2', adminDisputesSection: 'cs2', adminKycSection: 'cs2', adminDepositsSection: 'cs2',
adminDealsSection: 'cs2', adminHoldsSection: 'cs2', adminAuctionSection: 'cs2', adminActiveAuctionsSection: 'cs2',
adminAuctionHistorySection: 'cs2', adminSetsSection: 'cs2', adminSellersSection: 'cs2', adminClientsHead: 'cs2', adminCommissionSection: 'cs2',
adminPromoSection: 'cs2', admin3dSection: 'cs2', adminReelsSection: 'cs2',
adminGiveawaySection: 'cs2 topup gifts', adminNowRfSection: 'cs2 topup gifts', adminRfHistorySection: 'cs2 topup gifts', adminSetsListSection: 'cs2',
adminGameTopupSection: 'topup', adminGtPromoSection: 'topup',
adminGiftsWorldSection: 'gifts',
};
const WORLD_KINDS = { cs2: ['skins'], gifts: ['gifts', 'giftshop'], topup: ['topup'] };
// Что ждёт решения — в каком мире.
const TASK_WORLD = { p2p: 'cs2', disputes: 'cs2', kyc: 'cs2', card: 'topup', stuck: 'topup', gift_transfer: 'gifts' };
let currentAdminWorld = 'all';
try { const w = localStorage.getItem('adm_world'); if (['all', 'cs2', 'gifts', 'topup'].includes(w)) currentAdminWorld = w; } catch (_) {}
// Миры этого админа (/api/me: admin_worlds; null — все). common — кошелёк и общее.
function worldRestricted(){ return !isOwner && Array.isArray(adminWorlds); }
function worldPermitted(w){ return !worldRestricted() || adminWorlds.includes(w); }
function worldAllows(el){
const w = SECTION_WORLD[el.id] || 'common';
// Блок только из чужих миров — не показываем совсем (и сервер его не отдаст).
if (w !== 'any' && worldRestricted() && !w.split(' ').some(worldPermitted)) return false;
if (w === 'any') return true;
if (currentAdminWorld === 'all') return w !== 'gifts';
return w.split(' ').includes(currentAdminWorld);
}

function sectionAllowed(el){
// Подписи «Идёт сейчас», «Создать», «Архив» (Витрина 26) — видны, если виден хоть один их блок.
if (el.dataset.any) return el.dataset.any.split(' ').some(id => { const x = document.getElementById(id); return !!x && x !== el && sectionAllowed(x); });
if (!worldAllows(el)) return false;
// «Донат» (пополнения Arcadezy) — только владелец, как и на сервере.
if (el.dataset.view === 'donat' && !isOwner) return false;
// «Обзор» с оборотом и прибылью — тоже только владелец.
if ((el.id === 'adminOverviewSection' || el.id === 'adminPnlSection' || el.id === 'adminClassifiedsSection') && !isOwner) return false;
return (!ADMIN_ONLY_SECTIONS.has(el.id) || isAdmin) && hasChipPermission(el.dataset.group);
}

function chipAllowed(view){
return [...document.querySelectorAll('.admin-group')].some(el => (el.dataset.view || el.dataset.group) === view && sectionAllowed(el));
}

function applyChipVisibility(){
// Кнопки разделов сверху — только раздела текущей вкладки снизу (showTabChips).
applyTabVisibility();
showTabChips(currentAdminTab);
}

let currentAdminChip = 'overview';
let currentAdminTab = 'today';

function applyAdminChipFilter(group){
if (group !== 'clients' || currentAdminChip !== 'clients') closeAdminClient();
if (group !== currentAdminChip) closeCatalogPage();
currentAdminChip = group;
document.querySelectorAll('.admin-group').forEach(el => {
const matchesView = (el.dataset.view || el.dataset.group) === group;
el.style.display = (matchesView && sectionAllowed(el)) ? '' : 'none';
});
// Плитки «Создать» — только тех блоков, что доступны.
document.querySelectorAll('[data-open-page]').forEach(t => {
const sec = document.getElementById(t.dataset.openPage);
if (t.classList.contains('adm-tile')) t.hidden = !(sec && sectionAllowed(sec));
});
applyQueueFilter();
}

function applyAdminWorld(){
// Чужие миры прячем; «Все» — только если есть общее (кошелёк, клиенты…) или ограничений нет.
const visible = w => w === 'all' ? worldPermitted('common') : worldPermitted(w);
if (!visible(currentAdminWorld)) currentAdminWorld = ['cs2', 'gifts', 'topup', 'all'].find(visible) || 'all';
document.querySelectorAll('#adminWorlds [data-world]').forEach(b => {
b.hidden = !visible(b.dataset.world);
b.classList.toggle('on', b.dataset.world === currentAdminWorld);
});
const shown = [...document.querySelectorAll('#adminWorlds [data-world]')].filter(b => !b.hidden).length;
document.getElementById('adminWorlds').hidden = shown < 2;
const screen = document.getElementById('screenAdmin');
if (screen) screen.dataset.world = currentAdminWorld;
syncAdminWorldBtn();
}

// Витрина 20: переключатель миров — кнопка в шапке со списком; список — прежний #adminWorlds.
function syncAdminWorldBtn(){
const pick = document.getElementById('adminWorldPick');
const list = document.getElementById('adminWorlds');
if (!pick || !list) return;
pick.hidden = list.hidden;
const cur = list.querySelector('[data-world="' + currentAdminWorld + '"]');
if (!cur) return;
const ico = cur.querySelector('i'), name = cur.querySelector('span');
document.getElementById('adminWorldIco').textContent = ico ? ico.textContent : '';
const label = document.getElementById('adminWorldName');
label.textContent = name ? name.textContent : '';
if (name && name.dataset.i18n) label.dataset.i18n = name.dataset.i18n; else delete label.dataset.i18n;
pick.dataset.world = currentAdminWorld;
}

function setAdminWorldMenu(open){
const pick = document.getElementById('adminWorldPick');
if (!pick) return;
pick.classList.toggle('open', open);
document.getElementById('adminWorldBtn').setAttribute('aria-expanded', open ? 'true' : 'false');
}

document.getElementById('adminWorldBtn').addEventListener('click', (e) => {
e.stopPropagation();
setAdminWorldMenu(!document.getElementById('adminWorldPick').classList.contains('open'));
});
document.addEventListener('click', (e) => {
if (!e.target.closest('#adminWorldPick')) setAdminWorldMenu(false);
});
document.addEventListener('keydown', (e) => {
if (e.key === 'Escape') setAdminWorldMenu(false);
});

// Поиск человека — по значку в шапке: открывает строку поиска под шапкой.
document.getElementById('adminSearchBtn').addEventListener('click', () => {
const screen = document.getElementById('screenAdmin');
const open = !screen.classList.contains('adm-search-open');
screen.classList.toggle('adm-search-open', open);
document.getElementById('adminSearchBtn').setAttribute('aria-expanded', open ? 'true' : 'false');
if (open) document.getElementById('adminSearchInput').focus();
});

document.getElementById('adminWorlds').addEventListener('click', (e) => {
const b = e.target.closest('[data-world]');
if (b) setAdminWorldMenu(false);
if (!b || b.dataset.world === currentAdminWorld) return;
currentAdminWorld = b.dataset.world;
try { localStorage.setItem('adm_world', currentAdminWorld); } catch (_) {}
applyAdminWorld();
applyTabVisibility();
// Вкладка без блоков этого мира — на «Сегодня».
selectAdminTab(tabAllowed(currentAdminTab) ? currentAdminTab : 'today');
if (adminOvRaw) renderAdminOverview(adminOvRaw);
if (adminPnlRaw) renderAdminPnl(adminPnlRaw);
if (adminRfHistoryRaw) renderAdminRaffleHistory(adminRfHistoryRaw);
setRfPrizeType(rfPrizeType);
loadAdminCounts();
});
applyAdminWorld();

// ---------------- «Ждут решения»: заявки, оплаты, выводы, споры и KYC одной лентой ----------------
// Сверху фильтры с числом заявок (из pending_counts). «Все» — только блоки, где что-то ждёт;
// решения — кнопками прямо на карточках (те же обработчики, что и раньше).
// [ключ в pending_counts, блок, иконка, ключ текста]
const QUEUE_KINDS = [
['withdrawals', 'adminWithdrawalsSection', '💸', 'admin_q_withdrawals'],
['p2p', 'adminP2pSection', '🧾', 'admin_q_p2p'],
['topups', 'adminTopupsSection', '💳', 'admin_q_topups'],
['disputes', 'adminDisputesSection', '⚖️', 'admin_q_disputes'],
['kyc', 'adminKycSection', '🪪', 'admin_q_kyc'],
];
let queueFilter = 'all';
let queueCounts = null;   // { withdrawals: 3, … } — пока не пришли, показываем все блоки

function queueTabsAvailable(){
const sec = document.getElementById('adminQueueFilterSection');
return !!sec && sectionAllowed(sec) && chipAllowed('queue');
}

// Ряд вкладок очереди: «Все», виды заявок с числом, затем «Сделки» и «Поддержка»
// (прежние кнопки разделов вкладки — в этом же ряду, отдельный ряд сверху не нужен).
function renderQueueTabs(kinds){
const dict = I18N[currentLang] || I18N.ru;
const onQueue = currentAdminChip === 'queue';
const count = key => queueCounts ? (queueCounts[key] || 0) : null;
const total = queueCounts ? kinds.reduce((sum, [k]) => sum + count(k), 0) : null;
const num = n => n == null || n === 0 ? '' : ` <b>${n > 99 ? '99+' : n}</b>`;
const tab = (attrs, on, label) => `<button type="button" class="category-chip${on ? ' active' : ''}" ${attrs} aria-pressed="${on ? 'true' : 'false'}">${label}</button>`;
const sup = typeof window.dgSupportStaffCount === 'number' ? window.dgSupportStaffCount : 0;
document.getElementById('adminQueueFilters').innerHTML =
tab('data-queue-filter="all"', onQueue && queueFilter === 'all', escapeHtml(dict.admin_q_all) + num(total))
+ kinds.map(([k, , , label]) => tab(`data-queue-filter="${k}"`, onQueue && queueFilter === k, escapeHtml(dict[label] || k) + num(count(k)))).join('')
+ (chipAllowed('deals') ? tab('data-queue-group="deals"', currentAdminChip === 'deals', escapeHtml(dict.admin_chip_deals)) : '')
+ (chipAllowed('support') ? tab('data-queue-group="support"', currentAdminChip === 'support', escapeHtml(dict.admin_chip_support) + `<span class="admin-chip-badge" data-support-badge${sup ? '' : ' hidden'}>${sup > 99 ? '99+' : sup}</span>`) : '');
// Выбранная вкладка за краем ряда — прокручиваем ряд к ней.
const box = document.getElementById('adminQueueFilters');
const on = box.querySelector('.active');
if (on){
const br = box.getBoundingClientRect(), r = on.getBoundingClientRect();
if (r.right > br.right || r.left < br.left) box.scrollLeft += r.left - br.left - 16;
}
}

function applyQueueFilter(){
if (currentAdminTab !== 'queue') return;
const kinds = QUEUE_KINDS.filter(([, id]) => { const el = document.getElementById(id); return el && sectionAllowed(el); });
if (queueFilter !== 'all' && !kinds.some(k => k[0] === queueFilter)) queueFilter = 'all';
const sec = document.getElementById('adminQueueFilterSection');
if (queueTabsAvailable()){
sec.style.display = '';
renderQueueTabs(kinds);
}
if (currentAdminChip !== 'queue'){
document.getElementById('adminQueueEmpty').hidden = true;
return;
}
const count = key => queueCounts ? (queueCounts[key] || 0) : null;
const total = queueCounts ? kinds.reduce((sum, [k]) => sum + count(k), 0) : null;
kinds.forEach(([k, id]) => {
const show = queueFilter === 'all' ? count(k) !== 0 : queueFilter === k;
document.getElementById(id).style.display = show ? '' : 'none';
});
document.getElementById('adminQueueEmpty').hidden = !(queueFilter === 'all' && total === 0);
}

document.getElementById('adminQueueFilters').addEventListener('click', (e) => {
const group = e.target.closest('[data-queue-group]');
if (group){
if (currentAdminChip !== group.dataset.queueGroup) selectAdminChip(group.dataset.queueGroup);
return;
}
const chip = e.target.closest('[data-queue-filter]');
if (!chip) return;
queueFilter = chip.dataset.queueFilter;
if (currentAdminChip !== 'queue') selectAdminChip('queue');
else applyQueueFilter();
});

function selectAdminChip(group){
document.querySelectorAll('#adminChips .category-chip').forEach(c => c.classList.toggle('active', c.dataset.adminGroup === group));
applyAdminChipFilter(group);
loadAdminCounts();
if (group === 'support') loadAdminSupport();
if (group === 'overview' && isAdmin){
startAdminStatsLive();
} else {
stopAdminStatsLive();
}
document.dispatchEvent(new CustomEvent('adminchip', { detail: group }));
}

document.getElementById('adminChips').addEventListener('click', (e) => {
const chip = e.target.closest('[data-admin-group]');
if (!chip) return;
selectAdminChip(chip.dataset.adminGroup);
});

// ---------------- Новая админка: разделы снизу, «Ждут тебя», поиск ----------------
// Вкладка снизу (data-admin-tab) собирает несколько прежних разделов (кнопок сверху):
// Сегодня — обзор; Очередь — заявки, сделки, поддержка; Деньги — финансы;
// Каталог — витрина и донат; Люди — клиенты и команда; Ещё — настройки и рилс.


function chipsOfTab(tab){
return [...document.querySelectorAll('#adminChips [data-admin-tab="' + tab + '"]')];
}

function tabOfGroup(group){
const chip = document.querySelector('#adminChips [data-admin-group="' + group + '"]');
return chip ? chip.dataset.adminTab : null;
}

function tabAllowed(tab){
return chipsOfTab(tab).some(c => chipAllowed(c.dataset.adminGroup));
}

function applyTabVisibility(){
document.querySelectorAll('#adminNav [data-admin-tab]').forEach(b => { b.hidden = !tabAllowed(b.dataset.adminTab); });
}

function showTabChips(tab){
let visible = 0;
document.querySelectorAll('#adminChips [data-admin-group]').forEach(chip => {
const on = chip.dataset.adminTab === tab && chipAllowed(chip.dataset.adminGroup);
chip.style.display = on ? '' : 'none';
if (on) visible++;
});
// Один раздел во вкладке — кнопки сверху не нужны; в «Очереди» они — в ряду вкладок очереди.
document.getElementById('adminChips').hidden = visible < 2 || (tab === 'queue' && queueTabsAvailable());
}

function selectAdminTab(tab, group){
if (!tabAllowed(tab)) return;
currentAdminTab = tab;
if (document.getElementById('screenAdmin')) document.getElementById('screenAdmin').dataset.tab = tab;
document.querySelectorAll('#adminNav [data-admin-tab]').forEach(b => b.classList.toggle('active', b.dataset.adminTab === tab));
showTabChips(tab);
const first = chipsOfTab(tab).find(c => chipAllowed(c.dataset.adminGroup));
const target = group && tabOfGroup(group) === tab && chipAllowed(group) ? group : (first && first.dataset.adminGroup);
if (target) selectAdminChip(target);
}

document.getElementById('adminNav').addEventListener('click', (e) => {
const btn = e.target.closest('[data-admin-tab]');
if (!btn) return;
selectAdminTab(btn.dataset.adminTab);
window.scrollTo({ top: 0 });
});

// «Ждут тебя»: что требует действия — из /api/admin/pending_counts.
// [вкладка, раздел, блок для прокрутки, иконка, ключ текста]
const ADMIN_TASKS = {
withdrawals: ['queue', 'queue', 'adminWithdrawalsSection', '💸', 'admin_task_withdrawals'],
p2p: ['queue', 'queue', 'adminP2pSection', '🧾', 'admin_task_p2p'],
topups: ['queue', 'queue', 'adminTopupsSection', '💳', 'admin_task_topups'],
disputes: ['queue', 'queue', 'adminDisputesSection', '⚖️', 'admin_task_disputes'],
kyc: ['queue', 'queue', 'adminKycSection', '🪪', 'admin_task_kyc'],
card: ['catalog', 'donat', 'adminGameTopupSection', '🧾', 'admin_task_donat_card'],
gift_transfer: ['today', 'overview', 'adminGiftsWorldSection', '💎', 'admin_task_gift_transfer'],
stuck: ['catalog', 'donat', 'adminGameTopupSection', '⚡', 'admin_task_donat_stuck'],
fraud: ['people', 'clients', 'adminFraudSection', '🚩', 'admin_task_fraud'],
};

// Витрина 21: у дел с заявками — сумма и сколько ждёт самая старая (из уже загруженных
// списков очереди: выводы, пополнения, оплаты, споры, продавцы). Новых запросов нет.
const adminTaskMeta = {};
let adminTodayRaw = null;

function setAdminTaskMeta(key, items, timeField, withSum){
let oldest = null;
items.forEach(i => {
const t = i[timeField];
if (t && !isNaN(new Date(t)) && (!oldest || new Date(t) < new Date(oldest))) oldest = t;
});
adminTaskMeta[key] = {
n: items.length,
sum: withSum ? items.reduce((a, i) => a + (Number(i.amount) || 0), 0) : null,
oldest,
};
if (adminTodayRaw) renderAdminToday(adminTodayRaw);
}

function adminDurLabel(iso){
const dict = I18N[currentLang] || I18N.ru;
const min = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
if (min < 60) return dict.admin_dur_min.replace('{n}', min);
const h = Math.floor(min / 60);
return h < 48 ? dict.admin_dur_hours.replace('{n}', h) : dict.admin_dur_days.replace('{n}', Math.floor(h / 24));
}

function adminTaskMetaHtml(k, count){
const m = adminTaskMeta[k];
if (!m || !m.n) return '';
const dict = I18N[currentLang] || I18N.ru;
const parts = [];
if (m.sum) parts.push(`<span>${escapeHtml(formatCoins(m.sum))}</span>`);
if (m.oldest){
const old = adminReqWaitOld(m.oldest);
const txt = (count > 1 ? dict.admin_task_oldest : dict.admin_task_waiting).replace('{t}', adminDurLabel(m.oldest));
parts.push(`<span class="${old ? 'old' : ''}">${escapeHtml(txt)}</span>`);
}
return parts.length ? `<span class="admin-task-meta">${parts.join('')}</span>` : '';
}

function renderAdminToday(data){
const box = document.getElementById('adminTodayList');
if (!box) return;
adminTodayRaw = data;
const dict = I18N[currentLang] || I18N.ru;
const flat = {};
Object.values(data || {}).forEach(group => Object.entries(group || {}).forEach(([k, v]) => { flat[k] = Number(v) || 0; }));
const rows = Object.entries(ADMIN_TASKS).filter(([k]) => flat[k] > 0 && (currentAdminWorld === 'all' || (TASK_WORLD[k] || 'common') === currentAdminWorld));
const gw = document.getElementById('adminGiftsWait');
if (gw){ gw.hidden = !flat.gift_transfer; gw.textContent = (dict.admin_task_gift_transfer || '') + ': ' + (flat.gift_transfer || 0); }
const totalEl = document.getElementById('adminTodayTotal');
const total = rows.reduce((a, [k]) => a + flat[k], 0);
if (totalEl){ totalEl.hidden = !total; totalEl.textContent = total > 99 ? '99+' : String(total); }
if (!rows.length){
box.innerHTML = `<div class="admin-today-empty">✅ ${escapeHtml(dict.admin_today_empty)}</div>`;
return;
}
box.innerHTML = rows.map(([k, [tab, group, section, icon, label]]) => `<button type="button" class="admin-task" data-task-tab="${tab}" data-task-group="${group}" data-task-section="${section}" data-task-world="${TASK_WORLD[k] || ''}">
<span class="admin-task-ico">${icon}</span><span class="admin-task-txt"><span class="admin-task-name">${escapeHtml(dict[label] || k)}</span>${adminTaskMetaHtml(k, flat[k])}</span><span class="admin-task-count">${flat[k] > 99 ? '99+' : flat[k]}</span><span class="admin-task-chev" aria-hidden="true"></span></button>`).join('');
}

document.getElementById('adminTodayList').addEventListener('click', (e) => {
const task = e.target.closest('[data-task-tab]');
if (!task) return;
// Блок этого дела в другом мире (NFT — только в «Подарках») — сначала переключаем мир.
const sec0 = document.getElementById(task.dataset.taskSection);
if (sec0 && task.dataset.taskWorld && !worldAllows(sec0)){
const wb = document.querySelector('#adminWorlds [data-world="' + task.dataset.taskWorld + '"]');
if (wb) wb.click();
}
const kind = QUEUE_KINDS.find(k => k[1] === task.dataset.taskSection);
if (kind) queueFilter = kind[0];
selectAdminTab(task.dataset.taskTab, task.dataset.taskGroup);
setTimeout(() => {
const sec = document.getElementById(task.dataset.taskSection);
const secHead = sec && sec.classList.contains('collapsed') && sec.querySelector(':scope > .adm-sec-head');
if (secHead) secHead.click();
if (sec && sec.style.display !== 'none') sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
}, 60);
});

// Поиск человека: ID — история клиента, иначе — поиск по продавцам и балансам.
document.getElementById('adminSearchForm').addEventListener('submit', (e) => {
e.preventDefault();
const q = document.getElementById('adminSearchInput').value.trim().replace(/^@/, '');
if (!q || !tabAllowed('people')) return;
selectAdminTab('people', 'clients');
if (/^\d{3,}$/.test(q)){
openAdminClient(q);
} else {
const input = document.getElementById('adminSellersSearch');
input.value = q;
input.dispatchEvent(new Event('input'));
setTimeout(() => document.getElementById('adminSellersSection').scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
}
document.getElementById('adminSearchInput').blur();
});

// ---------------- Сеты оружия (админка) ----------------

let adminSetSelectedSkinIds = new Set();
let adminSetSkinsPool = [];
let adminSetDiscountType = 'percent';

function loadAdminSetSkinPicker(){
const picker = document.getElementById('setSkinPicker');
adminApiFetch('/api/admin/skins_for_sets')
.then(data => {
adminSetSkinsPool = data.items || [];
if (!adminSetSkinsPool.length){
picker.innerHTML = `<div class="skins-empty skins-empty-sm">${(I18N[currentLang] || I18N.ru).admin_no_lots}</div>`;
return;
}
picker.innerHTML = adminSetSkinsPool.map(s => {
const photo = s.photo_url ? `<img src="${escapeHtml(s.photo_url)}" alt="" onerror="this.style.display='none'">` : '';
const title = (s.stattrak ? 'StatTrak™ ' : '') + escapeHtml(s.title);
return `<div class="admin-skin-picker-item" data-skin-id="${s.id}">
${photo}
<div class="admin-skin-picker-name">${title}</div>
<div class="admin-skin-picker-price">${formatCoins(s.price)}</div>
</div>`;
}).join('');
})
.catch(() => {
picker.innerHTML = `<div class="skins-empty skins-empty-sm">${(I18N[currentLang] || I18N.ru).load_failed}</div>`;
});
}

document.getElementById('setSkinPicker').addEventListener('click', (e) => {
const item = e.target.closest('.admin-skin-picker-item');
if (!item) return;
const skinId = Number(item.dataset.skinId);
if (adminSetSelectedSkinIds.has(skinId)){
adminSetSelectedSkinIds.delete(skinId);
item.classList.remove('selected');
} else {
adminSetSelectedSkinIds.add(skinId);
item.classList.add('selected');
}
});

document.querySelectorAll('.set-discount-type-btn').forEach(btn => {
btn.addEventListener('click', () => {
adminSetDiscountType = btn.dataset.discountType;
document.querySelectorAll('.set-discount-type-btn').forEach(b => b.classList.toggle('active', b === btn));
document.getElementById('setDiscountValue').placeholder =
adminSetDiscountType === 'percent' ? '10 (значит -10%)' : 'Итоговая цена сета, сум';
});
});

document.getElementById('setCreateBtn').addEventListener('click', () => {
const status = document.getElementById('setCreateStatus');
const title = document.getElementById('setTitle').value.trim();
const description = document.getElementById('setDescription').value.trim();
const discountValue = Number(document.getElementById('setDiscountValue').value);
const skinIds = Array.from(adminSetSelectedSkinIds);

if (!title){ status.textContent = (I18N[currentLang] || I18N.ru).admin_need_title; return; }
if (skinIds.length < 2){ status.textContent = (I18N[currentLang] || I18N.ru).admin_need_min_2_lots; return; }
if (!discountValue || discountValue < 0){ status.textContent = (I18N[currentLang] || I18N.ru).admin_need_discount; return; }

status.textContent = '...';

adminApiFetch('/api/admin/sets', {
method: 'POST',
body: {
title, description,
discount_type: adminSetDiscountType,
discount_value: discountValue,
skin_ids: skinIds,
}
})
.then(data => {
if (!data.ok) throw data;
status.textContent = '✅ Сет создан';
document.getElementById('setTitle').value = '';
document.getElementById('setDescription').value = '';
document.getElementById('setDiscountValue').value = '';
adminSetSelectedSkinIds.clear();
loadAdminSetSkinPicker();
loadAdminSetsList();
})
.catch(err => { status.textContent = friendlyErrorMessage(err); });
});

function loadAdminSetsList(){
const list = document.getElementById('adminSetsList');
adminApiFetch('/api/admin/sets')
.then(data => {
const items = data.items || [];
if (!items.length){
list.innerHTML = `<div class="skins-empty skins-empty-sm">${(I18N[currentLang] || I18N.ru).admin_no_sets}</div>`;
return;
}
list.innerHTML = items.map(it => `
<div class="deal-card" style="flex-direction:column; align-items:stretch;">
<div class="deal-info">
<div class="deal-title">${escapeHtml(it.title)} ${it.is_active ? '' : `(${(I18N[currentLang] || I18N.ru).admin_set_deactivated})`}</div>
<div class="deal-meta">${formatCoins(it.set_price)} вместо ${formatCoins(it.individual_total)} (-${it.discount_percent}%)</div>
</div>
${it.is_active ? `<div class="deal-actions"><button class="deal-action secondary" data-deactivate-set="${it.id}" type="button">${(I18N[currentLang] || I18N.ru).admin_btn_deactivate_set}</button></div>` : ''}
</div>`).join('');
})
.catch(() => {
list.innerHTML = `<div class="skins-empty skins-empty-sm">${(I18N[currentLang] || I18N.ru).load_failed}</div>`;
});
}

document.getElementById('adminSetsList').addEventListener('click', (e) => {
const btn = e.target.closest('[data-deactivate-set]');
if (!btn) return;
showConfirm((I18N[currentLang] || I18N.ru).admin_confirm_deactivate_set, () => {
adminApiFetch('/api/admin/sets/' + btn.dataset.deactivateSet + '/deactivate', { method: 'POST' })
.then(() => { loadAdminSetsList(); loadAdminSetSkinPicker(); loadSkins(); })
.catch(err => showErrorToast(err));
});
});

// ---------------- История аукционов / розыгрышей ----------------

function eventStatusLabel(status){
const labels = {
completed: '🏆 Завершён',
no_bids: '❌ Без ставок',
cancelled: '🚫 Отменён',
ended: '⏹ Завершился',
winner_picked: 'Победитель выбран',
};
return labels[status] || status;
}

function formatHistoryDate(iso){
if (!iso) return '';
try {
const d = new Date(iso);
return d.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
} catch(e){ return ''; }
}

function renderHistoryList(items){
if (!items.length){
return `<div class="skins-empty skins-empty-sm">${(I18N[currentLang] || I18N.ru).admin_empty}</div>`;
}
return items.map(it => `
<div class="deal-card" style="flex-direction:column; align-items:stretch;">
<div class="deal-info">
<div class="deal-title">${escapeHtml(it.title || '—')}</div>
<div class="deal-meta">${eventStatusLabel(it.status)}${it.final_value ? ' · ' + escapeHtml(it.final_value) : ''}</div>
${it.winner_username ? `<div class="deal-meta">${escapeHtml(it.winner_username)}</div>` : ''}
<div class="deal-meta">${formatHistoryDate(it.ended_at)}</div>
</div>
</div>`).join('');
}

function loadAdminEventsHistory(){
adminApiFetch('/api/admin/events/history')
.then(data => {
const items = data.items || [];
const auctionItems = items.filter(it => it.event_type === 'auction');
const auctionEl = document.getElementById('adminAuctionHistoryList');
if (auctionEl) auctionEl.innerHTML = renderHistoryList(auctionItems);
})
.catch(() => {});
}

function loadAdminPanel(){
applyAdminWorld();   // миры этого админа могли прийти с /api/me после загрузки файла
applyChipVisibility();

// Вкладка снизу — та, где текущий раздел (прямые ссылки ставят currentAdminChip);
// нет доступа — первая доступная.
let tab = chipAllowed(currentAdminChip) ? tabOfGroup(currentAdminChip) : null;
if (!tab || !tabAllowed(tab)){
const firstTab = [...document.querySelectorAll('#adminNav [data-admin-tab]')].find(b => tabAllowed(b.dataset.adminTab));
tab = firstTab ? firstTab.dataset.adminTab : 'today';
}
currentAdminTab = tab;
if (document.getElementById('screenAdmin')) document.getElementById('screenAdmin').dataset.tab = tab;
document.querySelectorAll('#adminNav [data-admin-tab]').forEach(b => b.classList.toggle('active', b.dataset.adminTab === tab));
showTabChips(tab);
const startGroup = chipAllowed(currentAdminChip) && tabOfGroup(currentAdminChip) === tab ? currentAdminChip
: ((chipsOfTab(tab).find(c => chipAllowed(c.dataset.adminGroup)) || {}).dataset || {}).adminGroup;
if (startGroup){
currentAdminChip = startGroup;
document.querySelectorAll('#adminChips .category-chip').forEach(c => c.classList.toggle('active', c.dataset.adminGroup === startGroup));
}

applyAdminChipFilter(currentAdminChip);

if (hasChipPermission('support') && !applySupportStaffDeepLink()) loadAdminSupport();

// Оператор поддержки (только поддержка) — остальные разделы ему не нужны.
if (!isAdmin && !isAuctioneer) return;

loadAdminSkinPicker();
loadAdminActiveAuctions();
loadAdminStatus();

if (isAdmin || isAuctioneer){
loadSavedEmojis(null);
}

if (currentAdminChip === 'overview' && isAdmin){
startAdminStatsLive();
}

if (!isAdmin) return;

if (currentAdminChip === 'reels') loadAdminReels();

loadAdminDeals();
loadAdminHolds();
loadAdminGiveawayPanel();
loadAdminEventsHistory();
loadAdminSetSkinPicker();
loadAdminSetsList();
loadAdminKyc();
loadAdminTopups();
loadAdminP2pOrders();
loadAdminDeposits();
loadAdminWithdrawals();
loadAdminDisputes();
loadAdminFraud();
loadAdminCounts();
loadAdminSettings();
loadAdminPeople();
loadAdminSellers();
}

// ---------------- Создание аукциона ----------------

// ---------------- Выбор лота для аукциона ----------------

let adminSelectedSkinId = null;
let adminAuctionSkins = [];

function loadAdminSkinPicker(){
const picker = document.getElementById('adminSkinPicker');
adminApiFetch('/api/admin/skins_for_auction')
.then(data => {
adminAuctionSkins = data.items || [];
if (!adminAuctionSkins.length){
picker.innerHTML = `<div class="skins-empty skins-empty-sm">${(I18N[currentLang] || I18N.ru).admin_no_skins}</div>`;
return;
}
picker.innerHTML = adminAuctionSkins.map(s => {
const photo = s.photo_url
? `<img src="${escapeHtml(s.photo_url)}" alt="" onerror="this.style.display='none'">`
: '';
const title = (s.stattrak ? 'StatTrak™ ' : '') + escapeHtml(s.title);
return `<div class="admin-skin-picker-item" data-skin-id="${s.id}">
${photo}
<div class="admin-skin-picker-name">${title}</div>
<div class="admin-skin-picker-price">${formatCoins(s.price)}</div>
</div>`;
}).join('');
})
.catch(() => {
picker.innerHTML = `<div class="skins-empty skins-empty-sm">${(I18N[currentLang] || I18N.ru).load_failed}</div>`;
});
}

document.getElementById('adminSkinPicker').addEventListener('click', (e) => {
const item = e.target.closest('.admin-skin-picker-item');
if (!item) return;

adminSelectedSkinId = Number(item.dataset.skinId);

document.querySelectorAll('.admin-skin-picker-item').forEach(el => {
el.classList.toggle('selected', Number(el.dataset.skinId) === adminSelectedSkinId);
});

const skin = adminAuctionSkins.find(s => s.id === adminSelectedSkinId);
const box = document.getElementById('adminSelectedSkin');
if (skin){
const photo = skin.photo_url
? `<img src="${escapeHtml(skin.photo_url)}" alt="" onerror="this.style.display='none'">`
: '';
const title = (skin.stattrak ? 'StatTrak™ ' : '') + escapeHtml(skin.title);
box.innerHTML = `${photo}<div><div class="admin-skin-picker-name">${title}</div><div class="admin-skin-picker-price">${formatCoins(skin.price)}</div></div>`;
box.style.display = 'flex';
}
});

// ---------------- Отправка предложения продавцу ----------------

document.getElementById('adminCreateAuctionBtn').addEventListener('click', () => {
const btn = document.getElementById('adminCreateAuctionBtn');
const status = document.getElementById('adminAuctionStatus');
const dict = I18N[currentLang] || I18N.ru;

const startPrice = Number(document.getElementById('aStartPrice').value);
const step = Number(document.getElementById('aStep').value);
const minutes = Number(document.getElementById('aMinutes').value);

if (!adminSelectedSkinId){
status.textContent = dict.admin_pick_skin_first;
return;
}

if (!startPrice || !step || !minutes){
status.textContent = dict.admin_fill_all_fields;
return;
}

const aCustomText = document.getElementById('aCustomPostText').value.trim();

if (!aCustomText){
status.textContent = (I18N[currentLang] || I18N.ru).admin_need_auction_post;
return;
}

btn.disabled = true;
status.textContent = dict.admin_sending_request;

const gwEmoji = getSelectedEmoji('aEmoji');

adminApiFetch('/api/admin/auction/propose', {
method: 'POST',
body: { skin_id: adminSelectedSkinId, start_price: startPrice, step: step, minutes: minutes, emoji: gwEmoji.emoji_char, emoji_id: gwEmoji.emoji_id, custom_post_text: aCustomText }
})
.then(() => {
status.textContent = dict.admin_request_sent;
document.getElementById('aStartPrice').value = '';
document.getElementById('aStep').value = '';
document.getElementById('aMinutes').value = '';
document.getElementById('aEmoji').value = '';
document.getElementById('aCustomPostText').value = '';
document.getElementById('aPreviewBox').style.display = 'none';
document.getElementById('adminSelectedSkin').style.display = 'none';
adminSelectedSkinId = null;
loadAdminSkinPicker();
loadAdminActiveAuctions();
})
.catch(err => { status.textContent = friendlyErrorMessage(err); })
.finally(() => { btn.disabled = false; });
});

// ---------------- Активные аукционы / отмена ----------------

function auctionBidsListHtml(bids, dict){
if (!bids || !bids.length){
return `<div class="skins-empty" style="padding:6px 4px; font-size:11px;">${dict.admin_no_bids_yet}</div>`;
}
return bids.map(b => `
<div class="admin-bid-row${b.is_leader ? ' leader' : ''}">
<span>${b.is_leader ? '👑 ' : ''}${escapeHtml(b.username)}</span>
<span>${formatCoins(b.amount)}</span>
</div>`).join('');
}

function loadAdminActiveAuctions(){
const activeList = document.getElementById('adminActiveAuctionsList');
const proposalsList = document.getElementById('adminPendingProposalsList');
const dict = I18N[currentLang] || I18N.ru;

adminApiFetch('/api/admin/auction/active')
.then(data => {
const active = data.active || [];
const proposals = data.proposals || [];

if (!active.length){
activeList.innerHTML = `<div class="skins-empty skins-empty-sm">${dict.admin_none_active}</div>`;
} else {
activeList.innerHTML = active.map(a => `
<div class="deal-card" style="flex-direction:column; align-items:stretch;">
<div style="display:flex; justify-content:space-between; align-items:center; gap:10px;">
<div class="deal-info">
<div class="deal-title">${escapeHtml(a.title)}</div>
<div class="deal-meta">${formatCoins(a.current_price)} · ${a.bid_count} ${dict.admin_bids_word}</div>
</div>
<div class="deal-actions">
<button class="deal-action secondary" data-cancel-active="${a.auction_id}" type="button">${dict.admin_btn_cancel}</button>
</div>
</div>
<div class="admin-bids-list">
${auctionBidsListHtml(a.bids, dict)}
</div>
</div>`).join('');
}

if (!proposals.length){
proposalsList.innerHTML = `<div class="skins-empty skins-empty-sm">${dict.admin_none_pending}</div>`;
} else {
proposalsList.innerHTML = proposals.map(p => `
<div class="deal-card">
<div class="deal-info">
<div class="deal-title">${escapeHtml(p.title)}</div>
</div>
<div class="deal-actions">
<button class="deal-action secondary" data-cancel-proposal="${p.skin_id}" type="button">${dict.admin_btn_cancel}</button>
</div>
</div>`).join('');
}
})
.catch(() => {
activeList.innerHTML = `<div class="skins-empty skins-empty-sm">${dict.load_failed}</div>`;
proposalsList.innerHTML = '';
});
}

document.getElementById('adminActiveAuctionsList').addEventListener('click', (e) => {
const btn = e.target.closest('[data-cancel-active]');
if (!btn) return;
showConfirm((I18N[currentLang] || I18N.ru).admin_confirm_cancel_active, () => {
adminApiFetch('/api/admin/auction/' + btn.dataset.cancelActive + '/cancel', { method: 'POST' })
.then(() => { loadAdminActiveAuctions(); loadAuctionsList(); loadAdminSkinPicker(); loadAdminEventsHistory(); })
.catch(err => showErrorToast(err));
});
});

document.getElementById('adminPendingProposalsList').addEventListener('click', (e) => {
const btn = e.target.closest('[data-cancel-proposal]');
if (!btn) return;
showConfirm((I18N[currentLang] || I18N.ru).admin_confirm_cancel_proposal, () => {
adminApiFetch('/api/admin/auction/proposal/' + btn.dataset.cancelProposal + '/cancel', { method: 'POST' })
.then(() => { loadAdminActiveAuctions(); loadAdminSkinPicker(); })
.catch(err => showErrorToast(err));
});
});

// ---------------- Активные сделки ----------------

let adminDealsData = [];
let adminDealsGroupMode = 'flat';

function dealStatusLabel(status){
const dict = I18N[currentLang] || I18N.ru;
if (status === 'confirmed') return dict.admin_deal_status_confirmed;
if (status === 'sent') return dict.admin_deal_status_sent;
return dict.admin_deal_status_pending;
}

function adminDealCardHtml(d){
const dict = I18N[currentLang] || I18N.ru;
return `<div class="deal-card">
<div class="deal-info">
<div class="deal-title">${escapeHtml(d.title)} — ${formatCoins(d.price)}</div>
<div class="deal-meta">${dict.admin_deal_seller}: ${escapeHtml(d.seller_username || String(d.seller_id))} · ${dict.admin_deal_buyer}: ${escapeHtml(d.buyer_username || String(d.buyer_id))}</div>
<div class="deal-meta">${dealStatusLabel(d.status)}${d.remaining ? ' · ' + d.remaining : ''}</div>
${d.disputed ? `<div class="deal-meta admin-deal-disputed">⚠️ ${escapeHtml(dict.admin_dispute_opened.replace('{age}', adminAgeLabel(d.disputed_at)))}</div>` : ''}
${d.risky_hold ? `<div class="deal-meta">⏳ ${escapeHtml(dict.admin_deal_hold_risky.replace('{reason}', d.hold_reason || dict.admin_deal_hold_reason_default))}</div>` : ''}
${d.paid_offline ? `<div class="deal-meta">${escapeHtml(dict.admin_deal_paid_offline.replace('{amount}', formatCoins(d.paid_offline)))}</div>` : ''}
</div>
<div class="deal-actions">
<button class="deal-action" data-finalize-deal="${d.skin_id}" type="button">${dict.admin_btn_finalize}</button>
<button class="deal-action secondary" data-refund-deal="${d.skin_id}" type="button">${dict.admin_btn_refund}</button>
${!d.paid_offline && !d.direct ? `<button class="deal-action secondary" data-paid-offline-deal="${d.skin_id}" type="button">${dict.admin_btn_paid_offline}</button>` : ''}
</div>
</div>`;
}

function renderAdminDeals(){
const list = document.getElementById('adminDealsList');
const dict = I18N[currentLang] || I18N.ru;

if (!adminDealsData.length){
list.innerHTML = `<div class="skins-empty skins-empty-sm">${dict.admin_deals_empty}</div>`;
return;
}

if (adminDealsGroupMode === 'flat'){
list.innerHTML = adminDealsData.map(adminDealCardHtml).join('');
return;
}

const byUser = {};
adminDealsData.forEach(d => {
const key = d.buyer_username || String(d.buyer_id);
if (!byUser[key]) byUser[key] = [];
byUser[key].push(d);
});

list.innerHTML = Object.keys(byUser).map(user => `
<div class="profile-section-title" style="font-size:13px; margin:12px 0 6px;">${escapeHtml(user)}</div>
${byUser[user].map(adminDealCardHtml).join('')}
`).join('');
}

function loadAdminDeals(){
adminApiFetch('/api/admin/active_deals')
.then(data => {
adminDealsData = data.items || [];
renderAdminDeals();
})
.catch(() => {
document.getElementById('adminDealsList').innerHTML = `<div class="skins-empty skins-empty-sm">${(I18N[currentLang] || I18N.ru).load_failed}</div>`;
});
}

document.getElementById('adminDealsGroupFlat').addEventListener('click', () => {
adminDealsGroupMode = 'flat';
document.getElementById('adminDealsGroupFlat').classList.add('active');
document.getElementById('adminDealsGroupByUser').classList.remove('active');
renderAdminDeals();
});

document.getElementById('adminDealsGroupByUser').addEventListener('click', () => {
adminDealsGroupMode = 'byUser';
document.getElementById('adminDealsGroupByUser').classList.add('active');
document.getElementById('adminDealsGroupFlat').classList.remove('active');
renderAdminDeals();
});

// ---------------- Выплата продавцу: подтверждения ----------------
// Бэкенд (POST /api/admin/deals/{id}/finalize) требует два независимых
// подтверждения: early_ack — выплата раньше срока, dispute_ack — выплата
// по сделке с открытым спором. Согласие на одно не означает согласия на
// другое, поэтому и окна отдельные.

// Сделки, по которым сейчас идёт подтверждение или запрос: повторное
// нажатие ничего не делает (вторая выплата не уйдёт).
const adminDealBusy = new Set();

// Тело запроса выплаты по данным сделки из /api/admin/active_deals.
// dispute_ack — только по спорной сделке, никогда «на всякий случай».
function adminFinalizeBody(deal){
const body = { early_ack: !!(deal && deal.early) };
if (deal && deal.disputed) body.dispute_ack = true;
return body;
}

// Окна подтверждения по порядку: спор → досрочно → обычная выплата.
// evidenceCount — сколько доказательств приложили стороны (если известно).
function adminPayoutConfirmSteps(deal, evidenceCount){
const dict = I18N[currentLang] || I18N.ru;
const steps = [];
if (deal.disputed){
steps.push({
title: dict.admin_dispute_pay_title,
message: dict.admin_dispute_pay_confirm
.replace('{id}', deal.skin_id)
.replace('{amount}', formatCoins(deal.price || 0))
+ (evidenceCount ? '\n' + dict.admin_dispute_pay_evidence.replace('{n}', evidenceCount) : ''),
yes: dict.admin_dispute_pay_yes,
destructive: true,
});
}
if (deal.early) steps.push({ message: dict.admin_confirm_finalize_early });
if (!steps.length) steps.push({ message: dict.admin_confirm_finalize });
return steps;
}

// Показать окна по очереди; onDone — только если подтверждены все.
function adminConfirmSequence(steps, onDone, onCancel){
const step = steps[0];
if (!step){ onDone(); return; }
const yes = step.yes
? { id: 'yes', type: step.destructive ? 'destructive' : 'default', text: step.yes }
: { id: 'yes', type: 'ok' };
const opts = { message: step.message, buttons: [yes, { id: 'cancel', type: 'cancel' }] };
if (step.title) opts.title = step.title;
showPopupSafe(opts, id => {
if (id === 'yes') adminConfirmSequence(steps.slice(1), onDone, onCancel);
else if (onCancel) onCancel();
});
}

// Ошибки решений по сделке: причина — отдельным окном, без повторов.
function showAdminDealError(err){
if (err && (err.code === 'dispute_ack_required' || err.code === 'early_ack_required' || err.code === 'already_closed')){
showAlert(err.message);
return;
}
showErrorToast(err);
}

function refreshAdminDealLists(){
loadAdminDeals();
if (typeof loadAdminDisputes === 'function') loadAdminDisputes();
if (typeof loadAdminCounts === 'function') loadAdminCounts();
}

// Выплата продавцу. deal — свежие данные сделки из active_deals.
function adminFinalizeDeal(deal, btn, evidenceCount){
const id = String(deal.skin_id);
if (adminDealBusy.has(id)) return;
adminDealBusy.add(id);
if (btn) btn.disabled = true;
const release = () => {
adminDealBusy.delete(id);
if (btn) btn.disabled = false;
};
adminConfirmSequence(adminPayoutConfirmSteps(deal, evidenceCount), () => {
adminApiFetch('/api/admin/deals/' + id + '/finalize', { method: 'POST', body: adminFinalizeBody(deal) })
.then(() => showToast((I18N[currentLang] || I18N.ru).admin_done))
.catch(err => showAdminDealError(err))
.finally(() => { release(); refreshAdminDealLists(); });
}, release);
}

// Свежие данные сделки (early, disputed, сумма) — прямо перед решением.
function fetchAdminActiveDeal(skinId){
return adminApiFetch('/api/admin/active_deals').then(data => {
adminDealsData = data.items || [];
renderAdminDeals();
return adminDealsData.find(d => String(d.skin_id) === String(skinId)) || null;
});
}

document.getElementById('adminDealsList').addEventListener('click', (e) => {
const dict = I18N[currentLang] || I18N.ru;

const finalizeBtn = e.target.closest('[data-finalize-deal]');
if (finalizeBtn){
// Раньше срока — отдельное предупреждение: сделка отмечается «выплачено
// досрочно», и проблемы по ней (откат обмена, спор) решает этот админ.
// Открытый спор — ещё одно, своё подтверждение (dispute_ack). Если спор
// открыли уже после загрузки списка, бэкенд ответит dispute_ack_required.
const deal = adminDealsData.find(d => String(d.skin_id) === finalizeBtn.dataset.finalizeDeal);
if (!deal) return;
adminFinalizeDeal(deal, finalizeBtn);
return;
}

// Перевёл продавцу на карту до конца холда: сделка остаётся в холде,
// а после него выплата зачислится и сразу спишется с баланса продавца.
const paidBtn = e.target.closest('[data-paid-offline-deal]');
if (paidBtn){
const deal = adminDealsData.find(d => String(d.skin_id) === paidBtn.dataset.paidOfflineDeal);
const amount = deal ? deal.payout : 0;
showConfirm(dict.admin_confirm_paid_offline.replace('{amount}', formatCoins(amount)), () => {
adminApiFetch('/api/admin/deals/' + paidBtn.dataset.paidOfflineDeal + '/paid_offline', { method: 'POST', body: { amount } })
.then(() => loadAdminDeals())
.catch(err => showErrorToast(err));
});
return;
}

const refundBtn = e.target.closest('[data-refund-deal]');
if (refundBtn){
const id = refundBtn.dataset.refundDeal;
if (adminDealBusy.has(id)) return;
showConfirm(dict.admin_confirm_refund, () => {
if (adminDealBusy.has(id)) return;
adminDealBusy.add(id);
refundBtn.disabled = true;
adminApiFetch('/api/admin/deals/' + id + '/refund', { method: 'POST' })
.then(() => loadAdminDeals())
.catch(err => showAdminDealError(err))
.finally(() => { adminDealBusy.delete(id); refundBtn.disabled = false; });
});
}
});

// ---------------- Пополнения игр (Arcadezy) ----------------

let gtAdminMarkups = { types: {}, slugs: {} };
let gtAdminPreview = [];
let gtAdminRate = 0;
let gtAdminMarkup = 0;

// Предпросмотр: цена = себестоимость $ × курс × (1 + наценка), вверх до 100 сум —
// как на сервере (price_uzs). Наценка: игры → раздела → общая, из полей формы.
function gtAdminEffectiveMarkup(item){
const num = v => (v === '' || v === null || v === undefined || isNaN(Number(v))) ? null : Number(v);
const slug = num((gtAdminMarkups.slugs || {})[item.slug]);
if (slug !== null) return slug;
const typeInput = document.querySelector(`[data-gt-type-markup="${item.type}"]`);
const type = typeInput ? num(typeInput.value.trim()) : null;
if (type !== null) return type;
const general = num(document.getElementById('adminGtMarkup').value.trim());
return general !== null ? general : gtAdminMarkup;
}

function renderAdminGtPreview(){
const dict = I18N[currentLang] || I18N.ru;
const box = document.getElementById('adminGtPreview');
const rate = gtAdminCurrentRate();
// Пакеты без закупки (цена у поставщика не пришла) не показываем — «0 сум, −0» только путает.
const rows = gtAdminPreview.filter(item => Number(item.usd) > 0);
if (!rows.length || !rate){ box.innerHTML = `<div class="shop-hint">${escapeHtml(dict.admin_gt_preview_empty)}</div>`; return; }
box.innerHTML = rows.map(item => {
const m = gtAdminEffectiveMarkup(item);
const cost = Math.round(item.usd * rate);
const price = Math.ceil(item.usd * rate * (1 + m / 100) / 100) * 100;
const profit = price - cost;
return `<div class="gt-preview-row"><span class="gt-preview-name">${escapeHtml(item.name)}<small>${escapeHtml(dict.admin_gt_preview_cost.replace('{cost}', formatCoins(cost)).replace('{m}', String(m)))}</small></span>`
+ `<span class="gt-preview-price"><b>${escapeHtml(formatCoins(price))}</b><small class="${profit >= 0 ? 'ok' : 'bad'}">${profit >= 0 ? '+' : '−'}${escapeHtml(formatCoins(Math.abs(profit)))}</small></span></div>`;
}).join('');
}

// Пересчёт на каждое изменение наценки или курса — ещё до «Сохранить».
document.getElementById('adminGameTopupSection').addEventListener('input', (e) => {
if (e.target.matches('#adminGtMarkup, #adminGtRate, #adminGtRateFee, #adminGtRateMode, [data-gt-type-markup]')){
renderAdminGtRate();
renderAdminGtPreview();
}
});
document.getElementById('adminGtRateMode').addEventListener('change', () => { renderAdminGtRate(); renderAdminGtPreview(); });

// Курс USDT: авто (Binance или Voluto + комиссия пополнения) или свой.
let gtAdminRates = { binance: null, voluto: null };
function gtAdminCurrentRate(){
const mode = document.getElementById('adminGtRateMode').value;
const own = Number(document.getElementById('adminGtRate').value) || 0;
if (mode === 'manual') return own > 1000 ? own : gtAdminRate;
const fee = Number(document.getElementById('adminGtRateFee').value) || 0;
const base = gtAdminRates[mode] || gtAdminRates.binance || gtAdminRates.voluto;
return base ? Math.round(base * (1 + fee / 100) * 100) / 100 : gtAdminRate;
}
function renderAdminGtRate(){
const dict = I18N[currentLang] || I18N.ru;
const mode = document.getElementById('adminGtRateMode').value;
document.getElementById('adminGtRateCell').hidden = mode !== 'manual';
document.getElementById('adminGtRateFeeCell').hidden = mode === 'manual';
const fmt = v => v ? formatCoins(Math.round(v)) : '—';
const rate = gtAdminCurrentRate();
document.getElementById('adminGtRateNow').textContent = dict.admin_gt_rate_sources.replace('{b}', fmt(gtAdminRates.binance)).replace('{v}', fmt(gtAdminRates.voluto))
+ '\n' + dict.admin_gt_rate_now.replace('{rate}', fmt(rate)).replace('{source}', dict['admin_gt_rate_src_' + mode] || '');
}
let gtAdminCategories = [];

function renderAdminGtSlugMarkups(){
const dict = I18N[currentLang] || I18N.ru;
const rows = Object.entries(gtAdminMarkups.slugs || {});
document.getElementById('adminGtSlugMarkups').innerHTML = rows.length ? rows.map(([slug, v]) => {
const c = gtAdminCategories.find(x => x.slug === slug);
return `<div class="gt-adm-row"><span>${escapeHtml(c ? c.name : slug)}</span><b>${escapeHtml(String(v))}%</b><button type="button" class="gt-adm-del" data-gt-slug-del="${escapeHtml(slug)}" aria-label="✕">✕</button></div>`;
}).join('') : `<div class="shop-hint">${escapeHtml(dict.admin_gt_no_slug_markups)}</div>`;
renderAdminGtPreview();
}

document.getElementById('adminGtSlugAdd').addEventListener('click', () => {
const dict = I18N[currentLang] || I18N.ru;
const name = document.getElementById('adminGtSlugPick').value.trim();
const value = document.getElementById('adminGtSlugValue').value.trim();
const c = gtAdminCategories.find(x => x.slug === gtAdminPicked) || gtAdminCategories.find(x => x.name === name || x.slug === name);
if (!c || value === ''){ showToast(dict.admin_gt_pick_hint); return; }
gtAdminMarkups.slugs = Object.assign({}, gtAdminMarkups.slugs, { [c.slug]: Number(value) });
document.getElementById('adminGtSlugPick').value = '';
document.getElementById('adminGtSlugValue').value = '';
gtAdminPicked = null;
renderAdminGtSlugMarkups();
});

// Поиск игры: свой список под полем (у iPhone подсказки — только 3 над клавиатурой).
let gtAdminPicked = null;
function renderAdminGtResults(){
const dict = I18N[currentLang] || I18N.ru;
const box = document.getElementById('adminGtSlugResults');
const q = document.getElementById('adminGtSlugPick').value.trim().toLowerCase();
if (!q){ box.hidden = true; box.innerHTML = ''; return; }
const hits = gtAdminCategories.filter(c => c.name.toLowerCase().includes(q) || c.slug.includes(q)).slice(0, 8);
box.hidden = false;
box.innerHTML = hits.length ? hits.map(c =>
`<button type="button" data-gt-pick="${escapeHtml(c.slug)}"><span>${escapeHtml(c.name)}</span><small>${escapeHtml(dict['gt_type_' + c.type] || c.type)}</small></button>`).join('')
: `<div class="shop-hint">${escapeHtml(dict.gt_nothing_found)}</div>`;
}
document.getElementById('adminGtSlugPick').addEventListener('input', () => { gtAdminPicked = null; renderAdminGtResults(); });
document.getElementById('adminGtSlugResults').addEventListener('click', (e) => {
const b = e.target.closest('[data-gt-pick]');
if (!b) return;
const c = gtAdminCategories.find(x => x.slug === b.dataset.gtPick);
gtAdminPicked = c ? c.slug : null;
document.getElementById('adminGtSlugPick').value = c ? c.name : '';
document.getElementById('adminGtSlugResults').hidden = true;
document.getElementById('adminGtSlugValue').focus();
});

document.getElementById('adminGtSlugMarkups').addEventListener('click', (e) => {
const del = e.target.closest('[data-gt-slug-del]');
if (!del) return;
delete gtAdminMarkups.slugs[del.dataset.gtSlugDel];
renderAdminGtSlugMarkups();
});
// Только владелец: включить/выключить раздел, наценка, курс, категории.

const GT_ADMIN_TYPES = ['steam', 'telegram', 'topup', 'giftcard', 'gamekey'];

function loadAdminGameTopup(){
const dict = I18N[currentLang] || I18N.ru;
// Пока настройки не пришли, «Сохранить» выключена: иначе пустая форма записала бы
// нули поверх рабочих настроек (раздел выключен, наценка 0, продукты FazerCards сняты).
const saveBtn = document.getElementById('adminGtSaveBtn');
saveBtn.disabled = true;
adminApiFetch('/api/admin/game_topup/settings')
.then(d => {
saveBtn.disabled = false;
document.getElementById('adminGtEnabled').checked = !!d.enabled;
document.getElementById('adminGtMarkup').value = d.markup;
document.getElementById('adminGtRate').value = d.rate || '';
document.getElementById('adminGtRate').placeholder = d.rate_effective ? String(Math.round(d.rate_effective)) : '';
document.getElementById('adminGtRateMode').value = d.rate_mode || 'binance';
document.getElementById('adminGtRateFee').value = d.rate_fee != null ? d.rate_fee : 2;
document.getElementById('adminGtLowBalance').value = d.low_balance != null ? d.low_balance : '';
// FazerCards: поставщик Telegram Stars / Premium (без ключа — всё через Arcadezy).
document.getElementById('adminGtTgProvider').value = d.telegram_provider || 'fazer';
document.getElementById('adminFazerLowBalance').value = d.fazer_low_balance != null ? d.fazer_low_balance : '';
document.getElementById('adminFazerState').textContent = !d.fazer_configured ? dict.admin_fazer_no_key
: (d.telegram_provider === 'arcadezy' ? dict.admin_fazer_off : dict.admin_fazer_on)
.replace('{balance}', d.fazer_balance_usd == null ? '—' : '$' + Number(d.fazer_balance_usd).toFixed(2));
// Витрина FazerCards: продукты включаем по одному (Stars, потом Steam…).
document.getElementById('adminGtCatalog').value = d.catalog_setting === 'arcadezy' ? 'arcadezy' : 'fazer';
document.getElementById('adminActivityRewardsOn').checked = d.activity_rewards_enabled !== false;
document.getElementById('adminStarRefOn').checked = d.star_ref_enabled !== false;
document.getElementById('adminFazerSteamFee').value = d.fazer_steam_fee != null ? d.fazer_steam_fee : '';
document.getElementById('adminGtFazerLive').innerHTML = (d.fazer_products || []).map(p =>
`<label class="admin-perm-chip"><input type="checkbox" data-gt-fazer-live="${escapeHtml(p.slug)}" ${(d.fazer_live || []).includes(p.slug) ? 'checked' : ''}> ${escapeHtml(p.name)}</label>`).join('');
gtAdminRates = { binance: d.rate_binance || null, voluto: d.rate_voluto || null };
document.getElementById('adminStarsEnabled').checked = !!d.stars_enabled;
document.getElementById('adminStarsRate').value = d.stars_rate || '';
const s30 = d.stars_30d || {};
document.getElementById('adminStarsState').textContent = dict.admin_stars_state.replace('{n}', s30.count || 0).replace('{stars}', s30.stars || 0).replace('{sum}', formatCoins(s30.amount_uzs || 0));
document.getElementById('adminGtRateNow').style.whiteSpace = 'pre-line';
gtAdminMarkups = d.markups || { types: {}, slugs: {} };
gtAdminCategories = d.categories || [];
document.getElementById('adminGtTypeMarkups').innerHTML = GT_ADMIN_TYPES.map(t =>
`<label class="gt-adm-cell"><span>${escapeHtml(dict['gt_type_' + t] || t)}</span><input type="number" min="0" max="100" step="0.5" data-gt-type-markup="${t}" value="${gtAdminMarkups.types[t] != null ? gtAdminMarkups.types[t] : ''}" placeholder="${escapeHtml(String(d.markup))}"></label>`).join('');
renderAdminGtSlugMarkups();
// Списки игр (промокоды) и предпросмотр цен — после того, как пришёл каталог.
fillAdminGtpGames();
gtAdminPreview = d.preview || [];
gtAdminRate = d.rate_effective || 0;
gtAdminMarkup = Number(d.markup) || 0;
renderAdminGtRate();
renderAdminGtPreview();
document.getElementById('adminGtTypes').innerHTML = GT_ADMIN_TYPES.map(t =>
`<label class="admin-perm-chip"><input type="checkbox" data-gt-admin-type="${t}" ${(d.types || []).includes(t) ? 'checked' : ''}> ${escapeHtml(dict['gt_type_' + t] || t)}</label>`).join('');
const o = d.orders_30d || {};
// Сверху — оба кошелька (FazerCards основной, Arcadezy запасной) и заказы за 30 дней.
// Без ключа Arcadezy раздел работает на FazerCards — итог показываем и тогда.
const usd = v => v == null ? '—' : '$' + Number(v).toFixed(2);
const anyKey = d.configured || d.fazer_configured;
const state = !anyKey ? dict.admin_gt_no_keys
: dict.admin_gt_wallets
.replace('{fazer}', d.fazer_configured ? usd(d.fazer_balance_usd) : dict.admin_gt_wallet_off)
.replace('{arcadezy}', d.configured ? usd(d.balance_usd) : dict.admin_gt_wallet_off)
+ '\n' + dict.admin_gt_orders
.replace('{done}', o.completed || 0)
.replace('{wait}', (o.processing || 0) + (o.submitting || 0))
.replace('{refunded}', o.refunded || 0);
const profit = anyKey ? '\n' + dict.admin_gt_profit
.replace('{revenue}', formatCoins(d.revenue_30d || 0))
.replace('{cost}', formatCoins(d.cost_uzs_30d || 0))
.replace('{usd}', '$' + Number(d.cost_usd_30d || 0).toFixed(2))
.replace('{profit}', ((d.profit_30d || 0) >= 0 ? '+' : '−') + formatCoins(Math.abs(d.profit_30d || 0)))
+ (d.configured ? '\n' + (d.webhook ? dict.admin_gt_webhook_on : dict.admin_gt_webhook_off) : '') : '';
const stateEl = document.getElementById('adminGtState');
stateEl.style.whiteSpace = 'pre-line';
stateEl.textContent = state + profit;
document.getElementById('adminGtSaveBar').classList.remove('dirty');
updateGtSummaries();
})
.catch(err => {
const el = document.getElementById('adminGtState');
el.style.whiteSpace = 'pre-line';
el.textContent = dict.admin_gt_load_failed + (err && err.message ? '\n' + err.message : '');
});
}

document.getElementById('adminGtSaveBtn').addEventListener('click', () => {
const dict = I18N[currentLang] || I18N.ru;
const status = document.getElementById('adminGtSaveStatus');
const body = {
enabled: document.getElementById('adminGtEnabled').checked,
markup: Number(document.getElementById('adminGtMarkup').value) || 0,
rate: document.getElementById('adminGtRate').value.trim(),
rate_mode: document.getElementById('adminGtRateMode').value,
rate_fee: Number(document.getElementById('adminGtRateFee').value) || 0,
low_balance: Number(document.getElementById('adminGtLowBalance').value) || 0,
telegram_provider: document.getElementById('adminGtTgProvider').value,
fazer_low_balance: Number(document.getElementById('adminFazerLowBalance').value) || 0,
catalog_mode: document.getElementById('adminGtCatalog').value,
activity_rewards_enabled: document.getElementById('adminActivityRewardsOn').checked,
star_ref_enabled: document.getElementById('adminStarRefOn').checked,
fazer_live: [...document.querySelectorAll('[data-gt-fazer-live]:checked')].map(i => i.dataset.gtFazerLive),
fazer_steam_fee: Number(document.getElementById('adminFazerSteamFee').value) || 0,
stars_enabled: document.getElementById('adminStarsEnabled').checked,
stars_rate: Number(document.getElementById('adminStarsRate').value) || 150,
types: [...document.querySelectorAll('[data-gt-admin-type]:checked')].map(i => i.dataset.gtAdminType),
markups: {
types: Object.fromEntries([...document.querySelectorAll('[data-gt-type-markup]')].filter(i => i.value.trim() !== '').map(i => [i.dataset.gtTypeMarkup, Number(i.value)])),
slugs: gtAdminMarkups.slugs || {},
},
};
adminApiFetch('/api/admin/game_topup/settings', { method: 'POST', body: body })
.then(() => {
status.textContent = dict.admin_gt_saved;
document.getElementById('adminGtSaveBar').classList.remove('dirty');
loadAdminGameTopup();
if (typeof loadTopupCatalog === 'function') loadTopupCatalog();
})
.catch(err => { status.textContent = err.message; });
});

// ---------------- «Донат»: карточки с итогом в заголовке и «Сохранить» снизу ----------------

function updateGtSummaries(){
const dict = I18N[currentLang] || I18N.ru;
const val = id => document.getElementById(id);
const optText = id => { const el = val(id); return el && el.selectedOptions[0] ? el.selectedOptions[0].textContent.trim() : ''; };
const set = (key, text) => { const el = val('adminGtSum_' + key); if (el) el.textContent = text; };
set('providers', dict.admin_sum_providers.replace('{tg}', optText('adminGtTgProvider')).replace('{catalog}', optText('adminGtCatalog')));
const live = document.querySelectorAll('[data-gt-fazer-live]');
set('sell', !val('adminGtEnabled').checked ? dict.admin_sum_off : dict.admin_sum_sell
.replace('{live}', document.querySelectorAll('[data-gt-fazer-live]:checked').length).replace('{total}', live.length)
.replace('{types}', document.querySelectorAll('[data-gt-admin-type]:checked').length));
set('prices', dict.admin_sum_prices.replace('{m}', val('adminGtMarkup').value || '0').replace('{rate}', optText('adminGtRateMode')));
set('stars', val('adminStarsEnabled').checked ? dict.admin_sum_stars.replace('{rate}', val('adminStarsRate').value || '—') : dict.admin_sum_off);
set('programs', dict.admin_sum_programs.replace('{n}', [val('adminActivityRewardsOn'), val('adminStarRefOn')].filter(i => i.checked).length).replace('{total}', 2));
}

// Изменил поле — внизу «Есть несохранённые изменения». Фото пакетов и поле
// «своя наценка» до нажатия «+» сохраняются отдельно (data-nodirty).
(function initGtCards(){
const section = document.getElementById('adminGameTopupSection');
const bar = document.getElementById('adminGtSaveBar');
const markDirty = (e) => {
if (e.target.closest('[data-nodirty]')) return;
bar.classList.add('dirty');
updateGtSummaries();
};
section.addEventListener('input', markDirty);
section.addEventListener('change', markDirty);
section.addEventListener('click', (e) => {
if (e.target.closest('#adminGtSlugAdd, [data-gt-slug-del]')) bar.classList.add('dirty');
});
// Какие карточки открыты — запоминаем на этом устройстве.
let open = [];
try { open = JSON.parse(localStorage.getItem('admGtCards') || '[]'); } catch (_) {}
section.querySelectorAll('details.adm-card').forEach(d => { d.open = open.includes(d.dataset.card); });
section.addEventListener('toggle', () => {
const now = [...section.querySelectorAll('details.adm-card[open]')].map(d => d.dataset.card);
try { localStorage.setItem('admGtCards', JSON.stringify(now)); } catch (_) {}
}, true);
})();

// ---------------- Блоки админки сворачиваются, итог — в заголовке ----------------
// Заголовок блока становится кнопкой; свёрнутый блок показывает только итог.
// Изменил поле — кнопка «Сохранить» этого блока подсвечивается до нажатия.
// [иконка, итог(dict), открыт по умолчанию]. Итог списков пересчитывается сам,
// когда список загрузился (MutationObserver).
const listCount = id => {
const box = document.getElementById(id);
return box ? [...box.children].filter(c => !c.matches('.skins-empty, .shop-hint')).length : 0;
};
const loadedCount = (id, d, zeroKey) => {
const box = document.getElementById(id);
if (!box || box.querySelector('[data-i18n="loading"]')) return '';
const n = listCount(id);
return n ? d.admin_sum_count.replace('{n}', n) : (zeroKey ? d[zeroKey] : d.admin_sum_none);
};
const textOf = id => { const el = document.getElementById(id); return el ? el.textContent.trim() : ''; };
// В итогах без эмодзи: app-emoji.js заменяет их значками, и наблюдатель переписывал бы итог по кругу.
const SETTINGS_CARDS = {
adminTopupDetailsSection: ['💳', d => {
const v = document.getElementById('adminCardNumber').value.trim();
const digits = v.replace(/\D/g, '');
return v ? (digits.length >= 4 ? '•• ' + digits.slice(-4) : v) : d.admin_sum_not_set;
}],
adminFeatureTogglesSection: ['🔀', d => {
const on = id => document.getElementById(id).checked;
return d.admin_sum_features
.replace('{topup}', on('toggleTopupCard') ? d.admin_sum_yes : d.admin_sum_no)
.replace('{withdraw}', on('toggleWithdrawCard') ? d.admin_sum_yes : d.admin_sum_no)
.replace('{lot}', on('toggleDirectP2pPurchase') || on('toggleOcto') ? d.admin_sum_yes : d.admin_sum_no);
}],
adminHumoSection: ['🏦', () => document.getElementById('adminHumoState').textContent.split('\n')[0]],
adminPromoSection: ['🎉', () => document.getElementById('adminPromoStatus2').textContent],
adminReferralSection: ['🤝', d => d.admin_sum_percent.replace('{p}', document.getElementById('adminReferralPercent').value || '0')],
admin3dSection: ['🧊', d => d.admin_sum_test],
// Финансы
// «Заработано на комиссиях» — сводка сверху вкладки, не сворачивается (Витрина 22).
adminFinanceSummarySection: ['🏆', d => loadedCount('adminTopTopupersList', d), true],
adminDepositsSection: ['🛡', d => loadedCount('adminDepositsList', d)],
adminReportSection: ['📤', d => d.admin_sum_report],
// Витрина
// Создание аукциона, раздачи и сета — страницей (плитки «Создать»), «Идёт сейчас» — плоским списком;
// архив — строками со счётчиком (Витрина 26).
adminAuctionHistorySection: ['🔨', d => loadedCount('adminAuctionHistoryList', d)],
adminRfHistorySection: ['🎁', d => loadedCount('adminGiveawayHistoryList', d)],
adminSetsListSection: ['🧩', d => loadedCount('adminSetsList', d)],
adminGtPromoSection: ['🎟', d => loadedCount('adminGtPromoList', d)],
// Клиенты и команда
// «Продавцы и балансы» и «Команда» — плоские списки, не сворачиваются (Витрина 25).
adminClientsSection: ['🔎', d => d.admin_sum_client_history],
adminBalanceSection: ['➕', d => d.admin_sum_balance],
adminFraudSection: ['🚩', d => loadedCount('adminFraudList', d, 'admin_sum_clean')],
};

function updateSettingsSummaries(){
const dict = I18N[currentLang] || I18N.ru;
Object.entries(SETTINGS_CARDS).forEach(([id, [, sum]]) => {
const el = document.querySelector('#' + id + ' .adm-sec-sum');
const text = String(sum(dict) || '').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').replace(/\s+/g, ' ').trim();
if (el && el.textContent !== text) el.textContent = text;   // без лишних изменений — иначе наблюдатель зациклится
});
// Витрина 27: под названием видно, что требует внимания: «не задано» — жёлтым, включённое — зелёным.
const setState = (id, st) => { const el = document.getElementById(id); if (el && (el.dataset.state || '') !== st) el.dataset.state = st; };
setState('adminTopupDetailsSection', document.getElementById('adminCardNumber').value.trim() ? '' : 'warn');
const humoOn = !document.getElementById('adminHumoConnected').hidden && document.getElementById('adminHumoEnabled').checked;
const humoExpired = document.getElementById('adminHumoState').textContent === dict.admin_humo_expired;
setState('adminHumoSection', humoOn ? 'ok' : (humoExpired ? 'warn' : ''));
}

(function initSettingsCards(){
// Что открыто — на этом устройстве: { id: true/false }; нет записи — как по умолчанию.
let state = {};
try {
state = JSON.parse(localStorage.getItem('admCards') || '{}') || {};
JSON.parse(localStorage.getItem('admSettingsCards') || '[]').forEach(id => { if (!(id in state)) state[id] = true; });
} catch (_) {}
let sumTimer = null;
const observer = typeof MutationObserver === 'function' ? new MutationObserver(() => {
clearTimeout(sumTimer);
sumTimer = setTimeout(updateSettingsSummaries, 150);
}) : null;
Object.entries(SETTINGS_CARDS).forEach(([id, [icon, , byDefault]]) => {
const isOpen = id in state ? !!state[id] : !!byDefault;
const sec = document.getElementById(id);
const title = sec && sec.querySelector(':scope > .profile-section-title');
if (!title) return;
const head = document.createElement('button');
head.type = 'button';
head.className = 'adm-sec-head';
head.innerHTML = `<span class="adm-card-ico">${icon}</span><span class="adm-card-head"></span>`;
const text = head.querySelector('.adm-card-head');
title.replaceWith(head);
text.appendChild(title);
const sum = document.createElement('small');
sum.className = 'adm-sec-sum';
text.appendChild(sum);
sec.classList.add('adm-collapsible');
sec.classList.toggle('collapsed', !isOpen);
head.setAttribute('aria-expanded', String(isOpen));
head.addEventListener('click', () => {
const collapsed = sec.classList.toggle('collapsed');
head.setAttribute('aria-expanded', String(!collapsed));
state[id] = !collapsed;
try { localStorage.setItem('admCards', JSON.stringify(state)); } catch (_) {}
});
if (observer) observer.observe(sec, { childList: true, subtree: true, characterData: true });
const saves = [...sec.querySelectorAll('button[data-i18n="btn_save"]')];
const dirty = (e) => {
if (e.target.closest('#adminHumoLogin')) return;
saves.forEach(b => b.classList.add('adm-dirty'));
updateSettingsSummaries();
};
sec.addEventListener('input', dirty);
sec.addEventListener('change', dirty);
saves.forEach(b => b.addEventListener('click', () => saves.forEach(x => x.classList.remove('adm-dirty'))));
});
updateSettingsSummaries();
})();

// ---------------- Промокоды на пополнения ----------------

function gtpScopeText(p){
const dict = I18N[currentLang] || I18N.ru;
if (p.scope_slug){
const c = gtAdminCategories.find(x => x.slug === p.scope_slug);
return c ? c.name : p.scope_slug;
}
return p.scope_type ? (dict['gt_type_' + p.scope_type] || p.scope_type) : dict.admin_gtp_all;
}

function loadAdminGtPromos(){
const dict = I18N[currentLang] || I18N.ru;
const typeSel = document.getElementById('adminGtpScopeType');
if (!typeSel.options.length){
typeSel.innerHTML = `<option value="">${escapeHtml(dict.admin_gtp_all)}</option>` + GT_ADMIN_TYPES.map(t => `<option value="${t}">${escapeHtml(dict['gt_type_' + t] || t)}</option>`).join('');
}
fillAdminGtpGames();
adminApiFetch('/api/admin/game_topup/settings/promos')
.then(d => {
const items = d.items || [];
document.getElementById('adminGtPromoList').innerHTML = items.length ? items.map(p => {
const expired = new Date(p.expires_at) < new Date();
const value = p.kind === 'percent' ? p.value + '%' : formatCoins(p.value);
const uses = p.uses + (p.max_uses ? ' / ' + p.max_uses : '') + (p.per_user ? ' · ' + dict.admin_gtp_per_user_text.replace('{n}', p.per_user) : '');
const state = !p.active ? dict.admin_gtp_off : (expired ? dict.admin_gtp_expired : dict.admin_gtp_until.replace('{date}', new Date(p.expires_at).toLocaleDateString()));
return `<div class="gt-adm-row gtp-row${p.active && !expired ? '' : ' off'}"><span><b>${escapeHtml(p.code)}</b> −${escapeHtml(value)} · ${escapeHtml(gtpScopeText(p))}<br><small>${escapeHtml(state)} · ${escapeHtml(dict.admin_gtp_uses)}: ${escapeHtml(uses)}</small></span>`
+ `<button type="button" class="gt-recip-unlink" data-gtp-toggle="${escapeHtml(p.code)}" data-gtp-active="${p.active ? 1 : 0}">${escapeHtml(p.active ? dict.admin_gtp_disable : dict.admin_gtp_enable)}</button></div>`;
}).join('') : `<div class="shop-hint">${escapeHtml(dict.admin_gtp_empty)}</div>`;
})
.catch(() => {});
}

function fillAdminGtpGames(){
const dict = I18N[currentLang] || I18N.ru;
const type = document.getElementById('adminGtpScopeType').value;
const games = gtAdminCategories.filter(c => !type || c.type === type);
document.getElementById('adminGtpScopeSlug').innerHTML = `<option value="">${escapeHtml(dict.admin_gtp_any_game)}</option>`
+ games.map(c => `<option value="${escapeHtml(c.slug)}">${escapeHtml(c.name)}</option>`).join('');
}

document.getElementById('adminGtpScopeType').addEventListener('change', fillAdminGtpGames);

document.getElementById('adminGtpCreateBtn').addEventListener('click', () => {
const dict = I18N[currentLang] || I18N.ru;
const status = document.getElementById('adminGtpStatus');
const slug = document.getElementById('adminGtpScopeSlug').value;
const game = gtAdminCategories.find(c => c.slug === slug);
const body = {
code: document.getElementById('adminGtpCode').value.trim().toUpperCase(),
kind: document.getElementById('adminGtpKind').value,
value: Number(document.getElementById('adminGtpValue').value),
scope_type: game ? game.type : (document.getElementById('adminGtpScopeType').value || null),
scope_slug: slug || null,
days: Number(document.getElementById('adminGtpDays').value) || 7,
max_uses: document.getElementById('adminGtpMax').value.trim() || null,
// Пусто — без ограничения на человека.
per_user: Math.max(0, parseInt(document.getElementById('adminGtpPerUser').value, 10) || 0),
};
adminApiFetch('/api/admin/game_topup/settings/promos', { method: 'POST', body: body })
.then(() => {
status.textContent = dict.admin_gtp_created.replace('{code}', body.code);
document.getElementById('adminGtpCode').value = '';
document.getElementById('adminGtpValue').value = '';
loadAdminGtPromos();
})
.catch(err => { status.textContent = err.message; });
});

document.getElementById('adminGtPromoList').addEventListener('click', (e) => {
const b = e.target.closest('[data-gtp-toggle]');
if (!b) return;
adminApiFetch('/api/admin/game_topup/settings/promos', { method: 'POST', body: { code: b.dataset.gtpToggle, active: b.dataset.gtpActive !== '1' } })
.then(() => loadAdminGtPromos())
.catch(err => showErrorToast(err));
});

// ---------------- Холды ----------------

function loadAdminHolds(){
adminApiFetch('/api/admin/holds')
.then(data => {
const list = document.getElementById('adminHoldsList');
const dict = I18N[currentLang] || I18N.ru;
const items = data.items || [];
if (!items.length){
list.innerHTML = `<div class="skins-empty skins-empty-sm">${dict.admin_holds_empty}</div>`;
return;
}
list.innerHTML = items.map(h => `
<div class="deal-card">
<div class="deal-info">
<div class="deal-title">${escapeHtml(h.username || String(h.user_id))}</div>
<div class="deal-meta">${formatCoins(h.held)}</div>
</div>
</div>`).join('');
})
.catch(() => {
document.getElementById('adminHoldsList').innerHTML = `<div class="skins-empty skins-empty-sm">${(I18N[currentLang] || I18N.ru).load_failed}</div>`;
});
}

// ---------------- Сводка (Обзор) ----------------

function adminStatusBoxHtml(value, label, attention){
return `<div class="admin-status-box${attention ? ' attention' : ''}">
<div class="admin-status-value">${value}</div>
<div class="admin-status-label">${label}</div>
</div>`;
}

function loadAdminStatus(){
const grid = document.getElementById('adminStatusGrid');
adminApiFetch('/api/admin/status')
.then(data => {
const dict = I18N[currentLang] || I18N.ru;
const gw = data.giveaway || {};
const gwLabel = gw.active ? dict.admin_status_gw_active : dict.admin_status_gw_idle;
grid.innerHTML = [
adminStatusBoxHtml(data.active_auctions, dict.admin_status_auctions, data.active_auctions > 0),
adminStatusBoxHtml(data.pending_proposals, dict.admin_status_proposals, data.pending_proposals > 0),
adminStatusBoxHtml(gwLabel, dict.admin_status_giveaway, gw.active),
adminStatusBoxHtml(data.active_deals, dict.admin_status_deals, false),
adminStatusBoxHtml(data.pending_topups, dict.admin_status_topups, data.pending_topups > 0),
adminStatusBoxHtml(data.pending_withdrawals, dict.admin_status_withdrawals, data.pending_withdrawals > 0),
].join('');
})
.catch(() => {
grid.innerHTML = `<div class="skins-empty skins-empty-sm">${(I18N[currentLang] || I18N.ru).load_failed}</div>`;
});
}

// ---------------- Статистика (живая) ----------------

function loadAdminStats(){
const grid = document.getElementById('adminStatsGrid');
adminApiFetch('/api/admin/stats')
.then(data => {
const dict = I18N[currentLang] || I18N.ru;
grid.innerHTML = [
adminStatusBoxHtml(data.total_users, dict.admin_stats_total_users, false),
adminStatusBoxHtml(data.new_today, dict.admin_stats_new_today, false),
adminStatusBoxHtml(data.active_today, dict.admin_stats_active_today, false),
adminStatusBoxHtml(data.active_week, dict.admin_stats_active_week, false),
adminStatusBoxHtml(data.active_listings, dict.admin_stats_listings, false),
adminStatusBoxHtml(data.sold_listings, dict.admin_stats_sold, false),
].join('');
})
.catch(() => {
grid.innerHTML = `<div class="skins-empty skins-empty-sm">${(I18N[currentLang] || I18N.ru).load_failed}</div>`;
});
}

function startAdminStatsLive(){
stopAdminStatsLive();
loadAdminStats();
if (isOwner){ loadAdminOverview(); loadAdminPnl(); }
// Обновляем не слишком часто — это счётчики за сутки/неделю,
// секундная точность не нужна, а лишние запросы ни к чему.
adminStatsLiveTimer = setInterval(loadAdminStats, 15000);
}

function stopAdminStatsLive(){
if (adminStatsLiveTimer){ clearInterval(adminStatsLiveTimer); adminStatsLiveTimer = null; }
}

// ---------------- «Обзор» (только владелец) ----------------
// GET /api/admin/overview?days=1 — поставщики, люди в боте, сегодня, лента продаж.
const ADMIN_OV_KINDS = { skins: '🔫', topup: '⚡', gifts: '💎', giftshop: '🎁', pro: '👑', promo: '📣' };

function ovShort(n){
const dict = I18N[currentLang] || I18N.ru;
const v = Math.abs(Number(n) || 0), sign = n < 0 ? '−' : '';
if (v >= 1e6) return sign + (v / 1e6).toFixed(v >= 1e8 ? 0 : 1).replace('.', ',') + ' ' + dict.admin_ov_mln;
if (v >= 1e3) return sign + Math.round(v / 1e3) + ' ' + dict.admin_ov_k;
return sign + Math.round(v);
}

let adminOvRaw = null;

function ovAgo(iso){
const dict = I18N[currentLang] || I18N.ru;
const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
if (min < 60) return dict.admin_ov_min.replace('{n}', min);
if (min < 48 * 60) return dict.admin_age_hours.replace('{n}', Math.floor(min / 60));
return dict.admin_age_days.replace('{n}', Math.floor(min / 1440));
}

// «Обзор» — только важное: поставщики и выплаты, люди в боте, сегодня, последние продажи.
// Оборот, прибыль и расходы — в «Деньги» → «Доходы и расходы».
function renderAdminOverview(raw){
adminOvRaw = raw;
const kinds = WORLD_KINDS[currentAdminWorld];
const dict = I18N[currentLang] || I18N.ru;
const box = document.getElementById('adminOvBody');
const pe = raw.people || {}, td = raw.today || {};
const prov = !kinds || currentAdminWorld === 'topup';
const providers = (prov ? raw.providers || [] : []).map(pr => {
const low = pr.usd != null && pr.low > 0 && pr.usd < pr.low;
return `<div class="adm-ov-prov${low ? ' low' : ''}"><small>${escapeHtml(pr.name)}</small><b>${pr.usd == null ? '—' : '$' + Number(pr.usd).toFixed(2)}</b><span>${escapeHtml(low ? dict.admin_ov_low : dict.admin_ov_ok)}</span></div>`;
}).join('');
const pay = raw.pending_payouts || {};
const orders = Object.entries(td.orders || {}).filter(([k]) => !kinds || kinds.includes(k));
const ordersTotal = orders.reduce((a, [, n]) => a + n, 0);
const byKind = raw.feed_by_kind || {};
const feed = kinds ? kinds.flatMap(k => byKind[k] || []).sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 6) : (raw.feed || []);
const kpi = (label, value, sub, cls) => `<div${cls ? ` class="${cls}"` : ''}><small>${label}</small><b>${escapeHtml(String(value))}</b>${sub ? `<i>${escapeHtml(sub)}</i>` : ''}</div>`;
box.innerHTML = `
${providers || !kinds ? `<div class="adm-ov-sub">${escapeHtml(dict.admin_ov_suppliers)}</div><div class="adm-ov-provs">${providers}${kinds ? '' : `<div class="adm-ov-prov"><small>${escapeHtml(dict.admin_ov_payouts)}</small><b>${ovShort(pay.sum)}</b><span>${escapeHtml(dict.admin_ov_payouts_n.replace('{n}', pay.count || 0))}</span></div>`}</div>` : ''}
<div class="adm-ov-sub">${escapeHtml(dict.admin_ov_people)}</div>
<div class="adm-ov-kpi adm-ov-ppl">
${kpi(`<span class="adm-ov-dot"></span>${escapeHtml(dict.admin_ov_online)}`, pe.online || 0, dict.admin_ov_online_sub.replace('{n}', pe.online_minutes || 15), 'hl')}
${kpi(escapeHtml(dict.admin_ov_active_today), pe.active_today || 0, '')}
${kpi(escapeHtml(dict.admin_ov_active_7d), pe.active_7d || 0, dict.admin_ov_total_users.replace('{n}', (pe.total || 0).toLocaleString('ru-RU')))}
${kpi(escapeHtml(dict.admin_ov_new_today), pe.new_today || 0, dict.admin_ov_new_7d.replace('{n}', pe.new_7d || 0))}
</div>
<div class="adm-ov-sub">${escapeHtml(dict.admin_ov_today_h)}</div>
<div class="adm-ov-kpi adm-ov-ppl">
${kpi(escapeHtml(dict.admin_ov_orders), ordersTotal, orders.map(([k, n]) => `${dict['admin_ov_kind_' + k] || k} ${n}`).join(' · '))}
${kinds && currentAdminWorld !== 'cs2' ? '' : kpi(escapeHtml(dict.admin_ov_disputes), td.disputes || 0, '', td.disputes ? 'warn' : '')}
</div>
<div class="adm-ov-sub">${escapeHtml(dict.admin_ov_feed)}</div>
<div class="adm-ov-feed">${feed.map(e => `<div><i>${ADMIN_OV_KINDS[e.kind] || '•'}</i><span class="n">${escapeHtml(e.title || dict['admin_ov_kind_' + e.kind] || '')}</span><span class="m${e.profit < 0 ? ' neg' : ''}">${e.profit < 0 ? '' : '+'}${escapeHtml(ovShort(e.profit))}</span><span class="t">${escapeHtml(ovAgo(e.at))}</span></div>`).join('') || `<div class="adm-ov-empty">${escapeHtml(dict.admin_ov_empty)}</div>`}</div>`;
}

// Цена звезды и комиссии для расчёта: свои — или примерные (подписано).
const ADMIN_OV_CALC = [['overview_star_cost_usd', 'admin_ov_star_cost', '0.001'], ['overview_pay_in_fee', 'admin_ov_pay_in', '0.1'], ['overview_payout_fee', 'admin_ov_payout', '0.1']];
function ovCalcHtml(cs, dict){
const custom = cs.custom || {};
return `<details class="adm-ov-calc"${Object.values(custom).some(v => !v) ? ' open' : ''}><summary>${escapeHtml(dict.admin_ov_calc)}</summary>
${ADMIN_OV_CALC.map(([key, label, step]) => `<label><span>${escapeHtml(dict[label])}${custom[key] ? '' : ` <i>${escapeHtml(dict.admin_ov_approx)}</i>`}</span>
<input type="number" inputmode="decimal" min="0" step="${step}" data-ov-calc="${key}" value="${cs[key] != null ? cs[key] : ''}"></label>`).join('')}
<div class="shop-hint">${escapeHtml(dict.admin_ov_calc_hint.replace('{n}', cs.star_cost_uzs || 0))}</div>
<button type="button" class="steam-link-btn u-mt8" id="adminOvCalcSave">${escapeHtml(dict.admin_ov_save)}</button></details>`;
}

document.addEventListener('click', (e) => {
const btn = e.target.closest('#adminOvCalcSave');
if (!btn) return;
const body = {};
document.querySelectorAll('[data-ov-calc]').forEach(inp => { body[inp.dataset.ovCalc] = inp.value.trim(); });
btn.disabled = true;
adminApiFetch('/api/admin/overview/settings', { method: 'POST', body })
.then(() => { showToast((I18N[currentLang] || I18N.ru).admin_ov_saved); loadAdminPnl(); })
.catch(err => showAlert(friendlyErrorMessage(err)))
.finally(() => { btn.disabled = false; });
});

// ---------- «Доходы и расходы» по направлениям ----------
// GET /api/admin/pnl?days= или ?from=&to= — у каждого направления оборот, расходы (слева) и доходы (справа).
// Направления раскрываются по одному, как разделы профиля.
let adminPnlDays = 7, adminPnlRaw = null, adminPnlRange = null, adminPnlOpen = '';
const ADMIN_PNL_ICON = { cs2: '🔫', nft: '💎', giftshop: '🎁', donate: '⚡', common: '🏢' };
const ADMIN_PNL_WORLD = { cs2: ['cs2'], gifts: ['nft', 'giftshop'], topup: ['donate'] };
const ADMIN_PNL_GROUP_ICON = { raffles: '🎉', star_refs: '👥', activity_gifts: '🏆', free_orders: '🎁' };

function pnlFull(n){ return (n < 0 ? '−' : '') + formatCoins(Math.abs(Math.round(n || 0))); }
// Точное число без валюты — в колонках (сокращение «1,2 млн» прятало разницу).
function pnlNum(n){ return Math.abs(Math.round(n || 0)).toLocaleString('ru-RU'); }
function pnlDate(iso){ const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' }); }

function pnlLines(rows, sign, dict){
if (!rows.length) return `<div class="adm-pnl-none">—</div>`;
return rows.map(r => {
const name = `${ADMIN_PNL_GROUP_ICON[r.key] ? ADMIN_PNL_GROUP_ICON[r.key] + ' ' : ''}${escapeHtml(dict['admin_pnl_l_' + r.key] || r.key)}<i>${r.count}</i>`;
const sum = `<b>${sign}${escapeHtml(pnlNum(r.amount))}</b>`;
if (!(r.items && r.items.length)) return `<div class="adm-pnl-line"><span>${name}</span>${sum}</div>`;
return `<details class="adm-pnl-line adm-pnl-grp"><summary><span>${name}</span>${sum}</summary><div class="adm-pnl-items">${r.items.map(it =>
`<div><span>${escapeHtml(it.label)}${it.count > 1 ? `<i>×${it.count}</i>` : ''}${it.at ? `<i>${escapeHtml(pnlDate(it.at))}</i>` : ''}</span><b>${sign}${escapeHtml(pnlNum(it.amount))}</b></div>`).join('')}</div></details>`;
}).join('');
}

function pnlInfo(sec, dict){
return (sec.info || []).filter(x => x.amount).map(x => (dict['admin_pnl_i_' + x.key] || x.key)
.replace('{sum}', pnlFull(x.amount)).replace('{stars}', (x.stars || 0).toLocaleString('ru-RU'))).join(' · ');
}

function pnlCard(sec, dict){
const neg = sec.net < 0, open = adminPnlOpen === sec.key, info = pnlInfo(sec, dict);
// У доната и подарков расходов нет (закупка — в наценке): одна колонка вместо пустой «−0».
const noExp = !sec.expense.length && sec.income.length, noInc = !sec.income.length && sec.expense.length;
return `<div class="pf-acc adm-pnl-acc${open ? ' open' : ''}" data-pnl-sec="${sec.key}">
<button type="button" class="pf-acc-hd" aria-expanded="${open}"><span class="adm-pnl-ico">${ADMIN_PNL_ICON[sec.key] || '•'}</span><span class="pf-acc-t">${escapeHtml(dict['admin_pnl_sec_' + sec.key] || sec.key)}</span>
<span class="adm-pnl-net${neg ? ' neg' : ''}">${neg ? '−' : '+'}${escapeHtml(pnlNum(sec.net))}</span><svg class="pf-acc-ch" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
<div class="pf-acc-bd"><div class="pf-acc-in"><div class="adm-pnl-body">
${sec.key === 'common' ? '' : `<div class="adm-pnl-gmv"><small>${escapeHtml(dict.admin_pnl_turnover)}</small><b>${escapeHtml(pnlFull(sec.gmv))}</b><span>${escapeHtml(dict.admin_pnl_orders.replace('{n}', sec.orders))}${info ? ' · ' + escapeHtml(info) : ''}</span></div>`}
<div class="adm-pnl-cols${noExp || noInc ? ' one' : ''}">
${noExp ? '' : `<div class="exp"><div class="adm-pnl-h">${escapeHtml(dict.admin_pnl_expense)}</div>${pnlLines(sec.expense, '−', dict)}<div class="adm-pnl-sum">−${escapeHtml(pnlNum(sec.expense_total))}</div></div>`}
${noInc ? '' : `<div class="inc"><div class="adm-pnl-h">${escapeHtml(dict.admin_pnl_income)}</div>${pnlLines(sec.income, '+', dict)}<div class="adm-pnl-sum">+${escapeHtml(pnlNum(sec.income_total))}</div></div>`}
</div>${(sec.notes || []).map(n => `<div class="adm-pnl-note">${escapeHtml((dict['admin_pnl_n_' + n.key] || n.key).replace('{n}', n.count).replace('{sum}', pnlFull(n.amount)))}</div>`).join('')}</div></div></div></div>`;
}

function renderAdminPnl(d){
adminPnlRaw = d;
const dict = I18N[currentLang] || I18N.ru;
const box = document.getElementById('adminPnlBody');
if (!box) return;
const only = ADMIN_PNL_WORLD[currentAdminWorld];
const secs = (d.sections || []).filter(x => !only || only.includes(x.key));
const t = d.total || {}, cs = d.cost_settings || {};
const starWarn = cs.gift_shop_rate && cs.star_cost_uzs > cs.gift_shop_rate;
const period = d.from && d.to ? (d.from === d.to ? pnlDate(d.from + 'T12:00:00') : `${pnlDate(d.from + 'T12:00:00')} — ${pnlDate(d.to + 'T12:00:00')}`) : '';
box.innerHTML = `${only ? '' : `<div class="adm-pnl-total${t.net < 0 ? ' neg' : ''}">
<div><small>${escapeHtml(dict.admin_pnl_turnover)}${period ? ' · ' + escapeHtml(period) : ''}</small><b>${escapeHtml(pnlFull(t.gmv))}</b></div>
<div class="row"><span>${escapeHtml(dict.admin_pnl_expense)} <b class="neg">−${escapeHtml(pnlFull(t.expense))}</b></span><span>${escapeHtml(dict.admin_pnl_income)} <b class="pos">+${escapeHtml(pnlFull(t.income))}</b></span></div>
<div class="res"><span>${escapeHtml(dict.admin_pnl_result)}</span><b>${t.net < 0 ? '' : '+'}${escapeHtml(pnlFull(t.net))}</b></div></div>`}
<div class="adm-pnl-list">${secs.map(x => pnlCard(x, dict)).join('')}</div>
${starWarn ? `<div class="adm-ov-warn">${escapeHtml(dict.admin_ov_star_warn.replace('{sell}', cs.gift_shop_rate).replace('{cost}', cs.star_cost_uzs))}</div>` : ''}
${d.rate_known ? '' : `<div class="shop-hint u-mt8">${escapeHtml(dict.admin_ov_no_rate)}</div>`}
${ovCalcHtml(cs, dict)}`;
}

function loadAdminPnl(){
const box = document.getElementById('adminPnlBody');
if (!box) return;
const q = adminPnlRange ? `from=${adminPnlRange.from}&to=${adminPnlRange.to}` : 'days=' + adminPnlDays;
adminApiFetch('/api/admin/pnl?' + q)
.then(renderAdminPnl)
.catch(err => { box.innerHTML = `<div class="skins-empty skins-empty-sm">${escapeHtml(friendlyErrorMessage(err))}</div>`; });
}

function pnlToday(){ const d = new Date(Date.now() + 5 * 3600e3); return d.toISOString().slice(0, 10); }   // по Ташкенту

document.getElementById('adminPnlSeg').addEventListener('click', (e) => {
const b = e.target.closest('[data-pnl-days], [data-pnl-range]');
if (!b) return;
document.querySelectorAll('#adminPnlSeg button').forEach(x => x.classList.toggle('on', x === b));
const range = document.getElementById('adminPnlRange');
if (b.dataset.pnlRange != null){
range.hidden = false;
const from = document.getElementById('adminPnlFrom'), to = document.getElementById('adminPnlTo');
to.max = from.max = pnlToday();
if (!to.value) to.value = pnlToday();
if (!from.value){ const f = new Date(Date.now() + 5 * 3600e3 - 29 * 864e5); from.value = f.toISOString().slice(0, 10); }
adminPnlRange = { from: from.value, to: to.value };
} else {
range.hidden = true;
adminPnlRange = null;
adminPnlDays = Number(b.dataset.pnlDays);
}
loadAdminPnl();
});

document.getElementById('adminPnlRange').addEventListener('change', () => {
const from = document.getElementById('adminPnlFrom').value, to = document.getElementById('adminPnlTo').value;
if (!from || !to) return;
adminPnlRange = from <= to ? { from, to } : { from: to, to: from };
loadAdminPnl();
});

// Одно направление открыто — остальные закрываются (как разделы профиля).
document.getElementById('adminPnlBody').addEventListener('click', (e) => {
const hd = e.target.closest('.adm-pnl-acc > .pf-acc-hd');
if (!hd) return;
const it = hd.parentElement;
const open = !it.classList.contains('open');
it.parentElement.querySelectorAll('.adm-pnl-acc').forEach(x => {
const on = x === it && open;
x.classList.toggle('open', on);
x.querySelector('.pf-acc-hd').setAttribute('aria-expanded', on ? 'true' : 'false');
});
adminPnlOpen = open ? it.dataset.pnlSec : '';
});

function loadAdminOverview(){
const box = document.getElementById('adminOvBody');
if (!box) return;
adminApiFetch('/api/admin/overview?days=1')
.then(renderAdminOverview)
.catch(err => { box.innerHTML = `<div class="skins-empty skins-empty-sm">${escapeHtml(friendlyErrorMessage(err))}</div>`; });
}

// ---------------- Список сохранённых premium-эмодзи (общий пикер) ----------------

let savedEmojisList = [];

function renderEmojiInsertRow(rowId, textareaId){
const row = document.getElementById(rowId);
if (!row) return;
if (!savedEmojisList.length){
row.innerHTML = '';
return;
}
row.innerHTML = savedEmojisList.map(e =>
`<button type="button" class="admin-emoji-insert-btn" data-insert-emoji="${escapeHtml(e.emoji_char)}" data-target="${textareaId}">${escapeHtml(e.emoji_char)}</button>`
).join('');
}

document.addEventListener('click', (e) => {
const btn = e.target.closest('[data-insert-emoji]');
if (!btn) return;
const ta = document.getElementById(btn.dataset.target);
if (!ta) return;
const start = ta.selectionStart || 0;
const end = ta.selectionEnd || 0;
const char = btn.dataset.insertEmoji;
ta.value = ta.value.slice(0, start) + char + ta.value.slice(end);
const newPos = start + char.length;
ta.focus();
ta.setSelectionRange(newPos, newPos);
});

function renderPostPreview(boxId, text){
const box = document.getElementById(boxId);
if (!text || !text.trim()){
box.style.display = 'none';
return;
}
box.textContent = text;
box.style.display = '';
}

document.getElementById('aPreviewBtn').addEventListener('click', () => {
renderPostPreview('aPreviewBox', document.getElementById('aCustomPostText').value);
});

function populateEmojiSelect(selectId, selectedEmojiId){
const el = document.getElementById(selectId);
const dict = I18N[currentLang] || I18N.ru;
const current = selectedEmojiId || '';
el.innerHTML = `<option value="" data-char="">${dict.admin_emoji_none}</option>` +
savedEmojisList.map(e => `<option value="${e.emoji_id}" data-char="${escapeHtml(e.emoji_char)}">${escapeHtml(e.emoji_char)} — ${e.emoji_id}</option>`).join('');
el.value = current;
}

function getSelectedEmoji(selectId){
const el = document.getElementById(selectId);
const opt = el.options[el.selectedIndex];
return {
emoji_id: el.value || '',
emoji_char: opt ? (opt.dataset.char || '') : '',
};
}

function loadSavedEmojis(preselectAuction){
adminApiFetch('/api/admin/emojis')
.then(data => {
savedEmojisList = data.items || [];
populateEmojiSelect('aEmoji', preselectAuction);
renderEmojiInsertRow('aEmojiInsertRow', 'aCustomPostText');
})
.catch(() => {});
}

// ---------- приз розыгрыша из инвентаря ----------
// Кнопка открывает то же окно инвентаря Steam, что и при выставлении
// лота, но в режиме выбора приза: нажатый предмет становится призом.
let adminGwPrizeSkin = null;

function setAdminGwPrizeSkin(ps){
adminGwPrizeSkin = ps && ps.title ? ps : null;
const box = document.getElementById('adminGwPrizeSkin');
if (!adminGwPrizeSkin){
box.style.display = 'none';
box.innerHTML = '';
updateAdminGwMediaHint();
return;
}
box.innerHTML = prizeSkinHtml(adminGwPrizeSkin, true);
box.style.display = '';
document.getElementById('adminGwStatus').textContent = '';   // «выбери приз» больше не нужно
const titleInput = document.getElementById('adminRfTitle');
if (!titleInput.value.trim() || titleInput.dataset.auto === '1'){
titleInput.value = adminGwPrizeSkin.title.slice(0, 100);
titleInput.dataset.auto = '1';
}
updateAdminGwMediaHint();
}

document.getElementById('adminGwPrizeSkin').addEventListener('click', (e) => {
if (e.target.closest('[data-gps-clear]')) setAdminGwPrizeSkin(null);
});

document.getElementById('adminRfTitle').addEventListener('input', (e) => {
e.target.dataset.auto = '';
});

document.getElementById('adminGwPickPrizeBtn').addEventListener('click', () => {
if (!tg || !tg.initData) return;
inventoryPickHandler = (item) => {
setAdminGwPrizeSkin({
title: (item.stattrak ? 'StatTrak™ ' : '') + (item.title || ''),
photo_url: item.photo_url || null,
float_value: item.float_value ?? null,
wear: item.wear || null,
stattrak: !!item.stattrak,
rarity: item.rarity || null,
});
};
openInventory();
});

// ---------- GIF с 3D-рендером приза ----------
// Рендерим здесь и загружаем боту перед запуском: GIF показывается на
// странице розыгрыша, в приглашениях и в посте.
let adminGwGif = null; // { key, bytes }

function adminGwPrizeEntry(){
if (!adminGwPrizeSkin || typeof loadModelIndex !== 'function') return Promise.resolve(null);
return loadModelIndex().then(map => map[modelIndexKey(adminGwPrizeSkin.title)] || null);
}

function updateAdminGwMediaHint(){
const dict = I18N[currentLang] || I18N.ru;
const hint = document.getElementById('adminGwMediaHint');
if (!document.getElementById('adminRfUseGif').checked){ hint.textContent = ''; return; }
if (!adminGwPrizeSkin){ hint.textContent = dict.admin_gw_media_need_prize; return; }
adminGwPrizeEntry().then(entry => {
hint.textContent = entry ? dict.admin_gw_media_hint_gif : dict.admin_gw_media_no_3d;
});
}

document.getElementById('adminRfUseGif').addEventListener('change', updateAdminGwMediaHint);

// Возвращает true, если GIF загружен боту.
function ensureAdminGwGif(status){
const dict = I18N[currentLang] || I18N.ru;
if (!document.getElementById('adminRfUseGif').checked || !adminGwPrizeSkin) return Promise.resolve(false);
const key = JSON.stringify([adminGwPrizeSkin.title, adminGwPrizeSkin.float_value]);
return adminGwPrizeEntry().then(entry => {
if (!entry) return null;
if (adminGwGif && adminGwGif.key === key) return adminGwGif.bytes;
return render3DGif(entry, Number(adminGwPrizeSkin.float_value) || 0, adminGwPrizeSkin.title,
p => { status.textContent = dict.share_gif_preparing.replace('{p}', Math.round(p * 100)); }, adminGwPrizeSkin.pattern, false, adminGwPrizeSkin.stickers)
.then(bytes => { adminGwGif = { key, bytes }; return bytes; });
})
.then(bytes => {
if (!bytes) return false;
const preview = document.getElementById('adminGwGifPreview');
preview.src = URL.createObjectURL(new Blob([bytes], { type: 'image/gif' }));
preview.style.display = '';
status.textContent = '...';
return adminApiFetch('/api/admin/giveaway/gif', { method: 'POST', body: { gif_base64: bytesToBase64(bytes) } })
.then(() => true);
});
}

// ---------- очистка истории ----------
document.querySelectorAll('[data-clear-history]').forEach(btn => {
btn.addEventListener('click', () => {
const dict = I18N[currentLang] || I18N.ru;
const type = btn.dataset.clearHistory;
showConfirm(type === 'auction' ? dict.admin_history_clear_confirm_auction : dict.admin_history_clear_confirm_giveaway, () => {
adminApiFetch('/api/admin/events/history/clear', { method: 'POST', body: { event_type: type } })
.then(() => {
showToast(dict.status_done_ok);
loadAdminEventsHistory();
if (type === 'giveaway') loadAdminGiveawayPanel();
})
.catch(err => showErrorToast(err));
});
});
});

// ---------- розыгрыш: текущий, запуск, история ----------

let adminRfTimer = null;

function adminRfStatusLabel(status){
const dict = I18N[currentLang] || I18N.ru;
return status === 'finished' ? dict.admin_rf_status_finished
: status === 'cancelled' ? dict.admin_rf_status_cancelled : status;
}

function renderAdminRaffleActive(data){
const dict = I18N[currentLang] || I18N.ru;
const box = document.getElementById('adminRfActive');
const a = data.active;
if (adminRfTimer){ clearInterval(adminRfTimer); adminRfTimer = null; }
document.getElementById('adminRfCreate').style.display = a ? 'none' : '';
const nowRow = document.getElementById('adminNowRf');
if (!a){
box.innerHTML = `<div class="shop-hint" style="margin-bottom:10px;">${dict.admin_rf_none}</div>`;
if (nowRow) nowRow.innerHTML = '';
return;
}
// Витрина 26: идущая раздача — строкой в «Идёт сейчас»; нажатие — страница раздачи.
if (nowRow) nowRow.innerHTML = `<button type="button" class="adm-now-row" data-open-page="adminGiveawaySection">
<span class="adm-now-ico" aria-hidden="true">🎁</span>
<span class="adm-person-txt"><b>${escapeHtml(a.title)}</b><small><span class="adm-live-dot" aria-hidden="true"></span>${escapeHtml(dict.admin_now_giveaway.replace('{p}', a.participants).replace('{t}', a.tickets))}</small></span>
<span class="adm-now-left">${escapeHtml(dict.admin_rf_left)} <b id="adminNowRfLeft">—</b></span>
<span class="admin-task-chev" aria-hidden="true"></span></button>`;
const participants = data.participants || [];
box.innerHTML = `<div class="admin-rf-active">
<div class="admin-rf-title">🎁 ${escapeHtml(a.title)}</div>
<div class="shop-hint">${dict.admin_rf_left} <b id="adminRfLeft">—</b></div>
<div class="shop-hint">${dict.admin_rf_counts.replace('{p}', a.participants).replace('{t}', a.tickets).replace('{w}', data.pending_invites || 0)}</div>
<div class="edit-row" style="margin-top:8px;">
<button type="button" class="steam-link-btn" id="adminRfFinishBtn">${dict.admin_rf_finish_now}</button>
<button type="button" class="steam-link-btn secondary" id="adminRfCancelBtn">${dict.admin_rf_cancel}</button>
</div>
<div class="edit-status" id="adminRfActiveStatus"></div>
<div class="profile-section-title" style="font-size:13px; margin-top:12px;">${dict.admin_gw_participants}</div>
${participants.length ? participants.map(p => `<div class="history-row"><span class="history-row-note">#${p.entry} ${escapeHtml(p.username || String(p.user_id))}</span><span>👥 ${p.invites} · 🎟 ${p.tickets}</span></div>`).join('')
: `<div class="skins-empty skins-empty-sm">${dict.admin_gw_no_participants}</div>`}
</div>`;
const tick = () => {
const el = document.getElementById('adminRfLeft');
if (!el){ clearInterval(adminRfTimer); return; }
el.textContent = formatRaffleLeft(new Date(a.ends_at).getTime() - Date.now());
const nowLeft = document.getElementById('adminNowRfLeft');
if (nowLeft) nowLeft.textContent = el.textContent;
};
tick();
adminRfTimer = setInterval(tick, 1000);
document.getElementById('adminRfFinishBtn').onclick = () => {
showConfirm(dict.admin_rf_confirm_finish, () => {
const status = document.getElementById('adminRfActiveStatus');
status.textContent = '...';
adminApiFetch('/api/admin/giveaway/finish_now', { method: 'POST' })
.then(res => {
const r = res.raffle || {};
showToast(r.winner ? `${dict.admin_gw_winner_is} ${r.winner}` : dict.status_done_ok);
loadAdminGiveawayPanel(); loadAdminStatus();
if (typeof loadRaffle === 'function') loadRaffle();
})
.catch(err => { status.textContent = friendlyErrorMessage(err); });
});
};
document.getElementById('adminRfCancelBtn').onclick = () => {
showConfirm(dict.admin_rf_confirm_cancel, () => {
adminApiFetch('/api/admin/giveaway/cancel', { method: 'POST' })
.then(() => { showToast(dict.status_done_ok); loadAdminGiveawayPanel(); loadAdminStatus(); })
.catch(err => showErrorToast(err));
});
};
}

let adminRfHistoryRaw = null;
function renderAdminRaffleHistory(items){
adminRfHistoryRaw = items;
// В мире — только его раздачи.
if (items && typeof currentAdminWorld !== 'undefined' && currentAdminWorld !== 'all') items = items.filter(h => (h.world || 'cs2') === currentAdminWorld);
const dict = I18N[currentLang] || I18N.ru;
const box = document.getElementById('adminGiveawayHistoryList');
if (!items || !items.length){
box.innerHTML = `<div class="skins-empty skins-empty-sm">${dict.admin_rf_history_empty}</div>`;
return;
}
box.innerHTML = items.map(h => `
<div class="deal-card" style="flex-direction:column; align-items:stretch;">
<div class="deal-info">
<div class="deal-title">#${h.id} ${escapeHtml(h.title)}</div>
<div class="deal-meta">${adminRfStatusLabel(h.status)} · 👥 ${h.participants} · 🎟 ${h.tickets}</div>
${h.winner ? `<div class="deal-meta">🏆 ${escapeHtml(h.winner)}${h.winner_id ? ' · ID ' + h.winner_id : ''}</div>` : ''}
<div class="deal-meta">${formatHistoryDate(h.drawn_at || h.ends_at)}</div>
${h.winner_id ? (h.delivered
? `<div class="deal-meta">✅ ${dict.admin_rf_delivered}</div>`
: `<button type="button" class="steam-link-btn secondary" style="margin-top:6px;" data-rf-delivered="${h.id}">${dict.admin_rf_mark_delivered}</button>`) : ''}
</div>
</div>`).join('');
}

document.getElementById('adminGiveawayHistoryList').addEventListener('click', (e) => {
const btn = e.target.closest('[data-rf-delivered]');
if (!btn) return;
btn.disabled = true;
adminApiFetch('/api/admin/giveaway/delivered', { method: 'POST', body: { id: Number(btn.dataset.rfDelivered) } })
.then(() => { showToast((I18N[currentLang] || I18N.ru).status_done_ok); loadAdminGiveawayPanel(); })
.catch(err => { btn.disabled = false; showErrorToast(err); });
});

function loadAdminGiveawayPanel(){
adminApiFetch('/api/admin/giveaway')
.then(data => {
renderAdminRaffleActive(data);
renderAdminRaffleHistory(data.history);
})
.catch(() => {});
}

document.getElementById('adminGwStartBtn').addEventListener('click', () => {
const dict = I18N[currentLang] || I18N.ru;
const status = document.getElementById('adminGwStatus');
const btn = document.getElementById('adminGwStartBtn');
const title = document.getElementById('adminRfTitle').value.trim();
const hours = Number(document.getElementById('adminRfDays').value || 0) * 24
+ Number(document.getElementById('adminRfHours').value || 0);
const stars = Math.max(0, Math.floor(Number(document.getElementById('adminRfStars').value) || 0));
const err1 = rfCheckStep(1);
if (err1){ status.textContent = err1; return; }
if (!(hours > 0)){ status.textContent = dict.admin_rf_need_duration; return; }
const post = document.getElementById('adminRfPost').checked;
const media = document.getElementById('adminGwPostMedia').value;
btn.disabled = true;
status.textContent = '...';
ensureAdminGwGif(status)
.then(hasGif => adminApiFetch('/api/admin/giveaway/create', {
method: 'POST',
body: {
title: title || undefined,
prize_skin: rfPrizeType === 'skin' ? adminGwPrizeSkin : null,
world: typeof currentAdminWorld !== 'undefined' && currentAdminWorld !== 'all' ? currentAdminWorld : ({ skin: 'cs2', stars: 'topup', nft: 'gifts', gift: 'gifts' })[rfPrizeType],
prize_type: rfPrizeType,
prize_nft_id: rfPrizeType === 'nft' && rfNft ? rfNft.id : undefined,
prize_gift_id: rfPrizeType === 'gift' && rfGift ? rfGift.id : undefined,
prize_value: Number(document.getElementById('adminRfValue').value) || null,
hours,
use_gif: hasGif,
post_to_channels: post,
require_sub: document.getElementById('adminRfRequireSub').checked,
prize_stars: rfPrizeType === 'stars' ? (stars || null) : null,
winners: Number(document.getElementById('adminRfWinners').value) || 1,
invites: Number(document.getElementById('adminRfInvites').value) || 1,
invite_target: document.getElementById('adminRfTarget').value,
post_media: media === 'gif' && !hasGif ? 'card' : media,
}
}))
.then(res => {
status.textContent = res.post_failed ? dict.admin_rf_post_failed : dict.status_done_ok;
clearRfDraft();
rfNft = null; rfGift = null; rfPrizeOptions = null;
setAdminGwPrizeSkin(null);
document.getElementById('adminRfTitle').value = '';
document.getElementById('adminRfValue').value = '';
document.getElementById('adminRfStars').value = '';
document.getElementById('adminGwGifPreview').style.display = 'none';
loadAdminGiveawayPanel(); loadAdminStatus();
if (typeof loadRaffle === 'function') loadRaffle();
})
.catch(err => { status.textContent = friendlyErrorMessage(err); })
.finally(() => { btn.disabled = false; });
});

// ---------------- Новый розыгрыш: 4 шага ----------------
// Приз → Условия → Время и анонс → Запуск (предпросмотр как у участника и
// проверки). Поля и запуск — те же, что раньше (adminGwStartBtn). Черновик
// полей — в памяти телефона (adm_rf_draft), приз из инвентаря — нет.
const RF_FIELDS = ['adminRfTitle', 'adminRfValue', 'adminRfStars', 'adminRfWinners', 'adminRfInvites', 'adminRfTarget',
'adminRfDays', 'adminRfHours', 'adminRfUseGif', 'adminRfRequireSub', 'adminRfPost', 'adminGwPostMedia'];
const RF_DRAFT_KEY = 'adm_rf_draft';
let rfStep = 1;

function rfVal(id){ return document.getElementById(id).value.trim(); }
function rfHours(){ return Number(rfVal('adminRfDays') || 0) * 24 + Number(rfVal('adminRfHours') || 0); }

// Конец розыгрыша по Ташкенту: «пт, 05.12 в 21:30».
function rfEndAt(hours){
const end = new Date(Date.now() + hours * 3600000);
const local = new Date(end.getTime() + (end.getTimezoneOffset() + 300) * 60000);
const lang = currentLang === 'en' ? 'en-GB' : (currentLang === 'uz' ? 'uz-UZ' : 'ru-RU');
let wd = '';
try { wd = local.toLocaleDateString(lang, { weekday: 'short' }); } catch (_) {}
const pad = n => String(n).padStart(2, '0');
return { hour: local.getHours(), text: `${wd ? wd + ', ' : ''}${pad(local.getDate())}.${pad(local.getMonth() + 1)} · ${pad(local.getHours())}:${pad(local.getMinutes())}` };
}

function renderRfEnd(){
const dict = I18N[currentLang] || I18N.ru;
const h = rfHours();
document.getElementById('adminRfEndAt').textContent = h > 0 ? dict.admin_rf_ends.replace('{when}', rfEndAt(h).text) : '';
}

// ---------- тип приза по миру: CS2 — скин, Пополнения — Stars, Подарки — NFT / подарок ----------
const RF_TYPES_BY_WORLD = { all: ['skin', 'stars', 'nft', 'gift'], cs2: ['skin'], topup: ['stars'], gifts: ['nft', 'gift'] };
let rfPrizeType = 'skin';
let rfNft = null, rfGift = null, rfPrizeOptions = null;
function rfWorldTypes(){ return RF_TYPES_BY_WORLD[typeof currentAdminWorld !== 'undefined' ? currentAdminWorld : 'all'] || RF_TYPES_BY_WORLD.all; }
function setRfPrizeType(type){
const types = rfWorldTypes();
rfPrizeType = types.includes(type) ? type : types[0];
document.querySelectorAll('#adminRfPrizeType [data-rf-ptype]').forEach(b => {
b.hidden = !types.includes(b.dataset.rfPtype);
b.classList.toggle('on', b.dataset.rfPtype === rfPrizeType);
});
document.getElementById('adminRfPrizeType').classList.toggle('single', types.length < 2);
document.getElementById('adminRfSkinField').hidden = rfPrizeType !== 'skin';
document.getElementById('adminRfStarsField').hidden = rfPrizeType !== 'stars';
document.getElementById('adminRfNftGrid').hidden = rfPrizeType !== 'nft';
document.getElementById('adminRfGiftGrid').hidden = rfPrizeType !== 'gift';
// Один NFT — один победитель.
const w = document.getElementById('adminRfWinners');
if (rfPrizeType === 'nft'){ w.value = 1; w.disabled = true; } else w.disabled = false;
if (rfPrizeType === 'nft' || rfPrizeType === 'gift') loadRfPrizeOptions();
}
function loadRfPrizeOptions(){
if (rfPrizeOptions){ renderRfPrizeOptions(); return; }
const dict = I18N[currentLang] || I18N.ru;
['adminRfNftGrid', 'adminRfGiftGrid'].forEach(id => { document.getElementById(id).innerHTML = `<div class="shop-hint">${escapeHtml(dict.loading)}</div>`; });
adminApiFetch('/api/admin/giveaway/prize_options')
.then(d => { rfPrizeOptions = d || { nfts: [], gifts: [] }; renderRfPrizeOptions(); })
.catch(err => { ['adminRfNftGrid', 'adminRfGiftGrid'].forEach(id => { document.getElementById(id).innerHTML = `<div class="shop-hint">${escapeHtml(friendlyErrorMessage(err))}</div>`; }); });
}
function renderRfPrizeOptions(){
const dict = I18N[currentLang] || I18N.ru;
const o = rfPrizeOptions || { nfts: [], gifts: [] };
document.getElementById('adminRfNftGrid').innerHTML = (o.nfts || []).length
? o.nfts.map(n => `<button type="button" class="rf-pcard${rfNft && rfNft.id === n.id ? ' on' : ''}" data-rf-nft="${n.id}">${n.image ? `<img src="${escapeHtml(n.image)}" alt="" loading="lazy">` : '<span>💎</span>'}<b>${escapeHtml(n.title)}</b><small>${escapeHtml(n.model || '')}</small></button>`).join('')
: `<div class="shop-hint">${escapeHtml(dict.admin_rf_no_nft)}</div>`;
document.getElementById('adminRfGiftGrid').innerHTML = (o.gifts || []).length
? o.gifts.map(g => `<button type="button" class="rf-pcard${rfGift && rfGift.id === g.id ? ' on' : ''}" data-rf-gift="${escapeHtml(g.id)}"><img src="${escapeHtml(API_BASE + g.img)}" alt="" loading="lazy" onerror="this.replaceWith(document.createTextNode('${escapeHtml(g.emoji || '🎁')}'))"><b>${escapeHtml(g.name || '')}</b><small>${g.stars} ⭐</small></button>`).join('')
: `<div class="shop-hint">${escapeHtml(dict.admin_rf_no_gifts)}</div>`;
}
document.getElementById('adminRfPrizeType').addEventListener('click', (e) => {
const b = e.target.closest('[data-rf-ptype]');
if (b) { setRfPrizeType(b.dataset.rfPtype); saveRfDraft(); }
});
['adminRfNftGrid', 'adminRfGiftGrid'].forEach(id => document.getElementById(id).addEventListener('click', (e) => {
const n = e.target.closest('[data-rf-nft]'), g = e.target.closest('[data-rf-gift]');
const o = rfPrizeOptions || {};
const title = document.getElementById('adminRfTitle');
if (n){ rfNft = (o.nfts || []).find(x => String(x.id) === n.dataset.rfNft) || null; if (rfNft && (!title.value.trim() || title.dataset.auto === '1')){ title.value = rfNft.title; title.dataset.auto = '1'; } }
if (g){ rfGift = (o.gifts || []).find(x => x.id === g.dataset.rfGift) || null; if (rfGift && (!title.value.trim() || title.dataset.auto === '1')){ title.value = `${rfGift.emoji || '🎁'} ${rfGift.name}`; title.dataset.auto = '1'; } }
document.getElementById('adminGwStatus').textContent = '';
renderRfPrizeOptions();
}));

function rfCheckStep(n){
const dict = I18N[currentLang] || I18N.ru;
if (n === 1 && rfPrizeType === 'nft' && !rfNft) return dict.admin_rf_need_nft;
if (n === 1 && rfPrizeType === 'gift' && !rfGift) return dict.admin_rf_need_gift;
if (n === 1 && rfPrizeType === 'stars' && !(Number(rfVal('adminRfStars')) > 0)) return dict.admin_rf_need_stars;
if (n === 1 && rfPrizeType === 'skin' && !adminGwPrizeSkin && !rfVal('adminRfTitle')) return dict.admin_gw_media_need_prize;
if (n === 3 && !(rfHours() > 0)) return dict.admin_rf_need_duration;
return '';
}

function renderRfPreview(){
const dict = I18N[currentLang] || I18N.ru;
const stars = Math.max(0, Math.floor(Number(rfVal('adminRfStars')) || 0));
const title = rfVal('adminRfTitle') || (adminGwPrizeSkin && adminGwPrizeSkin.title) || (stars ? stars + ' ⭐ Stars' : '');
const gif = document.getElementById('adminGwGifPreview');
const img = rfPrizeType === 'nft' && rfNft && rfNft.image ? rfNft.image
: rfPrizeType === 'gift' && rfGift ? API_BASE + rfGift.img
: (rfPrizeType === 'skin' ? (gif && gif.style.display !== 'none' && gif.src ? gif.src : (adminGwPrizeSkin && adminGwPrizeSkin.photo_url) || '') : '');
const winners = Number(rfVal('adminRfWinners')) || 1, invites = Number(rfVal('adminRfInvites')) || 1;
const hours = rfHours(), value = Number(rfVal('adminRfValue')) || 0;
const pad = n => String(n).padStart(2, '0');
const cells = [[Math.floor(hours / 24), dict.admin_rf_cd_days], [hours % 24, dict.admin_rf_cd_hours], [0, dict.admin_rf_cd_min]];
document.getElementById('adminRfPreview').innerHTML = `
<div class="rf-pv-top">${img ? `<img class="rf-pv-img${rfPrizeType === 'nft' ? ' is-nft' : ''}" src="${escapeHtml(img)}" alt="">` : (rfPrizeType === 'nft' ? '<div class="rf-pv-star">💎</div>' : `<div class="rf-pv-star">⭐<b>${stars || ''}</b></div>`)}
<img class="rf-pv-shady" src="logo-120.webp" alt="">
<span class="rf-pv-lab">🎁 ${escapeHtml(dict.admin_rf_pv_label)}</span>${value ? `<span class="rf-pv-val">≈ ${escapeHtml(formatCoins(value))}</span>` : ''}
<i class="rf-cf" style="left:12%;top:22%;background:#E879F9"></i><i class="rf-cf" style="left:22%;top:72%;background:#FBBF24"></i><i class="rf-cf" style="left:82%;top:18%;background:#4ADE80"></i><i class="rf-cf" style="left:64%;top:78%;background:#38BDF8"></i></div>
<div class="rf-pv-body"><b class="rf-pv-title">${escapeHtml(title || '—')}</b>
<div class="rf-pv-meta">${escapeHtml(dict.admin_rf_pv_meta.replace('{w}', winners).replace('{n}', invites))}</div>
<div class="rf-pv-cd">${cells.map(([n, l]) => `<div><b>${pad(n)}</b><small>${escapeHtml(l)}</small></div>`).join('')}</div>
<div class="rf-pv-inv"><span>${escapeHtml(dict.admin_rf_pv_friends)}</span><em><i></i></em><b>0 / ${invites}</b></div></div>`;
// Проверки: ✓ — всё хорошо, ! — стоит посмотреть.
const checks = [];
if (rfPrizeType === 'nft' && rfNft) checks.push(['ok', dict.admin_rf_chk_nft]);
else if (rfPrizeType === 'gift' && rfGift) checks.push(['ok', dict.admin_rf_chk_gift.replace('{n}', rfGift.stars * (Number(rfVal('adminRfWinners')) || 1))]);
else if (adminGwPrizeSkin && rfPrizeType === 'skin') checks.push(['ok', dict.admin_rf_chk_skin]);
else if (stars) checks.push(['ok', dict.admin_rf_chk_stars.replace('{n}', stars)]);
else checks.push(['warn', dict.admin_rf_chk_manual]);
checks.push(['ok', dict.admin_rf_chk_free]);
if (!value && !stars) checks.push(['warn', dict.admin_rf_chk_no_value]);
if (hours > 0){
const end = rfEndAt(hours);
checks.push(end.hour < 9 ? ['warn', dict.admin_rf_chk_night.replace('{when}', end.text)] : ['ok', dict.admin_rf_ends.replace('{when}', end.text)]);
}
checks.push(document.getElementById('adminRfPost').checked ? ['ok', dict.admin_rf_chk_post] : ['warn', dict.admin_rf_chk_no_post]);
if (document.getElementById('adminRfRequireSub').checked) checks.push(['ok', dict.admin_rf_chk_sub]);
document.getElementById('adminRfChecks').innerHTML = checks.map(([k, t]) => `<div class="${k}"><i>${k === 'ok' ? '✓' : '!'}</i><span>${escapeHtml(t)}</span></div>`).join('');
}

function showRfStep(n){
rfStep = n;
document.querySelectorAll('#adminRfCreate [data-rf-step]').forEach(el => { el.hidden = Number(el.dataset.rfStep) !== n; });
document.querySelectorAll('#adminRfSteps [data-rf-go]').forEach(b => {
const k = Number(b.dataset.rfGo);
b.classList.toggle('done', k < n);
b.classList.toggle('on', k === n);
const i = b.querySelector('i');
if (i) i.textContent = k < n ? '✓' : String(k);
});
document.querySelectorAll('#adminRfSteps b').forEach((line, i) => line.classList.toggle('done', i + 1 < n));
document.getElementById('adminRfBack').hidden = n === 1;
document.getElementById('adminRfNext').hidden = n === 4;
document.getElementById('adminGwStartBtn').hidden = n !== 4;
document.getElementById('adminGwStatus').textContent = '';
if (n === 3) renderRfEnd();
if (n === 4) renderRfPreview();
saveRfDraft();
}

// Вперёд — только через проверку шагов, которые пропускаем; назад — всегда.
function goRfStep(n){
for (let k = rfStep; k < n; k++){
const err = rfCheckStep(k);
if (err){
if (k !== rfStep) showRfStep(k);
document.getElementById('adminGwStatus').textContent = err;
if (typeof dgShake === 'function') dgShake(document.getElementById('adminRfNext'));
return;
}
}
showRfStep(n);
const sec = document.getElementById('adminGiveawaySection');
if (sec && sec.getBoundingClientRect().top < 0) sec.scrollIntoView({ block: 'start', behavior: 'smooth' });
}

function saveRfDraft(){
const values = {};
RF_FIELDS.forEach(id => { const el = document.getElementById(id); values[id] = el.type === 'checkbox' ? el.checked : el.value; });
const empty = !values.adminRfTitle && !values.adminRfValue && !values.adminRfStars && !values.adminRfDays && !values.adminRfHours;
try {
if (empty) localStorage.removeItem(RF_DRAFT_KEY);
else localStorage.setItem(RF_DRAFT_KEY, JSON.stringify({ values, step: rfStep }));
} catch (_) {}
document.getElementById('adminRfDraft').hidden = empty;
}

function clearRfDraft(){
try { localStorage.removeItem(RF_DRAFT_KEY); } catch (_) {}
['adminRfDays', 'adminRfHours'].forEach(id => { document.getElementById(id).value = ''; });
document.getElementById('adminRfDraft').hidden = true;
setTimeout(() => showRfStep(1), 0);
}

(function initRfWizard(){
let draft = null;
try { draft = JSON.parse(localStorage.getItem(RF_DRAFT_KEY) || 'null'); } catch (_) {}
if (draft && draft.values){
RF_FIELDS.forEach(id => {
const el = document.getElementById(id);
if (!el || !(id in draft.values)) return;
if (el.type === 'checkbox') el.checked = !!draft.values[id]; else el.value = draft.values[id];
});
}
const box = document.getElementById('adminRfCreate');
box.addEventListener('input', () => {
saveRfDraft();
if (rfStep === 3) renderRfEnd();
if (rfStep < 4 && !rfCheckStep(rfStep)) document.getElementById('adminGwStatus').textContent = '';
});
box.addEventListener('change', () => { saveRfDraft(); if (rfStep === 4) renderRfPreview(); });
document.getElementById('adminRfSteps').addEventListener('click', (e) => {
const b = e.target.closest('[data-rf-go]');
if (b) goRfStep(Number(b.dataset.rfGo));
});
document.getElementById('adminRfNext').addEventListener('click', () => goRfStep(rfStep + 1));
document.getElementById('adminRfBack').addEventListener('click', () => showRfStep(Math.max(1, rfStep - 1)));
setRfPrizeType(rfPrizeType);
showRfStep(1);
})();

// ---------------- Балансы ----------------

function adminAdjustBalance(direction){
const status = document.getElementById('adminBalanceStatus');
const userId = document.getElementById('adminBalanceUserId').value.trim();
const amount = Number(document.getElementById('adminBalanceAmount').value);

if (!userId || !amount || amount <= 0){
status.textContent = (I18N[currentLang] || I18N.ru).admin_balance_fill_required;
return;
}

const reason = document.getElementById('adminBalanceReason').value.trim();
if (reason.length < 3){
status.textContent = errorMessage('reason_required');
return;
}

status.textContent = '...';

adminApiFetch('/api/admin/balance/adjust', {
method: 'POST',
body: { user_id: Number(userId), amount: amount, direction: direction, reason: reason }
})
.then(() => {
status.textContent = (I18N[currentLang] || I18N.ru).status_done_ok;
document.getElementById('adminBalanceAmount').value = '';
document.getElementById('adminBalanceReason').value = '';
loadAdminHolds();
loadAdminSellers();
// Из карточки клиента — закрываем лист и обновляем карточку.
if (document.getElementById('adminBalanceSection').classList.contains('adm-sheet')){
showToast((I18N[currentLang] || I18N.ru).status_done_ok, { type: 'success', duration: 2500 });
closeAdminBalanceSheet();
openAdminClient(userId);
}
})
.catch(err => { status.textContent = friendlyErrorMessage(err); });
}

document.getElementById('adminBalanceAddBtn').addEventListener('click', () => adminAdjustBalance('add'));
document.getElementById('adminBalanceRemoveBtn').addEventListener('click', () => adminAdjustBalance('remove'));

// ---------------- Каталог: создание страницей (Витрина 26) ----------------
// Плитка «Аукцион / Раздача / Сет» или строка «Идёт сейчас» открывает прежний блок на всю вкладку;
// кнопка «Витрина» — обратно. Поля, кнопки и запросы блоков прежние.

function openCatalogPage(id){
const sec = document.getElementById(id);
const screen = document.getElementById('screenAdmin');
if (!sec || !screen || !sectionAllowed(sec)) return;
document.querySelectorAll('.adm-page.adm-page-cur').forEach(el => el.classList.remove('adm-page-cur'));
sec.classList.add('adm-page-cur');
screen.classList.add('adm-page-open');
window.scrollTo({ top: 0 });
}

function closeCatalogPage(){
const screen = document.getElementById('screenAdmin');
if (!screen || !screen.classList.contains('adm-page-open')) return;
screen.classList.remove('adm-page-open');
document.querySelectorAll('.adm-page.adm-page-cur').forEach(el => el.classList.remove('adm-page-cur'));
}

document.getElementById('screenAdmin').addEventListener('click', (e) => {
const open = e.target.closest('[data-open-page]');
if (open){ openCatalogPage(open.dataset.openPage); return; }
if (e.target.closest('[data-page-back]')){ closeCatalogPage(); window.scrollTo({ top: 0 }); }
});

// ---------------- Продавцы и балансы ----------------
// Витрина 25: строка — первая буква, имя, @ник и отметки, справа баланс и холд;
// нажатие — карточка клиента (openAdminClient). Данные строки — для отметок в карточке.

const adminSellersById = new Map();

function adminInitial(name){
const ch = String(name || '').replace(/^[@\s]+/, '').trim().charAt(0);
return ch ? escapeHtml(ch.toUpperCase()) : '#';
}

function loadAdminSellers(){
const list = document.getElementById('adminSellersList');
const totals = document.getElementById('adminSellersTotals');
const dict = I18N[currentLang] || I18N.ru;
const q = document.getElementById('adminSellersSearch').value.trim();
adminApiFetch('/api/admin/finance/sellers' + (q ? '?q=' + encodeURIComponent(q) : ''))
.then(data => {
const items = data.items || [];
const nw = v => '<span>' + escapeHtml(v) + '</span>';
totals.innerHTML = dict.admin_sellers_totals.split(' · ').map(part => nw(part
.replace('{n}', items.length)
.replace('{sum}', formatCoins(data.total_balance || 0))
.replace('{held}', formatCoins(data.total_held || 0)))).join('');
items.forEach(s => adminSellersById.set(String(s.user_id), s));
if (!items.length){
list.innerHTML = `<div class="skins-empty skins-empty-sm">${dict.admin_empty}</div>`;
return;
}
list.innerHTML = items.map(s => {
const name = s.kyc_name || s.username || ('ID ' + s.user_id);
const meta = [
s.username && s.username !== name ? escapeHtml(s.username) : 'ID ' + escapeHtml(String(s.user_id)),
s.verified ? `<span class="adm-ok">${escapeHtml(dict.admin_sellers_verified)}</span>` : '',
s.open_flags ? `<span class="adm-warn">${escapeHtml(dict.admin_sellers_flags.replace('{n}', s.open_flags))}</span>` : '',
s.blocked ? `<span class="adm-bad">${escapeHtml(dict.admin_sellers_blocked)}</span>` : '',
s.trades ? escapeHtml(dict.admin_client_trades.replace('{n}', s.trades)) : '',
].filter(Boolean).join(' · ');
return `<div class="deal-card adm-person" role="button" tabindex="0" data-seller-history="${s.user_id}">
<span class="adm-av" aria-hidden="true">${adminInitial(name)}</span>
<span class="adm-person-txt"><b>${escapeHtml(name)}</b><small>${meta}</small></span>
<span class="adm-person-sum"><b>${formatCoins(s.balance)}</b><small>${escapeHtml(dict.admin_sellers_held)} ${formatCoins(s.held)}</small></span>
</div>`;
}).join('');
})
.catch(err => { list.innerHTML = `<div class="shop-hint">${friendlyErrorMessage(err)}</div>`; });
}

let adminSellersSearchTimer = null;
document.getElementById('adminSellersSearch').addEventListener('input', () => {
clearTimeout(adminSellersSearchTimer);
adminSellersSearchTimer = setTimeout(loadAdminSellers, 400);
});
// ID цифрами + Enter — сразу карточка клиента.
document.getElementById('adminSellersSearch').addEventListener('keydown', (e) => {
if (e.key !== 'Enter') return;
const q = e.target.value.trim();
if (/^\d{3,}$/.test(q)){ e.preventDefault(); openAdminClient(q); e.target.blur(); }
});

function adminCopyId(id){
const dict = I18N[currentLang] || I18N.ru;
const done = () => showToast(dict.admin_sellers_id_copied.replace('{id}', id), { type: 'success', duration: 2500 });
if (navigator.clipboard && navigator.clipboard.writeText){
navigator.clipboard.writeText(id).then(done).catch(() => showAlert(id));
} else {
showAlert(id);
}
}

document.getElementById('adminSellersList').addEventListener('click', (e) => {
const copyBtn = e.target.closest('[data-copy-id]');
if (copyBtn){ adminCopyId(copyBtn.dataset.copyId); return; }
const historyBtn = e.target.closest('[data-seller-history]');
if (historyBtn){ openAdminClient(historyBtn.dataset.sellerHistory); return; }
const adjustBtn = e.target.closest('[data-seller-adjust]');
if (adjustBtn) openAdminBalanceSheet(adjustBtn.dataset.sellerAdjust);
});
document.getElementById('adminSellersList').addEventListener('keydown', (e) => {
if (e.key !== 'Enter' && e.key !== ' ') return;
const row = e.target.closest('[data-seller-history]');
if (!row || row !== e.target) return;
e.preventDefault();
openAdminClient(row.dataset.sellerHistory);
});

// ---------------- Карточка клиента (Витрина 25) ----------------
// Прежняя «История клиента» на весь экран вкладки: открывается нажатием на человека,
// поиском ID или формой «История клиента»; «Все клиенты» — обратно к списку.

function openAdminClient(id){
document.getElementById('adminClientHistoryId').value = id;
document.getElementById('adminClientHistoryBtn').click();
}

function closeAdminClient(){
const screen = document.getElementById('screenAdmin');
if (!screen || !screen.classList.contains('adm-client-open')) return;
screen.classList.remove('adm-client-open');
closeAdminBalanceSheet();
document.getElementById('adminClientHistoryResult').innerHTML = '';
}

document.getElementById('adminClientBack').addEventListener('click', () => {
closeAdminClient();
window.scrollTo({ top: 0 });
});

document.getElementById('adminClientHistoryResult').addEventListener('click', (e) => {
const copyBtn = e.target.closest('[data-copy-id]');
if (copyBtn){ adminCopyId(copyBtn.dataset.copyId); return; }
const adjustBtn = e.target.closest('[data-seller-adjust]');
if (adjustBtn){ openAdminBalanceSheet(adjustBtn.dataset.sellerAdjust); return; }
const blockBtn = e.target.closest('[data-client-block]');
if (blockBtn){
const dict = I18N[currentLang] || I18N.ru;
const uid = Number(blockBtn.dataset.clientBlock);
showConfirm(dict.admin_confirm_block_user, () => {
blockBtn.disabled = true;
adminApiFetch('/api/admin/people/block_user', { method: 'POST', body: { user_id: uid } })
.then(() => { showToast(dict.status_done_ok, { type: 'success', duration: 2500 }); loadAdminPeople(); loadAdminSellers(); openAdminClient(uid); })
.catch(err => { blockBtn.disabled = false; showErrorToast(err); });
});
}
});

// ---------------- Начислить / списать — листом из карточки ----------------
// Та же форма #adminBalanceSection: в карточке открывается поверх с подставленным ID.

function openAdminBalanceSheet(id){
const sec = document.getElementById('adminBalanceSection');
if (!sec || !sectionAllowed(sec)) return;
const dict = I18N[currentLang] || I18N.ru;
const s = adminSellersById.get(String(id));
const name = s ? (s.kyc_name || s.username) : '';
document.getElementById('adminBalanceUserId').value = id;
document.getElementById('adminBalanceStatus').textContent = '';
document.getElementById('adminBalanceWho').textContent = (name ? name + ' · ' : '') + 'ID ' + id + ' · ' + dict.admin_balance_sheet_who;
sec.classList.add('adm-sheet');
sec.setAttribute('role', 'dialog');
sec.setAttribute('aria-modal', 'true');
document.getElementById('adminBalanceDim').hidden = false;
document.getElementById('screenAdmin').classList.add('adm-sheet-open');
setTimeout(() => document.getElementById('adminBalanceAmount').focus(), 50);
}

function closeAdminBalanceSheet(){
const sec = document.getElementById('adminBalanceSection');
if (!sec || !sec.classList.contains('adm-sheet')) return;
sec.classList.remove('adm-sheet');
sec.removeAttribute('role');
sec.removeAttribute('aria-modal');
document.getElementById('adminBalanceDim').hidden = true;
document.getElementById('screenAdmin').classList.remove('adm-sheet-open');
}

document.getElementById('adminBalanceClose').addEventListener('click', closeAdminBalanceSheet);
document.getElementById('adminBalanceDim').addEventListener('click', closeAdminBalanceSheet);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAdminBalanceSheet(); });

// ---------------- Заявки на пополнение ----------------

function loadAdminTopups(){
const list = document.getElementById('adminTopupsList');
adminApiFetch('/api/admin/topups')
.then(data => {
const items = data.items || [];
setAdminTaskMeta('topups', items, 'created_at', true);
if (!items.length){
list.innerHTML = `<div class="skins-empty skins-empty-sm">${(I18N[currentLang] || I18N.ru).admin_no_requests}</div>`;
return;
}
const dict = I18N[currentLang] || I18N.ru;
list.innerHTML = items.map(t => adminReqCardHtml(t,
`<div class="adm-req-note${t.photo_file_id ? '' : ' warn'}">${escapeHtml(t.photo_file_id ? dict.admin_topup_receipt_yes : dict.admin_topup_receipt_no)}</div>`,
`<button class="deal-action secondary" data-topup-reject="${t.id}" data-has-receipt="${t.photo_file_id ? '1' : '0'}" type="button">${dict.admin_btn_reject}</button>
<button class="deal-action" data-topup-approve="${t.id}" type="button">${dict.admin_btn_approve}</button>`)).join('');
})
.catch(() => { list.innerHTML = `<div class="skins-empty skins-empty-sm">${(I18N[currentLang] || I18N.ru).load_failed}</div>`; });
}

document.getElementById('adminTopupsList').addEventListener('click', (e) => {
const approveBtn = e.target.closest('[data-topup-approve]');
const rejectBtn = e.target.closest('[data-topup-reject]');
if (approveBtn){
adminApiFetch('/api/admin/topups/' + approveBtn.dataset.topupApprove + '/approve', { method: 'POST' })
.then(loadAdminTopups)
.catch(err => showErrorToast(err));
}
if (rejectBtn){
const hasReceipt = rejectBtn.dataset.hasReceipt === '1';
document.getElementById('topupRejectComment').value = hasReceipt
? ''
: 'Не вижу скриншот чека об оплате — пришли его, пожалуйста, следующим сообщением боту.';
document.getElementById('topupRejectStatus').textContent = '';
document.getElementById('topupRejectOverlay').dataset.topupId = rejectBtn.dataset.topupReject;
document.getElementById('topupRejectOverlay').classList.add('show');
}
});

document.getElementById('topupRejectCloseBtn').addEventListener('click', () => {
document.getElementById('topupRejectOverlay').classList.remove('show');
});

document.getElementById('topupRejectConfirmBtn').addEventListener('click', () => {
const overlay = document.getElementById('topupRejectOverlay');
const topupId = overlay.dataset.topupId;
const comment = document.getElementById('topupRejectComment').value.trim();
const status = document.getElementById('topupRejectStatus');
status.textContent = (I18N[currentLang] || I18N.ru).admin_declining;
adminApiFetch('/api/admin/topups/' + topupId + '/reject', { method: 'POST', body: { comment: comment } })
.then(() => {
overlay.classList.remove('show');
loadAdminTopups();
})
.catch(err => { status.textContent = friendlyErrorMessage(err); });
});

// ---------------- Оплаты картой за лоты (П2П) ----------------
// Покупатель оплатил лот переводом на карту и приложил чек. Раньше
// решение было только кнопками под сообщением в чате — если его
// пропустить, заявка висела неделями. Теперь они видны и здесь.

// Депозиты «Гаранта»: кто внёс, сколько покрыто открытыми сделками.
function loadAdminDeposits(){
const list = document.getElementById('adminDepositsList');
if (!list) return;
const dict = I18N[currentLang] || I18N.ru;
adminApiFetch('/api/admin/garant_deposits')
.then(data => {
const items = (data && data.items) || [];
if (!items.length){
list.innerHTML = `<div class="skins-empty skins-empty-md">${escapeHtml(dict.admin_dep_empty)}</div>`;
return;
}
list.innerHTML = items.map(d => `
<div class="deal-card">
<div class="deal-title">${escapeHtml(d.username || ('ID ' + d.user_id))} · ${formatCoins(d.amount)}</div>
<div class="deal-meta">${escapeHtml(dict.admin_dep_cover.replace('{free}', formatCoins(d.free_cover)).replace('{open}', formatCoins(d.open_exposure)))}</div>
<div class="deal-meta">${escapeHtml(d.card_masked || '—')}${d.card_holder ? ' · ' + escapeHtml(d.card_holder) : ''} · ${escapeHtml(d.active ? dict.admin_dep_on : dict.admin_dep_off)}</div>
</div>`).join('');
})
.catch(err => { list.innerHTML = `<div class="skins-empty skins-empty-md">${escapeHtml(friendlyErrorMessage(err))}</div>`; });
}

function loadAdminP2pOrders(){
const list = document.getElementById('adminP2pList');
const dict = I18N[currentLang] || I18N.ru;
adminApiFetch('/api/admin/p2p_orders')
.then(data => {
const items = data.items || [];
setAdminTaskMeta('p2p', items, 'created_at', true);
if (!items.length){
list.innerHTML = `<div class="skins-empty skins-empty-sm">${dict.admin_no_requests}</div>`;
return;
}
list.innerHTML = items.map(o => {
const hours = Math.max(0, Math.floor((Date.now() - new Date(o.created_at).getTime()) / 3600000));
const receipt = o.has_receipt
? `<div class="kyc-shots" style="grid-template-columns:1fr; max-width:220px; margin-top:6px;"><figure><img src="${escapeHtml(withAdmin2fa(API_BASE + '/api/admin/p2p_orders/receipt?id=' + o.id + '&init_data=' + encodeURIComponent(tg.initData)))}" data-p2p-zoom alt=""><figcaption>${dict.admin_p2p_receipt}</figcaption></figure></div>`
: `<div class="deal-meta">⚠️ ${escapeHtml(dict.admin_p2p_no_receipt.replace('{id}', o.skin_id))}</div>`;
const gone = o.skin_status && o.skin_status !== 'reserved' && o.skin_status !== 'available'
? `<div class="deal-meta">⚠️ ${escapeHtml(dict.admin_p2p_skin_gone)}</div>` : '';
return `
<div class="deal-card adm-qcard">
<div class="deal-info">
<div class="deal-title">#${o.id} · ${escapeHtml(dict.admin_p2p_lot.replace('{id}', o.skin_id))} ${escapeHtml(o.skin_title || '')}</div>
<div class="deal-meta">${escapeHtml(o.buyer_username || ('ID ' + o.buyer_id))} · ${formatCoins(o.amount)} · ${escapeHtml(dict.admin_p2p_waiting.replace('{h}', hours))}</div>
${o.payer_name ? `<div class="deal-meta">${escapeHtml(dict.admin_p2p_payer.replace('{name}', o.payer_name))}${o.payer_mismatch ? ' · ⚠️ ' + escapeHtml(dict.admin_p2p_payer_mismatch) : ''}</div>` : ''}
${gone}
${receipt}
</div>
<div class="deal-actions">
<button class="deal-action secondary" data-p2p-decide="reject" data-p2p-id="${o.id}" type="button">${dict.admin_btn_reject}</button>
<button class="deal-action" data-p2p-decide="approve" data-p2p-id="${o.id}" type="button">${dict.admin_btn_approve}</button>
</div>
</div>`;
}).join('');
})
.catch(() => { list.innerHTML = `<div class="skins-empty skins-empty-sm">${dict.load_failed}</div>`; });
}

document.getElementById('adminP2pList').addEventListener('click', (e) => {
const zoom = e.target.closest('[data-p2p-zoom]');
if (zoom){
document.getElementById('kycLightboxImg').src = zoom.src;
document.getElementById('kycLightbox').hidden = false;
return;
}
const btn = e.target.closest('[data-p2p-decide]');
if (!btn) return;
const dict = I18N[currentLang] || I18N.ru;
const approve = btn.dataset.p2pDecide === 'approve';
const id = btn.dataset.p2pId;
const ask = (approve ? dict.admin_p2p_confirm_approve : dict.admin_p2p_confirm_reject).replace('{id}', id);
showConfirm(ask, () => {
btn.disabled = true;
adminApiFetch('/api/admin/p2p_orders/' + id + '/' + (approve ? 'approve' : 'reject'), { method: 'POST' })
.then(data => { if (data && data.message) showToast(data.message); loadAdminP2pOrders(); loadAdminCounts(); })
.catch(err => { btn.disabled = false; showErrorToast(err); loadAdminP2pOrders(); });
});
});

// ---------------- Счётчики «ждёт решения» на кнопках разделов ----------------

function loadAdminCounts(){
adminApiFetch('/api/admin/pending_counts')
.then(data => {
document.querySelectorAll('#adminChips [data-badge]').forEach(badge => {
const group = badge.dataset.badge === 'queue' ? Object.assign({}, data.requests, data.deals) : (data[badge.dataset.badge] || {});
const total = Object.values(group).reduce((a, b) => a + (Number(b) || 0), 0);
badge.textContent = total > 99 ? '99+' : String(total);
badge.hidden = !total;
});
const queue = ['requests', 'deals'].reduce((sum, g) => sum + Object.values(data[g] || {}).reduce((a, b) => a + (Number(b) || 0), 0), 0);
const navBadge = document.getElementById('adminNavQueueBadge');
if (navBadge){ navBadge.textContent = queue > 99 ? '99+' : String(queue); navBadge.hidden = !queue; }
renderAdminToday(data);
queueCounts = Object.assign({}, data.requests, data.deals);
applyQueueFilter();
})
.catch(() => {});
}

function adminAgeLabel(iso){
const dict = I18N[currentLang] || I18N.ru;
const ms = Math.max(0, Date.now() - new Date(iso).getTime());
const hours = Math.floor(ms / 3600000);
if (hours < 1 && dict.admin_age_min) return dict.admin_age_min.replace('{n}', Math.max(1, Math.floor(ms / 60000)));
return hours >= 48 ? dict.admin_age_days.replace('{n}', Math.floor(hours / 24)) : dict.admin_age_hours.replace('{n}', hours);
}

// ---------------- Споры ----------------
// Сделки, где покупатель открыл спор. Решение: вернуть деньги
// покупателю, выплатить продавцу или отклонить спор (сделка идёт
// дальше как обычно).

function loadAdminDisputes(){
const list = document.getElementById('adminDisputesList');
const dict = I18N[currentLang] || I18N.ru;
adminApiFetch('/api/admin/deals/disputes')
.then(data => {
const items = data.items || [];
adminDisputesData = items;
setAdminTaskMeta('disputes', items, 'disputed_at', false);
if (!items.length){
list.innerHTML = `<div class="skins-empty skins-empty-sm">${dict.admin_no_disputes}</div>`;
return;
}
list.innerHTML = items.map(d => {
const evidence = (d.evidence || []).map(ev => `
<div class="deal-meta">• ${escapeHtml(ev.role === 'seller' ? dict.admin_dispute_seller : dict.admin_dispute_buyer)}: ${escapeHtml(ev.reason || '—')}${ev.trade_id ? ' · Trade ID ' + escapeHtml(ev.trade_id) : ''}${ev.has_photo ? ' · 📷 ' + escapeHtml(dict.admin_dispute_photo_in_chat) : ''}</div>`).join('');
return `
<div class="deal-card adm-qcard">
<div class="deal-info">
<div class="deal-title">#${d.id} · ${escapeHtml(d.title)}</div>
<div class="deal-meta">${formatCoins(d.price)} · ${escapeHtml(d.seller_username || ('ID ' + d.seller_id))} → ${escapeHtml(d.buyer_username || ('ID ' + d.buyer_id))}</div>
<div class="deal-meta adm-qcard-warn">⚠️ ${escapeHtml(dict.admin_dispute_opened.replace('{age}', adminAgeLabel(d.disputed_at)))}${d.sent_at ? '' : ' · ' + escapeHtml(dict.admin_dispute_not_sent)}</div>
${evidence}
</div>
<div class="deal-actions">
<button class="deal-action" data-dispute-action="refund" data-dispute-id="${d.id}" type="button">${dict.admin_dispute_btn_refund}</button>
<button class="deal-action secondary" data-dispute-action="finalize" data-dispute-id="${d.id}" type="button">${dict.admin_dispute_btn_finalize}</button>
<button class="deal-action secondary" data-dispute-action="dismiss_dispute" data-dispute-id="${d.id}" type="button">${dict.admin_dispute_btn_dismiss}</button>
</div>
</div>`;
}).join('');
})
.catch(() => { list.innerHTML = `<div class="skins-empty skins-empty-sm">${dict.load_failed}</div>`; });
}

// Доказательства по сделке из последней загрузки списка споров —
// число попадает в окно подтверждения выплаты.
let adminDisputesData = [];

document.getElementById('adminDisputesList').addEventListener('click', (e) => {
const btn = e.target.closest('[data-dispute-action]');
if (!btn) return;
const dict = I18N[currentLang] || I18N.ru;
const action = btn.dataset.disputeAction;
const id = btn.dataset.disputeId;
if (adminDealBusy.has(id)) return;

if (action === 'finalize'){
// Выплата продавцу по спору: early и disputed берём свежими из
// active_deals (в списке споров нет срока AML-холда), потом — окна
// подтверждения и POST с dispute_ack (и early_ack, если раньше срока).
adminDealBusy.add(id);
btn.disabled = true;
fetchAdminActiveDeal(id)
.then(deal => {
adminDealBusy.delete(id);
btn.disabled = false;
if (!deal){
showAlert(errorMessage('already_closed'));
refreshAdminDealLists();
return;
}
const disp = adminDisputesData.find(d => String(d.id) === id);
adminFinalizeDeal(deal, btn, disp && disp.evidence ? disp.evidence.length : 0);
})
.catch(err => {
adminDealBusy.delete(id);
btn.disabled = false;
showErrorToast(err);
});
return;
}

// Возврат покупателю и отклонение спора — без dispute_ack.
showConfirm(dict['admin_dispute_confirm_' + action].replace('{id}', id), () => {
if (adminDealBusy.has(id)) return;
adminDealBusy.add(id);
btn.disabled = true;
adminApiFetch('/api/admin/deals/' + id + '/' + action, { method: 'POST' })
.then(() => showToast(dict.admin_done))
.catch(err => showAdminDealError(err))
.finally(() => { adminDealBusy.delete(id); refreshAdminDealLists(); });
});
});

// ---------------- Антифрод ----------------
// Флаги, которые бот ставит сам (связанные аккаунты, сделка с собой,
// рискованный вывод…). Раньше их было не видно вовсе.

function loadAdminFraud(){
const list = document.getElementById('adminFraudList');
const dict = I18N[currentLang] || I18N.ru;
adminApiFetch('/api/admin/fraud_flags')
.then(data => {
const items = (data.items || []).filter(f => !f.resolved_at);
document.getElementById('adminFraudSection').classList.toggle('adm-has-flags', items.length > 0);
if (!items.length){
list.innerHTML = `<div class="skins-empty skins-empty-sm">${dict.admin_no_fraud}</div>`;
return;
}
list.innerHTML = items.map(f => `
<div class="deal-card">
<div class="deal-info">
<div class="deal-title">${escapeHtml(dict['admin_fraud_' + f.flag_type] || f.flag_type)}</div>
<div class="deal-meta">ID ${escapeHtml(String(f.user_id || '—'))}${f.related_user_id ? ' ↔ ID ' + escapeHtml(String(f.related_user_id)) : ''}${f.skin_id ? ' · ' + escapeHtml(dict.admin_p2p_lot.replace('{id}', f.skin_id)) : ''} · ${escapeHtml(adminAgeLabel(f.created_at))}</div>
${f.details ? `<div class="deal-meta">${escapeHtml(f.details)}</div>` : ''}
</div>
<div class="deal-actions">
<button class="deal-action secondary" data-fraud-resolve="${f.id}" type="button">${dict.admin_fraud_btn_resolve}</button>
</div>
</div>`).join('');
})
.catch(() => { list.innerHTML = `<div class="skins-empty skins-empty-sm">${dict.load_failed}</div>`; });
}

document.getElementById('adminFraudList').addEventListener('click', (e) => {
const btn = e.target.closest('[data-fraud-resolve]');
if (!btn) return;
btn.disabled = true;
adminApiFetch('/api/admin/fraud_flags/' + btn.dataset.fraudResolve + '/resolve', { method: 'POST' })
.catch(err => showErrorToast(err))
.finally(() => { loadAdminFraud(); loadAdminCounts(); });
});

// ---------------- Заявки на вывод ----------------

// Витрина 20: карточка заявки — крупная сумма, кто и сколько ждёт, реквизиты с «Скопировать»;
// «Отклонить» — узкая, «Принять» — главная. Кнопки и их data-атрибуты прежние.
function adminReqWaitOld(iso){
return Date.now() - new Date(iso).getTime() >= 3600000;
}

function adminReqCardHtml(r, extra, actions){
const who = r.username ? escapeHtml(r.username) + ' · ID ' + escapeHtml(String(r.user_id)) : 'ID ' + escapeHtml(String(r.user_id));
const age = r.created_at ? `<span class="adm-req-age${adminReqWaitOld(r.created_at) ? ' old' : ''}">${escapeHtml(adminAgeLabel(r.created_at))}</span>` : '';
return `<div class="deal-card adm-req">
<div class="adm-req-top"><b class="adm-req-sum">${formatCoins(r.amount)}</b>${age}</div>
<div class="adm-req-who">${who}</div>
${extra || ''}
<div class="deal-actions">${actions}</div>
</div>`;
}

function adminCopyText(text){
const dict = I18N[currentLang] || I18N.ru;
const done = () => showToast(dict.copied_text || dict.gf_copied, { type: 'success', duration: 2000 });
if (navigator.clipboard && navigator.clipboard.writeText){
navigator.clipboard.writeText(text).then(done).catch(() => showAlert(text));
} else {
showAlert(text);
}
}

function loadAdminWithdrawals(){
const list = document.getElementById('adminWithdrawalsList');
adminApiFetch('/api/admin/withdrawals')
.then(data => {
const items = data.items || [];
setAdminTaskMeta('withdrawals', items, 'created_at', true);
if (!items.length){
list.innerHTML = `<div class="skins-empty skins-empty-sm">${(I18N[currentLang] || I18N.ru).admin_no_requests}</div>`;
return;
}
const dict = I18N[currentLang] || I18N.ru;
list.innerHTML = items.map(w => adminReqCardHtml(w,
`<div class="adm-req-pay"><span class="adm-req-num">${escapeHtml(w.payment_details)}</span><button type="button" class="adm-req-copy" data-w-copy="${escapeHtml(w.payment_details)}" aria-label="${escapeHtml(dict.btn_copy)}" title="${escapeHtml(dict.btn_copy)}"><svg class="gi" width="18" height="18" aria-hidden="true"><use href="#gi-copy"/></svg></button></div>`,
`<button class="deal-action secondary" data-w-reject="${w.id}" type="button">${dict.admin_btn_reject}</button>
<button class="deal-action" data-w-approve="${w.id}" type="button">${dict.admin_btn_approve}</button>`)).join('');
})
.catch(() => { list.innerHTML = `<div class="skins-empty skins-empty-sm">${(I18N[currentLang] || I18N.ru).load_failed}</div>`; });
}

document.getElementById('adminWithdrawalsList').addEventListener('click', (e) => {
const copyBtn = e.target.closest('[data-w-copy]');
if (copyBtn){ adminCopyText(copyBtn.dataset.wCopy); return; }
const approveBtn = e.target.closest('[data-w-approve]');
const rejectBtn = e.target.closest('[data-w-reject]');
if (approveBtn){
showConfirm((I18N[currentLang] || I18N.ru).admin_confirm_withdraw_approve, () => {
adminApiFetch('/api/admin/withdrawals/' + approveBtn.dataset.wApprove + '/approve', { method: 'POST' })
.then(loadAdminWithdrawals)
.catch(err => showErrorToast(err));
});
}
if (rejectBtn){
showConfirm((I18N[currentLang] || I18N.ru).admin_confirm_reject_withdraw, () => {
adminApiFetch('/api/admin/withdrawals/' + rejectBtn.dataset.wReject + '/reject', { method: 'POST' })
.then(loadAdminWithdrawals)
.catch(err => showErrorToast(err));
});
}
});

// ---------------- Настройки (реквизиты, промо, реферал) ----------------

function loadAdminSettings(){
adminApiFetch('/api/admin/settings')
.then(data => {
document.getElementById('adminCardHolder').value = '';
document.getElementById('adminCardNumber').value = data.topup_details || '';
document.getElementById('adminPromoLimit').value = data.promo_limit || 0;
document.getElementById('adminPromoStatus2').textContent = `${(I18N[currentLang] || I18N.ru).admin_promo_used_label} ${data.promo_used || 0} ${(I18N[currentLang] || I18N.ru).admin_promo_of} ${data.promo_limit || 0}`;
document.getElementById('adminReferralPercent').value = data.referral_bonus_percent || 0;
document.getElementById('adminCommissionSale').textContent = formatCoins(data.commission_sale_total || 0);
document.getElementById('adminCommissionWithdraw').textContent = formatCoins(data.commission_withdraw_total || 0);
document.getElementById('adminCommissionTotal').textContent = formatCoins((Number(data.commission_sale_total) || 0) + (Number(data.commission_withdraw_total) || 0));
document.getElementById('adminFeatureTogglesSection').style.display = data.is_owner ? '' : 'none';
if (data.is_owner){ loadAdminGameTopup(); loadAdminGtPromos(); loadAdminHumo(); }
document.getElementById('toggleTopupCard').checked = data.topup_card_enabled !== false;
document.getElementById('toggleWithdrawCard').checked = data.withdraw_card_enabled !== false;
document.getElementById('toggleDirectP2pPurchase').checked = data.direct_p2p_purchase_enabled === true;
// Эквайринг банка: переключатель работает, только когда ключи заданы в Railway.
const octoToggle = document.getElementById('toggleOcto');
octoToggle.checked = data.octo_enabled !== false;
octoToggle.disabled = !data.octo_configured;
document.getElementById('adminOctoState').textContent = (I18N[currentLang] || I18N.ru)[
!data.octo_configured ? 'admin_octo_no_keys' : (data.octo_test ? 'admin_octo_test' : 'admin_octo_live')];
updateSettingsSummaries();
})
.catch(() => {});
loadAdminFinanceSummary();

[
['toggleTopupCard', 'topup_card'],
['toggleWithdrawCard', 'withdraw_card'],
['toggleDirectP2pPurchase', 'direct_p2p_purchase'],
['toggleOcto', 'octo'],
].forEach(([elId, feature]) => {
document.getElementById(elId).addEventListener('change', (e) => {
const checkbox = e.target;
adminApiFetch('/api/admin/toggle_feature', { method: 'POST', body: { feature: feature, enabled: checkbox.checked } })
.then(() => { loadProfile(); })
.catch(() => { checkbox.checked = !checkbox.checked; showAlert((I18N[currentLang] || I18N.ru).admin_change_failed); });
});
});

loadAdminTopTopupers();
}

function loadAdminFinanceSummary(){
adminApiFetch('/api/admin/finance/summary')
.then(data => {
document.getElementById('adminTotalTopped').textContent = formatCoins(data.total_topped_up || 0);
document.getElementById('adminTotalWithdrawn').textContent = formatCoins(data.total_withdrawn || 0);
})
.catch(() => {});
}

function loadAdminTopTopupers(){
const list = document.getElementById('adminTopTopupersList');
adminApiFetch('/api/admin/finance/top_topupers')
.then(data => {
const items = data.items || [];
if (!items.length){
list.innerHTML = `<div class="skins-empty skins-empty-sm">${(I18N[currentLang] || I18N.ru).admin_empty}</div>`;
return;
}
const dict = I18N[currentLang] || I18N.ru;
list.innerHTML = items.map((it, i) => `<div class="deal-card adm-top-row">
<span class="adm-top-rank">${i + 1}</span>
<span class="adm-top-who"><b>${escapeHtml(it.username || ('ID ' + it.user_id))}</b><small>${escapeHtml(dict.admin_top_count.replace('{n}', it.count))}</small></span>
<b class="adm-top-sum">${formatCoins(it.total)}</b>
</div>`).join('');
})
.catch(() => { list.innerHTML = `<div class="skins-empty skins-empty-sm">${(I18N[currentLang] || I18N.ru).load_failed}</div>`; });
}

document.getElementById('adminClientHistoryBtn').addEventListener('click', () => {
const result = document.getElementById('adminClientHistoryResult');
const dict = I18N[currentLang] || I18N.ru;
const id = Number(document.getElementById('adminClientHistoryId').value);
if (!id){ result.innerHTML = `<div class="shop-hint">${escapeHtml(dict.admin_need_user_id)}</div>`; return; }
// Витрина 25: история — карточкой клиента на всю вкладку.
const screen = document.getElementById('screenAdmin');
const wasOpen = screen.classList.contains('adm-client-open');
screen.classList.add('adm-client-open');
if (!wasOpen) window.scrollTo({ top: 0 });
result.innerHTML = `<div class="skins-empty skins-empty-sm">${escapeHtml(dict.loading)}</div>`;
adminApiFetch('/api/admin/finance/client_history?user_id=' + id)
.then(data => {
if (Number(document.getElementById('adminClientHistoryId').value) !== id) return;
const items = data.items || [];
const s = data.summary || {};
const seller = adminSellersById.get(String(data.user_id)) || {};
const locale = { ru: 'ru-RU', uz: 'uz-UZ', en: 'en-GB' }[currentLang] || 'ru-RU';
const when = v => { if (!v) return ''; const d = new Date(v); return isNaN(d) ? '' : d.toLocaleString(locale, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
const fill = (key, vars) => Object.entries(vars).reduce((t, [k, v]) => t.split('{' + k + '}').join(v), dict[key] || '');
const fact = (label, value) => value ? `<div class="adm-fact"><span>${escapeHtml(label)}</span><b>${value}</b></div>` : '';
const name = s.kyc_name || seller.kyc_name || data.username || ('ID ' + data.user_id);
const handle = data.username && data.username !== name ? escapeHtml(data.username) + ' · ' : '';
const chips = [
seller.verified ? `<span class="adm-chip ok">${escapeHtml(dict.admin_sellers_verified)}</span>` : '',
seller.open_flags ? `<span class="adm-chip warn">${escapeHtml(dict.admin_sellers_flags.replace('{n}', seller.open_flags))}</span>` : '',
seller.blocked ? `<span class="adm-chip bad">${escapeHtml(dict.admin_sellers_blocked)}</span>` : '',
seller.trades != null ? `<span class="adm-chip">${escapeHtml(dict.admin_sellers_stats.replace('{trades}', seller.trades).replace('{lots}', seller.active_lots || 0))}</span>` : '',
].filter(Boolean).join('');
const balanceSec = document.getElementById('adminBalanceSection');
const canAdjust = balanceSec && sectionAllowed(balanceSec);
const canBlock = isAdmin && hasChipPermission('people') && !seller.blocked;
const topups = s.topups && s.topups.count ? fill('admin_client_n_on_sum', { n: s.topups.count, sum: formatCoins(s.topups.sum) }) : '';
const pending = s.topups_pending ? fill('admin_client_pending', { n: s.topups_pending }) : '';
const header = `<div class="adm-client">
<div class="adm-client-hd"><span class="adm-av adm-av-lg" aria-hidden="true">${adminInitial(name)}</span><div class="adm-client-name"><b>${escapeHtml(name)}</b>
<small>${handle}<button type="button" class="seller-id-copy" data-copy-id="${data.user_id}" aria-label="${escapeHtml(dict.admin_client_copy_id)}">ID ${data.user_id} <svg class="gi" width="14" height="14" aria-hidden="true"><use href="#gi-copy"/></svg></button></small></div></div>
${chips ? `<div class="adm-chips">${chips}</div>` : ''}
<div class="adm-client-bal"><small>${escapeHtml(dict.admin_client_balance)}</small><div class="adm-client-sum">${formatCoins(data.balance)}</div>
<div class="adm-client-split"><span>${escapeHtml(dict.admin_sellers_held)} <b>${formatCoins(data.held || 0)}</b></span>${seller.available != null ? `<span>${escapeHtml(dict.admin_sellers_available)} <b>${formatCoins(seller.available)}</b></span>` : ''}</div></div>
${canAdjust || canBlock ? `<div class="adm-client-acts">${canAdjust ? `<button type="button" class="steam-link-btn" data-seller-adjust="${data.user_id}">${escapeHtml(dict.admin_sellers_adjust)}</button>` : ''}${canBlock ? `<button type="button" class="steam-link-btn secondary adm-btn-danger" data-client-block="${data.user_id}">${escapeHtml(dict.admin_btn_block)}</button>` : ''}</div>` : ''}
<div class="adm-facts">
${fact(dict.admin_client_registered, escapeHtml(when(s.registered_at)))}
${fact(dict.admin_client_referrer, s.referrer ? escapeHtml(((s.referrer.username || '') + ' · ID ' + s.referrer.user_id).replace(/^ · /, '')) : '')}
${fact(dict.admin_client_kyc, s.kyc_name ? escapeHtml(s.kyc_name) : '')}
${fact(dict.admin_client_topups, [topups, pending].filter(Boolean).join(' · '))}
${fact(dict.admin_client_donat, s.donat && s.donat.count ? fill('admin_client_orders_on_sum', { n: s.donat.count, sum: formatCoins(s.donat.sum) }) : '')}
${fact(dict.admin_client_skins, (s.skins_bought || s.skins_sold || s.skins_listed) ? fill('admin_client_skins_val', { b: s.skins_bought || 0, s: s.skins_sold || 0, l: s.skins_listed || 0 }) : '')}
${fact(dict.admin_client_withdrawn, s.withdrawn && s.withdrawn.count ? fill('admin_client_n_on_sum', { n: s.withdrawn.count, sum: formatCoins(s.withdrawn.sum) }) : '')}
</div>
<div class="profile-section-title adm-client-moves">${escapeHtml(dict.admin_client_moves)}</div>`;
if (!items.length){
result.innerHTML = header + `<div class="skins-empty skins-empty-sm">${escapeHtml(dict.admin_client_no_tx)}</div></div>`;
return;
}
const txLabel = type => dict['admin_tx_' + type] || type;
const stLabel = st => dict['admin_txst_' + st] || st || '';
const detail = d => {
if (!d) return '';
if (d.kind === 'topup'){
const by = d.by === 'humo' ? fill('admin_txd_humo', { t: d.bank_at ? ' · ' + when(d.bank_at) : '' }) : (d.by || '');
return [fill('admin_txd_request', { id: d.id }), stLabel(d.status), by, d.requested_at ? fill('admin_txd_requested', { t: when(d.requested_at) }) : ''].filter(Boolean).map(escapeHtml).join(' · ');
}
if (d.kind === 'game_topup'){
return [fill('admin_txd_order', { id: d.id }), stLabel(d.status), d.to ? '→ ' + d.to : '', d.promo ? fill('admin_txd_promo', { p: d.promo }) : '', d.error ? fill('admin_txd_reason', { r: d.error }) : ''].filter(Boolean).map(escapeHtml).join(' · ');
}
if (d.kind === 'skin'){
return [dict.admin_p2p_lot.replace('{id}', d.id), d.title || '', stLabel(d.status)].filter(Boolean).map(escapeHtml).join(' · ');
}
return '';
};
const rows = items.map(t => {
const plus = t.amount >= 0;
const det = detail(t.detail);
return `<div class="adm-tx">
<span class="adm-tx-ico ${plus ? 'in' : 'out'}" aria-hidden="true">${plus ? '+' : '−'}</span>
<span class="adm-tx-txt"><b>${escapeHtml(txLabel(t.type))}</b><small>${[escapeHtml(when(t.created_at)), t.note ? escapeHtml(t.note) : ''].filter(Boolean).join(' · ')}</small>${det ? `<small>${det}</small>` : ''}</span>
<span class="adm-tx-sum ${plus ? 'in' : ''}">${plus ? '+' : '−'}${formatCoins(Math.abs(t.amount))}</span>
</div>`;
}).join('');
result.innerHTML = header + `<div class="adm-tx-list">${rows}</div></div>`;
})
.catch(err => { result.innerHTML = `<div class="shop-hint">${friendlyErrorMessage(err)}</div>`; });
});

document.getElementById('adminSaveTopupDetailsBtn').addEventListener('click', () => {
const status = document.getElementById('adminTopupDetailsStatus');
const cardNumber = document.getElementById('adminCardNumber').value.trim();
const holder = document.getElementById('adminCardHolder').value.trim();
if (!cardNumber){ status.textContent = (I18N[currentLang] || I18N.ru).admin_need_card_number; return; }
status.textContent = (I18N[currentLang] || I18N.ru).discount_saving;
adminApiFetch('/api/admin/topup_details', { method: 'POST', body: { card_number: cardNumber, holder: holder } })
.then(() => { status.textContent = (I18N[currentLang] || I18N.ru).status_saved_ok; loadAdminSettings(); })
.catch(err => { status.textContent = friendlyErrorMessage(err); });
});

document.getElementById('adminSavePromoBtn').addEventListener('click', () => {
const status = document.getElementById('adminPromoStatus');
const limit = Number(document.getElementById('adminPromoLimit').value);
status.textContent = (I18N[currentLang] || I18N.ru).discount_saving;
adminApiFetch('/api/admin/promo_limit', { method: 'POST', body: { limit: limit } })
.then(() => { status.textContent = (I18N[currentLang] || I18N.ru).status_saved_ok; loadAdminSettings(); })
.catch(err => { status.textContent = friendlyErrorMessage(err); });
});

document.getElementById('adminSaveReferralPercentBtn').addEventListener('click', () => {
const status = document.getElementById('adminReferralPercentStatus');
const percent = Number(document.getElementById('adminReferralPercent').value);
if (percent < 0 || percent > 100 || Number.isNaN(percent)){
status.textContent = (I18N[currentLang] || I18N.ru).admin_need_valid_percent;
return;
}
status.textContent = (I18N[currentLang] || I18N.ru).discount_saving;
adminApiFetch('/api/admin/referral_percent', { method: 'POST', body: { percent: percent } })
.then(() => { status.textContent = (I18N[currentLang] || I18N.ru).status_saved_ok; loadAdminSettings(); })
.catch(err => { status.textContent = friendlyErrorMessage(err); });
});

// ---------------- Люди (админы / поддержка; старых организаторов аукционов можно только снять) ----------------

function loadAdminPeople(){
const list = document.getElementById('adminPeopleList');
adminApiFetch('/api/admin/people')
.then(data => {
// Витрина 25: одна строка на человека — ID, роль меткой справа, «Снять»;
// у админа миры — под строкой, права по разделам — по стрелке. Галочки и data-атрибуты прежние.
const dict = I18N[currentLang] || I18N.ru;
const rows = [];
rows.push(`<div class="adm-team-owner">${escapeHtml(dict.admin_owner_label)} <b>ID ${escapeHtml(String(data.owner_id))}</b></div>`);
const chipLabels = data.chip_labels || {};
const permsMap = data.permissions || {};
const worldLabels = data.world_labels || {};
const worldsMap = data.worlds || {};
const row = (id, role, roleCls, letter, btn) => `<div class="adm-tm-row"><span class="adm-av" aria-hidden="true">${letter}</span><span class="adm-person-txt"><b>ID ${escapeHtml(String(id))}</b><span><span class="adm-role ${roleCls}">${escapeHtml(role)}</span></span></span>${btn || ''}</div>`;
const unassign = (attr, id) => data.is_owner ? `<button class="deal-action secondary adm-tm-btn" ${attr}="${id}" type="button">${escapeHtml(dict.admin_btn_unassign)}</button>` : '';
const admins = (data.admins || []).map(id => {
const perms = permsMap[String(id)] || [];
let extra = '';
if (data.is_owner){
// Миры: какие из CS2 / Подарков / Пополнений / общего видит админ (null — все).
const worlds = worldsMap[String(id)];
const icons = { cs2: '🎯', gifts: '🎁', topup: '⚡', common: '🌐' };
extra += `<div class="adm-world-chips"><span>${escapeHtml(dict.admin_worlds_label)}</span>` + Object.keys(worldLabels).map(w => {
const on = !Array.isArray(worlds) || worlds.includes(w);
return `<button type="button" class="adm-wchip adm-wchip-${w}${on ? ' on' : ''}" data-world-user="${id}" data-world-key="${w}">${icons[w] || ''} ${escapeHtml(worldLabels[w])}</button>`;
}).join('') + `</div>`;
const total = Object.keys(chipLabels).length;
const on = Object.keys(chipLabels).filter(c => perms.includes(c)).length;
extra += `<details class="adm-tm-perms"><summary>${escapeHtml(dict.admin_perms_summary.replace('{n}', on).replace('{m}', total))}</summary><div class="admin-perm-chips">` +
Object.keys(chipLabels).map(chip => {
const checked = perms.includes(chip) ? 'checked' : '';
return `<label class="admin-perm-chip"><input type="checkbox" data-perm-user="${id}" data-perm-chip="${chip}" ${checked}> ${escapeHtml(chipLabels[chip])}</label>`;
}).join('') + `</div></details>`;
}
return `<div class="adm-tm">${row(id, dict.admin_role_admin, 'admin', 'A', unassign('data-remove-admin', id))}${extra}</div>`;
});
const others = [
...(data.support_admins || []).map(id => row(id, dict.admin_role_support, 'support', escapeHtml(dict.admin_role_support.charAt(0)), unassign('data-remove-support-admin', id))),
...(data.auctioneers || []).map(id => row(id, dict.admin_role_org, 'org', escapeHtml(dict.admin_role_org.charAt(0)), unassign('data-remove-auctioneer', id))),
...(data.blocked_users || []).map(id => row(id, dict.admin_role_blocked, 'blocked', '⦸', `<button class="deal-action secondary adm-tm-btn" data-unblock-user="${id}" type="button">${escapeHtml(dict.admin_btn_unblock)}</button>`)),
];
rows.push(...admins);
if (others.length) rows.push(`<div class="adm-tm">${others.join('')}</div>`);
list.innerHTML = rows.join('');
document.getElementById('adminAddAdminBtn').style.display = data.is_owner ? '' : 'none';
document.getElementById('adminAddSupportAdminBtn').style.display = data.is_owner ? '' : 'none';
})
.catch(() => {});
}

document.getElementById('adminPeopleList').addEventListener('change', (e) => {
const checkbox = e.target.closest('[data-perm-user]');
if (!checkbox) return;
adminApiFetch('/api/admin/people/set_permission', {
method: 'POST',
body: {
user_id: Number(checkbox.dataset.permUser),
chip: checkbox.dataset.permChip,
enabled: checkbox.checked,
}
})
.catch(() => { checkbox.checked = !checkbox.checked; showAlert((I18N[currentLang] || I18N.ru).admin_change_right_failed); });
});

document.getElementById('adminPeopleList').addEventListener('click', (e) => {
// Мир админа: нажал — включил/выключил; все включены — без ограничений (null).
const wchip = e.target.closest('[data-world-user]');
if (wchip){
const uid = wchip.dataset.worldUser;
wchip.classList.toggle('on');
const chips = [...document.querySelectorAll(`[data-world-user="${uid}"]`)];
const on = chips.filter(c => c.classList.contains('on')).map(c => c.dataset.worldKey);
wchip.disabled = true;
adminApiFetch('/api/admin/people/set_worlds', { method: 'POST', body: { user_id: Number(uid), worlds: on.length === chips.length ? null : on } })
.catch(() => { wchip.classList.toggle('on'); showAlert((I18N[currentLang] || I18N.ru).admin_change_right_failed); })
.finally(() => { wchip.disabled = false; });
return;
}
const removeAdminBtn = e.target.closest('[data-remove-admin]');
const removeAuctBtn = e.target.closest('[data-remove-auctioneer]');
if (removeAdminBtn){
adminApiFetch('/api/admin/people/remove_admin', { method: 'POST', body: { user_id: Number(removeAdminBtn.dataset.removeAdmin) } })
.then(loadAdminPeople)
.catch(err => showErrorToast(err));
}
if (removeAuctBtn){
adminApiFetch('/api/admin/people/remove_auctioneer', { method: 'POST', body: { user_id: Number(removeAuctBtn.dataset.removeAuctioneer) } })
.then(loadAdminPeople)
.catch(err => showErrorToast(err));
}
const removeSupportBtn = e.target.closest('[data-remove-support-admin]');
if (removeSupportBtn){
adminApiFetch('/api/admin/people/remove_support_admin', { method: 'POST', body: { user_id: Number(removeSupportBtn.dataset.removeSupportAdmin) } })
.then(loadAdminPeople)
.catch(err => showErrorToast(err));
}
const unblockBtn = e.target.closest('[data-unblock-user]');
if (unblockBtn){
adminApiFetch('/api/admin/people/unblock_user', { method: 'POST', body: { user_id: Number(unblockBtn.dataset.unblockUser) } })
.then(loadAdminPeople)
.catch(err => showErrorToast(err));
}
});

document.getElementById('adminAddAdminBtn').addEventListener('click', () => {
const status = document.getElementById('adminPeopleStatus');
const id = Number(document.getElementById('adminNewPersonId').value);
if (!id){ status.textContent = (I18N[currentLang] || I18N.ru).admin_need_user_id; return; }
adminApiFetch('/api/admin/people/add_admin', { method: 'POST', body: { user_id: id } })
.then(() => { status.textContent = (I18N[currentLang] || I18N.ru).status_done_ok; document.getElementById('adminNewPersonId').value = ''; loadAdminPeople(); })
.catch(err => { status.textContent = friendlyErrorMessage(err); });
});

document.getElementById('adminAddSupportAdminBtn').addEventListener('click', () => {
const status = document.getElementById('adminPeopleStatus');
const id = Number(document.getElementById('adminNewPersonId').value);
if (!id){ status.textContent = (I18N[currentLang] || I18N.ru).admin_need_user_id; return; }
adminApiFetch('/api/admin/people/add_support_admin', { method: 'POST', body: { user_id: id } })
.then(() => { status.textContent = (I18N[currentLang] || I18N.ru).status_done_ok; document.getElementById('adminNewPersonId').value = ''; loadAdminPeople(); })
.catch(err => { status.textContent = friendlyErrorMessage(err); });
});

document.getElementById('adminBlockUserBtn').addEventListener('click', () => {
const status = document.getElementById('adminPeopleStatus');
const id = Number(document.getElementById('adminNewPersonId').value);
if (!id){ status.textContent = (I18N[currentLang] || I18N.ru).admin_need_user_id; return; }
showConfirm((I18N[currentLang] || I18N.ru).admin_confirm_block_user, () => {
adminApiFetch('/api/admin/people/block_user', { method: 'POST', body: { user_id: id } })
.then(() => { status.textContent = (I18N[currentLang] || I18N.ru).status_done_ok; document.getElementById('adminNewPersonId').value = ''; loadAdminPeople(); })
.catch(err => { status.textContent = friendlyErrorMessage(err); });
});
});

// ---------- отчёт в Excel ----------

function adminSendReport(day, btn, period){
const dict = I18N[currentLang] || I18N.ru;
const status = document.getElementById('adminReportStatus');
btn.disabled = true;
status.textContent = dict.admin_report_sending;
adminApiFetch('/api/admin/finance/report_send', { method: 'POST', body: period || { day: day } })
.then(data => {
status.textContent = data.to_channel ? dict.admin_report_sent_channel : dict.admin_report_sent_dm;
})
.catch(err => { status.textContent = friendlyErrorMessage(err); })
.finally(() => { btn.disabled = false; });
}

document.getElementById('adminReportTodayBtn').addEventListener('click', (e) => adminSendReport('today', e.currentTarget));
document.getElementById('adminReportYesterdayBtn').addEventListener('click', (e) => adminSendReport('yesterday', e.currentTarget));

// Период — даты по Ташкенту, обе включительно.
function tashkentToday(){
return new Date(Date.now() + (5 * 60 + new Date().getTimezoneOffset()) * 60000);
}

function isoDate(d){
return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function setReportPeriod(preset){
const today = tashkentToday();
let from = new Date(today), to = new Date(today);
if (preset === '7'){
from.setDate(from.getDate() - 6);
} else if (preset === 'month'){
from = new Date(today.getFullYear(), today.getMonth(), 1);
} else if (preset === 'prev_month'){
from = new Date(today.getFullYear(), today.getMonth() - 1, 1);
to = new Date(today.getFullYear(), today.getMonth(), 0);
}
document.getElementById('adminReportFrom').value = isoDate(from);
document.getElementById('adminReportTo').value = isoDate(to);
document.getElementById('adminReportFrom').max = isoDate(today);
document.getElementById('adminReportTo').max = isoDate(today);
}

setReportPeriod('month');

document.querySelector('.report-presets').addEventListener('click', (e) => {
const b = e.target.closest('[data-report-preset]');
if (b) setReportPeriod(b.dataset.reportPreset);
});

document.getElementById('adminReportPeriodBtn').addEventListener('click', (e) => {
const dict = I18N[currentLang] || I18N.ru;
const from = document.getElementById('adminReportFrom').value;
const to = document.getElementById('adminReportTo').value;
if (!from || !to || from > to){
document.getElementById('adminReportStatus').textContent = dict.admin_report_bad_period;
return;
}
adminSendReport(null, e.currentTarget, { date_from: from, date_to: to });
});


// ---------------- Заявки продавцов (KYC) ----------------
// Фото документов грузятся прямо с сервера по запросу админа и в
// Telegram не пересылаются; решение принимается здесь.

function kycPhotoUrl(id, kind){
return withAdmin2fa(API_BASE + '/api/admin/kyc/photo?id=' + id + '&kind=' + kind + '&init_data=' + encodeURIComponent(tg.initData));
}

function kycDateLabel(iso){
return iso ? new Date(iso).toLocaleString(currentLang === 'en' ? 'en-US' : 'ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
}

function loadAdminKyc(){
const dict = I18N[currentLang] || I18N.ru;
const list = document.getElementById('adminKycList');
const recentBox = document.getElementById('adminKycRecent');
adminApiFetch('/api/admin/kyc/list')
.then(data => {
const pending = data.pending || [];
setAdminTaskMeta('kyc', pending, 'submitted_at', false);
list.innerHTML = pending.length ? pending.map(k => `
<div class="deal-card kyc-card adm-qcard">
<div class="deal-title">#${k.id} · ${escapeHtml(k.username || '')} <span class="deal-meta">id ${k.user_id} · ${kycDateLabel(k.submitted_at)}</span></div>
<dl class="kyc-fields">
<dt>${dict.kyc_label_fullname}</dt><dd>${escapeHtml(k.full_name)}</dd>
<dt>${dict.kyc_label_phone}</dt><dd>${escapeHtml(k.phone)}</dd>
<dt>${dict.kyc_label_country}</dt><dd>${escapeHtml(k.country)}</dd>
<dt>${dict.kyc_label_address}</dt><dd>${escapeHtml(k.address)}</dd>
<dt>${dict.kyc_label_legal}</dt><dd>${escapeHtml(dict['kyc_legal_' + (k.legal_status || 'individual')] || k.legal_status || '')}${k.tin ? ' · ' + escapeHtml(k.tin) : ''}</dd>
</dl>
${k.checks ? `<div class="kyc-checks">${escapeHtml(k.checks)}</div>` : ''}
${k.has_photos ? `<div class="kyc-shots">
<figure><img src="${escapeHtml(kycPhotoUrl(k.id, 'doc'))}" data-kyc-zoom alt=""><figcaption>${dict.kyc_photo_doc}</figcaption></figure>
<figure><img src="${escapeHtml(kycPhotoUrl(k.id, 'selfie'))}" data-kyc-zoom alt=""><figcaption>${dict.kyc_photo_selfie}</figcaption></figure>
</div>` : `<div class="deal-hint">${dict.admin_kyc_no_photos}</div>`}
<div class="deal-actions">
<button class="deal-action secondary" data-kyc-decide="reject" data-kyc-id="${k.id}" type="button">${dict.admin_btn_reject}</button>
<button class="deal-action" data-kyc-decide="approve" data-kyc-id="${k.id}" type="button">${dict.admin_btn_approve}</button>
</div>
</div>`).join('') : `<div class="skins-empty skins-empty-sm">${dict.admin_no_requests}</div>`;
const recent = data.recent || [];
recentBox.innerHTML = recent.length
? `<div class="kyc-recent"><b>${dict.admin_kyc_recent}</b><br>` + recent.map(k =>
`#${k.id} · id ${k.user_id} · ${k.status === 'verified' ? '✅' : '❌'} ${kycDateLabel(k.reviewed_at)}`).join('<br>') + '</div>'
: '';
})
.catch(() => { list.innerHTML = `<div class="skins-empty skins-empty-sm">${dict.load_failed}</div>`; });
}

document.getElementById('adminKycList').addEventListener('click', (e) => {
const zoom = e.target.closest('[data-kyc-zoom]');
if (zoom){
document.getElementById('kycLightboxImg').src = zoom.src;
document.getElementById('kycLightbox').hidden = false;
return;
}
const btn = e.target.closest('[data-kyc-decide]');
if (!btn) return;
const dict = I18N[currentLang] || I18N.ru;
const approve = btn.dataset.kycDecide === 'approve';
const ask = (approve ? dict.admin_kyc_confirm_approve : dict.admin_kyc_confirm_reject).replace('{id}', btn.dataset.kycId);
const go = () => {
btn.disabled = true;
adminApiFetch('/api/admin/kyc/decide', { method: 'POST', body: { id: Number(btn.dataset.kycId), decision: btn.dataset.kycDecide } })
.then(loadAdminKyc)
.catch(err => { btn.disabled = false; showErrorToast(err); });
};
showConfirm(ask, go);
});

document.getElementById('kycLightbox').addEventListener('click', () => {
document.getElementById('kycLightbox').hidden = true;
document.getElementById('kycLightboxImg').removeAttribute('src');
});

// Кнопка «Открыть заявку» в уведомлении бота ведёт сюда (startapp=admin_kyc).
(function openKycFromDeepLink(){
if (!(tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param === 'admin_kyc')) return;
let tries = 0;
const timer = setInterval(() => {
if (++tries > 40){ clearInterval(timer); return; }
if (!isAdmin) return;
clearInterval(timer);
currentAdminChip = 'queue';
queueFilter = 'kyc';
document.querySelectorAll('#adminChips .category-chip').forEach(c => c.classList.toggle('active', c.dataset.adminGroup === 'queue'));
goToScreen('admin');
setTimeout(() => {
const sec = document.getElementById('adminKycSection');
if (sec && sec.style.display !== 'none') sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
}, 600);
}, 250);
})();

// ---------------- Рилс: ролик из шаблона или по команде ----------------
// Владелец выбирает шаблон, лоты, язык надписей и озвучки, голос и музыку
// (с прослушиванием), может написать команду для ИИ. Бот запускает сборку
// в GitHub Actions; готовый ролик приходит в бота черновиком, здесь — ход.

let reelsOptions = null;
const reelsState = { template: null, lots: [], lang: 'uz', voice_lang: 'uz', voice: 'male', music: '' };
let reelsAudio = null;
let reelsPollTimer = null;
// Витрина 27: шаблоны — первые 4 и «Ещё шаблонов», ролики — два последних и «Все ролики».
let reelsTplAll = false;
let reelsListAll = false;
const REELS_TPL_LIMIT = 4;

function reelsDict(){ return I18N[currentLang] || I18N.ru; }

function reelsTemplate(){
return (reelsOptions && reelsOptions.templates || []).find(t => t.id === reelsState.template) || null;
}

function reelsTplName(t){
return currentLang === 'uz' ? t.name_uz : t.name_ru;
}

function loadAdminReels(){
if (!isOwner) return;
const promise = reelsOptions ? Promise.resolve(reelsOptions) : adminApiFetch('/api/admin/reels/options');
promise.then(opts => {
reelsOptions = opts;
if (!reelsState.template && opts.templates.length) reelsState.template = opts.templates[0].id;
renderReelsForm();
loadReelsList();
}).catch(err => {
document.getElementById('reelsStatusLine').textContent = err.message;
});
}

function reelsSeg(id, options, key){
const box = document.getElementById(id);
box.innerHTML = options.map(([value, label]) =>
`<button type="button" role="radio" aria-checked="${reelsState[key] === value}" class="${reelsState[key] === value ? 'active' : ''}" data-value="${escapeHtml(value)}">${escapeHtml(label)}</button>`
).join('');
box.onclick = (e) => {
const btn = e.target.closest('button[data-value]');
if (!btn) return;
reelsState[key] = btn.dataset.value;
reelsSeg(id, options, key);
};
}

function renderReelsForm(){
const dict = reelsDict();
const opts = reelsOptions;
const status = document.getElementById('reelsStatusLine');
status.textContent = opts.configured
? dict.reels_today.replace('{n}', opts.used_today).replace('{max}', opts.max_per_day)
: dict.reels_not_configured_hint;
status.classList.toggle('adm-warn-line', !opts.configured);
document.getElementById('reelsCreateBtn').disabled = !opts.configured;

const grid = document.getElementById('reelsTemplates');
grid.innerHTML = opts.templates.map(t =>
`<button type="button" class="reels-tpl${t.id === reelsState.template ? ' active' : ''}" data-tpl="${escapeHtml(t.id)}" aria-pressed="${t.id === reelsState.template}"><b>${escapeHtml(reelsTplName(t))}</b><span>${escapeHtml(t.about)}</span></button>`
).join('');
grid.onclick = (e) => {
const btn = e.target.closest('[data-tpl]');
if (!btn) return;
reelsState.template = btn.dataset.tpl;
reelsState.lots = reelsState.lots.slice(0, (reelsTemplate() || {}).lots || 0);
renderReelsForm();
};
const cur = opts.templates.findIndex(t => t.id === reelsState.template);
[...grid.children].forEach((b, i) => { b.hidden = !reelsTplAll && i >= REELS_TPL_LIMIT && i !== cur; });
const moreN = [...grid.children].filter(b => b.hidden).length;
const more = document.getElementById('reelsTplMore');
more.hidden = !moreN;
more.textContent = dict.reels_tpl_more.replace('{n}', moreN);
more.onclick = () => { reelsTplAll = true; renderReelsForm(); };

renderReelsLots();
reelsSeg('reelsLang', [['uz', "O'zbekcha"], ['ru', 'Русский']], 'lang');
reelsSeg('reelsVoiceLang', [['uz', "🎙 O'zbekcha"], ['ru', '🎙 Русский']], 'voice_lang');
reelsSeg('reelsVoice', [['male', dict.reels_voice_male], ['female', dict.reels_voice_female], ['none', dict.reels_voice_none]], 'voice');
renderReelsMusic();
}

function renderReelsLots(){
const dict = reelsDict();
const t = reelsTemplate();
const field = document.getElementById('reelsLotsField');
const need = t ? t.lots : 0;
field.hidden = !need;
if (!need) return;
document.getElementById('reelsLotsHint').textContent = dict.reels_lots_hint.replace('{n}', need);
const pool = (typeof lastSkins !== 'undefined' ? lastSkins : [])
.filter(s => s.status === 'available' || !s.status)
.slice().sort((a, b) => (b.price || 0) - (a.price || 0)).slice(0, 40);
const box = document.getElementById('reelsLots');
if (!pool.length){
box.innerHTML = `<div class="skins-empty skins-empty-sm">${escapeHtml(dict.reels_no_lots)}</div>`;
return;
}
box.innerHTML = pool.map(s => {
const n = reelsState.lots.indexOf(s.id);
return `<button type="button" class="reels-lot${n >= 0 ? ' active' : ''}" data-lot="${s.id}" aria-pressed="${n >= 0}">
<img src="${escapeHtml(s.photo_url || '')}" alt="" loading="lazy">
<span class="reels-lot-txt"><b>${escapeHtml(s.title || '')}</b><span>#${s.id} · ${escapeHtml(s.wear || '')} · ${formatCoins(s.price || 0)}</span></span>
${n >= 0 ? `<span class="reels-lot-n">${n + 1}</span>` : ''}</button>`;
}).join('');
box.onclick = (e) => {
const btn = e.target.closest('[data-lot]');
if (!btn) return;
const id = Number(btn.dataset.lot);
const i = reelsState.lots.indexOf(id);
if (i >= 0) reelsState.lots.splice(i, 1);
else if (reelsState.lots.length < need) reelsState.lots.push(id);
else { reelsState.lots.shift(); reelsState.lots.push(id); }
renderReelsLots();
};
}

function stopReelsPreview(){
if (reelsAudio){ reelsAudio.pause(); reelsAudio = null; }
document.querySelectorAll('.reels-play.playing').forEach(b => { b.classList.remove('playing'); b.textContent = '▶'; });
}

function renderReelsMusic(){
const dict = reelsDict();
const t = reelsTemplate();
const items = [{ id: '', name: dict.reels_music_auto, about: t ? dict.reels_music_auto_hint.replace('{m}', t.music) : '' }].concat(reelsOptions.music);
const box = document.getElementById('reelsMusic');
box.innerHTML = items.map(m =>
`<div class="reels-mus${m.id === reelsState.music ? ' active' : ''}" role="radio" tabindex="0" aria-checked="${m.id === reelsState.music}" data-music="${escapeHtml(m.id)}">
<span class="reels-mus-txt"><b>${escapeHtml(m.name)}</b><span>${escapeHtml((m.about || '').split(',')[0])}</span></span>
${m.id && m.id !== 'none' ? `<button type="button" class="reels-play" data-play="${escapeHtml(m.id)}" aria-label="${escapeHtml(dict.reels_listen)} ${escapeHtml(m.name)}">▶</button>` : ''}</div>`
).join('');
// Описание выбранной музыки — строкой под сеткой; в самой сетке — название и темп.
const about = () => {
const m = items.find(x => x.id === reelsState.music);
document.getElementById('reelsMusicAbout').textContent = m && m.about ? m.name + ': ' + m.about : '';
};
about();
box.onclick = (e) => {
const play = e.target.closest('[data-play]');
if (play){
const was = play.classList.contains('playing');
stopReelsPreview();
if (was) return;
reelsAudio = new Audio('reels-music/' + play.dataset.play + '.mp3');
reelsAudio.play().catch(() => {});
reelsAudio.onended = stopReelsPreview;
play.classList.add('playing');
play.textContent = '■';
return;
}
const item = e.target.closest('[data-music]');
if (!item) return;
reelsState.music = item.dataset.music;
box.querySelectorAll('[data-music]').forEach(el => {
const on = el.dataset.music === reelsState.music;
el.classList.toggle('active', on);
el.setAttribute('aria-checked', on);
});
about();
};
}

const REELS_STATUS_KEYS = { queued: 'reels_st_queued', running: 'reels_st_running', done: 'reels_st_done', failed: 'reels_st_failed' };

function loadReelsList(){
adminApiFetch('/api/admin/reels/list').then(data => {
const dict = reelsDict();
const box = document.getElementById('reelsList');
const reqs = data.requests || [];
if (!reqs.length){
box.innerHTML = `<div class="skins-empty skins-empty-sm">${escapeHtml(dict.reels_empty)}</div>`;
} else {
const names = {};
(reelsOptions && reelsOptions.templates || []).forEach(t => { names[t.id] = reelsTplName(t); });
box.innerHTML = reqs.map(r => {
const when = new Date(r.created_at * 1000).toLocaleString(currentLang === 'uz' ? 'uz-UZ' : 'ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const p = r.params || {};
const bits = [names[r.template] || r.template, (p.lang || '').toUpperCase(), p.music || ''].filter(Boolean).join(' · ');
return `<div class="reels-req">
<div class="reels-req-top"><span>#${r.id} · ${escapeHtml(bits)}</span><span class="reels-badge ${escapeHtml(r.status)}">${escapeHtml(dict[REELS_STATUS_KEYS[r.status]] || r.status)}</span></div>
<div class="reels-req-note">${escapeHtml(when)}${r.command ? ' · «' + escapeHtml(r.command.slice(0, 120)) + '»' : ''}</div>
${r.note ? `<div class="reels-req-note">${escapeHtml(r.note)}</div>` : ''}
${r.run_url ? `<a href="${escapeHtml(r.run_url)}" target="_blank" rel="noopener">${escapeHtml(dict.reels_run_link)}</a>` : ''}
</div>`;
}).join('');
}
const allBtn = document.getElementById('reelsAllBtn');
allBtn.hidden = reqs.length <= 2;
const syncAll = () => {
box.classList.toggle('adm-all', reelsListAll);
allBtn.textContent = reelsListAll ? dict.reels_less : dict.reels_all.replace('{n}', reqs.length);
};
syncAll();
allBtn.onclick = () => { reelsListAll = !reelsListAll; syncAll(); };
clearTimeout(reelsPollTimer);
const busy = reqs.some(r => r.status === 'queued' || r.status === 'running');
const visible = document.getElementById('adminReelsSection').style.display !== 'none';
if (busy && visible) reelsPollTimer = setTimeout(loadReelsList, 20000);
}).catch(() => {});
}

document.getElementById('reelsCreateBtn').addEventListener('click', () => {
const dict = reelsDict();
const t = reelsTemplate();
if (!t) return;
const btn = document.getElementById('reelsCreateBtn');
btn.disabled = true;
stopReelsPreview();
adminApiFetch('/api/admin/reels/create', { method: 'POST', body: {
template: t.id, skin_ids: reelsState.lots, lang: reelsState.lang, voice_lang: reelsState.voice_lang,
voice: reelsState.voice, music: reelsState.music, command: document.getElementById('reelsCommand').value.trim(),
} }).then(() => {
showToast(dict.reels_started);
document.getElementById('reelsCommand').value = '';
if (reelsOptions) reelsOptions.used_today += 1;
renderReelsForm();
loadReelsList();
}).catch(err => {
showToast(err.message, { type: 'error' });
}).finally(() => {
btn.disabled = !(reelsOptions && reelsOptions.configured);
});
});

document.addEventListener('adminchip', (e) => {
if (e.detail === 'reels') loadAdminReels();
else { stopReelsPreview(); clearTimeout(reelsPollTimer); }
});

// ---------- Автоподтверждение пополнений по HUMO (только владелец) ----------
function humoErr(code){
const d = I18N[currentLang] || I18N.ru;
return d['admin_humo_err_' + code] || d.err_something_wrong;
}
function humoPost(path, body){
return fetch(API_BASE + path, {
method: 'POST', headers: { 'Content-Type': 'application/json' },
body: JSON.stringify(Object.assign({ init_data: tg.initData }, body || {})),
}).then(r => r.json().catch(() => ({})).then(d => (r.ok ? d : Promise.reject(d.error || 'error'))));
}
function renderHumo(s){
const d = I18N[currentLang] || I18N.ru;
const sec = document.getElementById('adminHumoSection');
sec.dataset.humoOk = '1';
const state = document.getElementById('adminHumoState');
if (!s.api_configured){ state.textContent = d.admin_humo_no_api; }
else if (s.connected){ state.textContent = d.admin_humo_connected.replace('{acc}', s.account || '?'); }
else { state.textContent = s.error === 'session_expired' ? d.admin_humo_expired : d.admin_humo_not_connected; }
document.getElementById('adminHumoLogin').hidden = !s.api_configured || s.connected;
document.getElementById('adminHumoConnected').hidden = !s.connected;
document.getElementById('adminHumoEnabled').checked = !!s.enabled;
document.getElementById('adminHumoMax').value = s.max || '';
document.getElementById('adminHumoLast4').value = s.card_last4 || '';
document.getElementById('adminHumoNotify').value = s.notify_title || s.notify_chat || '';
updateSettingsSummaries();
const list = document.getElementById('adminHumoCredits');
list.innerHTML = '';
(s.credits || []).forEach(c => {
const row = document.createElement('div');
const when = new Date(c.credited_at).toLocaleString(currentLang === 'en' ? 'en-GB' : 'ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
row.textContent = when + ' · ' + formatCoins(c.amount) + ' · ' + (c.topup_id ? d.admin_humo_matched.replace('{id}', c.topup_id) : d.admin_humo_unmatched);
list.appendChild(row);
});
if (!list.firstChild) list.textContent = d.admin_humo_no_credits;
}
function loadAdminHumo(){
adminApiFetch('/api/admin/humo/settings')
.then(renderHumo)
.catch(() => { delete document.getElementById('adminHumoSection').dataset.humoOk; });
}
document.getElementById('adminHumoSendCode').addEventListener('click', () => {
const st = document.getElementById('adminHumoStatus');
st.textContent = (I18N[currentLang] || I18N.ru).withdraw_sending;
humoPost('/api/admin/humo/settings/login_start', { phone: document.getElementById('adminHumoPhone').value })
.then(() => { document.getElementById('adminHumoCodeBox').hidden = false; st.textContent = (I18N[currentLang] || I18N.ru).admin_humo_code_sent; document.getElementById('adminHumoCode').focus(); })
.catch(code => { st.textContent = humoErr(code); });
});
document.getElementById('adminHumoSignIn').addEventListener('click', () => {
const st = document.getElementById('adminHumoStatus');
const pwBox = document.getElementById('adminHumoPasswordBox');
humoPost('/api/admin/humo/settings/login_finish', {
code: document.getElementById('adminHumoCode').value,
password: pwBox.hidden ? '' : document.getElementById('adminHumoPassword').value,
})
.then(s => { st.textContent = ''; document.getElementById('adminHumoPassword').value = ''; renderHumo(s); })
.catch(code => {
if (code === 'password_needed'){ pwBox.hidden = false; document.getElementById('adminHumoPassword').focus(); }
st.textContent = humoErr(code);
});
});
document.getElementById('adminHumoSave').addEventListener('click', () => {
const st = document.getElementById('adminHumoStatus');
humoPost('/api/admin/humo/settings', {
enabled: document.getElementById('adminHumoEnabled').checked,
max: Number(document.getElementById('adminHumoMax').value) || 0,
card_last4: document.getElementById('adminHumoLast4').value,
notify_chat: document.getElementById('adminHumoNotify').value.trim(),
})
.then(s => { renderHumo(s); st.textContent = (I18N[currentLang] || I18N.ru).admin_humo_saved; })
.catch(code => { st.textContent = humoErr(code); });
});
document.getElementById('adminHumoLogout').addEventListener('click', () => {
const d = I18N[currentLang] || I18N.ru;
if (!window.confirm(d.admin_humo_logout_confirm)) return;
humoPost('/api/admin/humo/settings/logout').then(renderHumo).catch(code => {
document.getElementById('adminHumoStatus').textContent = humoErr(code);
});
});


// ---------------- Фото пакетов ----------------
// Игры — из витрины Пополнений (слаги FazerCards); пакеты и фото — с сервера.
// Фото сжимаем на телефоне до 1024 px — сервер сам обрежет в квадрат 512.
let ppGames = null, ppSlug = null, ppPack = null;
function ppDict(){ return I18N[currentLang] || I18N.ru; }
function ppLoadGames(){
if (ppGames) return Promise.resolve(ppGames);
return fetch(API_BASE + '/api/game_topup/catalog').then(r => r.json()).then(d => {
ppGames = (d.items || []).filter(c => c.slug);
return ppGames;
}).catch(() => []);
}
function ppRenderResults(){
const box = document.getElementById('adminPpResults');
const q = document.getElementById('adminPpPick').value.trim().toLowerCase();
if (!q){ box.hidden = true; box.innerHTML = ''; return; }
ppLoadGames().then(list => {
const hits = list.filter(c => (c.name || '').toLowerCase().includes(q)).slice(0, 10);
box.hidden = false;
box.innerHTML = hits.length ? hits.map(c => `<button type="button" data-pp-pick="${escapeHtml(c.slug)}"><span>${escapeHtml(c.name)}</span></button>`).join('')
: `<div class="shop-hint">${escapeHtml(ppDict().gt_nothing_found)}</div>`;
});
}
function ppLoadPacks(){
const list = document.getElementById('adminPpList');
if (!ppSlug){ list.innerHTML = ''; return; }
list.innerHTML = `<div class="shop-hint">${escapeHtml(ppDict().loading)}</div>`;
adminApiFetch('/api/admin/game_topup/settings/pack_photos?slug=' + encodeURIComponent(ppSlug))
.then(d => {
const dict = ppDict();
list.innerHTML = (d.packs || []).map(p => `<div class="pp-row">
<span class="pp-thumb">${p.photo ? `<img src="${escapeHtml(p.photo)}" alt="">` : '📷'}</span>
<span class="pp-name">${escapeHtml(p.name)}</span>
<button type="button" class="steam-link-btn secondary" data-pp-up="${escapeHtml(p.name)}">${escapeHtml(p.photo ? dict.admin_pp_replace : dict.admin_pp_upload)}</button>
${p.photo ? `<button type="button" class="pp-del" data-pp-del="${escapeHtml(p.name)}" aria-label="${escapeHtml(dict.admin_pp_remove)}">✕</button>` : ''}
</div>`).join('') || `<div class="shop-hint">${escapeHtml(dict.gt_nothing_found)}</div>`;
})
.catch(err => { list.innerHTML = `<div class="shop-hint">${escapeHtml(err.message)}</div>`; });
}
function ppShrink(file){
return new Promise((resolve, reject) => {
const img = new Image();
const url = URL.createObjectURL(file);
img.onload = () => {
const k = Math.min(1, 1024 / Math.max(img.width, img.height));
const c = document.createElement('canvas');
c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
URL.revokeObjectURL(url);
resolve(c.toDataURL('image/jpeg', 0.9));
};
img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad_image')); };
img.src = url;
});
}
document.getElementById('adminPpPick').addEventListener('input', () => { ppSlug = null; ppRenderResults(); });
document.getElementById('adminPpResults').addEventListener('click', (e) => {
const b = e.target.closest('[data-pp-pick]');
if (!b) return;
ppSlug = b.dataset.ppPick;
const c = (ppGames || []).find(x => x.slug === ppSlug);
document.getElementById('adminPpPick').value = c ? c.name : '';
document.getElementById('adminPpResults').hidden = true;
ppLoadPacks();
});
document.getElementById('adminPpList').addEventListener('click', (e) => {
const up = e.target.closest('[data-pp-up]');
const del = e.target.closest('[data-pp-del]');
const status = document.getElementById('adminPpStatus');
if (up){ ppPack = up.dataset.ppUp; document.getElementById('adminPpFile').click(); return; }
if (del){
status.textContent = ppDict().loading;
adminApiFetch('/api/admin/game_topup/settings/pack_photos', { method: 'POST', body: { slug: ppSlug, pack: del.dataset.ppDel, remove: true } })
.then(() => { status.textContent = ppDict().admin_pp_removed; ppLoadPacks(); })
.catch(err => { status.textContent = err.message; });
}
});
document.getElementById('adminPpFile').addEventListener('change', (e) => {
const file = e.target.files && e.target.files[0];
e.target.value = '';
const status = document.getElementById('adminPpStatus');
if (!file || !ppSlug || !ppPack) return;
status.textContent = ppDict().loading;
ppShrink(file)
.then(image => adminApiFetch('/api/admin/game_topup/settings/pack_photos', { method: 'POST', body: { slug: ppSlug, pack: ppPack, image: image } }))
.then(() => { status.textContent = ppDict().admin_pp_saved; ppLoadPacks(); })
.catch(err => { status.textContent = err.message === 'bad_image' ? ppDict().admin_pp_bad : err.message; });
});


// ---------- «Переход на доску объявлений» (только владелец, docs/CLASSIFIEDS.md) ----------
// Режим «чат рядом с оплатой», отметка «юрист ответил», дата Д (не раньше чем
// через 30 дней), готовность по ТЗ и что закрыть до Д. Сервер: classifieds.py.

const CF_STEPS = [['announce', 'admin_cf_step_announce'], ['topups_off', 'admin_cf_step_topups'], ['checkout_off', 'admin_cf_step_checkout'], ['day', 'admin_cf_step_day']];
let adminCfData = null;

function cfDate(iso){ if (!iso) return '—'; const [y, m, d] = iso.split('-'); return `${d}.${m}.${y}`; }

function renderAdminClassifieds(data){
adminCfData = data;
const d = I18N[currentLang] || I18N.ru;
const st = data.state, stats = data.stats || {};
const box = document.getElementById('adminCfBody');
const today = (typeof pnlToday === 'function') ? pnlToday() : new Date().toISOString().slice(0, 10);
const steps = st.dates ? CF_STEPS.map(([k, label]) => {
const on = k === 'announce' || today >= st.dates[k];   // баннер виден сразу, как назначили дату
return `<li class="${on ? 'on' : ''}"><i></i><b>${escapeHtml(d[label])}</b><span>${cfDate(st.dates[k])}</span></li>`;
}).join('') : '';
const toggle = (id, checked, title, sub, disabled) => `<label class="adm-cf-tg${disabled ? ' off' : ''}"><span><b>${escapeHtml(title)}</b>${sub ? `<small>${escapeHtml(sub)}</small>` : ''}</span><input type="checkbox" id="${id}"${checked ? ' checked' : ''}${disabled ? ' disabled' : ''}><i></i></label>`;
const dateRow = st.date
? `<div class="adm-cf-date"><span>${escapeHtml(d.admin_cf_step_day)}: <b>${cfDate(st.date)}</b></span>${st.phase === 'on' ? '' : `<button type="button" class="adm-cf-cancel" id="adminCfCancel">${escapeHtml(d.admin_cf_cancel)}</button>`}</div>`
: `<div class="adm-cf-date"><label><small>${escapeHtml(d.admin_cf_date.replace('{date}', cfDate(data.min_date)))}</small><input type="date" id="adminCfDate" min="${data.min_date}" value="${data.min_date}"${data.lawyer_ok ? '' : ' disabled'}></label><button type="button" class="welcome-btn primary" id="adminCfSet"${data.lawyer_ok ? '' : ' disabled'}>${escapeHtml(d.admin_cf_set)}</button></div>`;
const ck = (data.checklist || []).map(c => `<li class="${c.done ? 'ok' : ''}"><i>${c.done ? '✓' : ''}</i>${escapeHtml(d['admin_cf_ck_' + c.key] || c.key)}</li>`).join('');
const num = (label, value, sub) => `<div class="adm-cf-num"><small>${escapeHtml(label)}</small><b>${value}</b>${sub ? `<span>${escapeHtml(sub)}</span>` : ''}</div>`;
box.innerHTML = `
<div class="adm-cf-phase"><span class="adm-cf-pill ph-${st.phase}">${escapeHtml(d['admin_cf_phase_' + st.phase] || st.phase)}</span></div>
<p class="adm-cf-note">${escapeHtml(d.admin_cf_note)}</p>
${steps ? `<ol class="adm-cf-steps">${steps}</ol>` : ''}
${toggle('adminCfChat', st.mode !== 'off', d.admin_cf_chat, d.admin_cf_chat_sub, !!st.date)}
${toggle('adminCfLawyer', data.lawyer_ok, d.admin_cf_lawyer, '', !!st.date)}
${dateRow}
<div class="adm-cf-h">${escapeHtml(d.admin_cf_ready)}</div>
<ul class="adm-cf-ck">${ck}</ul>
<div class="adm-cf-h">${escapeHtml(d.admin_cf_numbers)}</div>
<div class="adm-cf-nums">
${num(d.admin_cf_balances, formatCoins(stats.balances_sum || 0), d.admin_cf_people.replace('{n}', stats.balances_users || 0))}
${num(d.admin_cf_open_deals, (stats.open_orders || 0) + (stats.reserved_skins || 0))}
${num(d.admin_cf_gifts, stats.gifts_stored || 0)}
${num(d.admin_cf_deposits, formatCoins(stats.garant_deposits || 0))}
${num(d.admin_cf_chats, stats.chats || 0, d.admin_cf_chats_sub.replace('{n}', stats.chats_7d || 0).replace('{d}', stats.deals_confirmed || 0))}
</div>`;
}

function loadAdminClassifieds(){
const box = document.getElementById('adminCfBody');
if (!box || !isOwner) return;
adminApiFetch('/api/admin/classifieds')
.then(renderAdminClassifieds)
.catch(err => { box.innerHTML = `<div class="skins-empty skins-empty-sm">${escapeHtml(friendlyErrorMessage(err))}</div>`; });
}

function saveAdminClassifieds(body){
return adminApiFetch('/api/admin/classifieds', { method: 'POST', body })
.then(data => { renderAdminClassifieds(data); showToast((I18N[currentLang] || I18N.ru).admin_cf_saved); if (typeof loadClassifiedsState === 'function') loadClassifiedsState(); })
.catch(err => { if (err.data && err.data.state) renderAdminClassifieds(err.data); showAlert(err.message); });
}

document.getElementById('adminCfBody').addEventListener('change', (e) => {
if (e.target.id === 'adminCfChat') saveAdminClassifieds({ mode: e.target.checked ? 'both' : 'off' });
else if (e.target.id === 'adminCfLawyer') saveAdminClassifieds({ lawyer_ok: e.target.checked });
});

document.getElementById('adminCfBody').addEventListener('click', (e) => {
const d = I18N[currentLang] || I18N.ru;
if (e.target.id === 'adminCfSet'){
const day = document.getElementById('adminCfDate').value;
if (!day) return;
const at = (n) => { const x = new Date(day + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() - n); return cfDate(x.toISOString().slice(0, 10)); };
showConfirm(d.admin_cf_confirm.replace('{date}', cfDate(day)).replace('{topups}', at(14)).replace('{checkout}', at(7)), () => saveAdminClassifieds({ date: day }));
} else if (e.target.id === 'adminCfCancel'){
showConfirm(d.admin_cf_cancel_confirm, () => saveAdminClassifieds({ date: '' }));
}
});

document.addEventListener('adminchip', (e) => { if (e.detail === 'settings') loadAdminClassifieds(); });
