// ============================================================
// ДОСКА ОБЪЯВЛЕНИЙ: чат «Написать продавцу», «Сообщения», баннер перехода
//
// Сервер — classifieds.py в боте (docs/CLASSIFIEDS.md). Пока владелец не
// включил чат в админке («Переход»), ничего из этого не видно.
// GET /api/classifieds/state — режим, даты, непрочитанные.
// ============================================================

let dgCf = { chat: false, banner: false, unread: 0 };
let lchatFilter = 'all';
let lchatOpenId = null;
let lchatData = null;
let lchatReturnTab = 'deals';
let lchatPollTimer = null;

function lcDict(){ return I18N[currentLang] || I18N.ru; }

function lcApi(path, body){
if (!tg || !tg.initData) return Promise.reject(new Error(errorMessage('unauthorized')));
const opts = body
? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ init_data: tg.initData }, body)) }
: {};
const url = body ? API_BASE + path : API_BASE + path + (path.includes('?') ? '&' : '?') + 'init_data=' + encodeURIComponent(tg.initData);
return fetch(url, opts).then(async r => {
const data = await r.json().catch(() => ({}));
if (!r.ok) throw new Error(errorMessage(data.error));
return data;
});
}

function lcDate(iso){
if (!iso) return '';
const [y, m, d] = iso.split('-');
return `${d}.${m}.${y}`;
}

