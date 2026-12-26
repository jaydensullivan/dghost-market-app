// Общая оболочка: RPG, риф, игровой цикл, звук и сохранение.
import { Game } from './rpg/game.js';
import { State } from './rpg/state.js';
import { trapped } from './rpg/rooms.js';
import { UI } from './rpg/ui.js';
import { createDeep } from './deep.js';
import { createSound } from './sound.js';
import { createInput } from './input.js';
import { connect } from './cloud.js';
import { clamp } from './math.js';
import { Quality } from './quality.js';
import { haptics } from './haptics.js';
import { SOUNDS, LOUD } from './rpg/options.js';

const $ = id => document.getElementById(id), canvas = $('game'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

function boot() {
  const sound = createSound(), input = createInput(canvas, { stick: $('stick'), knob: $('knob'), buttons: [...document.querySelectorAll('[data-key]')] });
  let ui, game, watch = 0, deep = null, reef = false, cloud = null, muted = false, last = 0, busy = false, lost = false;
  const state = new State((k, v) => ui?.notify(k, v));
  const fade = f => { if (busy) return; busy = true; input.release(); $('fade').classList.add('on'); setTimeout(() => { try { f(); } catch (e) { console.error(e); fail('Не получилось открыть эту карту. Обновите страницу.'); } $('fade').classList.remove('on'); busy = false; }, 380); };
  const swim = on => { reef = on; document.body.classList.toggle('reef', on); if (on) { game.gfx.release(); deep ??= createDeep({ canvas, sound, calm, taken: state.s.pearls, leave: () => fade(() => swim(false)), onPearl }); grade(); sound.ambient('deep'); } else { deep.gfx.release(); game.toYard(); } };
  const onPearl = i => { if (state.s.pearls.includes(i)) return; state.s.pearls.push(i); const g = 40 + state.s.rank * 40; state.s.gold += g; state.gain(60 + state.s.lvl * 25); ui.toast(`Жемчужина: +${g} золота`); state.check(); state.save(); };
  const intro = () => ui.system('Система подключена', ['Обнаружен уникальный пользователь.', 'Имя: неизвестный охотник. Уровень 1, ранг E.', 'Вы слабы. Это поправимо.'], 'Принять', () => { state.s.awake = true; state.save(); ui.system('Первое задание', ['Слева во дворе открылся портал ранга E.', 'Победите его стража раньше, чем монстры вырвутся наружу.', 'На чучелах можно потренироваться.'], 'Начать'); });
  // Чёткость, звук и кнопки — по настройкам игрока
  const quality = new Quality(), grade = () => { const q = quality.now; game.gfx.quality = q.scale; game.gfx.mirrorEvery = q.mirror; game.fx.thin = q.fx; if (deep) deep.gfx.quality = q.scale; };
  const SAMPLE = { fight: () => sound.hit(true), foes: () => sound.roar(), world: () => sound.portal(), sys: () => sound.loot(3) };
  const apply = key => {
    const o = state.s.opt; for (const k in SOUNDS) sound.volume(k, o[k] / LOUD); muted = state.s.mute; sound.mute(muted); haptics.set(o.buzz); game.calm = calm || !o.shake;
    if (!key || key === 'gfx' || key === 'fps') { quality.set(o.gfx, o.fps); grade(); } document.body.classList.toggle('big', o.big); document.body.classList.toggle('left', o.left);
  };
  const act = {
    apply, sample: k => SAMPLE[k]?.(), level: () => quality.now.name, canBuzz: () => haptics.able, bloom: id => { game.bloom = { id, t: 0 }; }, begin: () => { sound.start(); if (!state.s.awake) intro(); },
    sound, game: () => game, summon: () => { if (!game.run?.trial) game.summon(true); }, order: k => game.command(k), go: r => { if (r <= state.s.rank && !game.busy) fade(() => game.start(r)); }, red: () => { if (state.s.red !== null && !game.busy) fade(() => game.start(state.s.red, false, true)); }, trial: () => { if (state.rankUp()?.ready && !game.busy) fade(() => game.start(state.s.rank, true)); }, town: city => { if (game.busy) return; fade(() => game.travel(city)); }, event: id => fade(() => { if (!game.event(id)) ui.toast('Событие уже закончилось'); }), arena: () => fade(() => game.arena()), reef: () => fade(() => swim(true)), retreat: () => { if (!trapped(game.run)) fade(() => game.toYard()); },
    reload: fresh => { ui.tint(); apply(); game.toYard(); if (fresh) intro(); }, mute: () => { state.s.mute = !muted; apply('mute'); }, muted: () => muted, cloud: () => cloud ? 'Прогресс хранится в вашем аккаунте Telegram.' : 'Прогресс хранится в этом браузере.',
  };
  ui = new UI(state, act); game = new Game({ canvas, sound, calm, state, ui, feel: haptics.buzz }); sound.ambient('night'); apply(); ui.title();
  if (state.s.breach !== null) game.breach(state.s.breach);
  const local = state.save.bind(state); state.save = () => { const ok = local(); cloud?.save(JSON.stringify(state.s)); return ok; };
  connect().then(async c => { if (!c) return; try { const text = await c.load(); if (text && JSON.parse(text).count.kill >= state.s.count.kill) { state.read(text); cloud = c; state.daily(); state.refresh(); local(); ui.tint(); apply(); game.toYard(); if (state.s.awake) { ui.queue = []; $('system').hidden = true; } if (!$('title').hidden) ui.title(); } else { cloud = c; state.save(); } } catch (e) { console.error(e); ui.toast('Облако недоступно, прогресс хранится на устройстве'); } });

  for (const e of ['pointerup', 'keydown']) addEventListener(e, sound.start);
  document.addEventListener('visibilitychange', () => { sound.pause(document.hidden); if (document.hidden) state.save(); });
  $('back').addEventListener('click', () => fade(() => swim(false)));
  function use() { const a = game.action?.id; if (a === 'gate') ui.show('gate'); if (a === 'shop') ui.visit(game.action.shop); if (a === 'city') act.town(true); if (a === 'home') act.town(false); if (a === 'leave') fade(() => game.toYard()); if (a === 'altar') game.use(); }
  $('do').addEventListener('click', use);

  function frame(now) {
    requestAnimationFrame(frame); const raw = (now - last) / 1000; if (state.s.opt.fps === 30 && raw < 0.03) return; last = now; if (document.hidden || raw > 0.5 || busy || lost) return;
     if (!ui.open && quality.frame(raw)) grade();
    const i = input.read(), dt = clamp(raw, 0.001, 0.05);
    if (reef) { deep.step(dt, { ...i, attack: i.attack || i.dodge }); const t = deep.status(); if ($('pearls').textContent !== t) $('pearls').textContent = t; return; }
    if (!$('title').hidden) { game.idle(dt); game.draw(); return; } // заставка
    if (i.menu && $('system').hidden) ui.toggle(); if (!ui.paused) { if (i.order) ui.orders(); if (i.cycle) ui.cycle(); } if (!ui.paused) { if (i.use) use(); game.tick(dt, i); if (!busy && (watch += dt) > 0.4) { watch = 0; ui.story(game); } } else if (ui.talk.open && (i.use || i.attack)) ui.talk.next();
    if (ui.open) return; // меню закрывает сцену, рисовать её незачем
     if (!busy) game.draw(); ui.frame(game);
  }
  requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; state.save(); fail('Видеокарта сбросила сцену, восстанавливаю…'); });
  canvas.addEventListener('webglcontextrestored', () => { try { const under = reef; if (under) { deep = null; swim(true); } game.renew(); grade(); if (under) game.gfx.release(); lost = false; $('msg').hidden = true; } catch (e) { console.error(e); fail('Видеокарта сбросила сцену. Прогресс сохранён, обновите страницу.'); } });
  globalThis.__game = { game, state, ui, quality, sound };
}
function fail(text) { $('msg').textContent = text; $('msg').hidden = false; }
try { boot(); } catch (e) { console.error(e); fail('Не получилось запустить игру: нужен браузер с поддержкой WebGL2.'); }
