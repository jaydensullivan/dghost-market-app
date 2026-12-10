// ------------------------------------------------------------
// DGHOST STUDIO — продавец оформляет картинку поста в своих каналах
// (бот: studio.py — GET/POST /api/pro/studio, /preview, /bg; логотип —
// /api/pro/logo, как в «Моей подписке»).
//
// Шаблон → бренд, фон, информация, текст → живое превью на последнем лоте
// (картинку собирает бот, той же сборкой, что и пост) → «Сохранить стиль».
// Превью можно с чем угодно; сохранить — что открыто тарифом (иначе
// tier_required и кнопка к тарифам).
// ------------------------------------------------------------

const STUDIO_TPLS = ['neon', 'minimal', 'cyberpunk', 'luxury', 'clean'];
const STUDIO_TPL_NAMES = { neon: 'Neon', minimal: 'Minimal', cyberpunk: 'Cyberpunk', luxury: 'Luxury', clean: 'Clean' };
const STUDIO_FONTS = [['inter', 'Inter'], ['rajdhani', 'Rajdhani'], ['unbounded', 'Unbounded']];
const STUDIO_FIELDS = ['exterior', 'float', 'pattern', 'stickers', 'qr', 'store'];
const STUDIO_POS = ['tl', 'tc', 'tr', 'ml', 'mc', 'mr', 'bl', 'bc', 'br'];
const STUDIO_TIER_RANK = { start: 1, pro: 2, business: 3, garant: 4 };
// Готовые фоны: цвет и градиент (c1 → c2).
const STUDIO_SWATCHES = {
color: [['#0E0E12', '#0E0E12'], ['#12081F', '#12081F'], ['#0B1220', '#0B1220'], ['#F4F3F8', '#F4F3F8'], ['#1A1206', '#1A1206'], ['#0B1A12', '#0B1A12']],
gradient: [['#12081F', '#2A0D4A'], ['#0F172A', '#0E7490'], ['#1C1408', '#92400E'], ['#052E16', '#15803D'], ['#450A0A', '#BE123C'], ['#0B0B1A', '#1A0B2E']],
};
const STUDIO_COLORS = ['#FFFFFF', '#C4B5FD', '#8B5CF6', '#D946EF', '#FCEE0A', '#00F0FF', '#34D399', '#E8C26A', '#F43F5E', '#16131F'];

const studioOverlay = document.getElementById('studioOverlay');
let studioData = null;     // ответ GET /api/pro/studio
let studioStyle = null;    // правится здесь, уходит в превью и на сохранение
let studioTab = 'brand';
let studioSeq = 0;
let studioTimer = null;
let studioDirty = false;

function stDict(){
return I18N[currentLang] || I18N.ru;
}

function stT(key){
return stDict()[key] || (I18N.ru || {})[key] || key;
}

function stTierName(id){
return typeof proTierName === 'function' ? proTierName(id) : id;
}

function stLocked(need){
const tier = studioData && studioData.tier;
return (STUDIO_TIER_RANK[tier] || 0) < (STUDIO_TIER_RANK[need] || 0);
}

function stLockBadge(need){
return stLocked(need) ? `<span class="stu-lock">${escapeHtml(stTierName(need))}</span>` : '';
}

function stReq(key){
const r = (studioData && studioData.required) || {};
return r[key] || 'pro';
}

function stClone(v){
return JSON.parse(JSON.stringify(v));
}

function stApi(path, body){
return fetch(API_BASE + path, {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify(Object.assign({ init_data: tg.initData }, body)),
}).then(async r => ({ ok: r.ok, status: r.status, data: await r.json().catch(() => ({})) }));
}

function stStatus(text, kind){
const el = document.getElementById('studioStatus');
el.textContent = text || '';
el.className = 'stu-status' + (kind ? ' ' + kind : '');
el.hidden = !text;
}

// ---------- превью ----------
function stPreviewSoon(){
clearTimeout(studioTimer);
document.getElementById('studioPreview').classList.add('busy');
studioTimer = setTimeout(stPreview, 380);
}

