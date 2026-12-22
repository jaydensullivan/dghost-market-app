// ============================================================
// СНЕГ В МИНИ-АППЕ (20 декабря — 10 января)
//
// Лёгкий снег поверх приложения: один canvas, 30 кадров в секунду,
// 3 слоя (точки, точки покрупнее, несколько снежинок из newyear/).
// Сквозь него нажимается всё (pointer-events:none).
// Выключен: «Меньше анимаций», переключатель «❄️ Снег» в Настройках
// (dg_snow = '0'). На паузе: приложение свёрнуто, открыто окно
// (карточка, оплата, 3D — .edit-overlay.show / .buy-overlay.show), DGhost Studio.
// ?ny=1 / ?ny=0 — включить или выключить сезон для проверки (как заставка).
// ============================================================

(function(){
'use strict';
var d = new Date(), q = location.search;
var season = (d.getMonth() === 11 && d.getDate() >= 20) || (d.getMonth() === 0 && d.getDate() <= 10);
if (/[?&]ny=1/.test(q)) season = true;
if (/[?&]ny=0/.test(q)) season = false;

var row = document.getElementById('snowToggleRow'), box = document.getElementById('snowToggle');
if (!season) return;
if (row) row.hidden = false;

function wanted(){
  var off = false;
  try { off = localStorage.getItem('dg_snow') === '0'; } catch(e) {}
  var reduce = false;
  try { reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch(e) {}
  return !off && !reduce && !document.documentElement.classList.contains('dg-calm');
}

var canvas = null, ctx = null, parts = [], W = 0, H = 0, dpr = 1, raf = 0, last = 0, running = false, blocked = false;
var imgs = [];

function power(){
  var c = navigator.hardwareConcurrency || 4, m = navigator.deviceMemory || 4;
  if (c <= 4 || m <= 2) return 0.5;
  if (c <= 6 || m <= 4) return 0.75;
  return 1;
}

function size(){
  if (!canvas) return;
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function fill(){
  // [радиус от, до, скорость px/с, прозрачность, сколько]
  var L = [[0.8, 1.4, 14, 0.28, 14], [1.6, 2.4, 28, 0.45, 8], [7, 11, 38, 0.7, 4]], k = power();
  parts = [];
  L.forEach(function(l, layer){
    var n = Math.max(layer === 2 ? 2 : 4, Math.round(l[4] * k));
    for (var i = 0; i < n; i++){
      parts.push({ l: layer, x: Math.random() * W, y: Math.random() * H, r: l[0] + Math.random() * (l[1] - l[0]),
        v: l[2] * (0.7 + Math.random() * 0.6), a: l[3], ph: Math.random() * 6.28, rot: Math.random() * 6.28, im: i % 2 });
    }
  });
}

var slow = 0, frames = 0, t0 = 0;
function draw(t){
  if (!running) return;
  raf = requestAnimationFrame(draw);
  if (t - last < 32) return;
  var dt = Math.min(0.1, (t - (last || t)) / 1000); last = t;
  // кадры не успевают — снежинок вдвое меньше
  if (!t0) t0 = t;
  if (t - t0 < 2000){ frames++; if (dt > 0.045) slow++; }
  else { if (slow > frames * 0.4 && parts.length > 8) parts = parts.filter(function(_, i){ return i % 2; }); slow = 0; frames = 0; t0 = t; }
  ctx.clearRect(0, 0, W, H);
  for (var i = 0; i < parts.length; i++){
    var p = parts[i];
    p.y += p.v * dt; p.ph += dt; p.x += Math.sin(p.ph) * 0.25 * (p.l + 1);
    if (p.y > H + 15){ p.y = -15; p.x = Math.random() * W; }
    ctx.globalAlpha = p.a;
    var im = imgs[p.im];
    if (p.l === 2 && im && im.complete && im.naturalWidth){
      p.rot += dt * 0.5;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.drawImage(im, -p.r, -p.r, p.r * 2, p.r * 2); ctx.restore();
    } else {
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
    }
  }
}

function build(){
  if (canvas) return;
  canvas = document.createElement('canvas');
  canvas.id = 'dgSnow';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:900;opacity:0;transition:opacity .6s ease';
  document.body.appendChild(canvas);
  ctx = canvas.getContext('2d');
  imgs = ['newyear/flake-s1.webp', 'newyear/flake-s2.webp'].map(function(src){
    var im = new Image(); im.decoding = 'async'; im.src = src; return im;
  });
  size(); fill();
  window.addEventListener('resize', size);
}

function start(){
  if (running) return;
  build();
  running = true; last = 0; t0 = 0;
  raf = requestAnimationFrame(draw);
  requestAnimationFrame(function(){ if (running && canvas) canvas.style.opacity = '1'; });
}
function stop(){
  running = false;
  cancelAnimationFrame(raf);
  if (canvas) canvas.style.opacity = '0';
}

// Открыто окно поверх приложения, Studio или свёрнуто — пауза.
function isBlocked(){
  return document.hidden || !!document.querySelector('.edit-overlay.show,.buy-overlay.show') ||
    document.body.classList.contains('stu-open') || !!document.getElementById('dgSplash');
}

function update(){
  var b = isBlocked();
  if (!wanted()){ stop(); return; }
  if (b && running) stop();
  else if (!b && !running) start();
  blocked = b;
}

if (box){
  try { box.checked = localStorage.getItem('dg_snow') !== '0'; } catch(e) { box.checked = true; }
  box.addEventListener('change', function(){
    try { localStorage.setItem('dg_snow', box.checked ? '1' : '0'); } catch(e) {}
    update();
  });
}
var calm = document.getElementById('calmToggle');
if (calm) calm.addEventListener('change', function(){ setTimeout(update, 0); });

document.addEventListener('visibilitychange', update);
// окна открываются по-разному — проверяем раз в полсекунды (дёшево: один querySelector)
setInterval(function(){ if (isBlocked() !== blocked || (!running && !blocked)) update(); }, 500);
update();
})();
