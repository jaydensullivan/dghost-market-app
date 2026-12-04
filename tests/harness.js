'use strict';
// Песочница для тестов мини-аппа без браузера: настоящие файлы app-*.js
// грузятся в vm-контекст (общая глобальная область, как у <script>),
// DOM — минимальная заглушка, сеть — подменённый fetch, окна Telegram —
// подменённый showPopupSafe. Так проверяется реальный код обработчиков:
// какие окна показаны и какие запросы с каким телом ушли.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');

// Элемент-заглушка: любые свойства можно читать и писать, вложенные
// объекты (style, classList, dataset) создаются по требованию, слушатели
// событий запоминаются — тест вызывает их сам.
function makeElement(id){
  const listeners = {};
  const store = { id, dataset: {}, style: { setProperty(){}, removeProperty(){}, getPropertyValue(){ return ''; } }, children: [], value: '', textContent: '', innerHTML: '', disabled: false, hidden: false, offsetWidth: 0, offsetHeight: 0, clientWidth: 0, clientHeight: 0 };
  store.parentElement = id === '#parent' ? null : undefined;
  const classes = new Set();
  const el = new Proxy(store, {
    get(t, k){
      if (k === 'addEventListener') return (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); };
      if (k === 'removeEventListener') return () => {};
      if (k === '__listeners') return listeners;
      if (k === 'classList') return {
        add: (...c) => c.forEach(x => classes.add(x)), remove: (...c) => c.forEach(x => classes.delete(x)),
        toggle: (c, on) => { const v = on === undefined ? !classes.has(c) : !!on; if (v) classes.add(c); else classes.delete(c); return v; },
        contains: c => classes.has(c),
      };
      if (k === 'parentElement' || k === 'parentNode') return t.__parent || (t.__parent = makeElement('#parent'));
      if (k in t) return t[k];
      if (typeof k === 'symbol') return undefined;
      // Методы DOM, которые коду нужны только «чтобы не упасть».
      if (['appendChild', 'prepend', 'append', 'insertBefore', 'remove', 'focus', 'blur', 'scrollIntoView', 'setAttribute', 'removeAttribute', 'click', 'scrollTo', 'replaceChildren', 'insertAdjacentHTML', 'animate', 'showModal', 'close', 'reset', 'select', 'pause', 'play', 'load', 'setPointerCapture', 'releasePointerCapture', 'replaceWith', 'before', 'after', 'cloneNode'].includes(k)) return () => {};
      if (k === 'getAttribute') return () => null;
      if (k === 'closest') return () => null;
      if (k === 'querySelector') return sel => makeElement(sel);
      if (k === 'querySelectorAll' || k === 'getElementsByTagName' || k === 'getElementsByClassName') return () => [];
      if (k === 'getBoundingClientRect') return () => ({ top: 0, left: 0, width: 0, height: 0, bottom: 0, right: 0 });
      if (k === 'getContext') return () => null;
      return undefined;
    },
    set(t, k, v){ t[k] = v; return true; },
  });
  return el;
}