function stPreview(){
const seq = ++studioSeq;
stApi('/api/pro/studio/preview', { style: studioStyle }).then(({ ok, status, data }) => {
if (seq !== studioSeq) return;
const box = document.getElementById('studioPreview');
if (ok && data.image){
document.getElementById('studioImg').src = data.image;
box.classList.remove('busy', 'empty');
return;
}
if (status === 429){ studioTimer = setTimeout(stPreview, 1500); return; }
box.classList.remove('busy');
stStatus(stT('stu_preview_fail'), 'bad');
}).catch(() => {
if (seq === studioSeq) document.getElementById('studioPreview').classList.remove('busy');
});
}

function stChange(mutator){
mutator(studioStyle);
studioDirty = true;
stStatus('');
stRenderPanel();
stRenderTemplates();
stPreviewSoon();
}

// ---------- шаблоны ----------
function stRenderTemplates(){
const tpls = (studioData && studioData.templates) || {};
document.getElementById('studioTpls').innerHTML = STUDIO_TPLS.map(id => {
const t = tpls[id] || { bg: { type: 'color', c1: '#111', c2: '#111' }, colors: { border: '#8B5CF6', price: '#fff' } };
const bg = t.bg.type === 'gradient' ? `linear-gradient(135deg, ${t.bg.c1}, ${t.bg.c2})` : t.bg.c1;
const need = ((studioData.required || {}).templates || {})[id] || 'pro';
return `<button type="button" class="stu-tpl${studioStyle.template === id ? ' on' : ''}" data-st-tpl="${id}">
<span class="stu-tpl-sw" style="background:${bg}; box-shadow:inset 0 0 0 2px ${t.colors.border}">
<i style="background:${t.colors.price}"></i>${stLockBadge(need)}</span>
<small>${STUDIO_TPL_NAMES[id]}</small></button>`;
}).join('');
}

document.getElementById('studioTpls').addEventListener('click', (e) => {
const btn = e.target.closest('[data-st-tpl]');
if (!btn || !studioData) return;
haptic('select');
const id = btn.dataset.stTpl;
const t = studioData.templates[id];
// Шаблон задаёт фон, цвета и скругление; бренд и поля продавца остаются.
stChange(s => {
s.template = id;
if (s.bg.type !== 'image') s.bg = stClone(t.bg);
s.colors = stClone(t.colors);
s.radius = t.radius;
});
});

// ---------- вкладки ----------
document.getElementById('studioTabs').addEventListener('click', (e) => {
const btn = e.target.closest('[data-st-tab]');
if (!btn) return;
haptic('select');
studioTab = btn.dataset.stTab;
document.querySelectorAll('#studioTabs [data-st-tab]').forEach(b => b.classList.toggle('on', b === btn));
stRenderPanel();
});

function stToggle(key, on, label, note, lockNeed){
return `<label class="stu-tog"><span>${escapeHtml(label)}${note ? `<small>${escapeHtml(note)}</small>` : ''}</span>
${lockNeed ? stLockBadge(lockNeed) : ''}<input type="checkbox" data-st-key="${key}"${on ? ' checked' : ''}><i class="stu-sw" aria-hidden="true"></i></label>`;
}

function stSlider(key, value, min, max, label, unit){
return `<label class="stu-slider"><span>${escapeHtml(label)}<b data-st-out="${key}">${value}${unit || ''}</b></span>
<input type="range" min="${min}" max="${max}" value="${value}" data-st-range="${key}" data-st-unit="${unit || ''}"></label>`;
}

function stSeg(key, value, options){
return `<div class="stu-seg">${options.map(([v, label, need]) => `<button type="button" class="${String(v) === String(value) ? 'on' : ''}" data-st-seg="${key}" data-v="${v}">${escapeHtml(label)}${need ? stLockBadge(need) : ''}</button>`).join('')}</div>`;
}

