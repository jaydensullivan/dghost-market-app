'use strict';
// Споры, подтверждения выплат и изменение цены — на настоящем коде
// мини-аппа (tests/harness.js): какие окна показаны и какие запросы ушли.
// Запуск: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('vm');
const { createSandbox } = require('./harness');

// Порядок как в index.html; app-admin.js грузится лениво — последним.
const FILES = ['app-web.js', 'app-emoji.js', 'app-core.js', 'app-i18n.js', 'app-navigation.js',
  'app-shop.js', 'app-legal.js', 'app-deals.js', 'app-catalog.js', 'app-cart.js', 'app-filters.js', 'app-admin.js'];

function app(opts){
  const sb = createSandbox(opts);
  FILES.forEach(sb.load);
  // Узбекский и английский словари в браузере догружаются по языку.
  sb.load('app-i18n-uz.js');
  sb.load('app-i18n-en.js');
  const c = sb.ctx;
  // Окна и уведомления — записываем, а не рисуем.
  c.showPopupSafe = (o, cb) => { sb.popups.push(o); cb(sb.answers.length ? sb.answers.shift() : 'cancel'); };
  c.showAlert = m => sb.alerts.push(String(m));
  c.showToast = (m, o) => sb.toasts.push({ message: String(m), opts: o });
  c.showErrorToast = err => sb.toasts.push({ message: err && err.message, error: true });
  sb.run = code => vm.runInContext(code, c);
  sb.dict = () => sb.run('I18N[currentLang] || I18N.ru');
  sb.posts = p => sb.requests.filter(r => r.method === 'POST' && r.path === p);
  return sb;
}

const DEAL = { skin_id: 5, title: 'AK-47 | Redline', price: 300000, payout: 285000, seller_id: 100, buyer_id: 200,
  status: 'sent', early: false, disputed: false, disputed_at: null };

async function adminWith(deals, extra){
  const sb = app({ routes: Object.assign({
    'GET /api/admin/active_deals': () => ({ json: { items: deals } }),
    'POST /api/admin/deals/5/finalize': () => ({ json: { ok: true } }),
    'POST /api/admin/deals/5/refund': () => ({ json: { ok: true } }),
    'POST /api/admin/deals/5/dismiss_dispute': () => ({ json: { ok: true } }),
    'GET /api/admin/deals/disputes': () => ({ json: { items: [] } }),
  }, extra || {}) });
  sb.run('loadAdminDeals()');
  await sb.settle();
  return sb;
}

// ------------------------------------------------------------------
// Админка: «Активные сделки»
// ------------------------------------------------------------------

test('1. обычная выплата — как раньше, без dispute_ack', async () => {
  const sb = await adminWith([DEAL]);
  sb.answers.push('yes');
  sb.click('adminDealsList', { dataset: { finalizeDeal: '5' } });
  await sb.settle();
  assert.equal(sb.popups.length, 1);
  assert.equal(sb.popups[0].message, sb.dict().admin_confirm_finalize);
  const [req] = sb.posts('/api/admin/deals/5/finalize');
  assert.deepEqual(req.body, { init_data: 'test-init-data', early_ack: false });
});

test('2. досрочная выплата — early_ack: true, без dispute_ack', async () => {
  const sb = await adminWith([Object.assign({}, DEAL, { early: true })]);
  sb.answers.push('yes');
  sb.click('adminDealsList', { dataset: { finalizeDeal: '5' } });
  await sb.settle();
  assert.equal(sb.popups[0].message, sb.dict().admin_confirm_finalize_early);
  assert.deepEqual(sb.posts('/api/admin/deals/5/finalize')[0].body, { init_data: 'test-init-data', early_ack: true });
});

test('3. выплата по спору без подтверждения — запроса нет', async () => {
  const sb = await adminWith([Object.assign({}, DEAL, { disputed: true, disputed_at: '2026-12-01T10:00:00Z' })]);
  sb.answers.push('cancel');
  sb.click('adminDealsList', { dataset: { finalizeDeal: '5' } });
  await sb.settle();
  assert.equal(sb.popups.length, 1);
  assert.equal(sb.posts('/api/admin/deals/5/finalize').length, 0);
  // Отмена снимает блокировку — кнопка снова работает.
  sb.answers.push('cancel');
  sb.click('adminDealsList', { dataset: { finalizeDeal: '5' } });
  await sb.settle();
  assert.equal(sb.popups.length, 2);
});

