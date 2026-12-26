// Модели существ из символов и их движения. Кость 0 не используется.
import { ROW } from '../glyphs.js';
import { Builder } from '../builder.js';
import { buildHero } from '../hero.js';
import { buildDummy } from '../world.js';
import { T, RX, RY, RZ, S, chain, clamp, mix, smooth } from '../math.js';

const ball = r => t => r * Math.sin(Math.PI * (0.06 + 0.88 * t)), con = r => () => r;
const eyes = (b, bone, y, z, dx, col, s = 0.075) => { for (const k of [-1, 1]) for (let i = 0; i < 3; i++) b.glyph([k * dx, y, z + i * 0.006], [0, 0, 1], col, ROW.spark, s, { bone, glow: 1 }); };
const rod = (b, bone, p, d, len, w, row, col, glow = 0, s = 0.075) => { for (let t = 0; t < len; t += s * 0.5) for (const k of [-w, w]) b.glyph([p[0] + d[0] * t + (d[1] || d[2] ? k : 0), p[1] + d[1] * t, p[2] + d[2] * t + (d[1] || d[2] ? 0 : k)], [0.3, 0.6, 0.7], col, row, s, { bone, glow }); };

function humanoid(o) {
  return b => {
    const g = 0.075, k = o.bulk ?? 1, skin = o.skin, cloth = o.cloth ?? skin, metal = o.metal ?? [0.7, 0.75, 0.85], row = o.row ?? ROW.cloth;
    b.lathe(1, 0, 0.58, t => (0.15 + 0.09 * t) * k, t => (0.12 + 0.05 * t) * k, row, (t, q) => t < 0.16 ? (o.belt ?? metal) : o.ribs && Math.sin(t * 34) > 0.1 ? skin.map(c => c * 0.25) : cloth, g);
    b.lathe(1, 0.54, 0.66, t => 0.27 * k * (1 - t * 0.7), t => 0.18 * k * (1 - t * 0.6), row, o.plate ? metal : cloth, g, { stacks: 2 });
    if (o.robe) b.lathe(1, 0.03, -0.62, t => (0.17 + 0.16 * t) * k, t => (0.14 + 0.16 * t) * k, ROW.cloth, (t, q) => Math.sin(q * 8) > 0.4 ? cloth.map(c => c * 0.5) : cloth, g);
    b.lathe(2, 0, 0.32, ball(0.15 * (o.headSize ?? 1)), ball(0.15 * (o.headSize ?? 1)), o.helm ? ROW.stone : row, o.helm ? metal : skin, 0.06);
    eyes(b, 2, 0.17, 0.15 * (o.headSize ?? 1), 0.055, o.eye);
    if (o.horns) for (const s of [-1, 1]) for (let t = 0; t < 1; t += 0.07) for (let i = 0; i < 2; i++) b.glyph([s * (0.1 + 0.2 * Math.sin(t * 1.6)), 0.26 + t * t * 0.34, i * 0.03 - t * 0.05], [s, 0.4, 0.3], [0.9, 0.82, 0.7], ROW.hat, 0.085 - t * 0.03, { bone: 2, glow: 0.2 });
    if (o.ears) for (const s of [-1, 1]) for (let t = 0; t < 1; t += 0.12) b.glyph([s * (0.13 + t * 0.24), 0.18 + t * 0.1, 0], [0, 0.3, 1], skin, row, 0.09 - t * 0.04, { bone: 2 });
    if (o.crown) for (let i = 0; i < 36; i++) { const q = i / 36 * 6.283; for (let y = 0; y < (i % 6 === 0 ? 0.26 : 0.09); y += 0.045) b.glyph([Math.cos(q) * 0.17, 0.27 + y, Math.sin(q) * 0.17], [Math.cos(q), 0.2, Math.sin(q)], [1, 0.75, 0.3], ROW.stone, 0.06, { bone: 2, glow: 0.75 }); }
    if (o.crest) for (let i = 0; i < 30; i++) b.glyph([(b.rand() - 0.5) * 0.05, 0.3 + b.rand() * 0.16, 0.08 - b.rand() * 0.32], [0, 0.6, 0.5], [1, 0.25, 0.2], ROW.straw, 0.08, { bone: 2, glow: 0.3 });
    if (o.cape) for (let y = 0; y < 1.25; y += 0.07) for (let x = -0.3 - y * 0.12; x < 0.3 + y * 0.12; x += 0.055) b.glyph([x, 0.58 - y, -0.2 - y * 0.17 - 0.03 * Math.cos(x * 14)], [0, 0.3, -1], o.cape.map(c => c * (0.7 + 0.3 * Math.cos(x * 14))), ROW.cloth, 0.085, { bone: 1, glow: 0.15 });
    for (const a of [3, 4]) { b.lathe(a, 0.04, -0.34, t => (0.085 - 0.01 * t) * k, t => (0.085 - 0.01 * t) * k, row, o.plate ? metal : cloth, g); b.lathe(a, -0.32, -0.6, t => (0.07 - 0.01 * t) * k, t => (0.07 - 0.01 * t) * k, row, skin, g); }
    if (o.plate) for (const s of [3, 4]) b.lathe(s, 0.12, -0.08, ball(0.15 * k), ball(0.15 * k), ROW.stone, metal, 0.065, { stacks: 3 });
    for (const l of [5, 6]) { b.lathe(l, 0.02, -0.78, t => (0.095 - 0.03 * t) * k, t => (0.095 - 0.03 * t) * k, row, o.plate ? metal.map(c => c * 0.7) : cloth.map(c => c * 0.8), g); b.box(-0.06 * k, -0.85, -0.07, 0.06 * k, -0.77, 0.17, l); for (let i = 0; i < 16; i++) b.glyph([(b.rand() - 0.5) * 0.13 * k, -0.76, -0.06 + b.rand() * 0.24], [0, 1, 0.2], skin, row, 0.07, { bone: l }); }
    const W = o.weapon; // оружие направлено вдоль +z
    if (W === 'sword') rod(b, 7, [0, 0, -0.1], [0, 0, 1], 1, 0.03, ROW.blade, o.blade ?? [0.85, 0.9, 1], 0.6);
    if (W === 'great') { rod(b, 7, [0, 0, -0.2], [0, 0, 1], 1.6, 0.05, ROW.blade, o.blade ?? [1, 0.4, 0.3], 0.8, 0.09); rod(b, 7, [0, 0.05, 0], [0, 0, 1], 1.4, 0.02, ROW.blade, o.blade ?? [1, 0.4, 0.3], 0.9, 0.09); }
    if (W === 'club' || W === 'axe') rod(b, 7, [0, 0, -0.15], [0, 0, 1], 0.95, 0.02, ROW.fence, [0.6, 0.42, 0.28], 0.1);
    if (W === 'club') for (let i = 0; i < 60; i++) { const q = i * 2.4, t = b.rand(); b.glyph([Math.cos(q) * 0.09, Math.sin(q) * 0.09, 0.55 + t * 0.35], [Math.cos(q), Math.sin(q), 0.2], [0.7, 0.5, 0.34], ROW.fence, 0.08, { bone: 7 }); }
    if (W === 'axe') for (let i = 0; i < 90; i++) { const u = b.rand(), q = (b.rand() - 0.5) * 2.2; b.glyph([0.02, Math.sin(q) * 0.36 * u, 0.72 + Math.cos(q) * 0.12 * u], [1, 0.4, 0.3], [0.8, 0.85, 0.95], ROW.blade, 0.08, { bone: 7, glow: 0.35 }); }
    if (o.shield) for (let i = 0; i < 130; i++) { const u = Math.sqrt(b.rand()), q = b.rand() * 6.28; b.glyph([0.14, -0.45 + Math.sin(q) * 0.36 * u, Math.cos(q) * 0.27 * u], [1, 0.1, 0.2], u > 0.85 ? metal : [0.55, 0.3, 0.3], ROW.stone, 0.08, { bone: 3 }); }
  };
}
function beast(o) {
  return b => {
    b.lathe(1, -0.5, 0.48, t => (0.13 + 0.09 * Math.sin(t * 2.6)) * o.bulk, t => (0.15 + 0.1 * Math.sin(t * 2.4)) * o.bulk, ROW.straw, (t, q) => Math.sin(q) < -0.5 ? o.fur.map(c => Math.min(1, c * 1.4)) : o.fur, 0.075);
    b.lathe(2, -0.12, 0.4, t => 0.15 * (1 - t * 0.62), t => 0.14 * (1 - t * 0.55), ROW.straw, o.fur, 0.065);
    eyes(b, 2, 0.13, -0.13, 0.075, o.eye); // голова лежит вдоль кости, верх — это −z
    for (const s of [-1, 1]) for (let t = 0; t < 1; t += 0.14) b.glyph([s * 0.09, -0.04, -0.12 - t * 0.16], [s, 0.4, -0.6], o.fur, ROW.straw, 0.08 - t * 0.04, { bone: 2 });
    for (let l = 3; l < 7; l++) b.lathe(l, 0.02, -0.52, t => 0.07 - 0.03 * t, t => 0.08 - 0.035 * t, ROW.straw, o.fur.map(c => c * 0.8), 0.065);
    for (let t = 0; t < 1; t += 0.05) for (let i = 0; i < 3; i++) b.glyph([(b.rand() - 0.5) * o.tail, (b.rand() - 0.5) * o.tail, -t * 0.6], [0, 1, 0], o.fur, ROW.straw, 0.07, { bone: 7, glow: 0.1 });
  };
}
const slime = b => {
  const r = t => 0.6 * Math.sqrt(Math.max(0.02, 1 - t * t));
  b.lathe(1, 0, 0.62, r, r, ROW.bubble, (t, q) => t > 0.75 ? [0.7, 1, 0.8] : [0.25, 0.85, 0.6], 0.09, { glow: 0.3 }); eyes(b, 1, 0.34, 0.52, 0.14, [1, 1, 0.8], 0.13);
};
const mage = b => {
  b.lathe(1, 0.85, 0, t => 0.13 + 0.3 * t, t => 0.12 + 0.28 * t, ROW.cloth, (t, q) => Math.sin(q * 9 + t * 4) > 0.5 ? [0.2, 0.24, 0.4] : [0.42, 0.46, 0.72], 0.075);
  b.lathe(2, 0, 0.42, t => 0.2 * (1 - t * 0.8), t => 0.2 * (1 - t * 0.8), ROW.cloth, [0.5, 0.52, 0.8], 0.07); eyes(b, 2, 0.12, 0.2, 0.06, [0.6, 1, 0.9], 0.09);
  for (let i = 0; i < 40; i++) { const y = 1 - i / 20, q = i * 2.4, r = Math.sqrt(Math.max(0, 1 - y * y)) * 0.13; b.glyph([Math.cos(q) * r, y * 0.13, Math.sin(q) * r], [0, 1, 0], [0.6, 1, 0.9], ROW.jelly, 0.08, { bone: 3, glow: 1 }); }
  b.glyph([0, 0, 0], [0, 1, 0], [0.12, 0.25, 0.22], ROW.halo, 0.16, { bone: 3, glow: 1 });
};
const SEG = 12;
const serpent = b => {
  const c = [0.3, 0.75, 0.8], d = [0.14, 0.34, 0.5];
  b.lathe(1, -0.35, 0.75, t => 0.34 * (1 - t * 0.62), t => 0.3 * (1 - t * 0.55), ROW.skin, (t, q) => Math.sin(q * 6 + t * 20) > 0 ? c : d, 0.085); eyes(b, 1, 0.25, -0.24, 0.17, [1, 0.9, 0.3], 0.14);
  for (const s of [-1, 1]) for (let t = 0; t < 1; t += 0.05) b.glyph([s * (0.18 + t * 0.2), -0.1 - t * 0.55, -0.2 - t * 0.3], [s, 0, -0.6], [0.9, 1, 0.9], ROW.hat, 0.1 - t * 0.05, { bone: 1, glow: 0.4 });
  for (let i = 0; i < SEG; i++) { const r = 0.33 * (1 - i / SEG * 0.78); b.lathe(2 + i, -0.36, 0.36, con(r), con(r * 0.9), ROW.skin, (t, q) => Math.sin(q) < -0.75 ? [0.5, 1, 0.9] : Math.sin(q * 6 + t * 12) > 0 ? c : d, 0.09, { stacks: 2, glow: 0.1 }); for (let k = 0; k < 5; k++) b.glyph([0, k * 0.05 - 0.1, -r - 0.05 - (2 - Math.abs(k - 2)) * 0.05], [0, 0, -1], [0.6, 1, 0.95], ROW.hat, 0.1, { bone: 2 + i, glow: 0.7 }); }
};
const chest = b => {
  const wood = [0.72, 0.46, 0.24], gold = [1, 0.78, 0.3], paint = (u, v) => ({ row: ROW.fence, col: u < 0.1 || u > 0.7 || v < 0.07 ? gold : wood, size: 0.1 });
  const box = (bone, y, h, z) => { const old = b.glyph; b.glyph = (p, n, c, r, s, o) => old.call(b, p, n, c, r, s, { ...o, bone }); b.box(-0.4, y, z - 0.25, 0.4, y + h, z + 0.25, bone); b.sheet([-0.4, y, z + 0.26], [0.8, 0, 0], [0, h, 0], [0, 0, 1], 0.07, 0.08, paint); b.sheet([0.41, y, z + 0.25], [0, 0, -0.5], [0, h, 0], [1, 0, 0], 0.07, 0.08, paint); b.sheet([-0.4, y + h + 0.01, z + 0.25], [0.8, 0, 0], [0, 0, -0.5], [0, 1, 0], 0.07, 0.1, paint); b.glyph = old; };
  box(1, 0, 0.34, 0); box(2, 0, 0.18, 0.25); // крышка вращается вокруг задней кромки
};
const portal = b => {
  for (let k = 0; k < 3; k++) for (let i = 0; i < 74; i++) { const q = i / 74 * 6.283, r = 1.25 + k * 0.1; b.glyph([Math.cos(q) * r, Math.sin(q) * r * 1.15, 0], [Math.cos(q) * 0.3, Math.sin(q) * 0.3, 0.9], [0.9, 0.9, 1], ROW.rune, 0.15, { bone: 1, glow: 0.85 }); }
  for (let i = 0; i < 560; i++) { const t = Math.sqrt(i / 560), q = i * 2.399, c = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 10 + q)); b.glyph([Math.cos(q) * t * 1.18, Math.sin(q) * t * 1.18, 0], [0, 0, 1], [c, c, c], ROW.jelly, 0.14, { bone: 2, glow: 0.9 }); }
  b.glyph([0, 0, 0.1], [0, 1, 0], [0.14, 0.14, 0.14], ROW.halo, 0.42, { bone: 1, glow: 1 });
};
const crack = b => { // треснувшая стена перед тайником
  b.box(-1.5, 0, -0.4, 1.5, 2.1, 0.4, 1);
  const old = b.glyph; b.glyph = (p, n, c, r, s, o) => old.call(b, p, n, c, r, s, { ...o, bone: 1 });
  const paint = (u, v) => ({ row: Math.abs(u - 1.5 - Math.sin(v * 5) * 0.4) < 0.12 ? ROW.spark : ROW.wall, col: Math.abs(u - 1.5 - Math.sin(v * 5) * 0.4) < 0.12 ? [0.7, 0.55, 1] : [0.55, 0.52, 0.66], glow: Math.abs(u - 1.5 - Math.sin(v * 5) * 0.4) < 0.12 ? 0.8 : 0 });
  for (const s of [-1, 1]) b.sheet([-1.5, 0, s * 0.42], [3, 0, 0], [0, 2.1, 0], [0, 0, s], 0.14, 0.2, paint);
  b.sheet([-1.5, 2.12, 0.4], [3, 0, 0], [0, 0, -0.8], [0, 1, 0], 0.14, 0.2, paint); b.glyph = old;
};

