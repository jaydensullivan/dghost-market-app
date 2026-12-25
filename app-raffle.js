// ============================================================
// РОЗЫГРЫШ
//
// Страница «🎁 Розыгрыш»: приз (GIF с 3D-рендером или фото + кнопка
// 3D), таймер, участники, прогресс «пригласи 2 друзей», номер
// участника и билеты. Когда время выходит, бот сам выбирает
// победителя — здесь показываем итог, проверку честности и ведём в
// маркетплейс. Ниже — прошлые розыгрыши.
// ============================================================

// Карточка приза из инвентаря (общая с админкой). withClear — кнопка
// «убрать» для админки, иначе «3D», если для скина есть модель.
function prizeSkinHtml(ps, withClear){
const dict = I18N[currentLang] || I18N.ru;
const meta = [
ps.stattrak ? 'ST™' : '',
ps.wear || '',
(ps.float_value !== null && ps.float_value !== undefined) ? 'float ' + formatFloat(ps.float_value) : '',
].filter(Boolean).join(' · ');
return (ps.photo_url ? `<img src="${escapeHtml(ps.photo_url)}" alt="">` : '')
+ `<div class="gps-body"><div class="gps-title">${escapeHtml(ps.title)}</div>`
+ (meta ? `<div class="gps-meta">${escapeHtml(meta)}</div>` : '') + '</div>'
+ (withClear
? `<button type="button" data-gps-clear>✕</button>`
: `<button type="button" data-gps-3d style="display:none;">${dict.btn_3d}</button>`);
}

// Запись для 3D-просмотрщика, если скин есть в models/index.json.
// app-3d.js грузится отдельно (ensure3DScript) — ждём его.
function rafflePrizeModel(title){
return ensure3DScript()
.then(() => loadModelIndex())
.then(map => map[modelIndexKey(title)] || null)
.catch(() => null);
}

let raffleData = null;
let raffleTimer = null;
let raffleInviteLink = '';

function rfDict(){ return I18N[currentLang] || I18N.ru; }