test('4. выплата по спору после подтверждения — dispute_ack: true', async () => {
  const sb = await adminWith([Object.assign({}, DEAL, { disputed: true, disputed_at: '2026-12-01T10:00:00Z' })]);
  sb.answers.push('yes');
  sb.click('adminDealsList', { dataset: { finalizeDeal: '5' } });
  await sb.settle();
  const p = sb.popups[0];
  const d = sb.dict();
  assert.equal(p.title, d.admin_dispute_pay_title);
  assert.match(p.message, /#5/);
  assert.match(p.message, /300/);
  assert.equal(p.buttons[0].text, d.admin_dispute_pay_yes);
  assert.equal(p.buttons[0].type, 'destructive');
  assert.deepEqual(sb.posts('/api/admin/deals/5/finalize')[0].body,
    { init_data: 'test-init-data', early_ack: false, dispute_ack: true });
});

test('5. спорная и досрочная — два отдельных окна и оба флага', async () => {
  const deal = Object.assign({}, DEAL, { disputed: true, early: true, disputed_at: '2026-12-01T10:00:00Z' });
  let sb = await adminWith([deal]);
  sb.answers.push('yes', 'yes');
  sb.click('adminDealsList', { dataset: { finalizeDeal: '5' } });
  await sb.settle();
  assert.equal(sb.popups.length, 2);
  assert.equal(sb.popups[1].message, sb.dict().admin_confirm_finalize_early);
  assert.deepEqual(sb.posts('/api/admin/deals/5/finalize')[0].body,
    { init_data: 'test-init-data', early_ack: true, dispute_ack: true });

  // Согласие на спор без согласия на досрочную выплату — запроса нет.
  sb = await adminWith([deal]);
  sb.answers.push('yes', 'cancel');
  sb.click('adminDealsList', { dataset: { finalizeDeal: '5' } });
  await sb.settle();
  assert.equal(sb.posts('/api/admin/deals/5/finalize').length, 0);
});

test('6. возврат покупателю — без dispute_ack', async () => {
  const sb = await adminWith([Object.assign({}, DEAL, { disputed: true })]);
  sb.answers.push('ok');
  sb.click('adminDealsList', { dataset: { refundDeal: '5' } });
  await sb.settle();
  assert.deepEqual(sb.posts('/api/admin/deals/5/refund')[0].body, { init_data: 'test-init-data' });
});

test('8. 409 dispute_ack_required — понятное сообщение, без повтора', async () => {
  // Спор открыли после загрузки списка: в данных его нет, бэкенд отказывает.
  const sb = await adminWith([DEAL], {
    'POST /api/admin/deals/5/finalize': () => ({ status: 409, json: { error: 'dispute_ack_required', disputed_at: 'x', evidence: [] } }),
  });
  sb.answers.push('yes');
  sb.click('adminDealsList', { dataset: { finalizeDeal: '5' } });
  await sb.settle();
  assert.equal(sb.posts('/api/admin/deals/5/finalize').length, 1);
  assert.equal(sb.alerts.length, 1);
  assert.equal(sb.alerts[0], sb.run("errorMessage('dispute_ack_required')"));
  assert.match(sb.alerts[0], /спор/);
});

test('8b. 409 already_closed и early_ack_required — тоже отдельным окном', async () => {
  for (const code of ['already_closed', 'early_ack_required']){
    const sb = await adminWith([DEAL], { 'POST /api/admin/deals/5/finalize': () => ({ status: 409, json: { error: code } }) });
    sb.answers.push('yes');
    sb.click('adminDealsList', { dataset: { finalizeDeal: '5' } });
    await sb.settle();
    assert.deepEqual(sb.alerts, [sb.run(`errorMessage('${code}')`)]);
    assert.equal(sb.posts('/api/admin/deals/5/finalize').length, 1);
  }
});

test('9. повторное нажатие во время выплаты — второй выплаты нет', async () => {
  const sb = await adminWith([DEAL]);
  sb.answers.push('yes', 'yes', 'yes');
  sb.click('adminDealsList', { dataset: { finalizeDeal: '5' } });
  sb.click('adminDealsList', { dataset: { finalizeDeal: '5' } });
  sb.click('adminDealsList', { dataset: { finalizeDeal: '5' } });
  await sb.settle();
  assert.equal(sb.popups.length, 1);
  assert.equal(sb.posts('/api/admin/deals/5/finalize').length, 1);
  // После ответа сервера кнопка снова доступна.
  sb.answers.push('yes');
  sb.click('adminDealsList', { dataset: { finalizeDeal: '5' } });
  await sb.settle();
  assert.equal(sb.posts('/api/admin/deals/5/finalize').length, 2);
});

test('карточка активной сделки показывает спор', async () => {
  const sb = await adminWith([Object.assign({}, DEAL, { disputed: true, disputed_at: '2026-12-01T10:00:00Z' }), Object.assign({}, DEAL, { skin_id: 6 })]);
  const html = sb.el('adminDealsList').innerHTML;
  assert.equal((html.match(/admin-deal-disputed/g) || []).length, 1);
});

// ------------------------------------------------------------------
// Админка: раздел «Споры»
// ------------------------------------------------------------------

async function disputesWith(activeDeal, extra){
  const dispute = { id: 5, title: 'AK-47 | Redline', price: 300000, seller_id: 100, buyer_id: 200,
    sent_at: 'x', disputed_at: '2026-12-01T10:00:00Z', release_at: null,
    evidence: [{ role: 'buyer', reason: 'не пришёл' }, { role: 'seller', reason: 'отправил' }] };
  const sb = await adminWith(activeDeal ? [activeDeal] : [], Object.assign({
    'GET /api/admin/deals/disputes': () => ({ json: { items: [dispute] } }),
  }, extra || {}));
  sb.run('loadAdminDisputes()');
  await sb.settle();
  return sb;
}

test('P0. «Выплатить продавцу» в спорах: окно спора, dispute_ack и свежий early_ack', async () => {
  const sb = await disputesWith(Object.assign({}, DEAL, { disputed: true, early: true, disputed_at: 'x' }));
  sb.answers.push('yes', 'yes');
  sb.click('adminDisputesList', { dataset: { disputeAction: 'finalize', disputeId: '5' } });
  await sb.settle();
  assert.equal(sb.popups[0].title, sb.dict().admin_dispute_pay_title);
  assert.match(sb.popups[0].message, /Доказательств от сторон: 2/);
  assert.equal(sb.popups[1].message, sb.dict().admin_confirm_finalize_early);
  assert.deepEqual(sb.posts('/api/admin/deals/5/finalize')[0].body,
    { init_data: 'test-init-data', early_ack: true, dispute_ack: true });
  assert.deepEqual(sb.toasts.map(t => t.message), [sb.dict().admin_done]);
});

test('P0. в спорах: срок прошёл — early_ack: false; отмена — без запроса', async () => {
  let sb = await disputesWith(Object.assign({}, DEAL, { disputed: true, early: false, disputed_at: 'x' }));
  sb.answers.push('yes');
  sb.click('adminDisputesList', { dataset: { disputeAction: 'finalize', disputeId: '5' } });
  await sb.settle();
  assert.equal(sb.popups.length, 1);
  assert.deepEqual(sb.posts('/api/admin/deals/5/finalize')[0].body,
    { init_data: 'test-init-data', early_ack: false, dispute_ack: true });

  sb = await disputesWith(Object.assign({}, DEAL, { disputed: true, disputed_at: 'x' }));
  sb.answers.push('cancel');
  sb.click('adminDisputesList', { dataset: { disputeAction: 'finalize', disputeId: '5' } });
  await sb.settle();
  assert.equal(sb.posts('/api/admin/deals/5/finalize').length, 0);
});

test('P0. в спорах: сделку уже закрыли — сообщение, без выплаты', async () => {
  const sb = await disputesWith(null);
  sb.click('adminDisputesList', { dataset: { disputeAction: 'finalize', disputeId: '5' } });
  await sb.settle();
  assert.equal(sb.popups.length, 0);
  assert.deepEqual(sb.alerts, [sb.run("errorMessage('already_closed')")]);
  assert.equal(sb.posts('/api/admin/deals/5/finalize').length, 0);
});

test('6/7. возврат и отклонение спора в «Спорах» — без dispute_ack', async () => {
  for (const action of ['refund', 'dismiss_dispute']){
    const sb = await disputesWith(Object.assign({}, DEAL, { disputed: true }));
    sb.answers.push('ok');
    sb.click('adminDisputesList', { dataset: { disputeAction: action, disputeId: '5' } });
    await sb.settle();
    assert.deepEqual(sb.posts('/api/admin/deals/5/' + action)[0].body, { init_data: 'test-init-data' });
  }
});

test('9b. двойное нажатие в «Спорах» — одна выплата', async () => {
  const sb = await disputesWith(Object.assign({}, DEAL, { disputed: true, disputed_at: 'x' }));
  sb.answers.push('yes', 'yes');
  sb.click('adminDisputesList', { dataset: { disputeAction: 'finalize', disputeId: '5' } });
  sb.click('adminDisputesList', { dataset: { disputeAction: 'finalize', disputeId: '5' } });
  await sb.settle();
  assert.equal(sb.posts('/api/admin/deals/5/finalize').length, 1);
});

test('окно выплаты по спору укладывается в лимит Telegram (256 символов)', async () => {
  const sb = await adminWith([]);
  for (const lang of ['ru', 'uz', 'en']){
    sb.run(`currentLang = '${lang}'`);
    const steps = sb.run(`adminPayoutConfirmSteps({ skin_id: 123456, price: 999999999, disputed: true, early: true }, 5)`);
    steps.forEach(s => assert.ok(s.message.length <= 256, `${lang}: ${s.message.length}`));
    assert.ok(steps[0].yes.length <= 64);
    assert.ok(steps[0].title.length <= 64);
  }
});

// ------------------------------------------------------------------
// Сделки пользователя
// ------------------------------------------------------------------

const UDEAL = { id: 9, title: 'AWP | Asiimov', price: 500000, sold_at: '2026-11-30T10:00:00Z',
  sent_at: '2026-11-30T12:00:00Z', confirmed_at: null, release_at: null, disputed_at: '2026-12-01T10:00:00Z' };

test('10/14. покупатель видит спор, «Не получил» второй раз нет', () => {
  const sb = app();
  const html = sb.ctx.dealCardHtml(Object.assign({ role: 'buying' }, UDEAL));
  assert.match(html, /class="deal-dispute"/);
  assert.match(html, /data-add-evidence="9"/);
  assert.doesNotMatch(html, /data-mark-disputed/);
  assert.doesNotMatch(html, /data-mark-received/);
});

test('11. продавец видит спор и кнопку доказательств, без отмены продажи', () => {
  const sb = app();
  const html = sb.ctx.dealCardHtml(Object.assign({ role: 'selling' }, UDEAL));
  assert.match(html, /class="deal-dispute"/);
  assert.match(html, /data-add-evidence="9"/);
  assert.doesNotMatch(html, /data-cancel-sale|data-mark-sent|data-mark-disputed/);
});

test('спор после подтверждения получения — блока и доказательств нет', () => {
  const sb = app();
  for (const role of ['buying', 'selling']){
    const html = sb.ctx.dealCardHtml(Object.assign({ role }, UDEAL, { confirmed_at: '2026-12-02T10:00:00Z' }));
    assert.doesNotMatch(html, /class="deal-dispute"|data-add-evidence/);
  }
});

test('без спора карточки как раньше', () => {
  const sb = app();
  const buyer = sb.ctx.dealCardHtml(Object.assign({ role: 'buying' }, UDEAL, { disputed_at: null }));
  assert.match(buyer, /data-mark-disputed="9"/);
  assert.doesNotMatch(buyer, /class="deal-dispute"/);
});

async function submitEvidence(role){
  const sb = app({ routes: {
    'POST /api/skins/9/dispute_evidence': () => ({ json: { ok: true } }),
    'GET /api/deals': () => ({ json: { items: [] } }),
  } });
  sb.run(`lastDeals = [${JSON.stringify(Object.assign({ role }, UDEAL))}]`);
  sb.click('dealsList', { dataset: { addEvidence: '9' } });
  sb.el('disputeReason').value = 'скриншот обмена';
  sb.el('disputeTradeId').value = '123456';
  sb.el('disputeSubmitBtn').__listeners.click.forEach(fn => fn({}));
  await sb.settle();
  return sb;
}

test('12. покупатель добавляет доказательства', async () => {
  const sb = await submitEvidence('buying');
  assert.equal(sb.el('disputeIntro').textContent, sb.dict().dispute_intro_add);
  const [req] = sb.posts('/api/skins/9/dispute_evidence');
  assert.equal(req.body.reason, 'скриншот обмена');
  assert.equal(req.body.trade_id, '123456');
});

test('13. продавец добавляет доказательства (бэкенд разрешает обеим сторонам)', async () => {
  const sb = await submitEvidence('selling');
  assert.equal(sb.el('disputeIntro').textContent, sb.dict().dispute_intro_add_seller);
  assert.equal(sb.el('disputeReason').placeholder, sb.dict().dispute_reason_ph_seller);
  assert.equal(sb.posts('/api/skins/9/dispute_evidence').length, 1);
  assert.deepEqual(sb.toasts.map(t => t.message), [sb.dict().dispute_evidence_ok]);
});

// ------------------------------------------------------------------
// Изменение цены
// ------------------------------------------------------------------

const LOT = { id: 7, title: 'M4A4 | Howl', price: 100000, seller_id: 100, status: 'available' };

function buyer(prices, buyResponse){
  let n = 0;
  const sb = app({ routes: {
    'GET /api/skins/7': () => ({ json: { skin: Object.assign({}, LOT, { price: prices[Math.min(n++, prices.length - 1)] }) } }),
    'POST /api/skins/7/buy': buyResponse || (() => ({ json: { ok: true } })),
  } });
  sb.run(`pendingBuySkin = ${JSON.stringify(LOT)}`);
  sb.buy = async () => { sb.el('buyConfirmBalance').__listeners.click.forEach(fn => fn({})); await sb.settle(); };
  return sb;
}

test('15/16/17. цена изменилась до покупки — сообщение, новая цена, покупки нет', async () => {
  const sb = buyer([120000]);
  await sb.buy();
  assert.equal(sb.posts('/api/skins/7/buy').length, 0);
  const status = sb.el('buyStatus').textContent;
  assert.match(status, /100/);
  assert.match(status, /120/);
  assert.equal(status, sb.dict().buy_price_changed.replace('{old}', sb.run('formatCoins(100000)')).replace('{new}', sb.run('formatCoins(120000)')));
  assert.equal(sb.run('pendingBuySkin.price'), 120000);
  assert.equal(sb.el('buyPrice').textContent, sb.run('formatCoins(120000)'));
  // Окно перерисовано без повторного учёта просмотра.
  assert.equal(sb.posts('/api/skins/7/view').length, 0);
});

test('18. покупка — только после повторного нажатия по новой цене', async () => {
  const sb = buyer([120000, 120000]);
  await sb.buy();
  assert.equal(sb.posts('/api/skins/7/buy').length, 0);
  await sb.buy();
  assert.equal(sb.posts('/api/skins/7/buy').length, 1);
});

test('цена та же — покупка как раньше, один запрос', async () => {
  const sb = buyer([100000]);
  await sb.buy();
  assert.equal(sb.posts('/api/skins/7/buy').length, 1);
  assert.equal(sb.el('buyStatus').textContent, sb.dict().status_bought_ok);
});

test('ответ бэкенда price_changed — новая цена, без автоповтора', async () => {
  const sb = buyer([100000, 130000], () => ({ status: 400, json: { error: 'price_changed' } }));
  await sb.buy();
  assert.equal(sb.posts('/api/skins/7/buy').length, 1);
  assert.match(sb.el('buyStatus').textContent, /130/);
  assert.equal(sb.run('pendingBuySkin.price'), 130000);
});

test('двойное нажатие «Купить» — один запрос', async () => {
  const sb = buyer([100000]);
  const fire = () => sb.el('buyConfirmBalance').__listeners.click.forEach(fn => fn({}));
  fire(); fire();
  await sb.settle();
  assert.equal(sb.posts('/api/skins/7/buy').length, 1);
});

test('корзина: цена изменилась — оформления нет, новые цены и повтор вручную', async () => {
  let fresh = 150000;
  const sb = app({ routes: {
    'GET /api/skins/7': () => ({ json: { skin: Object.assign({}, LOT, { price: fresh }) } }),
    'GET /api/skins/8': () => ({ json: { skin: Object.assign({}, LOT, { id: 8, price: 50000 }) } }),
    'POST /api/cart/buy': () => ({ json: { ok: true, results: [{ skin_id: 7, ok: true }, { skin_id: 8, ok: true }], available: 0 } }),
  } });
  sb.run(`lastSkins = [${JSON.stringify(LOT)}, ${JSON.stringify(Object.assign({}, LOT, { id: 8, price: 50000 }))}]; cart = [7, 8];`);
  const checkout = async () => { sb.el('cartCheckoutBtn').__listeners.click.forEach(fn => fn({})); await sb.settle(); };
  await checkout();
  assert.equal(sb.posts('/api/cart/buy').length, 0);
  assert.equal(sb.el('cartStatus').textContent, sb.dict().cart_prices_changed.replace('{n}', 1));
  assert.equal(sb.run('lastSkins.find(s => s.id === 7).price'), 150000);
  await checkout();
  assert.equal(sb.posts('/api/cart/buy').length, 1);
});

test('price_changed переведён на все языки', () => {
  const sb = app();
  const texts = ['ru', 'uz', 'en'].map(l => { sb.run(`currentLang = '${l}'`); return sb.run("errorMessage('price_changed')"); });
  assert.equal(new Set(texts).size, 3);
  assert.ok(texts.every(t => t && t !== sb.run('I18N.ru.err_generic')));
});
