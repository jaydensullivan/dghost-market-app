'use strict';
// Вход в админку по Face ID (app-faceid.js) на настоящем коде: какой путь
// выбран (Face ID или код), какие запросы ушли, что стало с ключом в телефоне.
// Запуск: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('vm');
const { createSandbox } = require('./harness');

function app(opts){
  opts = opts || {};
  const sb = createSandbox({ routes: opts.routes || {} });
  const c = sb.ctx;
  // Таймеры анимаций — сразу, чтобы цепочка дошла до конца.
  c.setTimeout = fn => { setImmediate(fn); return 1; };
  ['app-web.js', 'app-core.js', 'app-i18n.js'].forEach(sb.load);
  const bm = {
    isInited: true, isBiometricAvailable: true, biometricType: 'face', deviceId: 'dev-1',
    isAccessGranted: true, isBiometricTokenSaved: !!opts.saved, stored: opts.saved ? 'KEY' : '',
    authCalls: 0,
    init(cb){ cb(); },
    requestAccess(o, cb){ cb(true); },
    authenticate(o, cb){
      this.authCalls++;
      const card = vm.runInContext('dgBio.el', c);
      this.cardDuringAuth = this.cardDuringAuth || !!(card && !card.hidden);
      const deny = typeof opts.deny === 'function' ? opts.deny(this.authCalls) : opts.deny;
      deny ? cb(false) : cb(true, this.stored);
    },
    updateBiometricToken(t, cb){ this.stored = t; this.isBiometricTokenSaved = !!t; cb(true); },
  };
  if (opts.biometrics !== false) c.Telegram.WebApp.BiometricManager = bm;
  vm.runInContext(`
    var dgMotionCalm = () => true;
    var dgReplay = () => {};
    var haptic = () => {};
    var promptFor2faCode = () => Promise.resolve(${JSON.stringify(opts.code === undefined ? '123456' : opts.code)});
  `, c);
  sb.load('app-faceid.js');
  vm.runInContext('var dgPhases = []; var dgPhase0 = dgBioPhase; dgBioPhase = function(p, o){ dgPhases.push([p, o]); return dgPhase0(p, o); };', c);
  sb.bm = bm;
  sb.unlock = () => vm.runInContext('dgAdminUnlock()', c);
  sb.posts = p => sb.requests.filter(r => r.method === 'POST' && r.path === p);
  return sb;
}

const OK_LOGIN = { 'POST /api/2fa/biometric/login': () => ({ json: { ok: true, admin_2fa: 'PASS-BIO' } }) };
const OK_CODE = { 'POST /api/2fa/verify': () => ({ json: { ok: true, admin_2fa: 'PASS-CODE' } }) };

test('Face ID включён: ключ из телефона меняется на пропуск, код не спрашиваем', async () => {
  const sb = app({ saved: true, routes: OK_LOGIN });
  const pass = await sb.unlock();
  assert.equal(pass, 'PASS-BIO');
  assert.deepEqual(sb.posts('/api/2fa/biometric/login').map(r => [r.body.device_id, r.body.key]), [['dev-1', 'KEY']]);
  assert.equal(sb.posts('/api/2fa/verify').length, 0);
});

test('Face ID не включён — прежний код 2FA', async () => {
  const sb = app({ saved: false, routes: OK_CODE });
  assert.equal(await sb.unlock(), 'PASS-CODE');
  assert.equal(sb.bm.authCalls, 0);
  assert.deepEqual(sb.posts('/api/2fa/verify').map(r => r.body.code), ['123456']);
});

test('нет биометрии (Telegram на компьютере) — код', async () => {
  const sb = app({ biometrics: false, routes: OK_CODE });
  assert.equal(await sb.unlock(), 'PASS-CODE');
});

test('отменили ввод кода — null, админка не открывается', async () => {
  const sb = app({ saved: false, code: null });
  assert.equal(await sb.unlock(), null);
});

test('ключ отозван на сервере — стираем его в телефоне', async () => {
  const sb = app({ saved: true, routes: { 'POST /api/2fa/biometric/login': () => ({ status: 400, json: { error: 'bad_key' } }) } });
  sb.unlock();
  await new Promise(r => setTimeout(r, 50));
  assert.equal(sb.posts('/api/2fa/biometric/login').length, 1);
  assert.equal(sb.bm.stored, '');
  assert.equal(sb.bm.isBiometricTokenSaved, false);
});

test('Face ID не прошёл — на сервер ничего не уходит', async () => {
  const sb = app({ saved: true, deny: true });
  sb.unlock();
  await new Promise(r => setTimeout(r, 50));
  assert.equal(sb.bm.authCalls, 1);
  assert.equal(sb.requests.filter(r => r.path.startsWith('/api/2fa')).length, 0);
});

test('включение: пропуск и устройство уходят на сервер, ключ — в хранилище Telegram', async () => {
  const sb = app({ saved: false, routes: { 'POST /api/2fa/biometric/enroll': () => ({ json: { ok: true, key: 'NEW-KEY' } }) } });
  const bm = vm.runInContext('dgBioInit()', sb.ctx);
  await vm.runInContext('dgBioInit().then(bm => dgBioEnroll(bm, "PASS"))', sb.ctx);
  assert.ok(await bm);
  assert.deepEqual(sb.posts('/api/2fa/biometric/enroll').map(r => [r.body.device_id, r.body.admin_2fa]), [['dev-1', 'PASS']]);
  assert.equal(sb.bm.stored, 'NEW-KEY');
});

test('во время системного Face ID своей карточки нет — только после', async () => {
  const sb = app({ saved: true, routes: OK_LOGIN });
  assert.equal(await sb.unlock(), 'PASS-BIO');
  assert.equal(sb.bm.cardDuringAuth, false);
});

test('Face ID не прошёл → карточка «Ещё раз» → второй раз прошёл', async () => {
  const sb = app({ saved: true, deny: n => n === 1, routes: OK_LOGIN });
  const done = sb.unlock();
  await new Promise(r => setTimeout(r, 50));
  const card = vm.runInContext('dgBio.el', sb.ctx);
  assert.ok(card && !card.hidden);
  const [phase, o] = vm.runInContext('dgPhases[dgPhases.length - 1]', sb.ctx);
  assert.equal(phase, 'fail');
  o.onMain();
  assert.equal(await done, 'PASS-BIO');
  assert.equal(sb.bm.authCalls, 2);
  assert.equal(sb.bm.cardDuringAuth, false);
});
