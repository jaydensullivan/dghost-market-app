// ============================================================
// ВХОД В АДМИНКУ ПО FACE ID / ОТПЕЧАТКУ
//
// Telegram BiometricManager (Bot API 7.2+). Ключ выдаёт бот
// (/api/2fa/biometric/enroll — только сразу после кода 2FA), Telegram
// хранит его в защищённой памяти телефона и отдаёт мини-аппу только после
// Face ID. Бот меняет ключ на тот же пропуск admin_2fa, что и код
// (/api/2fa/biometric/login). Нет биометрии, Telegram на компьютере,
// ошибка — как раньше, код из приложения.
//
// Вход: сразу системное окно Face ID / отпечатка, своей карточки за ним нет.
// Карточка с Shady — только после: галочка и волна в админку или «Ещё раз» /
// «Ввести код»; и при включении. «Меньше анимаций» — без движения.
// ============================================================

const dgBio = { ready: null, el: null, wave: null };

function dgBioManager(){
const t = window.Telegram && window.Telegram.WebApp;
if (!t || !t.initData || !t.BiometricManager || !t.isVersionAtLeast || !t.isVersionAtLeast('7.2')) return null;
return t.BiometricManager;
}

// BiometricManager.init — один раз; без ответа за 2,5 с считаем, что биометрии нет.
function dgBioInit(){
if (dgBio.ready) return dgBio.ready;
dgBio.ready = new Promise(resolve => {
const bm = dgBioManager();
if (!bm) return resolve(null);
if (bm.isInited) return resolve(bm);
const timer = setTimeout(() => resolve(bm.isInited ? bm : null), 2500);
try { bm.init(() => { clearTimeout(timer); resolve(bm); }); }
catch(e) { clearTimeout(timer); resolve(null); }
});
return dgBio.ready;
}

function dgBioUsable(bm){
return !!(bm && bm.isInited && bm.isBiometricAvailable && bm.deviceId);
}

function dgBioKind(bm){
return bm && bm.biometricType === 'finger' ? 'finger' : 'face';
}

function dgBioDict(){
return (typeof I18N !== 'undefined' && (I18N[currentLang] || I18N.ru)) || {};
}

function dgBioPost(path, body){
return fetch(API_BASE + path, {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify(Object.assign({ init_data: tg.initData }, body))
}).then(async r => {
const data = await r.json().catch(() => ({}));
if (!r.ok){ const e = new Error(data.error || 'network'); e.code = data.error || 'network'; throw e; }
return data;
});
}

// Обёртки над колбэками Telegram: null — отказ или отмена.
function dgBioAuthenticate(bm, reason){
return new Promise(resolve => {
try { bm.authenticate({ reason: reason }, (ok, token) => resolve(ok ? (token || '') : null)); }
catch(e) { resolve(null); }
});
}
function dgBioAccess(bm, reason){
return new Promise(resolve => {
if (bm.isAccessGranted) return resolve(true);
try { bm.requestAccess({ reason: reason }, ok => resolve(!!ok)); }
catch(e) { resolve(false); }
});
}
function dgBioStore(bm, token){
return new Promise(resolve => {
try { bm.updateBiometricToken(token, ok => resolve(!!ok)); }
catch(e) { resolve(false); }
});
}

const dgBioWait = ms => new Promise(r => setTimeout(r, dgMotionCalm() ? Math.min(ms, 250) : ms));

// ---------- карточка ----------

const DG_BIO_GLYPH = {
face: '<path d="M60 27c-14.5 0-24 10.6-24 25.6C36 71 46.6 91 60 91s24-20 24-38.4C84 37.6 74.5 27 60 27z"/>'
+ '<path d="M49 53v4M71 53v4M60 55v11h-4M51.5 76.5c5 3.6 12 3.6 17 0"/>',
finger: '<path d="M44 52a16 16 0 0132 0v8"/><path d="M38 64v-12a22 22 0 0144 0v14"/>'
+ '<path d="M50 54a10 10 0 0120 0v14c0 6-2 11-5 15"/><path d="M60 54v18c0 5-1.5 9-4 13"/><path d="M44 66c0 9 2 15 6 21"/>'
};

