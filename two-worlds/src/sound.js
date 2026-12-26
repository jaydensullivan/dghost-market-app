// Звук целиком синтезируется. Пять каналов со своей громкостью: музыка, бой, враги, мир, система.
import { createMusic, theme } from './music.js';

export const BUS = ['music', 'fight', 'foes', 'world', 'sys'];
const BASE = { music: 0.9, fight: 3, foes: 2, world: 1.7, sys: 1.9 }; // удары должны быть слышны поверх музыки
// Фон: ночью дождь, под водой глухой гул.
const BEDS = { night: [['lowpass', 520, 0.07], ['highpass', 4200, 0.012]], city: [['lowpass', 420, 0.04], ['bandpass', 900, 0.008]], dungeon: [['lowpass', 110, 0.34], ['bandpass', 260, 0.02]], boss: [['lowpass', 90, 0.4], ['bandpass', 180, 0.05]], deep: [['lowpass', 150, 0.3], ['bandpass', 420, 0.012]] };
const GAP = { hit: 0.045, swing: 0.05, growl: 0.35, die: 0.08, step: 0.12, coin: 0.05, loot: 0.12, splash: 0.08, shadow: 0.1, blast: 0.12 }; // одинаковые звуки не накладываются
// Голоса врагов по виду модели: откуда и куда идёт тон, громкость, длина, шум
const VOICE = { slime: [180, 90, 0.1, 0.25, 500], beast: [420, 210, 0.07, 0.18, 1400], wolf: [300, 120, 0.1, 0.34, 900], goblin: [520, 300, 0.06, 0.16, 1800], orc: [140, 70, 0.14, 0.4, 500], mage: [620, 880, 0.05, 0.4, 2600], demon: [200, 60, 0.13, 0.42, 700], knight: [170, 110, 0.09, 0.25, 2200], golem: [85, 40, 0.18, 0.5, 260], skeleton: [700, 480, 0.04, 0.12, 3200], serpent: [240, 90, 0.1, 0.5, 3600], lord: [130, 65, 0.14, 0.5, 600], system: [980, 490, 0.06, 0.4, 4000], chest: [260, 130, 0.09, 0.2, 1200] };