function stColorRow(key, value, label){
return `<div class="stu-color"><span>${escapeHtml(label)}</span>
<div class="stu-dots">${STUDIO_COLORS.map(c => `<button type="button" class="stu-dot${c === value ? ' on' : ''}" style="background:${c}" data-st-color="${key}" data-v="${c}" aria-label="${c}"></button>`).join('')}
<label class="stu-dot stu-dot-custom${STUDIO_COLORS.includes(value) ? '' : ' on'}" style="--c:${value}"><input type="color" value="${value.toLowerCase()}" data-st-pick="${key}" aria-label="${escapeHtml(label)}"></label></div></div>`;
}

function stLogoBlock(){
const logo = (studioData && studioData.logo) || {};
const src = logo.approved || logo.pending;
const state = logo.pending ? stT('stu_logo_pending') : logo.approved ? stT('stu_logo_ok') : logo.rejected ? stT('stu_logo_rejected') : stT('stu_logo_none');
return `<div class="stu-upl">
<span class="stu-upl-img">${src ? `<img src="${src}" alt="">` : '<svg class="gi" width="22" height="22" aria-hidden="true"><use href="#gi-image"/></svg>'}</span>
<span class="stu-upl-t"><b>${escapeHtml(stT('stu_logo'))}</b><small>${escapeHtml(state)}</small></span>
<button type="button" class="stu-mini" data-st-act="logo">${escapeHtml(src ? stT('stu_replace') : stT('stu_upload'))}</button></div>`;
}

