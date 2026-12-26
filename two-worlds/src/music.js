// Музыка без файлов: темы записаны ступенями лада, ноты играет синтезатор. Слои включаются по накалу боя.
const MINOR = [0, 2, 3, 5, 7, 8, 10], PHRYG = [0, 1, 3, 5, 7, 8, 10], DORIAN = [0, 2, 3, 5, 7, 9, 10], HARM = [0, 2, 3, 5, 7, 8, 11], LYDIAN = [0, 2, 4, 6, 7, 9, 11];
const _ = null;
// pad — ступень аккорда на такт; bass и lead — по 16 шагов (lead длиннее — тянется на несколько тактов); drums — с какого накала какой рисунок
const BEAT = {
  slow: { k: 'x.......x.......', s: '........x.......', h: '..x...x...x...x.' },
  march: { k: 'x...x...x...x...', s: '....x.......x.x.', h: 'x.x.x.x.x.x.x.x.' },
  hunt: { k: 'x..x..x.x..x..x.', s: '....x.......x...', h: '..x...x...x...x.' },
  storm: { k: 'x.x...x.x.x...x.', s: '....x..x....x..x', h: 'xxxxxxxxxxxxxxxx' },
};
const CALM = {
  night: { bpm: 58, root: 45, scale: MINOR, pad: [0, 5, 3, 4], lead: [0, _, _, 4, _, _, 2, _, _, _, 7, _, _, 4, _, _, 5, _, _, 2, _, _, _, _, 4, _, _, _, 1, _, _, _] },
  city: { bpm: 74, root: 50, scale: DORIAN, pad: [0, 3, 6, 4], bass: [0, _, _, _, _, _, 4, _, 0, _, _, _, 4, _, _, _], lead: [7, _, 4, _, 2, _, 4, _, 5, _, _, _, 4, _, _, _, 3, _, 5, _, 7, _, 5, _, 4, _, _, _, _, _, _, _] },
  deep: { bpm: 46, root: 48, scale: LYDIAN, pad: [0, 1, 4, 0], lead: [4, _, _, _, _, _, 6, _, _, _, _, _, 8, _, _, _, 7, _, _, _, _, _, _, _, 4, _, _, _, _, _, _, _] },
};
// Подземелья: свой лад и высота у каждого ранга, в бою добавляется пульс
const DARK = [[43, MINOR, [0, 5]], [40, DORIAN, [0, 3]], [41, PHRYG, [0, 1]], [38, HARM, [0, 4]], [42, PHRYG, [0, 5]], [36, HARM, [0, 5]]].map(([root, scale, pad], i) => ({
  bpm: 62 + i * 3, root, scale, pad: [...pad, 0, pad[1]], beat: 'slow', bass: [0, _, _, 0, _, _, 0, _, 0, _, _, 0, _, _, 1, _], from: { bass: 1, drums: 1 }, lead: [_, _, _, _, 7, _, _, _, _, _, _, _, _, _, _, _, _, _, 8, _, _, _, 4, _, _, _, _, _, _, _, _, _], thin: 0.6,
}));
const RED = { bpm: 84, root: 37, scale: PHRYG, pad: [0, 1, 0, 1], beat: 'hunt', bass: [0, _, 0, _, _, 0, _, 0, 0, _, 0, _, 1, _, 1, _], from: { bass: 0, drums: 1 }, lead: [7, _, _, _, _, _, 8, _, _, _, _, _, 7, _, _, _], thin: 0.5 };
// Боссы: с первой фазы бас и барабаны, дальше мелодия, на последней — всё сразу и быстрее
const boss = (bpm, root, scale, beat, bass, lead, pad = [0, 5, 3, 4]) => ({ bpm, root, scale, beat, bass, lead, pad, from: { bass: 0, drums: 0, lead: 2 }, rush: 0.05 });
const BOSS = [
  boss(96, 40, MINOR, 'march', [0, _, 0, 0, _, 0, _, 0, 0, _, 0, 0, _, 2, _, 1], [7, _, _, 6, _, _, 4, _, 7, _, _, 9, _, _, 8, _]),                       // Костяной страж
  boss(118, 45, DORIAN, 'hunt', [0, 0, _, 0, 0, _, 2, _, 0, 0, _, 0, 4, _, 3, _], [7, _, 9, _, 11, _, 9, _, 7, _, 6, _, 4, _, _, _], [0, 3, 0, 6]),         // Серый Клык
  boss(88, 38, MINOR, 'march', [0, _, _, 0, _, _, 0, _, 0, _, _, 0, 3, _, 2, _], [7, _, 7, _, 8, _, 7, _, 4, _, 4, _, 5, _, _, _], [0, 0, 5, 4]),           // Вождь Гром-Ург
  boss(104, 41, HARM, 'march', [0, _, 0, _, 0, 0, _, 0, 4, _, 4, _, 5, _, 6, _], [7, _, _, _, 8, 7, 6, _, 7, _, _, _, 4, _, _, _], [0, 4, 5, 4]),           // Рыцарь Пепла
  boss(92, 36, PHRYG, 'slow', [0, _, 1, _, 0, _, _, _, 0, _, 1, _, 3, _, 1, _], [7, 8, 7, _, _, _, 10, _, 8, _, 7, _, _, _, _, _], [0, 1, 3, 1]),            // Змей Бездны
  boss(112, 43, HARM, 'storm', [0, 0, _, 0, _, 0, 0, _, 5, 5, _, 5, _, 4, 4, _], [7, _, 9, _, 11, _, 13, _, 11, _, 9, _, 8, _, 6, _]),                       // Первый Охотник
  boss(100, 42, PHRYG, 'hunt', [0, _, 0, 1, _, 1, 0, _, 0, _, 0, 1, _, 3, 1, _], [7, _, _, 8, _, _, 7, _, _, 5, _, _, 4, _, _, _], [0, 1, 0, 1]),             // Матерь Роя
  boss(108, 37, PHRYG, 'storm', [0, 0, 0, _, 0, 0, 0, _, 1, 1, 1, _, 0, 0, 0, _], [7, _, 7, _, 8, _, _, _, 7, _, 7, _, 5, _, _, _], [0, 1, 5, 1]),            // Багровый Палач
  boss(80, 44, HARM, 'slow', [0, _, _, _, 4, _, _, _, 5, _, _, _, 6, _, _, _], [7, _, 11, _, 9, _, 13, _, 11, _, _, _, 6, _, _, _], [0, 5, 3, 4]),            // Безликий Король
  boss(106, 39, HARM, 'march', [0, _, 0, 0, 2, _, 2, 2, 5, _, 5, 5, 4, _, 4, 4], [11, _, 9, _, 7, _, 9, _, 11, _, 13, _, 11, _, _, _], [0, 2, 5, 4]),        // Король без имени
  boss(120, 48, LYDIAN, 'storm', [0, _, 7, _, 0, _, 7, _, 1, _, 8, _, 1, _, 8, _], [7, 11, 14, 11, 7, 11, 14, 11, 8, 12, 15, 12, 8, 12, 15, 12], [0, 1, 0, 1]), // Истинная Система
];
export const BOSS_THEMES = BOSS.length;
export function theme(place, { rank = 0, red = false, boss: n = 0 } = {}) {
  if (place === 'boss') return BOSS[n] ?? BOSS[0]; if (place === 'dungeon') return red ? RED : DARK[rank] ?? DARK[0]; return CALM[place] ?? CALM.night;
}
export const pitch = (t, step) => { const n = t.scale.length, o = Math.floor(step / n); return 440 * 2 ** ((t.root + o * 12 + t.scale[step - o * n] - 69) / 12); };