// make — откуда взять звуковой контекст: в проверке подставляем запись в память
export function createSound(make) {
  let ac = null, master, noise, music = null, muted = false, place = 'night', info = {}, beds = [], heat = 0, timer = 0; const bus = {}, vol = { music: 0.6, fight: 0.8, foes: 0.8, world: 0.7, sys: 0.7 }, last = {};
  const busy = id => { const t = ac?.currentTime ?? 0; if (t - (last[id] ?? -9) < (GAP[id] ?? 0)) return true; last[id] = t; return false; };
  const loud = (k, v) => v * v * BASE[k]; // ухо слышит громкость неравномерно
  const tone = (to, f0, f1, v, dur, wait = 0, type = 'sine') => {
    if (!ac || !vol[to]) return;
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + wait; o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + dur * 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(bus[to]); o.start(t); o.stop(t + dur + 0.05);
  };
  const play = (to, type, f0, f1, v, dur, wait = 0, loop = false) => {
    if (!ac || !loop && !vol[to]) return;
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime + wait;
    s.buffer = noise; s.loop = true; f.type = type; f.frequency.setValueAtTime(f0, t);
    s.connect(f).connect(g).connect(bus[to]);
    if (loop) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 2); }
    else { f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
    s.start(t, Math.random()); if (!loop) s.stop(t + dur); return { s, g };
  };
  const chord = (steps, root, v, dur, gap) => steps.forEach((k, i) => tone('sys', root * 2 ** (k / 12), root * 2 ** (k / 12), v, dur, i * gap));
  const lay = name => { for (const b of beds) { b.g.gain.cancelScheduledValues(ac.currentTime); b.g.gain.setTargetAtTime(0, ac.currentTime, 0.4); b.s.stop(ac.currentTime + 3); } beds = (BEDS[name] ?? BEDS.night).map(([type, f, v]) => play('world', type, f, f, v, 0, 0, true)); };
  // Место и подробности: ранг подземелья, красный портал, номер босса
  const ambient = (name, more = {}) => { const same = name === place; place = name; info = more; if (!ac) return; if (!same || !beds.length) lay(name); music.set(theme(name, more)); music.heat(heat); };
  const start = () => {
    if (ac) { if (ac.state !== 'running') ac.resume?.()?.catch?.(() => {}); return; } // iPhone после звонка оставляет звук прерванным
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext; ac = make ? make() : AC ? new AC() : null; if (!ac) return;
    master = ac.createGain(); master.gain.value = muted ? 0 : 0.75; const safe = ac.createDynamicsCompressor(); safe.threshold.value = -14; safe.ratio.value = 16; safe.attack.value = 0.002; master.connect(safe).connect(ac.destination); // пики в большой драке не хрипят
    for (const k of BUS) { bus[k] = ac.createGain(); bus[k].gain.value = loud(k, vol[k]); bus[k].connect(master); }
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    music = createMusic(ac, bus.music, noise); ambient(place, info); if (!make) timer = setInterval(() => { if (ac.state === 'running') music.tick(muted || !vol.music); }, 90);
  };
  const voice = (model, k = 1, low = 1) => { const [a, b, v, d, n] = VOICE[model] ?? VOICE.beast, r = (0.9 + Math.random() * 0.2) * low; tone('foes', a * r, b * r, v * k, d, 0, 'sawtooth'); play('foes', 'bandpass', n * r, n * 0.5 * r, v * k * 1.3, d); };
  return {
    start, ambient, get context() { return ac; }, get music() { return music; }, stop() { clearInterval(timer); },
    heat(n) { if (n !== heat) { heat = n; music?.heat(n); } },
    volume(k, v) { vol[k] = v; if (ac && bus[k]) bus[k].gain.setTargetAtTime(loud(k, v), ac.currentTime, 0.04); },
    // Риф
    sonar: () => { tone('world', 980, 760, 0.16, 0.9); tone('world', 980, 760, 0.05, 0.9, 0.42); },
    pearl: n => [0, 4, 7].forEach((k, i) => tone('sys', 440 * 2 ** ((k + n) / 12), 440 * 2 ** ((k + n) / 12), 0.11, 0.7, i * 0.09)),
    whale: () => { tone('world', 150, 82, 0.13, 2.6); tone('world', 96, 170, 0.09, 2.2, 2.4); },
    bubble: () => tone('world', 300 + Math.random() * 300, 800 + Math.random() * 500, 0.025, 0.09),
    // Система и находки
    level: () => chord([0, 4, 7, 12, 16], 330, 0.12, 0.6, 0.08),
    system: () => { tone('sys', 620, 620, 0.06, 0.14); tone('sys', 930, 930, 0.06, 0.22, 0.1); },
    coin: () => { if (busy('coin')) return; tone('sys', 1250, 1250, 0.05, 0.12); tone('sys', 1660, 1660, 0.05, 0.2, 0.07); },
    loot: rar => { if (busy('loot')) return; chord([0, 7, 12, 16, 19, 24].slice(0, 2 + Math.min(4, rar)), 520, 0.07, 0.25 + rar * 0.1, 0.07); }, // чем реже вещь, тем длиннее перезвон
    // Бой
    hurt: () => { play('fight', 'lowpass', 300, 90, 0.6, 0.18); tone('fight', 160, 70, 0.16, 0.2); },
    parry: () => { tone('fight', 2100, 1500, 0.12, 0.35); tone('fight', 3150, 2600, 0.06, 0.28); play('fight', 'highpass', 3000, 7000, 0.25, 0.12); },
    swing: (heavy = false) => { if (!busy('swing')) play('fight', 'bandpass', heavy ? 420 : 700, heavy ? 1900 : 3200, heavy ? 0.42 : 0.3, heavy ? 0.32 : 0.22); },
    hit: (heavy = false, crit = false) => { if (busy('hit')) return; play('fight', 'lowpass', heavy ? 300 : 420, 60, heavy ? 1.1 : 0.85, heavy ? 0.42 : 0.28); play('fight', 'highpass', 1800, 5000, 0.16, 0.3); if (heavy) tone('fight', 95, 40, 0.3, 0.3); if (crit) tone('fight', 1500, 2300, 0.07, 0.16); },
    magic: (id = '') => {
      if (id === 'wave') { play('fight', 'bandpass', 900, 5200, 0.3, 0.3); tone('fight', 480, 1500, 0.09, 0.26); }
      else if (id === 'storm') { play('fight', 'lowpass', 1600, 90, 0.8, 0.8); tone('fight', 110, 38, 0.32, 0.7); tone('fight', 700, 1400, 0.05, 0.5); }
      else if (id === 'step') { play('fight', 'highpass', 6000, 900, 0.22, 0.2); tone('fight', 900, 180, 0.08, 0.2); }
      else if (id === 'ult') { tone('fight', 55, 220, 0.3, 1.4); tone('fight', 110, 440, 0.12, 1.4, 0.05, 'sawtooth'); play('fight', 'bandpass', 200, 6000, 0.3, 1.4); }
      else { tone('fight', 300, 1200, 0.1, 0.3); play('fight', 'bandpass', 500, 4000, 0.22, 0.35); }
    },
    shadow: () => { if (busy('shadow')) return; tone('fight', 220, 55, 0.2, 1.1); tone('fight', 330, 82, 0.1, 1.2, 0.1); },
    // Враги и боссы
    growl: (model, big = false) => { if (!busy('growl')) voice(model, big ? 1.6 : 1, big ? 0.6 : 1); },
    die: (model, big = false) => { if (!busy('die')) { voice(model, big ? 1.8 : 0.9, big ? 0.45 : 0.72); play('foes', 'lowpass', 500, 80, 0.3, 0.35); } },
    roar: () => { tone('foes', 120, 45, 0.35, 1.3); play('foes', 'lowpass', 700, 90, 0.7, 1.2); },
    // Мир
    splash: () => { if (!busy('splash')) play('world', 'bandpass', 900, 380, 0.13, 0.17); },
    step: () => { if (!busy('step')) play('world', 'lowpass', 420, 140, 0.16, 0.09); },
    portal: () => { tone('world', 70, 420, 0.22, 1.1); tone('world', 105, 630, 0.1, 1.1, 0.06); play('world', 'bandpass', 300, 3200, 0.25, 1.1); },
    door: () => { play('world', 'lowpass', 260, 70, 0.7, 0.6); tone('world', 85, 55, 0.2, 0.5); },
    trap: () => { play('world', 'highpass', 2600, 6000, 0.22, 0.1); tone('world', 1400, 700, 0.06, 0.12); },
    blast: () => { if (busy('blast')) return; play('fight', 'lowpass', 900, 50, 1.1, 0.7); tone('fight', 80, 30, 0.35, 0.6); },
    mute(v) { muted = v; if (ac) master.gain.setTargetAtTime(v ? 0 : 0.75, ac.currentTime, 0.05); },
    pause: off => { if (ac) (off ? ac.suspend() : ac.resume())?.catch?.(() => {}); },
  };
}