const urn = b => { b.lathe(1, 0, 0.72, t => 0.2 + 0.1 * Math.sin(t * Math.PI), t => 0.2 + 0.1 * Math.sin(t * Math.PI), ROW.fence, t => t < 0.12 || t > 0.86 || Math.abs(t - 0.5) < 0.06 ? [0.85, 0.7, 0.45] : [0.62, 0.44, 0.3], 0.085); };
const altar = b => { b.lathe(1, 0, 0.3, t => 0.62 - 0.12 * t, t => 0.62 - 0.12 * t, ROW.stone, [0.6, 0.6, 0.7], 0.1); b.lathe(1, 0.28, 0.85, t => 0.24 + 0.1 * t, t => 0.24 + 0.1 * t, ROW.stone, (t, q) => Math.sin(q * 6) > 0.6 ? [0.95, 0.9, 0.7] : [0.55, 0.55, 0.65], 0.085); for (let i = 0; i < 40; i++) { const q = i * 2.4, l = Math.sqrt(i / 40) * 0.34; b.glyph([Math.cos(q) * l, 0.87, Math.sin(q) * l], [0, 1, 0], [0.9, 0.95, 1], ROW.rune, 0.12, { bone: 1, glow: 0.7 }); } };
const system = b => { // окно Системы: рамка, строки и глаз
  const frame = [0.55, 0.85, 1]; for (let i = 0; i < 260; i++) { const t = i / 260 * 4, k = t % 1, q = [[-0.6 + k * 1.2, 0.75], [0.6, 0.75 - k * 1.5], [0.6 - k * 1.2, -0.75], [-0.6, -0.75 + k * 1.5]][Math.floor(t)]; for (const z of [-0.05, 0.05]) b.glyph([q[0], 1.15 + q[1], z], [0, 0, Math.sign(z)], frame, ROW.fence, 0.11, { bone: 1, glow: 0.8 }); }
  b.box(-0.58, 0.42, -0.03, 0.58, 1.88, 0.03, 1); for (const z of [-0.06, 0.06]) for (let j = 0; j < 9; j++) for (let i = 0; i < 11; i++) if (j < 2 || j > 5) if ((i * 7 + j * 5) % 9 > 1) b.glyph([-0.48 + i * 0.096, 0.52 + j * 0.155, z], [0, 0, Math.sign(z)], [0.45, 0.7, 0.95], i % 2 ? ROW.num : ROW.rune, 0.1, { bone: 1, glow: 0.55 });
  for (let i = 0; i < 90; i++) { const y = 1 - i / 45, q = i * 2.4, r = Math.sqrt(Math.max(0, 1 - y * y)) * 0.2; b.glyph([Math.cos(q) * r, 1.2 + y * 0.2, Math.sin(q) * r], [0, 1, 0], i < 45 ? [1, 0.95, 0.8] : [1, 0.4, 0.35], ROW.jelly, 0.1, { bone: 2, glow: 1 }); }
  for (let i = 0; i < 80; i++) { const q = i / 80 * 6.283; b.glyph([Math.cos(q) * 0.95, 1.15, Math.sin(q) * 0.95], [0, 1, 0], [0.6, 0.6, 1], ROW.rune, 0.12, { bone: 3, glow: 0.8 }); }
};
const totem = b => { // столб с горящими рунами: барабан, печать
  b.lathe(1, 0, 1.35, t => 0.32 - 0.08 * Math.sin(t * 9), t => 0.32 - 0.08 * Math.sin(t * 9), ROW.stone, (t, q) => Math.sin(t * 18) > 0.3 ? [0.9, 0.85, 0.75] : [0.5, 0.46, 0.5], 0.09);
  for (let i = 0; i < 70; i++) { const y = 1 - i / 35, q = i * 2.4, r = Math.sqrt(Math.max(0, 1 - y * y)) * 0.24; b.glyph([Math.cos(q) * r, 1.65 + y * 0.24, Math.sin(q) * r], [0, 1, 0], [1, 1, 1], ROW.rune, 0.12, { bone: 2, glow: 1 }); }
};