function stRenderPanel(){
const s = studioStyle;
const box = document.getElementById('studioPanel');
if (!s){ box.innerHTML = ''; return; }
let html = '';
if (studioTab === 'brand'){
html += `<div class="stu-grp"><h4>${escapeHtml(stT('stu_logo_title'))}${stLockBadge(stReq('logo'))}</h4>${stLogoBlock()}
${stToggle('logo.show', s.logo.show, stT('stu_logo_show'), '', '')}
<div class="stu-logo-cfg"${s.logo.show ? '' : ' hidden'}>
<div class="stu-pos-wrap"><span class="stu-cap">${escapeHtml(stT('stu_logo_pos'))}</span>
<div class="stu-pos">${STUDIO_POS.map(p => `<button type="button" class="${s.logo.pos === p ? 'on' : ''}" data-st-pos="${p}" aria-label="${p}"></button>`).join('')}</div></div>
<div class="stu-sliders">${stSlider('logo.size', s.logo.size, 8, 40, stT('stu_logo_size'), '%')}${stSlider('logo.opacity', s.logo.opacity, 20, 100, stT('stu_logo_opacity'), '%')}</div>
</div></div>
<div class="stu-grp">${stToggle('hide_dghost', s.hide_dghost, stT('stu_hide_dghost'), stT('stu_hide_dghost_note'), stReq('hide_dghost'))}
<label class="stu-field"><span>${escapeHtml(stT('stu_store'))}</span>
<input type="text" maxlength="32" value="${escapeHtml(s.store_name || '')}" placeholder="${escapeHtml(stT('stu_store_ph'))}" data-st-text="store_name"></label></div>`;
} else if (studioTab === 'bg'){
const sw = STUDIO_SWATCHES[s.bg.type === 'gradient' ? 'gradient' : 'color'];
html += `<div class="stu-grp"><h4>${escapeHtml(stT('stu_bg'))}</h4>
${stSeg('bg.type', s.bg.type, [['color', stT('stu_bg_color')], ['gradient', stT('stu_bg_gradient')], ['image', stT('stu_bg_image'), stReq('bg_image')]])}`;
if (s.bg.type === 'image'){
html += `<div class="stu-upl stu-mt"><span class="stu-upl-t"><b>${escapeHtml(stT('stu_bg_image'))}</b>
<small>${escapeHtml(studioData.bg_image ? stT('stu_bg_image_ok') : stT('stu_bg_image_none'))}</small></span>
<button type="button" class="stu-mini" data-st-act="bg">${escapeHtml(studioData.bg_image ? stT('stu_replace') : stT('stu_upload'))}</button>
${studioData.bg_image ? `<button type="button" class="stu-mini" data-st-act="bg-rm">${escapeHtml(stT('stu_remove'))}</button>` : ''}</div>`;
} else {
html += `<div class="stu-swatches">${sw.map(([a, b]) => `<button type="button" class="stu-dot stu-dot-lg${s.bg.c1 === a && s.bg.c2 === b ? ' on' : ''}" style="background:${a === b ? a : `linear-gradient(135deg, ${a}, ${b})`}" data-st-bg="${a},${b}"></button>`).join('')}</div>
<div class="stu-pickers"><label class="stu-pick"><input type="color" value="${s.bg.c1.toLowerCase()}" data-st-pick="bg.c1"><span>${escapeHtml(s.bg.type === 'gradient' ? stT('stu_bg_from') : stT('stu_bg_color'))}</span></label>
${s.bg.type === 'gradient' ? `<label class="stu-pick"><input type="color" value="${s.bg.c2.toLowerCase()}" data-st-pick="bg.c2"><span>${escapeHtml(stT('stu_bg_to'))}</span></label>` : ''}</div>`;
}
html += '</div>';
} else if (studioTab === 'info'){
html += `<div class="stu-grp"><h4>${escapeHtml(stT('stu_on_card'))}</h4>
<label class="stu-tog is-fixed"><span>${escapeHtml(stT('stu_f_title_price'))}<small>${escapeHtml(stT('stu_f_always'))}</small></span><input type="checkbox" checked disabled><i class="stu-sw" aria-hidden="true"></i></label>
${STUDIO_FIELDS.map(f => stToggle('fields.' + f, s.fields[f], stT('stu_f_' + f), '', '')).join('')}</div>`;
} else {
html += `<div class="stu-grp"><h4>${escapeHtml(stT('stu_colors'))}</h4>
${stColorRow('colors.price', s.colors.price, stT('stu_c_price'))}${stColorRow('colors.border', s.colors.border, stT('stu_c_border'))}${stColorRow('colors.text', s.colors.text, stT('stu_c_text'))}</div>
<div class="stu-grp"><h4>${escapeHtml(stT('stu_text'))}</h4>
<span class="stu-cap">${escapeHtml(stT('stu_font'))}</span>
${stSeg('font', s.font, STUDIO_FONTS.map(([v, l]) => [v, l, v === 'inter' ? '' : stReq('font')]))}
<span class="stu-cap stu-mt">${escapeHtml(stT('stu_price_size'))}</span>
${stSeg('price_size', s.price_size, [['s', 'S'], ['m', 'M'], ['l', 'L']])}
${stSlider('radius', s.radius, 0, 48, stT('stu_radius'), '')}
<span class="stu-cap stu-mt">${escapeHtml(stT('stu_fx'))}</span>
${stSeg('fx', s.fx, [['none', stT('stu_fx_none')], ['shine', stT('stu_fx_shine'), stReq('fx')], ['aura', stT('stu_fx_aura'), stReq('fx')]])}</div>
<div class="stu-guard">${escapeHtml(stT('stu_guard'))}</div>`;
}
box.innerHTML = html;
}

function stSet(path, value){
const keys = path.split('.');
let obj = studioStyle;
keys.slice(0, -1).forEach(k => { obj = obj[k]; });
obj[keys[keys.length - 1]] = value;
}

const studioPanel = document.getElementById('studioPanel');

