'use strict';
// Сохранение игры «Два мира» в облаке Telegram (two-worlds/src/cloud.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

global.location = { hash: '' };
const src = fs.readFileSync(path.join(__dirname, '../two-worlds/src/cloud.js'), 'utf8');
const mod = import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));

function store(data = {}){
  const s = { data, fail: null, writes: 0,
    setItem(k, v, cb){ s.writes++; if (s.fail && s.fail(k)) return cb('ERR'); assert.ok(v.length <= 4096); s.data[k] = v; setTimeout(() => cb(null, true)); },
    getItem(k, cb){ setTimeout(() => cb(null, s.data[k] ?? '')); },
    getItems(ks, cb){ setTimeout(() => cb(null, Object.fromEntries(ks.map(k => [k, s.data[k] ?? ''])))); } };
  return s;
}
const big = c => JSON.stringify({ v: 1, t: c.repeat(9000) });

test('длинное сохранение режется на части и читается обратно', async () => {
  const { cloudSave } = await mod, s = store(), a = cloudSave(s);
  assert.equal(await a.load(), null);
  await a.save(big('а'));
  assert.equal(await cloudSave(s).load(), big('а'));
});
test('до загрузки ничего не пишем, одинаковое не повторяем', async () => {
  const { cloudSave } = await mod, s = store(), a = cloudSave(s);
  await a.save('x'); assert.equal(s.writes, 0);
  await a.load(); await a.save('x'); const n = s.writes; await a.save('x'); assert.equal(s.writes, n);
});
test('запись оборвалась — цело прошлое сохранение', async () => {
  const { cloudSave } = await mod, s = store(), a = cloudSave(s);
  await a.load(); await a.save(big('1'));
  s.fail = k => /1$/.test(k); await a.save(big('2'));
  assert.equal(await cloudSave(s).load(), big('1'));
  s.fail = null; await a.save(big('3'));
  assert.equal(await cloudSave(s).load(), big('3'));
});
test('много сохранений подряд — остаётся последнее', async () => {
  const { cloudSave } = await mod, s = store(), a = cloudSave(s);
  await a.load(); const first = a.save('1'); a.save('2'); a.save('3'); await first;
  assert.equal(await cloudSave(s).load(), '3');
});