function dgBioCard(){
if (dgBio.el) return dgBio.el;
const el = document.createElement('div');
el.className = 'dg-bio';
el.hidden = true;
el.setAttribute('role', 'dialog');
el.setAttribute('aria-modal', 'true');
el.setAttribute('aria-labelledby', 'dgBioTitle');
el.innerHTML = '<div class="dg-bio-card">'
+ '<div class="dg-bio-shady" aria-hidden="true"><img alt="" width="96" height="96" decoding="async"></div>'
+ '<div class="dg-bio-vis" aria-hidden="true">'
+ '<svg class="dg-bio-frame" viewBox="0 0 120 120"><path d="M10 36V22a12 12 0 0112-12h14M84 10h14a12 12 0 0112 12v14M110 84v14a12 12 0 01-12 12H84M36 110H22a12 12 0 01-12-12V84"/></svg>'
+ '<svg class="dg-bio-glyph" viewBox="0 0 120 120"></svg>'
+ '<svg class="dg-bio-ring" viewBox="0 0 120 120"><circle class="dg-bio-ring-bg" cx="60" cy="60" r="50"/><circle class="dg-bio-ring-arc" cx="60" cy="60" r="50"/><path class="dg-bio-chk" d="M40 61l13 13 27-28"/></svg>'
+ '</div>'
+ '<h3 class="dg-bio-title" id="dgBioTitle"></h3>'
+ '<p class="dg-bio-hint" aria-live="polite"></p>'
+ '<div class="dg-bio-acts"><button type="button" class="dg-bio-btn dg-bio-main"></button><button type="button" class="dg-bio-btn dg-bio-alt"></button></div>'
+ '</div>';
document.body.appendChild(el);
dgBio.el = el;
return el;
}

const DG_BIO_SHADY = { offer: 'shh', check: 'shh', ok: 'cool', fail: 'facepalm' };

function dgBioPhase(phase, opts){
const el = dgBioCard();
const o = opts || {};
el.dataset.phase = phase;
if (o.kind) el.querySelector('.dg-bio-glyph').innerHTML = DG_BIO_GLYPH[o.kind];
if ('title' in o) el.querySelector('.dg-bio-title').textContent = o.title || '';
if ('hint' in o) el.querySelector('.dg-bio-hint').textContent = o.hint || '';
const pose = DG_BIO_SHADY[phase];
const img = el.querySelector('.dg-bio-shady img');
const src = 'shady/shady-' + pose + '.webp';
if (img.getAttribute('src') !== src){
img.setAttribute('src', src);
dgReplay(el.querySelector('.dg-bio-shady'), 'dg-bio-pop');
}
const main = el.querySelector('.dg-bio-main');
const alt = el.querySelector('.dg-bio-alt');
main.hidden = !o.main; alt.hidden = !o.alt;
main.textContent = o.main || ''; alt.textContent = o.alt || '';
main.onclick = o.onMain || null; alt.onclick = o.onAlt || null;
el.querySelector('.dg-bio-acts').hidden = !o.main && !o.alt;
if (phase === 'fail'){ dgReplay(el.querySelector('.dg-bio-card'), 'dg-bio-shake'); haptic('error'); }
if (phase === 'ok') haptic('success');
}

function dgBioOpen(){
const el = dgBioCard();
el.hidden = false;
el.classList.remove('dg-bio-out');
dgReplay(el, 'dg-bio-in');
}

function dgBioClose(){
const el = dgBio.el;
if (!el || el.hidden) return Promise.resolve();
el.classList.remove('dg-bio-in');
el.classList.add('dg-bio-out');
return dgBioWait(260).then(() => { el.hidden = true; el.classList.remove('dg-bio-out'); });
}

// Волна в цветах главной кнопки накрывает экран, пока открывается админка.
function dgBioWave(){
if (dgMotionCalm()) return Promise.resolve();
if (!dgBio.wave){
const w = document.createElement('div');
w.className = 'dg-bio-wave';
w.setAttribute('aria-hidden', 'true');
w.innerHTML = '<svg viewBox="0 0 100 120" preserveAspectRatio="none"><defs><linearGradient id="dgBioWaveG" x1="0" y1="0" x2=".35" y2="1">'
+ '<stop offset="0" stop-color="#2A1460"/><stop offset=".6" stop-color="#8655F6"/><stop offset="1" stop-color="#A52BFA"/></linearGradient></defs>'
+ '<path d="M0 0H100V104C84 113 70 97 50 105S16 115 0 106Z" fill="url(#dgBioWaveG)"/></svg>';
document.body.appendChild(w);
dgBio.wave = w;
}
const w = dgBio.wave;
w.classList.remove('dg-bio-wave-go', 'dg-bio-wave-off');
void w.offsetWidth;
w.classList.add('dg-bio-wave-go');
return dgBioWait(560).then(() => {
setTimeout(() => {
w.classList.add('dg-bio-wave-off');
setTimeout(() => w.classList.remove('dg-bio-wave-go', 'dg-bio-wave-off'), 420);
}, 380);
});
}

