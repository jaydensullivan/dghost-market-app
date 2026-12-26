// Сюжет: какая глава идёт, что выполнено, какие сцены ждут, разговоры, секреты и летопись. Тексты — в story.js, картинка — в taleui.js.
// s.told — номера выполненных заданий сюжета: по ним награда выдаётся ровно один раз. s.seen — показанные сцены, s.heard — разговоры, s.flags — выборы.
import { STORY, FOES, BOSSES } from './data.js';
import { STEPS, CHAPTERS, FINALE, ZERO, TALKS, SECRETS, NEMESES } from './story.js';
import { TALE as T } from './balance.js';

export const step = id => STEPS[id] ?? STORY.find(q => q.id === id);
export const ORDER = CHAPTERS.flatMap(c => c.main);
export const current = s => ORDER.find(id => !s.told.includes(id)) ?? null; // текущее задание
export const chapterOf = id => CHAPTERS.findIndex(c => c.main.includes(id)) + 1;
export const chapter = s => { const id = current(s); return id ? chapterOf(id) : CHAPTERS.length + 1; }; // 11 — кампания пройдена
export const goal = (s, id) => { const [a, b] = step(id).goal(s); return [Math.min(a, b), b]; };
export const sides = (s, c) => c.side.map(([text, f], i) => { const [a, b] = f(s); return { id: `${c.id}.${i}`, text, have: Math.min(a, b), need: b, done: s.told.includes(`${c.id}.${i}`) }; });
export const sideReward = n => ({ gold: T.side + T.sideCh * n, cores: 1, herb: 3 });

// Что выполнилось прямо сейчас. Отмечаем до выдачи: повторный вызов вернёт пусто
export function advance(s) {
  const out = []; for (let id = current(s); id; id = current(s)) { const [a, b] = goal(s, id); if (a < b) break; s.told.push(id); out.push({ id, step: step(id), next: chapter(s) }); }
  const n = chapter(s); CHAPTERS.slice(0, n).forEach((c, i) => { for (const q of sides(s, c)) if (!q.done && q.have >= q.need) { s.told.push(q.id); out.push({ id: q.id, side: q.text, reward: sideReward(i + 1) }); } });
  s.story = STORY.findIndex(q => !s.told.includes(q.id)); if (s.story < 0) s.story = STORY.length; return out; // прежний счётчик глав — для старых версий игры
}

// Сцены: по одной, в порядке глав
export const scenes = s => [...CHAPTERS.slice(0, chapter(s)), ...(chapter(s) > CHAPTERS.length ? [FINALE] : []), ...(s.secrets.length >= T.zero ? [ZERO] : [])];
export const pending = s => s.awake ? scenes(s).find(c => !s.seen.includes(c.id)) ?? null : null;
export function finish(s, id, pick) { // сцена досмотрена, выбор сделан
  const c = scenes(s).find(q => q.id === id), a = c?.ask?.[pick]; if (!c) return null; if (!s.seen.includes(id)) s.seen.push(id); if (a && !(a.flag[0] in s.flags)) s.flags[a.flag[0]] = a.flag[1]; return a ?? null;
}

// Разговоры
export const topics = (s, shop) => { const [who, q] = Object.entries(TALKS).find(([, t]) => t.shop === shop) ?? []; return q ? q.topics.filter(t => chapter(s) >= t.from).map(t => ({ ...t, id: `${who}.${t.id}`, who, fresh: !s.heard.includes(`${who}.${t.id}`) })) : []; };
export function hear(s, id) { // подарок — только при первом разговоре
  if (s.heard.includes(id)) return null; const [who, t] = id.split('.'), q = TALKS[who]?.topics.find(o => o.id === t); if (!q || chapter(s) < q.from) return null; s.heard.push(id); for (const k in q.gift) s[k] += q.gift[k]; return q.gift ?? null;
}

// Особый противник главы: ждёт в порталах своего ранга, пока не побеждён
export const nemesis = (s, rank) => { const c = CHAPTERS.slice(0, chapter(s)).find(q => NEMESES[q.foe]?.rank === rank && !s.book[q.foe]); return c ? { id: c.foe, ...NEMESES[c.foe] } : null; };
export const arena = s => ({ throne: { boss: 9, rank: 3 }, truth: { boss: 10, rank: 5 } })[current(s)] ?? null; // сюжетный бой, если пришло его время

// Летопись
export const BOOK = { foes: Object.keys(FOES), bosses: BOSSES.map((_, i) => 'boss' + i), rare: Object.keys(NEMESES) };
export const known = (s, part) => BOOK[part].filter(k => s.book[k] > 0).length;
export const record = (s, key) => { s.book[key] = (s.book[key] ?? 0) + 1; };

export function find(s, id) { if (!(id in SECRETS) || s.secrets.includes(id)) return false; s.secrets.push(id); return true; }

// Проверка сохранения. В старых сохранениях есть только номер главы: из него получаем список выполненного
export function cleanTale(o, s, int, list, obj) {
  const ids = [...ORDER, ...CHAPTERS.flatMap(c => c.side.map((_, i) => `${c.id}.${i}`))], old = !Array.isArray(o.told), told = old ? STORY.slice(0, int(o.story, 0, STORY.length)).map(q => q.id) : [...new Set(o.told)].filter(id => ids.includes(id));
  const all = Object.entries(TALKS).flatMap(([w, q]) => q.topics.map(t => `${w}.${t.id}`)).concat([0, 1, 2, 3].map(i => 'w' + i)), pick = (a, ok) => [...new Set(list(a))].filter(id => ok.includes(id)), names = [...CHAPTERS, FINALE, ZERO].map(c => c.id), f = obj(o.flags), book = {};
  for (const k of [...BOOK.foes, ...BOOK.bosses, ...BOOK.rare]) { const n = int(obj(o.book)[k]) || (old && /^boss[0-5]$/.test(k) ? s.cleared[+k[4]] : 0); if (n) book[k] = n; }
  const flags = {}; for (const c of [...CHAPTERS, FINALE]) for (const a of c.ask ?? []) if (f[a.flag[0]] === a.flag[1]) flags[a.flag[0]] = a.flag[1];
  const seen = old ? CHAPTERS.slice(0, chapter({ told }) - 1).map(c => c.id) : pick(o.seen, names); // пропущенные сцены старого сохранения ждут в летописи
  return { told, seen, heard: pick(o.heard, all), flags, book, secrets: pick(o.secrets, Object.keys(SECRETS)) };
}
