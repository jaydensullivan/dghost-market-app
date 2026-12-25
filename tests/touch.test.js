'use strict';
// Корзина: убрать лот и вернуть на место; порядок лотов на витрине.
// Запуск: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('vm');
const { createSandbox } = require('./harness');

const FILES = ['app-web.js', 'app-emoji.js', 'app-core.js', 'app-i18n.js', 'app-navigation.js',
  'app-shop.js', 'app-legal.js', 'app-deals.js', 'app-catalog.js', 'app-cart.js', 'app-filters.js', 'app-touch.js'];

function app(){
  const sb = createSandbox({});
  FILES.forEach(sb.load);
  sb.ctx.dgMotionCalm = () => true;   // без анимаций: сразу итог
  sb.run = code => vm.runInContext(code, sb.ctx);
  sb.run(`lastSkins = [1, 2, 3].map(id => ({ id, title: 'Лот ' + id, price: id * 1000, seller_id: 7 }));
    cart = [1, 2, 3]; applyFiltersAndRender = () => {};`);
  return sb;
}

test('«Вернуть» ставит лот на прежнее место в корзине', () => {
  const sb = app();
  sb.run('removeCartRow(2)');
  assert.equal(sb.run('cart.join()'), '1,3');
  assert.equal(sb.el('cartUndo').hidden, false);
  assert.equal(sb.el('cartTotalAmount').textContent, sb.run('formatCoins(4000)'));
  sb.el('cartUndoBtn').__listeners.click[0]({});
  assert.equal(sb.run('cart.join()'), '1,2,3');
  assert.equal(sb.el('cartUndo').hidden, true);
  // Повторное нажатие ничего не добавляет.
  sb.el('cartUndoBtn').__listeners.click[0]({});
  assert.equal(sb.run('cart.join()'), '1,2,3');
});

test('лота нет в корзине — убирать нечего', () => {
  const sb = app();
  sb.run('removeCartRow(99)');
  assert.equal(sb.run('cart.join()'), '1,2,3');
});

test('порядок витрины: расставленные первыми, новые следом', () => {
  const sb = app();
  assert.equal(sb.run('sortByLotOrder(lastSkins, [3, 1]).map(s => s.id).join()'), '3,1,2');
  assert.equal(sb.run('sortByLotOrder(lastSkins, [55, 2]).map(s => s.id).join()'), '2,1,3');
  assert.equal(sb.run('sortByLotOrder(lastSkins, undefined).map(s => s.id).join()'), '1,2,3');
});