function lcTime(iso){
const t = Date.parse(iso);
if (!t) return '';
const d = new Date(t);
const pad = n => String(n).padStart(2, '0');
const today = new Date();
if (d.toDateString() === today.toDateString()) return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}`;
}

function lcSum(n){ return formatCoins(n); }

// ---------- состояние и баннер ----------

function loadClassifiedsState(){
const q = tg && tg.initData ? '?init_data=' + encodeURIComponent(tg.initData) : '';
return fetch(API_BASE + '/api/classifieds/state' + q)
.then(r => r.ok ? r.json() : null)
.then(st => { if (st){ dgCf = st; renderCfBanner(); renderLchatEntry(); } })
.catch(() => {});
}

function renderCfBanner(){
const box = document.getElementById('cfBanner');
if (!box) return;
if (!dgCf.banner || !dgCf.dates || dgCf.phase === 'on'){ box.hidden = true; return; }
const d = lcDict();
box.innerHTML = `<b>📢 ${escapeHtml(d.lc_banner_title.replace('{date}', lcDate(dgCf.dates.day)))}</b>`
+ `<span>${escapeHtml(d.lc_banner_text.replace('{date}', lcDate(dgCf.dates.day)).replace('{topups}', lcDate(dgCf.dates.topups_off)).replace('{checkout}', lcDate(dgCf.dates.checkout_off)))}</span>`;
box.hidden = false;
}

// Вход в «Сообщения» — сверху экрана «Сделки» и точка на кнопке «Сделки».
function renderLchatEntry(){
const entry = document.getElementById('lchatEntry');
const dot = document.getElementById('dealsNavDot');
const n = Number(dgCf.unread) || 0;
if (entry){
entry.hidden = !dgCf.chat;
const badge = entry.querySelector('.lchat-entry-n');
if (badge){ badge.textContent = n; badge.hidden = !n; }
}
if (dot){ dot.textContent = n > 9 ? '9+' : n; dot.hidden = !(dgCf.chat && n); }
}

// ---------- кнопка на странице лота ----------

function lchatLotButton(skin){
const box = document.getElementById('buyChatBox');
if (!box) return;
const show = dgCf.chat && skin && skin.seller_id && skin.seller_id !== currentUserId;
box.hidden = !show;
if (show) box.dataset.skinId = skin.id;
}

document.getElementById('buyChatBtn').addEventListener('click', () => {
const id = Number(document.getElementById('buyChatBox').dataset.skinId);
if (!id) return;
const btn = document.getElementById('buyChatBtn');
btn.disabled = true;
lcApi('/api/lchat/open', { market: 'skins', item_id: id })
.then(r => {
if (typeof buyOverlay !== 'undefined') buyOverlay.classList.remove('show');
openLchat(r.chat_id);
})
.catch(err => showAlert(err.message))
.finally(() => { btn.disabled = false; });
});

// ---------- экран ----------

function openLchatList(){
if (typeof currentTab === 'string' && currentTab !== 'lchat') lchatReturnTab = currentTab;
lchatOpenId = null;
switchTab('lchat');
}

function openLchat(chatId){
if (typeof currentTab === 'string' && currentTab !== 'lchat') lchatReturnTab = currentTab;
lchatOpenId = Number(chatId);
switchTab('lchat');
}

function loadLchatScreen(){
clearTimeout(lchatPollTimer);
document.getElementById('lchatListPane').hidden = !!lchatOpenId;
document.getElementById('lchatThreadPane').hidden = !lchatOpenId;
if (lchatOpenId) loadLchatThread(true);
else loadLchatList();
}

function loadLchatList(){
const box = document.getElementById('lchatList');
lcApi('/api/lchat/list').then(r => {
const d = lcDict();
const chats = (r.chats || []).filter(c => lchatFilter === 'all' || (lchatFilter === 'buying' ? c.role === 'buyer' : c.role === 'seller'));
const selling = (r.chats || []).filter(c => c.role === 'seller').reduce((s, c) => s + c.unread, 0);
const sellTab = document.querySelector('#lchatSeg [data-lchat-filter="selling"] .lchat-seg-n');
if (sellTab){ sellTab.textContent = selling; sellTab.hidden = !selling; }
dgCf.unread = (r.chats || []).reduce((s, c) => s + c.unread, 0);
renderLchatEntry();
if (!chats.length){
box.innerHTML = `<div class="skins-empty skins-empty-md">${escapeHtml(d.lc_empty)}</div>`;
return;
}
box.innerHTML = chats.map(c => {
const who = c.other_username ? '@' + c.other_username : '#' + c.other_id;
const last = c.last
? (c.last.mine ? d.lc_you : '') + (c.last.kind === 'offer' ? d.lc_offer + ': ' + lcSum(c.last.amount) : c.last.body)
: '';
const st = d['lc_st_' + c.deal_state];
const pic = c.photo ? `<img src="${escapeHtml(c.photo)}" alt="" loading="lazy">` : (c.market === 'gifts' ? '🎁' : '🔫');
return `<button type="button" class="lchat-row" data-lchat-id="${c.id}">
<span class="lchat-pic">${pic}</span>
<span class="lchat-x"><b>${escapeHtml(who)} · ${escapeHtml(c.title)}</b><span>${st ? `<em>${escapeHtml(st)}</em> · ` : ''}${escapeHtml(last)}</span></span>
<span class="lchat-r">${lcTime(c.last_at)}${c.unread ? `<i>${c.unread}</i>` : ''}</span>
</button>`;
}).join('');
}).catch(err => { box.innerHTML = `<div class="skins-empty skins-empty-sm">${escapeHtml(err.message)}</div>`; });
}

function loadLchatThread(scroll){
lcApi('/api/lchat/thread?chat_id=' + lchatOpenId).then(t => {
const keep = lchatData && lchatData.id === t.id && lchatData.messages.length === t.messages.length && lchatData.deal_state === t.deal_state;
lchatData = t;
if (!keep) renderLchatThread(scroll !== false);
lchatPollTimer = setTimeout(() => { if (currentTab === 'lchat' && lchatOpenId === t.id) loadLchatThread(false); }, 8000);
}).catch(err => {
document.getElementById('lchatThread').innerHTML = `<div class="skins-empty skins-empty-sm">${escapeHtml(err.message)}</div>`;
});
}

function renderLchatThread(scroll){
const t = lchatData, d = lcDict();
const who = t.other_username ? '@' + t.other_username : '#' + t.other_id;
const pic = t.photo ? `<img src="${escapeHtml(t.photo)}" alt="">` : (t.market === 'gifts' ? '🎁' : '🔫');
document.getElementById('lchatHead').innerHTML = `<span class="lchat-pic">${pic}</span><span class="lchat-x"><b>${escapeHtml(t.title)}</b><span>${escapeHtml(who)} · ${lcSum(t.price)}</span></span>`;
const acts = document.getElementById('lchatActs');
const btn = (a, label, cls) => `<button type="button" data-lchat-action="${a}" class="${cls || ''}">${escapeHtml(label)}</button>`;
if (t.role === 'seller' && (t.deal_state === 'open' || t.deal_state === 'reserved')){
acts.innerHTML = (t.deal_state === 'open' ? btn('reserve', d.lc_reserve) : btn('unreserve', d.lc_unreserve)) + btn('sold', d.lc_sold, 'ok');
acts.hidden = false;
} else {
acts.hidden = true;
acts.innerHTML = '';
}
const box = document.getElementById('lchatThread');
box.innerHTML = t.messages.map((m, i) => {
if (m.system){
const warn = m.body === 'card_warning' ? ' warn' : (m.body === 'confirmed' || m.body === 'sold_marked') ? ' ok' : '';
const last = i === t.messages.length - 1 || !t.messages.slice(i + 1).some(x => x.system);
const ask = m.body === 'sold_marked' && t.role === 'buyer' && t.deal_state === 'sold_marked' && last
? `<span class="lchat-yn">${btn('confirm', d.lc_yes)}${btn('deny', d.lc_no, 'no')}</span>` : '';
return `<div class="lchat-sys${warn}">${escapeHtml(d['lc_sys_' + m.body] || m.body)}${ask}</div>`;
}
if (m.kind === 'offer'){
return `<div class="lchat-msg offer${m.mine ? ' own' : ''}"><small>${escapeHtml(d.lc_offer)}</small><b>${lcSum(m.amount)}</b><i>${lcTime(m.at)}</i></div>`;
}
return `<div class="lchat-msg${m.mine ? ' own' : ''}">${escapeHtml(m.body)}<i>${lcTime(m.at)}</i></div>`;
}).join('');
if (scroll) box.scrollTop = box.scrollHeight;
}

function lchatSend(payload){
const input = document.getElementById('lchatInput');
const send = document.getElementById('lchatSendBtn');
send.disabled = true;
return lcApi('/api/lchat/send', Object.assign({ chat_id: lchatOpenId }, payload))
.then(() => { if (payload.text) input.value = ''; clearTimeout(lchatPollTimer); loadLchatThread(true); })
.catch(err => showAlert(err.message))
.finally(() => { send.disabled = false; });
}

// «Предложить цену»: поле ввода на время становится полем суммы.
function lchatOfferMode(on){
const input = document.getElementById('lchatInput');
const d = lcDict();
input.dataset.offer = on ? '1' : '';
input.setAttribute('inputmode', on ? 'numeric' : 'text');
input.placeholder = on ? d.lc_offer_prompt : d.lc_placeholder;
}

document.getElementById('lchatSendBtn').addEventListener('click', () => {
const input = document.getElementById('lchatInput');
if (input.dataset.offer){
const amount = Number(input.value.replace(/\D/g, ''));
if (amount > 0) lchatSend({ amount }).then(() => { input.value = ''; lchatOfferMode(false); });
return;
}
const text = input.value.trim();
if (text) lchatSend({ text });
});

document.getElementById('lchatQuick').addEventListener('click', (e) => {
const b = e.target.closest('[data-lchat-quick]');
if (!b) return;
const d = lcDict();
const input = document.getElementById('lchatInput');
if (b.dataset.lchatQuick === 'offer'){
lchatOfferMode(true);
input.value = lchatData ? String(lchatData.price) : '';
input.focus();
return;
}
lchatOfferMode(false);
input.value = d['lc_q_' + b.dataset.lchatQuick] || '';
input.focus();
});

document.getElementById('lchatScreen').addEventListener('click', (e) => {
const row = e.target.closest('[data-lchat-id]');
if (row){ lchatOpenId = Number(row.dataset.lchatId); lchatData = null; loadLchatScreen(); return; }
const seg = e.target.closest('[data-lchat-filter]');
if (seg){
lchatFilter = seg.dataset.lchatFilter;
document.querySelectorAll('#lchatSeg [data-lchat-filter]').forEach(x => x.classList.toggle('active', x === seg));
loadLchatList();
return;
}
const act = e.target.closest('[data-lchat-action]');
if (act){
act.disabled = true;
lcApi('/api/lchat/action', { chat_id: lchatOpenId, action: act.dataset.lchatAction })
.then(() => loadLchatThread(true))
.catch(err => { act.disabled = false; showAlert(err.message); });
}
});

document.getElementById('lchatBackBtn').addEventListener('click', () => {
clearTimeout(lchatPollTimer);
if (lchatOpenId){ lchatOpenId = null; lchatData = null; loadLchatScreen(); return; }
switchTab(lchatReturnTab || 'deals');
});

document.getElementById('lchatEntry').addEventListener('click', openLchatList);

// Кнопка «Ответить» в уведомлении бота: startapp=lchat_<id>.
(function(){
const p = tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param;
const m = typeof p === 'string' && p.match(/^lchat_(\d+)$/);
loadClassifiedsState().then(() => { if (m) openLchat(Number(m[1])); });
})();
