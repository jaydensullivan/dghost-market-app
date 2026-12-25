// Звук целиком синтезируется: дождь, взмах, удар, шаги по лужам.
export function createSound() {
  let ac = null, out, noise, muted = false, place = 'night', beds = [];
  // Фон: ночью дождь, под водой глухой гул.
  const BEDS = { night: [['lowpass', 520, 0.07], ['highpass', 4200, 0.012]], dungeon: [['lowpass', 110, 0.34], ['bandpass', 260, 0.02]], boss: [['lowpass', 90, 0.5], ['bandpass', 180, 0.06], ['bandpass', 620, 0.012]], deep: [['lowpass', 150, 0.3], ['bandpass', 420, 0.012]] };
  const ambient = name => {
    if (name === place && beds.length) return;
    place = name; if (!ac) return;
    for (const b of beds) { b.g.gain.cancelScheduledValues(ac.currentTime); b.g.gain.setTargetAtTime(0, ac.currentTime, 0.4); b.s.stop(ac.currentTime + 3); }
    beds = BEDS[name].map(([type, f, v]) => play(type, f, f, v, 0, true));
  };
  const tone = (f0, f1, vol, dur, wait = 0) => {
    if (!ac) return;
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + wait;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.05);
  };
  const start = () => {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return;
    ac = new AC(); out = ac.createGain(); out.gain.value = muted ? 0 : 1; out.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    ambient(place);
  };
  const play = (type, f0, f1, vol, dur, loop) => {
    if (!ac) return;
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime;
    s.buffer = noise; s.loop = true; f.type = type; f.frequency.setValueAtTime(f0, t);
    s.connect(f).connect(g).connect(out);
    if (loop) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 2); }
    else { f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);}
    s.start(t, Math.random());
    if (!loop) s.stop(t + dur);
    return { s, g };
  };
  return {
    start, ambient,
    sonar: () => { tone(980, 760, 0.16, 0.9); tone(980, 760, 0.05, 0.9, 0.42); },
    pearl: n => [0, 4, 7].forEach((k, i) => tone(440 * 2 ** ((k + n) / 12), 440 * 2 ** ((k + n) / 12), 0.11, 0.7, i * 0.09)),
    hurt: () => { play('lowpass', 300, 90, 0.6, 0.18); tone(160, 70, 0.16, 0.2); },
    level: () => [0, 4, 7, 12, 16].forEach((k, i) => tone(330 * 2 ** (k / 12), 330 * 2 ** (k / 12), 0.12, 0.6, i * 0.08)),
    parry: () => { tone(2100, 1500, 0.12, 0.35); tone(3150, 2600, 0.06, 0.28); play('highpass', 3000, 7000, 0.25, 0.12); },
    coin: () => { tone(1250, 1250, 0.05, 0.12); tone(1660, 1660, 0.05, 0.2, 0.07); },
    system: () => { tone(620, 620, 0.06, 0.14); tone(930, 930, 0.06, 0.22, 0.1); },
    roar: () => { tone(120, 45, 0.35, 1.3); play('lowpass', 700, 90, 0.7, 1.2); },
    magic: () => { tone(300, 1200, 0.1, 0.3); play('bandpass', 500, 4000, 0.22, 0.35); },
    shadow: () => { tone(220, 55, 0.2, 1.1); tone(330, 82, 0.1, 1.2, 0.1); },
    whale: () => { tone(150, 82, 0.13, 2.6); tone(96, 170, 0.09, 2.2, 2.4); },
    bubble: () => tone(300 + Math.random() * 300, 800 + Math.random() * 500, 0.025, 0.09),
    swing: () => play('bandpass', 700, 3200, 0.3, 0.22),
    hit: () => { play('lowpass', 420, 60, 0.9, 0.3); play('highpass', 1800, 5000, 0.16, 0.35); },
    splash: () => play('bandpass', 900, 380, 0.13, 0.17),
    toggle() { muted = !muted; if (ac) out.gain.setTargetAtTime(muted ? 0 : 1, ac.currentTime, 0.05); return muted; },
    pause: off => { if (ac) off ? ac.suspend() : ac.resume(); },
  };
}
