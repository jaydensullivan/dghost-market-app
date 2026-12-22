// ============================================================
// НОВОГОДНЯЯ ЗАСТАВКА (20 декабря — 10 января)
//
// Грузится только в праздники из заставки в index.html (window.dgSplashNY).
// Порядок: снежинки слетаются по спирали → большая снежинка загорается
// и раскрывает фиолетовый фон → логотип → Shady → подарки → «С Новым
// годом!». Уход — снежинка перед экраном разлетается, приложение
// проявляется за ней.
//
// Ресурсы — newyear/*.webp. Не успели загрузиться за 1,6 с или ошибка —
// обычная заставка (dgSplashNY.fallback). Снег — один canvas, 30 кадров
// в секунду; частиц меньше на слабых устройствах и если кадры не успевают.
// «Меньше анимаций» сюда не попадает (index.html показывает обычную).
// ============================================================

(function(){
'use strict';
var NY = window.dgSplashNY;
if (!NY || !NY.el || NY.started) return;
var el = NY.el;

var BASE = 'newyear/';
var IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
var CORE = ['flake', 'flake-s1', 'flake-s2', 'garland-l', 'garland-r', 'side-l', 'side-r', 'ribbon', 'glow', 'gift-purple', 'gift-teal', 'sparkle'];
var TXT = { ru: 'С Новым годом!', uz: 'Yangi yil muborak!', en: 'Happy New Year!' };

function lang(){
  var l = '';
  try { l = (window.Telegram.WebApp.initDataUnsafe.user || {}).language_code || ''; } catch(e) {}
  l = String(l).slice(0, 2);
  return TXT[l] ? l : 'ru';
}

// Сила устройства: 1 — полный снег, 0.6 / 0.35 — меньше частиц.
function power(){
  var c = navigator.hardwareConcurrency || 4, m = navigator.deviceMemory || 4;
  if (c <= 4 || m <= 2) return 0.35;
  if (c <= 6 || m <= 4) return 0.6;
  return 1;
}

function load(src, ms){
  return new Promise(function(ok, bad){
    var im = new Image(), t = setTimeout(function(){ bad(new Error('timeout ' + src)); }, ms);
    im.onload = function(){ clearTimeout(t); ok(im); };
    im.onerror = function(){ clearTimeout(t); bad(new Error('load ' + src)); };
    im.decoding = 'async';
    im.src = src;
  });
}

// Лучи большой снежинки (тот же рисунок, что в newyear/flake.webp, 1024×1024).
var ARMS = (function(){
  var d = '', c = 512;
  function P(r, a){ return [(c + Math.cos(a) * r).toFixed(1), (c + Math.sin(a) * r).toFixed(1)]; }
  for (var k = 0; k < 6; k++){
    var a = k * Math.PI / 3 - Math.PI / 2, p0 = P(40, a), p1 = P(440, a);
    d += 'M' + p0[0] + ' ' + p0[1] + 'L' + p1[0] + ' ' + p1[1];
    [[170, 150], [290, 112], [380, 62]].forEach(function(rl){
      var b = P(rl[0], a);
      [-1, 1].forEach(function(s){
        var an = a + s * 52 * Math.PI / 180;
        d += 'M' + b[0] + ' ' + b[1] + 'l' + (Math.cos(an) * rl[1]).toFixed(1) + ' ' + (Math.sin(an) * rl[1]).toFixed(1);
      });
    });
    var a2 = a + Math.PI / 6, i0 = P(70, a2), i1 = P(150, a2);
    d += 'M' + i0[0] + ' ' + i0[1] + 'L' + i1[0] + ' ' + i1[1];
  }
  return d;
})();
function flakeSvg(){
  return '<svg viewBox="0 0 1024 1024" aria-hidden="true"><path d="' + ARMS + '" fill="none" stroke="#fff" stroke-width="22" stroke-linecap="round" pathLength="1"/></svg>';
}

var CSS = ''
+ '.dg-splash.ny{container-type:size;background:#09070F}'
+ '.ny .dg-splash-wave{display:none}'
+ '.ny-l{position:absolute;pointer-events:none;opacity:0;will-change:transform,opacity}'
+ '.ny .dg-splash-swirl,.ny .dg-splash-logo{top:36%;z-index:5}'
+ '.ny .dg-splash-logo{width:62cqw;height:auto;margin:0 0 0 -31cqw;transform:translateY(-50%) scale(.4)}'
+ '.ny .dg-splash-logo img{height:auto}'
+ '.ny .dg-splash-shady{display:none}'
// фон раскрывается по форме снежинки
+ '.ny-bg{position:absolute;left:50%;top:50%;width:260cqh;height:260cqh;margin:-130cqh 0 0 -130cqh;'
+ 'background:radial-gradient(ellipse at 50% 38%,#8655F6 0,#6a3be0 35%,#3a1d8c 70%,#1d0f45 100%);'
+ '-webkit-mask:url(' + BASE + 'flake.webp) center/0% no-repeat;mask:url(' + BASE + 'flake.webp) center/0% no-repeat}'
+ '.ny-on .ny-bg{animation:nyBg 1.1s 1.25s cubic-bezier(.7,0,.25,1) forwards}'
+ '@keyframes nyBg{0%{-webkit-mask-size:9%;mask-size:9%;transform:rotate(-40deg)}99%{-webkit-mask-size:1700%;mask-size:1700%;transform:none}100%{-webkit-mask:none;mask:none;transform:none}}'
// сборка: внешний слой крутится, внутренний сжимает радиус — спираль; ease-in — ускорение к центру
+ '.ny-g{position:absolute;left:50%;top:50%;width:0;height:0;z-index:20}'
+ '.ny-g i{position:absolute;left:var(--r);top:0;width:var(--s);margin:calc(var(--s)/-2) 0 0 calc(var(--s)/-2);aspect-ratio:1;opacity:0}'
+ '.ny-g img{width:100%;height:auto;display:block}'
+ '.ny-on .ny-g{animation:nySpin 1.05s var(--d) cubic-bezier(.5,0,.95,.6) forwards}'
+ '.ny-on .ny-g i{animation:nyIn 1.05s var(--d) cubic-bezier(.55,0,1,.5) forwards}'
+ '@keyframes nySpin{from{transform:rotate(var(--a))}to{transform:rotate(calc(var(--a) + 300deg))}}'
+ '@keyframes nyIn{0%{opacity:0;left:var(--r);transform:scale(1.2) rotate(0)}15%{opacity:1}88%{opacity:1}100%{opacity:0;left:0;transform:scale(.3) rotate(220deg)}}'
// большая снежинка: лучи прорисовываются, потом загорается свечение
+ '.ny-big{left:50%;top:50%;width:min(58cqw,35cqh);margin:calc(min(58cqw,35cqh)/-2) 0 0 calc(min(58cqw,35cqh)/-2);aspect-ratio:1;z-index:21;transform:scale(.5)}'
+ '.ny-big svg,.ny-big img{position:absolute;inset:0;width:100%;height:100%}'
+ '.ny-big path{stroke-dasharray:1;stroke-dashoffset:1}'
+ '.ny-big img{opacity:0}'
+ '.ny-on .ny-big.in{animation:nyBig 2s .75s cubic-bezier(.6,0,.3,1) forwards}'
+ '.ny-on .ny-big.in path{animation:nyDraw .5s .8s ease-out forwards}'
+ '.ny-on .ny-big.in img{animation:nyIgnite .45s 1.05s ease-out forwards}'
+ '@keyframes nyDraw{to{stroke-dashoffset:0}}'
+ '@keyframes nyIgnite{to{opacity:1}}'
+ '@keyframes nyBig{0%{opacity:1;transform:scale(.25) rotate(-60deg)}25%{opacity:1;transform:scale(.62) rotate(-8deg)}50%{opacity:.85;transform:scale(1.7) rotate(30deg)}100%{opacity:0;transform:scale(4.2) rotate(70deg)}}'
// радиальная волна и мягкое свечение (без белого пересвета)
+ '.ny-ring{left:50%;top:50%;width:40cqw;margin:-20cqw 0 0 -20cqw;aspect-ratio:1;border-radius:50%;z-index:19;border:2px solid rgb(201 179 255/.7);box-shadow:0 0 24px rgb(134 85 246/.6),inset 0 0 24px rgb(134 85 246/.5)}'
+ '.ny-on .ny-ring{animation:nyRing 1s 1.3s ease-out forwards}'
+ '@keyframes nyRing{0%{opacity:.9;transform:scale(.4)}100%{opacity:0;transform:scale(5)}}'
+ '.ny-halo{left:50%;top:50%;width:90cqw;margin:-45cqw 0 0 -45cqw;aspect-ratio:1;border-radius:50%;z-index:18;background:radial-gradient(circle,rgb(190 165 255/.38) 0,rgb(134 85 246/.18) 40%,transparent 68%)}'
+ '.ny-on .ny-halo{animation:nyHalo 1.4s .9s ease-out forwards}'
+ '@keyframes nyHalo{0%{opacity:0;transform:scale(.4)}35%{opacity:1}100%{opacity:0;transform:scale(2.2)}}'
+ '.ny-b{left:50%;top:50%;width:7cqw;margin:-3.5cqw 0 0 -3.5cqw;z-index:22}'
+ '.ny-on .ny-b.in{animation:nyBurst 1s 1.3s cubic-bezier(.15,.7,.3,1) forwards}'
+ '.ny-out .ny-b.out{animation:nyBurst .8s .2s cubic-bezier(.15,.7,.3,1) forwards}'
+ '@keyframes nyBurst{0%{opacity:1;transform:translate(0,0) scale(.4)}70%{opacity:.9}100%{opacity:0;transform:translate(var(--x),var(--y)) scale(1.1) rotate(var(--rr))}}'
// украшения
+ '.ny-gl{top:0;left:0;width:64cqw;transform-origin:0 0;transform:translateY(-60%);z-index:8}'
+ '.ny-gr{top:0;right:0;width:64cqw;transform-origin:100% 0;transform:translateY(-60%);z-index:8}'
+ '.ny-sl{left:0;bottom:0;width:17cqw;transform-origin:0 100%;transform:translateX(-100%);z-index:4}'
+ '.ny-sr{right:0;bottom:0;width:17cqw;transform-origin:100% 100%;transform:translateX(100%);z-index:4}'
+ '.ny-sl,.ny-sr{-webkit-mask-image:linear-gradient(to top,#000 65%,transparent);mask-image:linear-gradient(to top,#000 65%,transparent)}'
+ '.ny-rib{left:50%;top:36%;width:96cqw;margin-left:-48cqw;transform:translateY(-46%);z-index:3;clip-path:inset(0 100% 0 0)}'
+ '.ny-lg{left:50%;top:36%;width:80cqw;margin:0 0 0 -40cqw;aspect-ratio:1;transform:translateY(-50%);border-radius:50%;z-index:2;background:radial-gradient(circle,rgb(201 179 255/.35),transparent 62%)}'
+ '.ny-glow{left:50%;top:calc(36% + 57cqw);width:86cqw;margin-left:-43cqw;z-index:4}'
+ '.ny-shady{left:50%;top:calc(36% + 22cqw);width:46cqw;margin-left:-23cqw;aspect-ratio:1;z-index:6;transform:translateY(18%) scale(.8)}'
+ '.ny-shady>*{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}'
+ '.ny-gp{left:6cqw;top:calc(36% + 54cqw);width:25cqw;z-index:7;transform:translateY(40%) rotate(-8deg)}'
+ '.ny-gt{right:7cqw;top:calc(36% + 58cqw);width:22cqw;z-index:7;transform:translateY(40%) rotate(7deg)}'
+ '.ny-txt{left:0;right:0;top:calc(36% + 82cqw);text-align:center;font:800 7cqw/1.1 Inter,system-ui,-apple-system,sans-serif;color:#fff;padding:0 6cqw;z-index:7;transform:translateY(12px);text-shadow:0 2px 14px rgb(42 20 96/.8)}'
+ '.ny-sp{width:8cqw;z-index:9}'
+ '.ny-snow{position:absolute;inset:0;width:100%;height:100%;z-index:10;pointer-events:none}'
// очередь: логотип → Shady → подарки → текст
+ '.ny-on .dg-splash-swirl{animation:dgsSwirl 1s 1.6s cubic-bezier(.5,0,.2,1) forwards}'
+ '.ny-on .dg-splash-swirl circle{animation:dgsArc 1s 1.6s ease-in-out forwards}'
+ '.ny-on .dg-splash-logo{animation:nyLogo .55s 2.3s cubic-bezier(.2,.9,.3,1.25) forwards}'
+ '@keyframes nyLogo{to{opacity:1;transform:translateY(-50%)}}'
+ '.ny-on .ny-lg{animation:nyShow .8s 2.5s forwards,nyPulse 2.6s 3.3s ease-in-out infinite alternate}'
+ '.ny-on .ny-gl{animation:nyDrop .8s 1.5s cubic-bezier(.2,.9,.3,1.2) forwards,nySwL 5s 2.3s ease-in-out infinite alternate}'
+ '.ny-on .ny-gr{animation:nyDrop .8s 1.62s cubic-bezier(.2,.9,.3,1.2) forwards,nySwR 5.6s 2.4s ease-in-out infinite alternate}'
+ '.ny-on .ny-sl{animation:nyDrop .7s 1.8s cubic-bezier(.2,.9,.3,1.1) forwards,nySwL 6s 2.5s ease-in-out infinite alternate}'
+ '.ny-on .ny-sr{animation:nyDrop .7s 1.9s cubic-bezier(.2,.9,.3,1.1) forwards,nySwR 6.4s 2.6s ease-in-out infinite alternate}'
+ '.ny-on .ny-rib{animation:nyRib 1s 2.45s cubic-bezier(.4,0,.2,1) forwards,nyPulse 2.4s 3.5s ease-in-out infinite alternate}'
+ '.ny-on .ny-glow{animation:nyShow .6s 2.75s forwards,nyPulse 2s 3.4s ease-in-out infinite alternate}'
+ '.ny-on .ny-shady.ok{animation:nyPop .6s 2.8s cubic-bezier(.2,.9,.3,1.35) forwards,nyFloat 2.8s 3.4s ease-in-out infinite alternate}'
+ '.ny-on .ny-gp{animation:nyGp .55s 3.15s cubic-bezier(.2,.9,.3,1.4) forwards,nyBobP 2.6s 3.7s ease-in-out infinite alternate}'
+ '.ny-on .ny-gt{animation:nyGt .55s 3.27s cubic-bezier(.2,.9,.3,1.4) forwards,nyBobT 2.3s 3.8s ease-in-out infinite alternate}'
+ '.ny-on .ny-txt{animation:nyTxt .5s 3.55s forwards}'
+ '.ny-on .ny-sp{animation:nyTw 2s ease-in-out infinite}'
+ '@keyframes nyShow{to{opacity:1}}'
+ '@keyframes nyPulse{from{opacity:1}to{opacity:.6}}'
+ '@keyframes nyDrop{to{opacity:1;transform:none}}'
+ '@keyframes nySwL{from{transform:rotate(0)}to{transform:rotate(1.6deg)}}'
+ '@keyframes nySwR{from{transform:rotate(0)}to{transform:rotate(-1.6deg)}}'
+ '@keyframes nyRib{0%{opacity:1;clip-path:inset(0 100% 0 0)}100%{opacity:1;clip-path:inset(0 0 0 0)}}'
+ '@keyframes nyPop{to{opacity:1;transform:none}}'
+ '@keyframes nyFloat{from{transform:translateY(0)}to{transform:translateY(-2.5%) rotate(-1.5deg)}}'
+ '@keyframes nyGp{to{opacity:1;transform:rotate(-8deg)}}'
+ '@keyframes nyGt{to{opacity:1;transform:rotate(7deg)}}'
+ '@keyframes nyBobP{from{transform:rotate(-8deg)}to{transform:rotate(-5deg) translateY(-4%)}}'
+ '@keyframes nyBobT{from{transform:rotate(7deg)}to{transform:rotate(4deg) translateY(-5%)}}'
+ '@keyframes nyTxt{to{opacity:1;transform:none}}'
+ '@keyframes nyTw{0%,100%{opacity:0;transform:scale(.4)}50%{opacity:.9;transform:scale(1)}}'
// уход
+ '.ny-big.out{z-index:30}'
+ '.ny-out .ny-big.out{animation:nyOut .75s cubic-bezier(.5,0,.3,1) forwards}'
+ '.ny-out .ny-big.out path{animation:nyDraw .22s ease-out forwards}'
+ '.ny-out .ny-big.out img{animation:nyIgnite .2s .12s ease-out forwards}'
+ '@keyframes nyOut{0%{opacity:0;transform:scale(.3) rotate(0)}25%{opacity:1;transform:scale(.9) rotate(50deg)}100%{opacity:0;transform:scale(4) rotate(150deg)}}'
+ '.ny-out .ny-scene{animation:nyFade .5s .22s ease-in forwards}'
+ '.ny-scene{position:absolute;top:0;bottom:0;left:0;right:0;margin:0 auto;width:min(100%,60cqh);container-type:size}'
+ '@keyframes nyFade{to{opacity:0;transform:scale(1.03)}}'
+ '.dg-splash.ny.ny-out{background:transparent}';

function bursts(kind, src){
  var o = '';
  for (var i = 0; i < 12; i++){
    var a = i / 12 * 6.283 + 0.2, d = 34 + (i * 13 % 22);
    o += '<img class="ny-l ny-b ' + kind + '" src="' + src[i % 2] + '" alt="" style="--x:' + (Math.cos(a) * d).toFixed(0) + 'cqw;--y:' + (Math.sin(a) * d * 1.5).toFixed(0) + 'cqw;--rr:' + (i % 2 ? 160 : -140) + 'deg">';
  }
  return o;
}

function gather(src){
  var o = '', n = 12;
  for (var i = 0; i < n; i++){
    var a = (i / n) * 360 + (i % 3) * 17, r = 34 + (i * 11 % 22), s = 8 + (i * 5 % 6), d = (i % 4) * 0.07;
    o += '<div class="ny-g" style="--a:' + a.toFixed(0) + 'deg;--d:' + d.toFixed(2) + 's"><i style="--r:' + r + 'cqh;--s:' + s + 'cqw;--d:' + d.toFixed(2) + 's"><img src="' + src[i % 2] + '" alt=""></i></div>';
  }
  return o;
}

// ---------- снег: один canvas, 3 слоя с разной скоростью, 30 кадров/с ----------
function Snow(canvas, flakes, q){
  var ctx = canvas.getContext('2d'), dpr = Math.min(window.devicePixelRatio || 1, 2), W = 0, H = 0, parts = [], on = true, last = 0, raf = 0;
  var slow = 0, frames = 0, t0 = 0;
  function size(){
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function make(layer){
    var L = [[0.9, 1.6, 12, 0.35], [1.8, 2.8, 26, 0.6], [9, 15, 40, 0.9]][layer];
    return { l: layer, x: Math.random() * W, y: Math.random() * H, r: L[0] + Math.random() * (L[1] - L[0]),
      v: L[2] * (0.7 + Math.random() * 0.6), a: L[3], ph: Math.random() * 6.28, rot: Math.random() * 6.28, img: flakes[(Math.random() * flakes.length) | 0] };
  }
  function fill(){
    parts = [];
    var counts = [Math.round(38 * q), Math.round(20 * q), Math.max(2, Math.round(6 * q))];
    counts.forEach(function(n, l){ for (var i = 0; i < n; i++) parts.push(make(l)); });
  }
  function draw(t){
    if (!on) return;
    raf = requestAnimationFrame(draw);
    if (t - last < 32) return;
    var dt = Math.min(0.1, (t - (last || t)) / 1000); last = t;
    // кадры не успевают (меньше ~24/с первые 1,5 с) — вдвое меньше частиц
    if (!t0) t0 = t;
    if (t - t0 < 1500){ frames++; if (dt > 0.045) slow++; }
    else if (slow > frames * 0.4 && parts.length > 12){ parts = parts.filter(function(_, i){ return i % 2; }); slow = 0; frames = 0; t0 = t; }
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < parts.length; i++){
      var p = parts[i];
      p.y += p.v * dt; p.ph += dt * 1.2; p.x += Math.sin(p.ph) * 0.25 * (p.l + 1);
      if (p.y > H + 20){ p.y = -20; p.x = Math.random() * W; }
      ctx.globalAlpha = p.a;
      if (p.l === 2 && p.img){
        p.rot += dt * 0.6;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.drawImage(p.img, -p.r, -p.r, p.r * 2, p.r * 2); ctx.restore();
      } else {
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
      }
    }
  }
  size(); fill();
  return {
    start: function(){ raf = requestAnimationFrame(draw); },
    stop: function(){ on = false; cancelAnimationFrame(raf); },
    resize: function(){ size(); }
  };
}

function build(imgs){
  var src = function(n){ return BASE + n + '.webp'; };
  var st = document.createElement('style');
  st.id = 'nyCss';
  st.textContent = CSS;
  document.head.appendChild(st);

  var scene = document.createElement('div');
  scene.className = 'ny-scene';
  var sparks = [[12, 40, 0], [82, 34, 0.6], [20, 64, 1.1], [76, 72, 0.3], [50, 14, 0.9]].map(function(s){
    return '<img class="ny-l ny-sp" src="' + src('sparkle') + '" alt="" style="left:' + s[0] + '%;top:' + s[1] + '%;animation-delay:' + (3 + s[2]) + 's">';
  }).join('');
  scene.innerHTML = '<div class="ny-bg"></div>'
    + '<img class="ny-l ny-sl" src="' + src('side-l') + '" alt=""><img class="ny-l ny-sr" src="' + src('side-r') + '" alt="">'
    + '<div class="ny-l ny-lg"></div>'
    + '<img class="ny-l ny-rib" src="' + src('ribbon') + '" alt="">'
    + '<img class="ny-l ny-glow" src="' + src('glow') + '" alt="">'
    + '<div class="ny-l ny-shady"></div>'
    + '<img class="ny-l ny-gp" src="' + src('gift-purple') + '" alt=""><img class="ny-l ny-gt" src="' + src('gift-teal') + '" alt="">'
    + '<div class="ny-l ny-txt"></div>'
    + '<img class="ny-l ny-gl" src="' + src('garland-l') + '" alt=""><img class="ny-l ny-gr" src="' + src('garland-r') + '" alt="">'
    + '<canvas class="ny-snow"></canvas>' + sparks
    + '<div class="ny-l ny-halo"></div><div class="ny-l ny-ring"></div>'
    + gather([src('flake-s1'), src('flake-s2')])
    + '<div class="ny-l ny-big in">' + flakeSvg() + '<img src="' + src('flake') + '" alt=""></div>'
    + bursts('in', [src('flake-s1'), src('flake-s2')]);
  // спираль и логотип из обычной заставки — внутрь сцены, поверх фона
  var swirl = el.querySelector('.dg-splash-swirl'), logo = el.querySelector('.dg-splash-logo');
  if (swirl) scene.insertBefore(swirl, scene.querySelector('.ny-rib').nextSibling);
  if (logo) scene.insertBefore(logo, scene.querySelector('.ny-glow'));
  scene.querySelector('.ny-txt').textContent = TXT[lang()];
  el.appendChild(scene);
  var out = document.createElement('div');
  out.innerHTML = '<div class="ny-l ny-big out">' + flakeSvg() + '<img src="' + src('flake') + '" alt=""></div>' + bursts('out', [src('flake-s1'), src('flake-s2')]);
  while (out.firstChild) el.appendChild(out.firstChild);

  // Shady: на Android и компьютере — стикер webm, на iPhone — анимированный WebP.
  // Не успел загрузиться к своему выходу — сцена без него.
  var box = scene.querySelector('.ny-shady');
  var media;
  var webm = !IOS && document.createElement('video').canPlayType('video/webm; codecs="vp9"');
  if (webm){
    media = document.createElement('video');
    media.muted = true; media.loop = true; media.playsInline = true; media.autoplay = true;
    media.setAttribute('muted', ''); media.setAttribute('playsinline', '');
    media.src = 'shady/animated/shady_welcome_sticker.webm';
    media.addEventListener('canplay', function(){ box.classList.add('ok'); var p = media.play(); if (p && p.catch) p.catch(function(){}); }, { once: true });
  } else {
    media = new Image();
    media.alt = '';
    media.onload = function(){ box.classList.add('ok'); };
    media.src = BASE + 'shady-welcome.webp';
  }
  media.onerror = function(){ box.remove(); };
  box.appendChild(media);

  var snow = Snow(scene.querySelector('.ny-snow'), [imgs[1], imgs[2]], power());
  return { scene: scene, snow: snow };
}

function start(){
  NY.started = true;
  var imgs;
  Promise.all(CORE.map(function(n){ return load(BASE + n + '.webp', 1600); }))
  .then(function(list){
    if (NY.cancelled) return;
    imgs = list;
    var parts = build(imgs);
    el.classList.add('ny');
    requestAnimationFrame(function(){
      el.classList.add('ny-on');
      NY.onAt = Date.now();
      // снег — когда раскрылся фон, до этого в кадре только сборка
      setTimeout(parts.snow.start, 1500);
    });
    window.addEventListener('resize', parts.snow.resize);
    NY.minMs = 4100;
    NY.outro = function(done){
      el.classList.add('ny-out');
      NY.outAt = Date.now();
      setTimeout(function(){ parts.snow.stop(); window.removeEventListener('resize', parts.snow.resize); done(); }, 1050);
    };
    NY.ready();
  })
  .catch(function(e){
    try { console.warn('Новогодняя заставка выключена:', e && e.message); } catch(_) {}
    NY.fallback();
  });
}

try { start(); } catch(e) { NY.fallback(); }
})();