function formatRaffleLeft(ms){
const dict = rfDict();
const total = Math.max(0, Math.floor(ms / 1000));
const d = Math.floor(total / 86400);
const h = Math.floor((total % 86400) / 3600);
const m = Math.floor((total % 3600) / 60);
const s = total % 60;
const pad = n => String(n).padStart(2, '0');
if (d > 0) return dict.rf_left_days.replace('{d}', d).replace('{h}', h);
return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

function raffleDate(iso){
if (!iso) return '';
const locale = currentLang === 'uz' ? 'uz-UZ' : (currentLang === 'en' ? 'en-US' : 'ru-RU');
return new Date(iso).toLocaleString(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

// Коротко для плашки: «28.09 12:13».
function raffleShortDate(iso){
if (!iso) return '—';
const d = new Date(iso);
const pad = n => String(n).padStart(2, '0');
return `${pad(d.getDate())}.${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function tickRaffle(){
const c = raffleData && raffleData.current;
const el = document.getElementById('rfCountdown');
if (!c || c.status !== 'active'){ clearInterval(raffleTimer); raffleTimer = null; return; }
const left = new Date(c.ends_at).getTime() - Date.now();
el.textContent = formatRaffleLeft(left);
// Время вышло — бот подводит итоги в течение нескольких секунд.
if (left <= 0){
clearInterval(raffleTimer);
raffleTimer = null;
el.textContent = rfDict().rf_drawing;
setTimeout(loadRaffle, 8000);
}
}

// Картинка NFT-приза: ролик (без звука, по кругу) или картинка; «Меньше анимаций» — только картинка.
function rfNftArtHtml(pg){
const calm = typeof dgMotionCalm === 'function' && dgMotionCalm();
if (pg.video_url && !calm) return `<video src="${escapeHtml(pg.video_url)}"${pg.image ? ` poster="${escapeHtml(pg.image)}"` : ''} autoplay muted loop playsinline disablepictureinpicture></video>`;
return pg.image ? `<img src="${escapeHtml(pg.image)}" alt="">` : '<div class="raffle-hero-empty">💎</div>';
}

function renderRaffleHero(c){
const hero = document.getElementById('rfHero');
const ps = c.prize_skin || {};
const img = c.gif_url || ps.photo_url;
// Приз из мира «Подарки» — NFT или обычный подарок: крупный значок вместо скина.
const pg = c.prize_gift;
// NFT — анимация подарка (MP4, как в постах лотов) на его фоне; ролика ещё нет — картинка.
const nftArt = !c.gif_url && pg && pg.type === 'nft' && (pg.video_url || pg.image);
hero.classList.toggle('is-nft', !!nftArt);
hero.style.background = nftArt && pg.backdrop_colors && typeof gfBg === 'function' ? gfBg(pg) : '';
hero.innerHTML = (nftArt ? rfNftArtHtml(pg)
: img ? `<img src="${escapeHtml(img)}" alt="">` : `<div class="raffle-hero-empty">${escapeHtml(pg ? (pg.type === 'nft' ? '💎' : (pg.emoji || '🎁')) : '🎁')}</div>`)
+ `<button type="button" class="raffle-3d-btn" id="rf3dBtn" style="display:none;">${rfDict().rf_open_3d}</button>`;
const meta = [
ps.stattrak ? 'StatTrak™' : '',
ps.wear || '',
(ps.float_value !== null && ps.float_value !== undefined) ? 'float ' + formatFloat(ps.float_value) : '',
].filter(Boolean).join(' · ');
const metaEl = document.getElementById('rfMeta');
metaEl.textContent = meta;
metaEl.style.display = meta ? '' : 'none';
// 3D-модель — только у приза-скина и когда экран розыгрыша открыт: при
// старте мини-аппа розыгрыш рисуется фоном, и app-3d.js (~100 КБ) грузился
// у всех. Открыли экран — loadRaffle перерисует героя, кнопка 3D появится.
if (c.prize_stars || c.prize_gift || !(ps.title || c.title) || typeof currentTab === 'undefined' || currentTab !== 'timer') return;
rafflePrizeModel(ps.title || c.title).then(entry => {
const btn = document.getElementById('rf3dBtn');
if (!entry || !btn) return;
btn.style.display = '';
btn.onclick = () => open3DViewer(entry.model, ps.title || c.title, entry.skin, Number(ps.float_value) || 0, entry.weapon || null, 'none', ps.pattern, ps.stickers, ps.photo_url);
});
}

function renderRaffleJoin(c, me){
const dict = rfDict();
const need = c.invites_required || raffleData.invites_required;
const perTicket = c.invites_per_ticket || raffleData.invites_per_ticket;
const have = me ? me.invites : 0;
// Раздача «пригласи в канал»: друг засчитывается, когда вступит в канал по личной ссылке.
const toChannel = c.invite_target === 'channel';
// Второе условие — подписка на канал (флаг раздачи require_sub).
const needSub = !!(c.require_sub || raffleData.require_sub);
const subscribed = !!(me && me.subscribed);
if (toChannel && me && me.channel_invite_link){
raffleInviteLink = me.channel_invite_link;
document.getElementById('rfLinkText').textContent = raffleInviteLink.replace(/^https:\/\//, '');
document.getElementById('rfLinkRow').style.display = '';
}
document.getElementById('rfCondition').textContent = (toChannel ? dict.rf_condition_channel : needSub ? dict.rf_condition_sub : dict.rf_condition).replace('{n}', need)
+ (c.winners_count > 1 ? ' · ' + dict.rf_winners_n.replace('{n}', c.winners_count) : '');
document.getElementById('rfSub').style.display = needSub ? '' : 'none';
document.getElementById('rfSubState').textContent = subscribed ? dict.rf_sub_yes : dict.rf_sub_no;
document.getElementById('rfSubActions').style.display = needSub && !subscribed ? '' : 'none';
document.getElementById('rfInvCount').textContent = have >= need ? `${have} ✅` : `${have}/${need}`;
document.getElementById('rfInvBar').style.width = Math.min(100, Math.round(have / need * 100)) + '%';
document.getElementById('rfJoin').classList.toggle('done', !!(me && me.entered));
const status = document.getElementById('rfStatus');
if (me && me.entered){
status.innerHTML = `<div class="raffle-in">${dict.rf_you_in}</div>`
+ `<div class="raffle-ticket">🎟️ ${dict.rf_entry_number} <b>#${me.entry_number}</b> · ${dict.rf_tickets.replace('{n}', me.tickets)}</div>`
+ `<div class="raffle-hint">${dict.rf_more_tickets.replace('{n}', perTicket)}</div>`
+ raffleBoostHtml(me, dict);
} else if (needSub && !subscribed && have >= need){
status.innerHTML = `<div class="raffle-hint">${dict.rf_need_sub}</div>`;
} else {
status.innerHTML = `<div class="raffle-hint">${(toChannel ? dict.rf_need_more_channel : dict.rf_need_more).replace('{n}', Math.max(0, need - have))}</div>`;
}
const pending = document.getElementById('rfPending');
pending.textContent = [
me && me.invites_pending ? dict.rf_pending.replace('{n}', me.invites_pending) : '',
me && me.invites_waiting_sub ? dict.rf_waiting_sub.replace('{n}', me.invites_waiting_sub) : '',
me && me.invites_rejected ? dict.rf_rejected.replace('{n}', me.invites_rejected) : '',
].filter(Boolean).join(' · ');
pending.style.display = pending.textContent ? '' : 'none';
document.getElementById('rfRules').innerHTML = (toChannel ? dict.rf_rules_channel_html : (needSub ? dict.rf_rules_sub_html : '') + dict.rf_rules_html)
.replace(/\{n\}/g, need).replace(/\{t\}/g, perTicket);
}

// Буст канала (Telegram Premium) — билеты сверху, только участнику.
function raffleBoostHtml(me, dict){
if (!me.boost_tickets) return '';
if (me.boosted) return `<div class="raffle-boost done">${dict.rf_boost_done.replace('{n}', me.boost_tickets)}</div>`;
if (!me.boost_url) return '';
return `<div class="raffle-boost"><div class="raffle-boost-title">${dict.rf_boost_offer.replace('{n}', me.boost_tickets)}</div>`
+ `<div class="raffle-hint">${dict.rf_boost_note}</div>`
+ `<div class="raffle-sub-actions"><button type="button" class="steam-link-btn secondary" id="rfBoostBtn">${dict.rf_boost_btn}</button>`
+ `<button type="button" class="steam-link-btn secondary" id="rfBoostCheckBtn">${dict.rf_boost_check}</button></div></div>`;
}

function openRaffleBoost(){
const url = raffleData && raffleData.me && raffleData.me.boost_url;
if (!url) return;
haptic('light');
if (tg && tg.openTelegramLink && /^https:\/\/t\.me\//.test(url)) tg.openTelegramLink(url);
else window.open(url, '_blank');
}

async function checkRaffleBoost(){
const dict = rfDict();
const btn = document.getElementById('rfBoostCheckBtn');
if (!tg || !tg.initData || !btn || btn.disabled) return;
btn.disabled = true;
try {
const r = await fetch(API_BASE + '/api/giveaway/check_sub', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({ init_data: tg.initData }),
});
const data = await r.json().catch(() => ({}));
if (!r.ok) throw new Error(errorMessage(data.error));
raffleData.me = data.me;
renderRaffle();
if (data.me.boosted) showToast(dict.rf_boost_ok);
else showErrorToast(new Error(dict.rf_boost_not_found));
} catch (e) {
showErrorToast(e);
} finally {
btn.disabled = false;
}
}

function openStarsFromRaffle(){
const stars = typeof gtItems !== 'undefined' ? gtItems.find(x => /stars/.test(x.slug || '')) : null;
if (stars && typeof openTopupCategory === 'function') openTopupCategory(stars.slug);
else goToScreen('topup');
}

function renderRaffleResult(c, me){
const dict = rfDict();
const box = document.getElementById('rfResult');
const won = me && me.is_winner;
box.innerHTML = `<div class="raffle-result-title">${dict.rf_finished}</div>`
+ (c.winner
? `<div class="raffle-result-row">🏆 ${(c.winners && c.winners.length > 1) ? dict.rf_winners : dict.rf_winner}: <b id="rfWinnerName">${escapeHtml((c.winners && c.winners.length ? c.winners : [c.winner]).join(', '))}</b>${won ? ` <span class="gw-you">${dict.gw_you}</span>` : ''}</div>`
: `<div class="raffle-result-row">${dict.rf_no_winner}</div>`)
+ `<div class="raffle-result-row">🎁 ${dict.rf_prize}: <b>${escapeHtml(c.title)}</b></div>`
+ (won ? `<div class="raffle-hint">${c.delivered ? dict.rf_delivered : (c.prize_gift ? dict.rf_you_won_gift : (c.prize_stars ? dict.rf_you_won_stars : dict.rf_you_won))}</div>` : '')
+ (!won ? `<div class="raffle-lost">${c.prize_stars ? dict.rf_not_won_stars : c.prize_gift ? dict.rf_not_won_gift : dict.rf_not_won}</div>`
+ `<button type="button" class="cta raffle-cta" id="rfMarketBtn">${c.prize_stars ? dict.rf_open_stars : c.prize_gift ? dict.rf_open_gifts : dict.rf_open_market}</button>` : '');
if (typeof dgDecodeOnce === 'function') dgDecodeOnce(document.getElementById('rfWinnerName'), 'raffle-' + c.id);
const btn = document.getElementById('rfMarketBtn');
// Приз не скин — ведём туда, где такое покупают, а не в поиск скинов по «100 ⭐ Stars».
if (btn) btn.onclick = () => c.prize_stars ? openStarsFromRaffle() : c.prize_gift ? goToScreen('gifts') : openMarketFor(c.title);
}

function renderRaffleProof(c){
const dict = rfDict();
const body = document.getElementById('rfProofBody');
const rows = [
[dict.rf_proof_id, c.id],
[dict.rf_proof_hash, `<code>${escapeHtml(c.seed_hash)}</code>`],
];
if (c.status === 'finished'){
rows.push(
[dict.rf_proof_seed, `<code>${escapeHtml(c.seed)}</code>`],
[dict.rf_proof_time, escapeHtml(raffleDate(c.drawn_at))],
[dict.rf_proof_tickets, c.tickets],
[dict.rf_proof_ticket, c.winner_ticket || '—'],
);
}
body.innerHTML = rows.map(([k, v]) => `<div class="raffle-proof-row"><span>${k}</span><b>${v}</b></div>`).join('')
+ `<div class="raffle-hint">${c.status === 'finished' ? dict.rf_proof_how_done : dict.rf_proof_how_active}</div>`
+ (c.status === 'finished' ? `<button type="button" class="steam-link-btn secondary" id="rfProofListBtn">${dict.rf_proof_list}</button><div id="rfProofList"></div>` : '');
const listBtn = document.getElementById('rfProofListBtn');
if (listBtn) listBtn.onclick = () => loadRaffleProofList(c.id);
}

function loadRaffleProofList(id){
const box = document.getElementById('rfProofList');
box.textContent = rfDict().loading;
fetch(API_BASE + '/api/giveaway/proof?id=' + id)
.then(r => r.json())
.then(data => {
let from = 1;
box.innerHTML = (data.snapshot || []).map(s => {
const to = from + s.tickets - 1;
const range = s.tickets > 1 ? `${from}–${to}` : `${from}`;
const win = data.winner_ticket >= from && data.winner_ticket <= to;
from = to + 1;
return `<div class="raffle-proof-row${win ? ' win' : ''}"><span>#${s.entry} ${escapeHtml(s.username || '')}</span><b>🎟 ${range}</b></div>`;
}).join('') || rfDict().rf_no_winner;
})
.catch(() => { box.textContent = rfDict().load_failed; });
}

function renderRaffleHistory(items){
const dict = rfDict();
const box = document.getElementById('rfHistory');
if (!items || !items.length){ box.style.display = 'none'; return; }
box.innerHTML = `<div class="gw-block-title">${dict.rf_history}</div>` + items.map(h => `
<div class="gw-winner${h.is_me ? ' me' : ''}">
<div class="gw-winner-icon">${h.prize_skin && h.prize_skin.photo_url ? `<img src="${escapeHtml(h.prize_skin.photo_url)}" alt="">` : h.prize_gift && h.prize_gift.image ? `<img src="${escapeHtml(h.prize_gift.image)}" alt="">` : '🎁'}</div>
<div class="gw-winner-info">
<div class="gw-winner-name">${escapeHtml(h.title)}</div>
<div class="gw-winner-sub">${dict.rf_finished_short}${h.winner ? ' · 🏆 ' + escapeHtml(h.winner) : ''}${h.is_me ? ` <span class="gw-you">${dict.gw_you}</span>` : ''} · ${escapeHtml(raffleDate(h.drawn_at))}</div>
</div>
</div>`).join('');
box.style.display = '';
}

// Кружки последних участников (сервер отдаёт только первые буквы имён):
// лежат стопкой, по нажатию раскрываются веером.
const RF_FACE_COLORS = ['#7A3FF2', '#C2410C', '#BE185D', '#0369A1', '#047857'];
function renderRaffleFaces(c){
const box = document.getElementById('rfFaces');
if (!box) return;
const faces = c.faces || [];
box.style.display = faces.length > 1 ? '' : 'none';
if (faces.length < 2) return;
const rest = Math.max(0, c.participants - faces.length);
const html = faces.map((ch, i) => `<span style="--i:${i};background:${RF_FACE_COLORS[i % RF_FACE_COLORS.length]}">${escapeHtml(ch)}</span>`).join('')
+ (rest ? `<span class="more" style="--i:${faces.length}">+${rest > 999 ? '999' : rest}</span>` : '');
box.style.setProperty('--n', faces.length + (rest ? 1 : 0));
// Тот же состав — не трогаем: страница обновляется сама, веер не должен схлопываться.
if (box._html !== html){ box._html = html; box.innerHTML = html; }
}
document.getElementById('rfFaces').addEventListener('click', (e) => {
const box = e.currentTarget;
box.setAttribute('aria-expanded', box.classList.toggle('open') ? 'true' : 'false');
if (typeof haptic === 'function') haptic('light');
});

function renderRaffle(){
const dict = rfDict();
const data = raffleData || {};
const c = data.current;
const me = data.me;
document.getElementById('rfEmpty').style.display = c ? 'none' : '';
document.getElementById('rfCurrent').style.display = c ? '' : 'none';
renderRaffleHistory(data.history);
renderRaffleBanner();
if (!c){
document.getElementById('rfEyebrow').textContent = '';
document.getElementById('rfTitle').textContent = dict.rf_page_title;
return;
}
const active = c.status === 'active';
document.getElementById('rfEyebrow').textContent = active ? dict.rf_now : dict.rf_finished_eyebrow;
document.getElementById('rfTitle').textContent = c.title;
renderRaffleHero(c);
document.getElementById('rfValue').textContent = c.prize_value ? formatCoins(c.prize_value) : (c.prize_stars ? '⭐ ' + c.prize_stars : '—');
document.getElementById('rfParticipants').textContent = c.participants;
renderRaffleFaces(c);
document.getElementById('rfJoin').style.display = active ? '' : 'none';
document.getElementById('rfResult').style.display = active ? 'none' : '';
document.getElementById('rfTimeLabel').textContent = active ? dict.rf_left : dict.rf_drawn_at;
if (active){
renderRaffleJoin(c, me);
if (!raffleTimer){ raffleTimer = setInterval(tickRaffle, 1000); }
tickRaffle();
prefetchRaffleLink();
prefetchRaffleShare();
} else {
document.getElementById('rfCountdown').textContent = raffleShortDate(c.drawn_at);
renderRaffleResult(c, me);
}
renderRaffleProof(c);
}

// Розыгрыш есть в промо-баннере на главной — обновляем его.
function renderRaffleBanner(){
if (typeof renderPromo === 'function') renderPromo();
if (typeof renderGiftRaffle === 'function') renderGiftRaffle();
}

function loadRaffle(){
const q = (tg && tg.initData) ? '?init_data=' + encodeURIComponent(tg.initData) : '';
return fetch(API_BASE + '/api/giveaway' + q)
.then(r => r.json())
.then(data => { raffleData = data; renderRaffle(); })
.catch(() => {});
}

// Маркетплейс с похожими скинами: то же оружие, что разыгрывалось.
function openMarketFor(title){
const weapon = String(title || '').replace(/^StatTrak™\s*/, '').split('|')[0].trim();
currentCategory = 'all';
goToScreen('shop');
if (typeof skinSearch !== 'undefined'){
skinSearch.value = weapon;
if (typeof applyFiltersAndRender === 'function') applyFiltersAndRender();
}
}

// ---------- приглашения ----------

// Ссылку грузим заранее: тогда «Копировать» работает сразу.
function prefetchRaffleLink(){
if (raffleInviteLink || !tg || !tg.initData) return;
// В раздаче «пригласи в канал» ссылка своя — личная ссылка в канал (приходит в me).
if (raffleData && raffleData.current && raffleData.current.invite_target === 'channel') return;
fetch(API_BASE + '/api/referral_info?init_data=' + encodeURIComponent(tg.initData))
.then(r => r.json())
.then(data => {
if (!data.link) return;
raffleInviteLink = data.link;
document.getElementById('rfLinkText').textContent = data.link.replace(/^https:\/\//, '');
document.getElementById('rfLinkRow').style.display = '';
})
.catch(() => {});
}

// Окно Telegram «Поделиться» (Bot API 8.0+): карточку приглашения можно
// отправить сразу в несколько контактов и групп. Карточку готовим заранее,
// при открытии розыгрыша: окно, открытое после долгого запроса, телефон
// может не считать нажатием пользователя и молча проигнорировать.
let raffleShareId = null;
let raffleShareAt = 0;
let raffleShareLoading = false;
function canShareRaffle(){
return !!(tg && tg.initData && typeof tg.shareMessage === 'function'
&& (typeof tg.isVersionAtLeast !== 'function' || tg.isVersionAtLeast('8.0')));
}

let raffleSharePromise = null;
function prefetchRaffleShare(){
if (!canShareRaffle()) return Promise.resolve(null);
if (raffleShareId && Date.now() - raffleShareAt < 20 * 60 * 1000) return Promise.resolve(raffleShareId);
if (raffleShareLoading && raffleSharePromise) return raffleSharePromise;
raffleShareLoading = true;
raffleSharePromise = fetch(API_BASE + '/api/giveaway/invite_prepare', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({ init_data: tg.initData }),
})
.then(r => r.ok ? r.json() : null)
.then(data => {
if (data && data.prepared_id){ raffleShareId = data.prepared_id; raffleShareAt = Date.now(); }
return raffleShareId;
})
.catch(() => null)
.finally(() => { raffleShareLoading = false; });
return raffleSharePromise;
}

// Нажали, пока карточка ещё готовится: кнопка показывает «Готовлю…», а
// когда готово — «Отправить приглашение» (окно открываем следующим
// нажатием: после ожидания телефон может не открыть его сам).
function waitRaffleShare(){
const dict = rfDict();
const btn = document.getElementById('rfInviteBtn');
btn.disabled = true;
btn.textContent = dict.rf_invite_preparing;
prefetchRaffleShare().then(id => {
btn.disabled = false;
if (id){
btn.textContent = dict.rf_invite_ready;
return;
}
btn.textContent = dict.rf_invite_btn;
inviteFallback();
});
}

// Сначала — окно «Поделиться» с выбором нескольких чатов. Нет его (старый
// Telegram, карточка не готова) — выбор одного чата, куда бот вставит
// карточку (inline-режим), затем окно «Поделиться ссылкой».
function inviteToRaffle(){
if (!tg || !tg.initData){
showAlert(errorMessage('unauthorized'));
return;
}
haptic('light');
if (canShareRaffle()){
if (!raffleShareId || Date.now() - raffleShareAt >= 20 * 60 * 1000){
waitRaffleShare();
return;
}
try {
tg.shareMessage(raffleShareId, (sent) => {
if (sent) showToast(rfDict().rf_invite_sent);
});
document.getElementById('rfInviteBtn').textContent = rfDict().rf_invite_btn;
return;
} catch (e) {}
}
inviteFallback();
}

// Окно «Поделиться» не открылось (карточка устарела и т. п.) — готовим заново.
if (tg && typeof tg.onEvent === 'function'){
tg.onEvent('shareMessageFailed', () => { raffleShareId = null; });
}

function inviteFallback(){
if (typeof tg.switchInlineQuery === 'function' && (!tg.isVersionAtLeast || tg.isVersionAtLeast('6.7'))){
try {
tg.switchInlineQuery('invite', ['users', 'groups', 'channels']);
return;
} catch (e) {}
}
if (raffleInviteLink){
const c = raffleData && raffleData.current;
const text = rfDict().rf_share_text.replace('{title}', c ? c.title : '');
tg.openTelegramLink('https://t.me/share/url?url=' + encodeURIComponent(raffleInviteLink) + '&text=' + encodeURIComponent(text));
return;
}
sendRaffleInviteToDm();
}

async function sendRaffleInviteToDm(){
const dict = rfDict();
if (!tg || !tg.initData) return;
const btn = document.getElementById('rfDmBtn');
if (btn.disabled) return;
btn.disabled = true;
try {
const r = await fetch(API_BASE + '/api/giveaway/invite_send', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({ init_data: tg.initData }),
});
const data = await r.json().catch(() => ({}));
if (r.ok) showToast(dict.gw_invite_dm_sent);
else if (data.error === 'too_often') showToast(dict.gw_invite_dm_wait);
else if (data.error === 'dm_failed') showErrorToast(new Error(dict.gw_invite_dm_need_start));
else showErrorToast(new Error(errorMessage(data.error)));
} catch (e) {
showErrorToast(e);
} finally {
btn.disabled = false;
}
}

// ---------- подписка на канал ----------

function openRaffleChannel(){
const url = raffleData && raffleData.channel_url;
if (!url) return;
haptic('light');
if (tg && tg.openTelegramLink && /^https:\/\/t\.me\//.test(url)) tg.openTelegramLink(url);
else window.open(url, '_blank');
}

async function checkRaffleSub(){
const dict = rfDict();
if (!tg || !tg.initData) return;
const btn = document.getElementById('rfSubCheckBtn');
if (btn.disabled) return;
btn.disabled = true;
try {
const r = await fetch(API_BASE + '/api/giveaway/check_sub', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({ init_data: tg.initData }),
});
const data = await r.json().catch(() => ({}));
if (!r.ok) throw new Error(errorMessage(data.error));
raffleData.me = data.me;
renderRaffle();
if (data.me.entered) showToast(dict.rf_sub_ok_in);
else if (data.me.subscribed) showToast(dict.rf_sub_ok);
else if (data.me.subscribed === false) showErrorToast(new Error(dict.rf_sub_not_found));
else showErrorToast(new Error(dict.rf_sub_unknown));
} catch (e) {
showErrorToast(e);
} finally {
btn.disabled = false;
}
}

function copyRaffleLink(){
if (!raffleInviteLink) return;
const done = () => showToast(rfDict().gw_invite_copied);
if (navigator.clipboard && navigator.clipboard.writeText){
navigator.clipboard.writeText(raffleInviteLink).then(done).catch(fallback);
} else {
fallback();
}
function fallback(){
const ta = document.createElement('textarea');
ta.value = raffleInviteLink;
document.body.appendChild(ta);
ta.select();
try { document.execCommand('copy'); done(); } catch (e) {}
ta.remove();
}
}

document.getElementById('rfInviteBtn').addEventListener('click', inviteToRaffle);
document.getElementById('rfDmBtn').addEventListener('click', sendRaffleInviteToDm);
document.getElementById('rfCopyBtn').addEventListener('click', copyRaffleLink);
document.getElementById('rfSubBtn').addEventListener('click', openRaffleChannel);
document.getElementById('rfSubCheckBtn').addEventListener('click', checkRaffleSub);
// Кнопки буста перерисовываются вместе со статусом — ловим нажатия на контейнере.
document.getElementById('rfStatus').addEventListener('click', e => {
if (e.target.closest('#rfBoostBtn')) openRaffleBoost();
else if (e.target.closest('#rfBoostCheckBtn')) checkRaffleBoost();
});
document.getElementById('rfBackBtn').addEventListener('click', () => goToScreen('welcome'));

// Вернулся из чата после приглашения — обновляем прогресс.
document.addEventListener('visibilitychange', () => {
if (!document.hidden && typeof currentTab !== 'undefined' && currentTab === 'timer') loadRaffle();
});

// Счётчик участников живой, пока человек смотрит на страницу.
setInterval(() => {
if (!document.hidden && typeof currentTab !== 'undefined' && currentTab === 'timer') loadRaffle();
}, 30000);

loadRaffle();