// Раскладывает тему по времени. ac — звуковой контекст, out — канал музыки, noise — готовый шум.
export function createMusic(ac, out, noise) {
  let now = null, heat = 0, next = 0, step = 0, group = null;
  const echo = ac.createDelay(1), back = ac.createGain(), wet = ac.createGain(); echo.delayTime.value = 0.38; back.gain.value = 0.34; wet.gain.value = 0.5; echo.connect(back).connect(echo); echo.connect(wet).connect(out);
  const env = (g, t, vol, rise, dur) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + rise); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); };
  const osc = (type, f, t, vol, rise, dur, cut, wetToo) => {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); env(g, t, vol, rise, dur); let tail = o;
    if (cut) { const q = ac.createBiquadFilter(); q.type = 'lowpass'; q.frequency.setValueAtTime(cut, t); tail = o.connect(q); } tail.connect(g); g.connect(group); if (wetToo) g.connect(echo); o.start(t); o.stop(t + dur + 0.05); return o;
  };
  const hiss = (type, f, t, vol, dur) => { const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; q.type = type; q.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(q).connect(g).connect(group); s.start(t, (t * 7.3) % 1.5); s.stop(t + dur + 0.02); };
  const on = part => heat >= (now.from?.[part] ?? 0);
  function play(t, len) {
    const i = step % 16, bar = Math.floor(step / 16), chord = now.pad[bar % now.pad.length];
    if (i === 0) for (const [k, v] of [[0, 0.05], [2, 0.036], [4, 0.036]]) for (const d of [0.997, 1.003]) osc('sawtooth', pitch(now, chord + k + 7) * d, t, v, len * 5, len * 17, 520 + heat * 160);
    const b = now.bass?.[i]; if (b !== _ && b !== undefined && on('bass')) { osc('sawtooth', pitch(now, b + (now.bpm > 78 ? chord % 7 : 0)), t, 0.2, 0.01, len * 1.7, 340 + heat * 120); osc('sine', pitch(now, b), t, 0.17, 0.01, len * 1.5); }
    const l = now.lead?.[step % now.lead.length]; if (l !== _ && l !== undefined && on('lead') && !(now.thin && (bar * 7 + i) % 10 / 10 < now.thin)) osc(heat > 1 ? 'square' : 'triangle', pitch(now, l + 7), t, heat > 1 ? 0.04 : 0.09, 0.012, len * (heat > 1 ? 2.4 : 7), 1900, true);
    const d = BEAT[now.beat]; if (!d || !on('drums')) return;
    if (d.k[i] === 'x') { const o = osc('sine', 125, t, 0.42, 0.005, 0.26); o.frequency.exponentialRampToValueAtTime(42, t + 0.16); }
    if (d.s[i] === 'x') { hiss('bandpass', 1500, t, 0.2, 0.17); osc('triangle', 190, t, 0.12, 0.004, 0.11); }
    if (d.h[i] === 'x' && heat > 1) hiss('highpass', 7200, t, 0.05, 0.05);
  }
  return {
    set(t) { // смена темы: старая затихает, новая начинается с первого такта
      if (t === now) return; now = t; heat = 0; step = 0; next = ac.currentTime + 0.12; const old = group; if (old) { old.gain.setTargetAtTime(0, ac.currentTime, 0.25); setTimeout(() => old.disconnect(), 2500); }
      group = ac.createGain(); group.gain.setValueAtTime(1, ac.currentTime); group.connect(out);
    },
    heat(n) { heat = n; }, get now() { return now; },
    // Ноты ставим немного вперёд, поэтому подтормаживание картинки музыку не сбивает
    tick(silent = false, ahead = 0.35) {
      if (!now) return; if (next < ac.currentTime - 0.5) next = ac.currentTime + 0.05; // вкладка спала
      while (next < ac.currentTime + ahead) { const len = 15 / (now.bpm * (1 + (now.rush ?? 0) * Math.max(0, heat - 1))); if (!silent) play(next, len); next += len; step++; }
    },
  };
}