// ---------- вход ----------

// Код из приложения — прежний путь. null — отмена; ошибка — неверный код.
function dgAdminCode(){
const dict = dgBioDict();
return promptFor2faCode(dict.totp_prompt_admin_login).then(code => {
if (!code) return null;
return fetch(API_BASE + '/api/2fa/verify', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({ init_data: tg.initData, code: code })
})
.then(r => { if (!r.ok) throw new Error('bad_code'); return r.json(); })
.then(data => (data && data.admin_2fa) || '');
});
}

// Вход по Face ID. Результат: пропуск, 'code' (войти кодом) или null (закрыли).
// Свою карточку на время проверки не показываем: iOS / Android рисуют своё окно
// Face ID / отпечатка, второй скан за ним — дубль. Карточка появляется только
// после: на полсекунды с галочкой при успехе или с «Ещё раз» / «Ввести код».
function dgBioLogin(bm){
const dict = dgBioDict();
const kind = dgBioKind(bm);
return new Promise(resolve => {
let done = false;
const finish = v => { if (done) return; done = true; resolve(v); };
const toCode = () => dgBioClose().then(() => finish('code'));
const cancel = () => dgBioClose().then(() => finish(null));
const show = (phase, o) => {
const open = dgBio.el && !dgBio.el.hidden;
dgBioPhase(phase, Object.assign({ kind: kind }, o));
if (!open){ dgBioOpen(); dgBio.el.onclick = e => { if (e.target === dgBio.el) cancel(); }; }
};
const fail = hint => show('fail', {
title: dict.bio_fail, hint: hint || dict.bio_fail_hint,
main: dict.bio_retry, onMain: retry, alt: dict.bio_use_code, onAlt: toCode
});
function retry(){ dgBioClose().then(attempt); }
async function attempt(){
if (done) return;
const token = await dgBioAuthenticate(bm, dict.bio_reason);
if (done) return;
if (token === null) return fail();
// Ключа в телефоне нет (стёрли данные Telegram) — только код.
if (!token){ dgBioStore(bm, ''); return finish('code'); }
try {
const data = await dgBioPost('/api/2fa/biometric/login', { device_id: bm.deviceId, key: token });
if (done) return;
show('ok', { title: dict.bio_ok, hint: '' });
await dgBioWait(500);
await dgBioWave();
dgBio.el.hidden = true;
finish(data.admin_2fa || '');
} catch(e) {
if (done) return;
// Ключ отозван на сервере (новый секрет, 2FA выключили) — стереть и в код.
if (e.code === 'bad_key' || e.code === 'totp_not_enabled') dgBioStore(bm, '');
fail(e.code === 'totp_locked' ? dict.totp_locked_msg : (e.code === 'bad_key' ? dict.bio_key_reset : dict.bio_fail_hint));
}
}
attempt();
});
}

// Вход в админку при включённой 2FA: Face ID, если включён на этом телефоне,
// иначе код. Возвращает пропуск, null (передумали) или ошибку (неверный код).
async function dgAdminUnlock(){
const bm = await dgBioInit();
if (dgBioUsable(bm) && bm.isBiometricTokenSaved && bm.isAccessGranted){
const res = await dgBioLogin(bm);
if (res === null) return null;
if (res !== 'code') return res;
}
const pass = await dgAdminCode();
if (pass) setTimeout(() => dgBioOffer(bm, pass), dgMotionCalm() ? 300 : 900);
return pass;
}

// ---------- включение ----------

function dgBioSkipped(){ try { return localStorage.getItem('dg_bio_skip') === '1'; } catch(e) { return false; } }
function dgBioSkip(v){ try { v ? localStorage.setItem('dg_bio_skip', '1') : localStorage.removeItem('dg_bio_skip'); } catch(e) {} }