function createSandbox(opts){
  opts = opts || {};
  const elements = {};
  const getEl = id => (elements[id] = elements[id] || makeElement(id));
  const documentStub = {
    getElementById: getEl,
    querySelector: sel => makeElement(sel),
    querySelectorAll: () => [],
    createElement: tag => makeElement('<' + tag + '>'),
    createDocumentFragment: () => makeElement('#fragment'),
    addEventListener: () => {},
    removeEventListener: () => {},
    body: makeElement('body'),
    documentElement: makeElement('html'),
    head: makeElement('head'),
    hidden: false,
    visibilityState: 'visible',
  };

  // Сеть: тест задаёт ответы по пути; все запросы записываются.
  const requests = [];
  const routes = opts.routes || {};
  function fetchStub(url, init){
    const u = String(url);
    const p = u.replace(/^https?:\/\/[^/]+/, '').split('?')[0];
    const body = init && init.body ? JSON.parse(init.body) : null;
    requests.push({ method: (init && init.method) || 'GET', path: p, body });
    const key = Object.keys(routes).find(k => {
      const [m, rp] = k.split(' ');
      return m === ((init && init.method) || 'GET') && rp === p;
    });
    const handler = key ? routes[key] : null;
    const res = handler ? handler(body, p) : { status: 200, json: {} };
    const status = res.status || 200;
    return Promise.resolve({
      ok: status >= 200 && status < 300,
      status,
      json: () => Promise.resolve(res.json),
      text: () => Promise.resolve(JSON.stringify(res.json)),
    });
  }

  // Окна: тест задаёт ответы по очереди ('yes' / 'cancel' / 'ok').
  const popups = [];
  const answers = opts.answers || [];
  const alerts = [];
  const toasts = [];

  const timers = [];
  const ctx = {
    console,
    document: documentStub,
    window: null,
    navigator: { userAgent: 'node', language: 'ru', clipboard: { writeText: () => Promise.resolve() } },
    location: { href: 'https://example.test/', search: '', hash: '', pathname: '/', origin: 'https://example.test' },
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    fetch: fetchStub,
    setTimeout: (fn) => { timers.push(fn); return timers.length; },
    clearTimeout: () => {},
    setInterval: () => 0,
    clearInterval: () => {},
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: () => {},
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    addEventListener: () => {},
    removeEventListener: () => {},
    scrollTo: () => {},
    innerWidth: 400, innerHeight: 800, devicePixelRatio: 1,
    matchMedia: () => ({ matches: false, addEventListener: () => {}, addListener: () => {} }),
    IntersectionObserver: function(){ return { observe(){}, unobserve(){}, disconnect(){} }; },
    ResizeObserver: function(){ return { observe(){}, unobserve(){}, disconnect(){} }; },
    MutationObserver: function(){ return { observe(){}, disconnect(){} }; },
    Image: function(){ return makeElement('img'); },
    URL, URLSearchParams, Promise, Date, Math, JSON, Error, TypeError, Set, Map, Number, String, Object, Array,
    encodeURIComponent, decodeURIComponent, parseInt, parseFloat, isNaN,
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  ctx.self = ctx;
  vm.createContext(ctx);

  const load = file => vm.runInContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), ctx, { filename: file });

  // Telegram и адрес API — как в мини-аппе, открытом из Telegram.
  vm.runInContext(`
    var Telegram = { WebApp: { initData: 'test-init-data', initDataUnsafe: { user: { id: 1 } }, ready(){}, expand(){},
      isVersionAtLeast(){ return true; }, onEvent(){}, offEvent(){}, themeParams: {}, colorScheme: 'dark',
      MainButton: { show(){}, hide(){}, setText(){}, onClick(){}, offClick(){} }, BackButton: { show(){}, hide(){}, onClick(){}, offClick(){} },
      HapticFeedback: null, setHeaderColor(){}, setBackgroundColor(){}, disableVerticalSwipes(){}, platform: 'tdesktop' } };
  `, ctx);

  ctx.showPopupSafe = (o, cb) => {
    popups.push(o);
    const a = answers.length ? answers.shift() : 'cancel';
    cb(a);
  };
  ctx.showConfirm = (message, onOk) => ctx.showPopupSafe({ message, buttons: [{ id: 'ok', type: 'ok' }, { id: 'cancel', type: 'cancel' }] }, id => { if (id === 'ok' || id === 'yes') onOk(); });
  ctx.showAlert = m => alerts.push(String(m));
  ctx.showToast = (m, o) => toasts.push({ message: String(m), opts: o });
  ctx.showErrorToast = err => toasts.push({ message: err && err.message, error: true });

  // Ждём, пока отработают цепочки промисов обработчика.
  const settle = async () => { for (let i = 0; i < 20; i++) await new Promise(r => setImmediate(r)); };

  // Клик по кнопке внутри списка: target.closest(selector) отдаёт её.
  function click(containerId, attrs){
    const btn = makeElement('button');
    Object.assign(btn.dataset, attrs.dataset || {});
    const matches = sel => {
      const m = sel.match(/^\[data-([a-z-]+)\]$/);
      if (!m) return false;
      const key = m[1].replace(/-([a-z])/g, (_, c) => c.toUpperCase());
      return key in btn.dataset;
    };
    const target = { closest: sel => (matches(sel) ? btn : null) };
    const ls = (getEl(containerId).__listeners.click || []);
    ls.forEach(fn => fn({ target, preventDefault(){}, stopPropagation(){} }));
    return btn;
  }

  return { ctx, load, requests, popups, answers, alerts, toasts, settle, click, el: getEl, routes };
}

module.exports = { createSandbox, ROOT };