studioPanel.addEventListener('click', (e) => {
const el = e.target.closest('[data-st-seg],[data-st-pos],[data-st-color],[data-st-bg],[data-st-act]');
if (!el) return;
haptic('select');
if (el.dataset.stSeg){
const key = el.dataset.stSeg;
const v = el.dataset.v;
stChange(s => {
stSet(key, v);
// Свой фон-картинка ещё не загружен — сразу предлагаем выбрать файл.
if (key === 'bg.type' && v === 'image' && !studioData.bg_image) setTimeout(() => document.getElementById('studioBgInput').click(), 50);
if (key === 'bg.type' && v !== 'image' && s.bg.c1 === s.bg.c2 && v === 'gradient') s.bg.c2 = STUDIO_SWATCHES.gradient[0][1];
});
} else if (el.dataset.stPos){
stChange(() => stSet('logo.pos', el.dataset.stPos));
} else if (el.dataset.stColor){
stChange(() => stSet(el.dataset.stColor, el.dataset.v));
} else if (el.dataset.stBg){
const [a, b] = el.dataset.stBg.split(',');
stChange(s => { s.bg.c1 = a; s.bg.c2 = b; });
} else if (el.dataset.stAct === 'logo'){
document.getElementById('studioLogoInput').click();
} else if (el.dataset.stAct === 'bg'){
document.getElementById('studioBgInput').click();
} else if (el.dataset.stAct === 'bg-rm'){
stApi('/api/pro/studio/bg', { remove: true }).then(({ ok }) => {
if (!ok) return;
studioData.bg_image = false;
stChange(s => { s.bg = stClone(studioData.templates[s.template].bg); });
});
}
});

studioPanel.addEventListener('change', (e) => {
const el = e.target;
if (el.dataset.stKey){
stChange(() => stSet(el.dataset.stKey, el.checked));
} else if (el.dataset.stPick){
stChange(() => stSet(el.dataset.stPick, el.value.toUpperCase()));
} else if (el.dataset.stRange){
stChange(() => stSet(el.dataset.stRange, Number(el.value)));
}
});

// Ползунки и текст: превью по ходу, без перерисовки панели (иначе теряется фокус).
studioPanel.addEventListener('input', (e) => {
const el = e.target;
if (el.dataset.stRange){
stSet(el.dataset.stRange, Number(el.value));
const out = studioPanel.querySelector(`[data-st-out="${el.dataset.stRange}"]`);
if (out) out.textContent = el.value + (el.dataset.stUnit || '');
studioDirty = true;
stPreviewSoon();
} else if (el.dataset.stText){
stSet(el.dataset.stText, el.value);
studioDirty = true;
stPreviewSoon();
}
});

// ---------- загрузка логотипа и фона ----------
function stReadImage(file, maxSide, type, done){
const url = URL.createObjectURL(file);
const img = new Image();
img.onload = () => {
const k = Math.min(1, maxSide / Math.max(img.width, img.height));
const canvas = document.createElement('canvas');
canvas.width = Math.max(1, Math.round(img.width * k));
canvas.height = Math.max(1, Math.round(img.height * k));
canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
URL.revokeObjectURL(url);
done(canvas.toDataURL(type, 0.9));
};
img.onerror = () => { URL.revokeObjectURL(url); stStatus(stT('stu_bad_image'), 'bad'); };
img.src = url;
}

function stTierError(data){
if (data && data.error === 'tier_required'){
stStatus(stT('stu_need_tier').replace('{tier}', stTierName(data.tier)), 'bad tier');
return true;
}
return false;
}

document.getElementById('studioLogoInput').addEventListener('change', (e) => {
const file = e.target.files && e.target.files[0];
e.target.value = '';
if (!file) return;
stStatus(stT('stu_uploading'));
stReadImage(file, 400, 'image/png', b64 => {
stApi('/api/pro/logo', { image_base64: b64 }).then(({ ok, data }) => {
if (!ok){ if (!stTierError(data)) stStatus(stT('stu_bad_image'), 'bad'); return; }
studioData.logo = data.logo || studioData.logo;
stStatus(stT('stu_logo_sent'), 'ok');
stChange(s => { s.logo.show = true; });
if (typeof loadProSettings === 'function') loadProSettings();
});
});
});