export function buildModels() {
  const list = {
    hero: buildHero, dummy: buildDummy, slime, mage, serpent, chest, portal, crack, urn, altar, totem, system,
    beast: beast({ fur: [0.62, 0.5, 0.44], eye: [1, 0.3, 0.2], bulk: 0.95, tail: 0.03 }), wolf: beast({ fur: [0.62, 0.68, 0.8], eye: [1, 0.85, 0.2], bulk: 1, tail: 0.16 }),
    goblin: humanoid({ skin: [0.45, 0.8, 0.35], cloth: [0.6, 0.42, 0.28], belt: [0.8, 0.6, 0.3], eye: [1, 0.9, 0.2], ears: true, headSize: 1.25, weapon: 'club' }),
    orc: humanoid({ skin: [0.5, 0.68, 0.42], cloth: [0.55, 0.36, 0.28], belt: [0.85, 0.7, 0.4], eye: [1, 0.35, 0.15], horns: true, bulk: 1.45, weapon: 'axe' }),
    demon: humanoid({ skin: [0.95, 0.34, 0.28], cloth: [0.7, 0.2, 0.24], belt: [0.3, 0.2, 0.24], eye: [1, 0.9, 0.3], horns: true, bulk: 1.05, weapon: 'sword', blade: [1, 0.5, 0.2] }),
    knight: humanoid({ skin: [0.55, 0.58, 0.7], cloth: [0.4, 0.42, 0.55], metal: [0.72, 0.76, 0.9], eye: [1, 0.35, 0.25], helm: true, plate: true, crest: true, shield: true, bulk: 1.15, weapon: 'sword' }),
    golem: humanoid({ skin: [0.55, 0.68, 0.66], eye: [0.3, 1, 0.85], row: ROW.stone, bulk: 1.9, headSize: 1.1, belt: [0.25, 0.9, 0.75] }),
    skeleton: humanoid({ skin: [0.95, 0.92, 0.82], cloth: [0.9, 0.87, 0.76], belt: [0.5, 0.36, 0.3], eye: [0.4, 0.9, 1], ribs: true, bulk: 0.95, crown: true, weapon: 'great', blade: [0.6, 0.85, 1] }),
    npc_master: humanoid({ skin: [0.95, 0.76, 0.62], cloth: [0.42, 0.3, 0.8], metal: [0.85, 0.75, 0.5], belt: [1, 0.8, 0.4], eye: [0.25, 0.2, 0.3], plate: true, cape: [0.35, 0.2, 0.7], bulk: 1.1 }),
    npc_smith: humanoid({ skin: [0.9, 0.62, 0.48], cloth: [0.62, 0.34, 0.24], belt: [0.4, 0.3, 0.26], eye: [0.25, 0.18, 0.16], bulk: 1.3, weapon: 'club' }),
    npc_trader: humanoid({ skin: [0.86, 0.62, 0.45], cloth: [0.9, 0.62, 0.28], belt: [0.75, 0.2, 0.2], eye: [0.2, 0.16, 0.16], robe: true, bulk: 1.2 }),
    npc_alchemist: humanoid({ skin: [0.9, 0.82, 0.76], cloth: [0.26, 0.6, 0.44], belt: [0.8, 0.95, 0.6], eye: [0.5, 1, 0.6], robe: true, bulk: 0.95, cape: [0.2, 0.36, 0.3] }),
    npc_hunter: humanoid({ skin: [0.92, 0.72, 0.58], cloth: [0.4, 0.44, 0.58], metal: [0.62, 0.66, 0.78], belt: [0.7, 0.5, 0.3], eye: [0.2, 0.2, 0.26], plate: true, weapon: 'sword' }),
    npc_citizen: humanoid({ skin: [0.95, 0.78, 0.66], cloth: [0.62, 0.46, 0.5], belt: [0.85, 0.7, 0.5], eye: [0.25, 0.2, 0.2], robe: true, bulk: 0.92 }),
    lord: humanoid({ skin: [0.8, 0.72, 0.95], cloth: [0.28, 0.24, 0.42], metal: [0.6, 0.5, 0.85], eye: [1, 0.3, 0.4], plate: true, crown: true, robe: true, cape: [0.75, 0.15, 0.3], bulk: 1.15, weapon: 'great', blade: [0.85, 0.4, 1] }),
  };
  const out = {};
  for (const k in list) { const b = new Builder(() => [1, 1, 1]); list[k](b); out[k] = b.pack(); }
  return out;
}