// Ключ с сервера → в хранилище Telegram. true — включено.
async function dgBioEnroll(bm, pass){
const dict = dgBioDict();
if (!(await dgBioAccess(bm, dict.bio_reason))) throw Object.assign(new Error('denied'), { code: 'denied' });
const data = await dgBioPost('/api/2fa/biometric/enroll', { device_id: bm.deviceId, admin_2fa: pass });
if (!(await dgBioStore(bm, data.key))){
dgBioPost('/api/2fa/biometric/revoke', { device_id: bm.deviceId }).catch(() => {});
throw Object.assign(new Error('store'), { code: 'store' });
}
dgBioSkip(false);
return true;
}

// После входа по коду — один раз предложить Face ID («Не сейчас» запоминается).
// direct — включили сами в «Безопасности»: сразу к включению, без вопроса.
function dgBioOffer(bm, pass, direct){
if (!dgBioUsable(bm) || bm.isBiometricTokenSaved || (!direct && dgBioSkipped())) return;
const dict = dgBioDict();
const kind = dgBioKind(bm);
const close = () => dgBioClose();
const ask = () => dgBioPhase('offer', {
kind: kind,
title: kind === 'finger' ? dict.bio_offer_title_finger : dict.bio_offer_title_face,
hint: dict.bio_offer_text,
main: dict.bio_offer_yes, onMain: yes,
alt: dict.bio_offer_no, onAlt: () => { dgBioSkip(true); close(); }
});
async function yes(){
dgBioPhase('check', { title: dict.bio_checking, hint: '' });
try {
await dgBioEnroll(bm, pass);
dgBioPhase('ok', { title: dict.bio_enabled, hint: '' });
dgBioSyncToggle();
await dgBioWait(1100);
close();
} catch(e) {
dgBioPhase('fail', {
title: dict.bio_err,
hint: e.code === 'denied' ? dict.bio_denied : (e.code === 'admin_2fa_stale' ? dict.bio_stale : dict.bio_fail_hint),
main: e.code === 'denied' && bm.openSettings ? dict.bio_settings : dict.bio_retry,
onMain: e.code === 'denied' && bm.openSettings ? () => { try { bm.openSettings(); } catch(x) {} close(); } : yes,
alt: dict.bio_offer_no, onAlt: close
});
}
}
dgBioOpen();
dgBioCard().onclick = e => { if (e.target === dgBio.el) close(); };
if (direct) yes(); else ask();
}

// ---------- переключатель в «Безопасности» ----------

function dgBioSyncToggle(){
const row = document.getElementById('bioToggleRow');
const box = document.getElementById('bioToggle');
if (!row || !box) return;
dgBioInit().then(bm => {
const st = (typeof totp2faStatus !== 'undefined' && totp2faStatus) || {};
const on = typeof isAdmin !== 'undefined' && isAdmin && st.confirmed && st.enabled_admin;
// 2FA на вход выключили — ключ на сервере уже удалён, стираем и в телефоне.
if (bm && bm.isBiometricTokenSaved && st.confirmed && !st.enabled_admin) dgBioStore(bm, '');
row.hidden = !(on && dgBioUsable(bm));
if (!row.hidden){
const label = row.querySelector('[data-bio-label]');
if (label) label.textContent = dgBioKind(bm) === 'finger' ? dgBioDict().bio_toggle_finger : dgBioDict().bio_toggle_face;
box.checked = !!bm.isBiometricTokenSaved;
}
});
}

(function(){
const box = document.getElementById('bioToggle');
if (!box) return;
box.addEventListener('change', async () => {
const dict = dgBioDict();
const bm = await dgBioInit();
if (!dgBioUsable(bm)){ box.checked = false; return; }
if (!box.checked){
await dgBioStore(bm, '');
dgBioPost('/api/2fa/biometric/revoke', { device_id: bm.deviceId }).catch(() => {});
dgBioSkip(true);
showToast(dict.bio_off);
return;
}
box.checked = false;
let pass = null;
try { pass = await promptFor2faCode(dict.bio_prompt_enable).then(code => {
if (!code) return null;
return fetch(API_BASE + '/api/2fa/verify', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({ init_data: tg.initData, code: code })
}).then(r => { if (!r.ok) throw new Error('bad_code'); return r.json(); }).then(d => (d && d.admin_2fa) || null);
}); } catch(e) { showAlert(dict.totp_wrong_code); return; }
if (!pass) return;
dgBioOffer(bm, pass, true);
});
})();
