'use strict';
// Вход в админку при 2FA: экран админки не виден, пока Face ID / код не
// подтвердили вход (раньше админка открывалась под системным окном Face ID).
// Запуск: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('vm');
const { createSandbox } = require('./harness');

const FILES = ['app-web.js', 'app-emoji.js', 'app-core.js', 'app-i18n.js', 'app-navigation.js',
  'app-shop.js', 'app-legal.js', 'app-deals.js', 'app-catalog.js', 'app-cart.js', 'app-filters.js', 'app-admin.js', 'app-faceid.js'];

function app(){
  const sb = createSandbox();
  FILES.forEach(sb.load);
  vm.runInContext(`
    totp2faStatus = { confirmed: true, enabled_admin: true };
    var unlockResolve, unlockReject, panelLoads = 0, lockedAtLoad = null;
    dgAdminUnlock = () => new Promise((res, rej) => { unlockResolve = res; unlockReject = rej; });
    ensureAdminScript = () => Promise.resolve();
    loadAdminPanel = () => { panelLoads++; lockedAtLoad = document.body.classList.contains('dg-admin-locked'); };
    showAlert = () => {};
  `, sb.ctx);
  sb.run = code => vm.runInContext(code, sb.ctx);
  sb.locked = () => sb.run("document.body.classList.contains('dg-admin-locked')");
  return sb;
}

const tick = () => new Promise(r => setImmediate(r));

test('пока Face ID не прошёл — админку не видно, после — видно', async () => {
  const sb = app();
  sb.run("switchTab('admin')");
  assert.equal(sb.locked(), true);
  assert.equal(sb.run('panelLoads'), 0);
  sb.run("unlockResolve('PASS')");
  await tick(); await tick();
  assert.equal(sb.run('panelLoads'), 1);
  assert.equal(sb.run('admin2faPass'), 'PASS');
  assert.equal(sb.locked(), false);
});

test('отменили — на главную, замок снят', async () => {
  const sb = app();
  sb.run("switchTab('admin')");
  sb.run('unlockResolve(null)');
  await tick();
  assert.equal(sb.run('currentTab'), 'shop');
  assert.equal(sb.run('panelLoads'), 0);
  assert.equal(sb.locked(), false);
});

test('неверный код — на главную, замок снят', async () => {
  const sb = app();
  sb.run("switchTab('admin')");
  sb.run("unlockReject(new Error('bad_code'))");
  await tick(); await tick();
  assert.equal(sb.run('currentTab'), 'shop');
  assert.equal(sb.locked(), false);
});

test('без 2FA на вход — админка сразу, без замка', async () => {
  const sb = app();
  sb.run('totp2faStatus.enabled_admin = false');
  sb.run("switchTab('admin')");
  assert.equal(sb.locked(), false);
  await tick();
  assert.equal(sb.run('panelLoads'), 1);
});