// Поза существа: a — замах 0..1, hit — удар 0..1, run — 0..1, t — время
export function pose(model, u) {
  const root = chain(T(u.x, u.y ?? 0, u.z), RY(u.yaw), RX(-0.3 * (u.jolt ?? 0)), S(u.scale)), { t, run = 0, wind = 0, hit = 0, down = 0 } = u, s = Math.sin(u.step ?? 0), strike = hit > 0 ? smooth(hit * 2.2) : 0;
  if (model === 'totem') return [null, chain(root, RX(down * 1.2)), chain(root, T(0, Math.sin(t * 3) * 0.06 - down * 1.4, 0))];
  if (model === 'system') { const y = 0.25 + Math.sin(t * 1.6) * 0.1 - down * 0.9, m = chain(root, T(0, y, 0), RX(-wind * 0.25 + strike * 0.5 + down * 1.2)); return [null, m, chain(m, T(0, 0, 0.16 + strike * 0.3), S(1 + wind * 0.5)), chain(root, T(0, y, 0), RZ(Math.sin(t) * 0.3), RY(t * (1 + wind * 3)))]; }
  if (model === 'dummy' || model === 'crack' || model === 'urn' || model === 'altar') return [null, chain(root, RX(u.tilt ?? 0))];
  if (model === 'chest') return [null, root, chain(root, T(0, 0.35, -0.25), RX(-1.9 * (u.lid ?? (0.12 + wind * 0.45 - strike * 0.1 + Math.abs(s) * 0.12 * run))))];
  if (model === 'portal') return [null, chain(root, RZ(t * 0.15)), chain(root, RZ(-t * 0.8))];
  if (model === 'slime') { const q = Math.sin(t * 4 + run * 3) * 0.08 + wind * 0.35 - strike * 0.3; const m = chain(root, T(0, hit * (1 - hit) * 2.2, 0)); for (let i = 0; i < 3; i++) { m[i] *= 1 + q; m[4 + i] *= (1 - q) * (1 - down * 0.8); m[8 + i] *= 1 + q; } return [null, m]; }
  if (model === 'mage') { const b = chain(root, T(0, 0.25 + Math.sin(t * 2) * 0.08 - down * 0.25, 0), RX(run * 0.2 - wind * 0.25 + strike * 0.4 + down * 1.4)); return [null, b, chain(b, T(0, 0.85, 0)), chain(b, T(0.35 * Math.cos(t * 2), 0.75 + wind * 0.6, 0.35 + strike * 0.5), S(1 + wind * 0.9))]; }
  if (model === 'beast' || model === 'wolf') {
    const crouch = wind * 0.16 + down * 0.42, b = chain(root, T(0, 0.62 - crouch + Math.abs(s) * 0.05 * run, strike * 0.2), RZ(down * 1.3), RX(-strike * 0.35 + wind * 0.15));
    const leg = (x, z, k) => chain(b, T(x, -0.08, z), RX(Math.sin((u.step ?? 0) + k) * 0.75 * run - wind * 0.5 + (z > 0 ? -strike * 0.9 : strike * 0.6)));
    return [null, chain(b, RX(Math.PI / 2)), chain(b, T(0, 0.14, 0.56), RX(Math.PI / 2 + 0.25 - wind * 0.2 - strike * 0.3)), leg(-0.12, 0.34, 0), leg(0.12, 0.34, 2.6), leg(-0.12, -0.36, 3.1), leg(0.12, -0.36, 5.7), chain(b, T(0, 0.12, -0.46), RX(0.5 - run * 0.5), RY(Math.sin(t * 5) * 0.4))];
  }
  if (model === 'serpent') {
    const out = [null], p = u.trail ?? [], at = i => p[Math.min(p.length - 1, i)] ?? [u.x, u.z], hgt = i => i === 0 ? 1.55 + wind * 0.7 - strike * 0.9 - down * 1.2 : Math.max(0.42, [0, 1.25, 0.85, 0.55][i] ?? 0.42) + Math.sin(t * 3 - i) * 0.06;
    for (let i = 0; i <= SEG; i++) { const a = at(i), b = i ? at(i - 1) : [a[0] + Math.sin(u.yaw), a[1] + Math.cos(u.yaw)], dir = Math.atan2(b[0] - a[0], b[1] - a[1]), climb = i && i < 4 ? 0.5 : 0; out.push(chain(T(a[0], hgt(i) * (u.scale / 1.5), a[1]), RY(dir), RX(Math.PI / 2 - climb + (i ? 0 : 0.25 - wind * 0.5)), S(u.scale))); }
    return out;
  }
  const b = chain(root, T(0, 0.86 + Math.abs(s) * 0.04 * run + Math.sin(t * 2) * 0.012 - down * 0.7 - wind * 0.05, 0), RX(run * 0.14 - wind * 0.22 + strike * 0.38 - down * 1.35), RY(wind * -0.5 + strike * 0.6));
  const armR = chain(b, T(-0.27, 0.52, 0), RX(mix(s * 0.5 * run - 0.15, -2.7, wind * (1 - strike)) - strike * 0.9), RZ(-0.14));
  return [null, b, chain(b, T(0, 0.62, 0.02), RX(-wind * 0.2)), chain(b, T(0.27, 0.52, 0), RX(-s * 0.5 * run - 0.2 - wind * 0.5), RZ(0.14)), armR, chain(b, T(0.1, 0, 0), RX(-s * 0.65 * run - strike * 0.4 + down * 1.2)), chain(b, T(-0.1, 0, 0), RX(s * 0.65 * run + strike * 0.4 + down * 1.1)), chain(armR, T(0, -0.6, 0.03), RX(mix(0.35, 0.9, wind) + strike * 0.35))];
}