document.getElementById('studioBgInput').addEventListener('change', (e) => {
const file = e.target.files && e.target.files[0];
e.target.value = '';
if (!file) return;
stStatus(stT('stu_uploading'));
stReadImage(file, 1600, 'image/jpeg', b64 => {
stApi('/api/pro/studio/bg', { image_base64: b64 }).then(({ ok, data }) => {
if (!ok){ if (!stTierError(data)) stStatus(stT('stu_bad_image'), 'bad'); return; }
studioData.bg_image = true;
stStatus('');
stChange(s => { s.bg.type = 'image'; });
});
});
});

// ---------- сохранить / сбросить ----------
document.getElementById('studioSave').addEventListener('click', () => {
const btn = document.getElementById('studioSave');
btn.disabled = true;
stStatus(stT('stu_saving'));
stApi('/api/pro/studio', { style: studioStyle, enabled: true }).then(({ ok, data }) => {
if (!ok){ if (!stTierError(data)) stStatus(errorMessage(data.error), 'bad'); return; }
studioData = data;
studioStyle = stClone(data.style);
studioDirty = false;
haptic('success');
stStatus(stT('stu_saved'), 'ok');
stRenderHead();
}).catch(() => stStatus(stT('err_generic'), 'bad'))
.finally(() => { btn.disabled = false; });
});

document.getElementById('studioReset').addEventListener('click', () => {
if (!studioData) return;
haptic('select');
const t = studioData.templates[studioStyle.template];
stChange(s => {
s.bg = stClone(t.bg);
s.colors = stClone(t.colors);
s.radius = t.radius;
s.font = 'inter';
s.fx = 'none';
s.price_size = 'm';
s.logo = { show: false, pos: 'br', size: 18, opacity: 100 };
s.hide_dghost = false;
STUDIO_FIELDS.forEach(f => { s.fields[f] = true; });
});
});

// Нужен тариф — по нажатию на подсказку открываем тарифы.
document.getElementById('studioStatus').addEventListener('click', (e) => {
if (!e.currentTarget.classList.contains('tier')) return;
if (typeof openProPlans === 'function') openProPlans();
});

// ---------- открыть / закрыть ----------
function stRenderHead(){
const tier = studioData && studioData.tier;
document.getElementById('studioTier').textContent = tier ? stTierName(tier) : stT('stu_free');
const lot = studioData && studioData.lot;
document.getElementById('studioLive').textContent = lot && lot.own
? stT('stu_live_own').replace('{title}', lot.title)
: stT('stu_live_demo');
const note = document.getElementById('studioNote');
note.hidden = !!tier;
note.textContent = tier ? '' : stT('stu_free_note');
}

function openStudio(){
if (!tg || !tg.initData || !studioOverlay) return;
studioOverlay.classList.add('show');
document.body.classList.add('stu-open');
stStatus('');
document.getElementById('studioPreview').classList.add('busy', 'empty');
fetch(API_BASE + '/api/pro/studio?init_data=' + encodeURIComponent(tg.initData))
.then(r => r.ok ? r.json() : Promise.reject(new Error('http')))
.then(data => {
studioData = data;
studioStyle = stClone(data.style);
studioDirty = false;
stRenderHead();
stRenderTemplates();
stRenderPanel();
stPreview();
})
.catch(() => stStatus(stT('err_generic'), 'bad'));
}

function closeStudio(){
const close = () => {
studioOverlay.classList.remove('show');
document.body.classList.remove('stu-open');
studioSeq++;
};
if (studioDirty && typeof showConfirm === 'function') showConfirm(stT('stu_leave_q'), close);
else close();
}

document.getElementById('studioBack').addEventListener('click', closeStudio);
document.getElementById('studioOpenBtn').addEventListener('click', () => { haptic('light'); openStudio(); });

const studioBaseApply = applyTranslations;
applyTranslations = function(){
studioBaseApply.apply(this, arguments);
if (studioOverlay && studioOverlay.classList.contains('show') && studioData){
stRenderHead();
stRenderPanel();
}
};
