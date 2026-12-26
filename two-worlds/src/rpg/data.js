// Тексты, враги, навыки, вещи и задания. Формулы и числа прогрессии — в balance.js.
export const RANKS = ['E', 'D', 'C', 'B', 'A', 'S'];
export const RANK_LEVEL = [1, 8, 16, 26, 38, 50];
export const RANK_COLOR = ['#9fb0c4', '#7fd48a', '#6fb7ff', '#c58bff', '#ffb44d', '#ff5d5d'];
export const RANK_RGB = [[0.6, 0.72, 0.85], [0.45, 0.9, 0.5], [0.4, 0.7, 1], [0.8, 0.5, 1], [1, 0.7, 0.3], [1, 0.3, 0.3]];

export const STATS = {
  str: ['Сила', 'урон оружием'], agi: ['Ловкость', 'скорость и шанс крита'], vit: ['Выносливость', 'здоровье и защита'],
  int: ['Интеллект', 'мана и урон навыков'], per: ['Восприятие', 'криты, добыча, извлечение теней'],
};

// ai — поведение (ai.js), def — доля погашенного урона, blink — исчезает вблизи
// hp и atk — множители к общей формуле уровня; range — дальность удара; wind — замах в секундах
export const FOES = {
  slime: { name: 'Слизень', model: 'slime', ai: 'ambush', hp: 0.8, atk: 0.8, speed: 1.5, range: 1.2, wind: 0.65, cd: 1.5, scale: 0.8, lunge: 4 },
  rat: { name: 'Падальщик', model: 'beast', ai: 'swift', hp: 0.6, atk: 0.75, speed: 2.9, range: 1.5, wind: 0.45, cd: 1.6, scale: 0.6, lunge: 6 },
  goblin: { name: 'Гоблин', model: 'goblin', ai: 'brute', hp: 0.85, atk: 0.9, speed: 2.6, range: 1.4, wind: 0.5, cd: 1.3, scale: 0.75 },
  wolf: { name: 'Волк', model: 'wolf', ai: 'swift', hp: 0.75, atk: 1, speed: 3.6, range: 1.9, wind: 0.42, cd: 1.7, scale: 0.9, lunge: 8 },
  orc: { name: 'Орк', model: 'orc', ai: 'brute', def: 0.1, hp: 1.4, atk: 1.25, speed: 2.1, range: 1.8, wind: 0.7, cd: 1.6, scale: 1.12 },
  shaman: { name: 'Шаман', model: 'mage', ai: 'caller', hp: 0.7, atk: 0.9, speed: 1.9, range: 7, wind: 0.8, cd: 2.2, scale: 0.95, shot: [0.5, 1, 0.4] },
  demon: { name: 'Демон', model: 'demon', ai: 'swift', hp: 1.1, atk: 1.2, speed: 3.1, range: 1.8, wind: 0.5, cd: 1.3, scale: 1.05, lunge: 5 },
  knight: { name: 'Павший рыцарь', model: 'knight', ai: 'guard', def: 0.1, hp: 1.5, atk: 1.15, speed: 2.1, range: 1.9, wind: 0.65, cd: 1.5, scale: 1.05 },
  golem: { name: 'Древний голем', model: 'golem', ai: 'blast', def: 0.2, hp: 2.1, atk: 1.5, speed: 1.5, range: 2, wind: 0.9, cd: 1.9, scale: 1.35 },
  wraith: { name: 'Призрак', model: 'mage', ai: 'ranged', blink: true, hp: 0.8, atk: 1.05, speed: 2.3, range: 7.5, wind: 0.7, cd: 1.9, scale: 1.1, shot: [0.5, 0.8, 1] },
  bones: { name: 'Костяной лучник', model: 'skeleton', ai: 'ranged', hp: 0.65, atk: 0.85, speed: 2, range: 7.5, wind: 0.75, cd: 2.1, scale: 0.9, shot: [1, 0.9, 0.6] },
  stalker: { name: 'Ловчий', model: 'beast', ai: 'ambush', hp: 0.9, atk: 1.2, speed: 3.3, range: 1.7, wind: 0.42, cd: 1.6, scale: 0.95, lunge: 8 },
  // Только из событий: теней не оставляют
  golden: { name: 'Золотой падальщик', model: 'beast', ai: 'runner', hp: 1.2, atk: 0.5, speed: 3.7, range: 1.2, wind: 0.5, cd: 9, scale: 0.7, prize: 120, noShadow: true, gold: true },
  mimic: { name: 'Мимик', model: 'chest', ai: 'swift', def: 0.1, hp: 2.6, atk: 1.25, speed: 2.8, range: 1.8, wind: 0.5, cd: 1.2, scale: 1.15, lunge: 7, noShadow: true },
};
// Особенности элитных врагов: tint — цвет ауры
export const MOODS = {
  ward: { name: 'Неуязвимый', text: 'временами его не ранить', tint: [0.4, 0.9, 1] }, mend: { name: 'Живучий', text: 'лечится, если его не бить', tint: [0.4, 1, 0.5] }, haste: { name: 'Стремительный', text: 'быстрее ходит и бьёт', tint: [1, 0.9, 0.3] },
  blast: { name: 'Взрывной', text: 'взорвётся после смерти', tint: [1, 0.4, 0.15] }, horde: { name: 'Вожак', text: 'позовёт подмогу', tint: [0.8, 0.45, 1] }, stone: { name: 'Каменный', text: 'урон по нему меньше', tint: [0.75, 0.7, 0.65] },
};
// Боссы. phases: at — доля здоровья, с которой фаза начинается; moves — приёмы по кругу (bosses.js); enter — что случается в начале;
// speed — темп. col — цвет силы, end — какой гибелью уходит. Первые шесть — по рангам, последние три — из красных порталов.
// Порядок не менять: номер босса хранится у его тени.
export const BOSSES = [
  { name: 'Костяной страж', model: 'skeleton', scale: 1.75, speed: 1.9, range: 2.6, col: [0.95, 0.92, 0.8], end: 'burst', phases: [
    { moves: ['arc', 'slam', 'arc', 'charge'] },
    { at: 0.66, name: 'Костяной лес', text: 'Шипы идут полосой: шагайте в сторону', moves: ['spikes', 'arc', 'slam', 'charge'] },
    { at: 0.33, name: 'Последний дозор', text: 'Кольцо костей: спасение вплотную к нему', moves: ['ring', 'arc', 'spikes', 'charge'], speed: 1.12 } ] },
  { name: 'Серый Клык', model: 'wolf', scale: 2.1, speed: 3.3, range: 2.7, col: [0.7, 0.8, 1], end: 'spiral', phases: [
    { moves: ['charge', 'arc', 'arc'] },
    { at: 0.66, name: 'Зов стаи', text: 'Стая пришла на вой', enter: 'pack', moves: ['charge', 'arc', 'slam', 'arc', 'summon'] },
    { at: 0.33, name: 'Охота', text: 'Три броска подряд, после третьего он открыт', moves: ['hunt', 'arc', 'arc'], speed: 1.12 } ] },
  { name: 'Вождь Гром-Ург', model: 'orc', scale: 2, speed: 2.1, range: 3, col: [1, 0.6, 0.25], end: 'burst', phases: [
    { moves: ['arc', 'slam', 'charge', 'rain'] },
    { at: 0.66, name: 'Боевой барабан', text: 'Пока барабан цел, вождь лечится и ускоряется', enter: 'drum', moves: ['arc', 'rain', 'charge', 'slam', 'drum'] },
    { at: 0.33, name: 'Гнев горы', text: 'Земля расходится волнами: рывок сквозь волну', moves: ['quake', 'arc', 'rain', 'charge'], speed: 1.12 } ] },
  { name: 'Рыцарь Пепла', model: 'knight', scale: 1.9, speed: 2.5, range: 3, wall: true, col: [1, 0.4, 0.25], end: 'column', phases: [
    { moves: ['arc', 'fan', 'charge', 'slam', 'arc'] },
    { at: 0.66, name: 'Щит ордена', text: 'Спереди пробивает только сильный удар или ответ', enter: 'wall', moves: ['arc', 'charge', 'embers', 'fan'] },
    { at: 0.33, name: 'Пепелище', text: 'Угли горят под ногами, искры летят вихрем', moves: ['embers', 'arc', 'spiral', 'charge'], speed: 1.12 } ] },
  { name: 'Змей Бездны', model: 'serpent', scale: 1.5, speed: 2.9, range: 2.8, col: [0.3, 1, 0.9], end: 'spiral', phases: [
    { moves: ['fan', 'charge', 'rain', 'arc', 'charge'] },
    { at: 0.66, name: 'Глубина', text: 'Уходит под землю и бьёт из-под ног', moves: ['dive', 'arc', 'fan', 'charge'] },
    { at: 0.33, name: 'Прилив', text: 'Волна накроет всё, кроме светлых кругов', moves: ['tide', 'arc', 'dive', 'fan'], speed: 1.1 } ] },
  { name: 'Первый Охотник', model: 'lord', scale: 1.9, speed: 2.7, range: 3.2, noShadow: true, col: [0.75, 0.4, 1], end: 'column', phases: [
    { moves: ['arc', 'charge', 'fan', 'rain', 'slam'] },
    { at: 0.75, name: 'Эхо стражей', text: 'Он зовёт тех, кого вы уже победили', moves: ['echo', 'arc', 'fan', 'charge', 'slam'] },
    { at: 0.5, name: 'Шаг за спину', text: 'Исчезает и бьёт сзади: ловите жёлтый знак', moves: ['blink', 'fan', 'blink', 'rain', 'arc'], speed: 1.1 },
    { at: 0.22, name: 'Стёртые имена', text: 'Три печати держат его в этом мире', enter: 'seals', moves: ['rain', 'blink', 'spiral', 'arc', 'quake'], speed: 1.12 } ] },
  { name: 'Матерь Роя', model: 'slime', scale: 3, speed: 1.9, range: 2.4, noShadow: true, col: [0.4, 1, 0.6], end: 'burst', phases: [
    { moves: ['arc', 'slam', 'brood'] },
    { at: 0.66, name: 'Деление', text: 'Становится меньше и быстрее', enter: 'split', moves: ['charge', 'arc', 'slam', 'brood'], speed: 1.2 },
    { at: 0.33, name: 'Голод', text: 'Ещё меньше, ещё злее', enter: 'split', moves: ['hunt', 'arc', 'ring'], speed: 1.35 } ] },
  { name: 'Багровый Палач', model: 'demon', scale: 2.1, speed: 2.4, range: 3, col: [1, 0.15, 0.2], end: 'column', phases: [
    { moves: ['arc', 'mark', 'charge', 'arc'] },
    { at: 0.66, name: 'Приговор', text: 'Метка идёт за вами: рывок, когда она замрёт', moves: ['mark', 'arc', 'embers', 'charge'] },
    { at: 0.33, name: 'Казнь', text: 'Без передышки', moves: ['hunt', 'mark', 'arc', 'quake'], speed: 1.15 } ] },
  { name: 'Безликий Король', model: 'mage', scale: 2.2, speed: 2.4, range: 3, noShadow: true, col: [1, 0.35, 0.6], end: 'spiral', phases: [
    { moves: ['fan', 'arc', 'rain', 'blink'] },
    { at: 0.66, name: 'Отражения', text: 'Настоящий не гаснет от одного удара', enter: 'mirror', moves: ['fan', 'arc', 'spiral', 'mirror'] },
    { at: 0.33, name: 'Пустой трон', text: 'Пол уходит из-под ног', moves: ['tide', 'blink', 'mark', 'spiral', 'mirror'], speed: 1.12 } ] },
  { name: 'Король без имени', model: 'lord', scale: 2.1, speed: 2.5, range: 3.2, noShadow: true, col: [0.7, 0.55, 1], end: 'column', phases: [
    { moves: ['arc', 'fan', 'slam', 'charge'] },
    { at: 0.66, name: 'Двор теней', text: 'Встают те, кто служил ему', enter: 'pack', moves: ['arc', 'spikes', 'echo', 'charge'] },
    { at: 0.33, name: 'Край страницы', text: 'Пол уходит: ищите светлые круги', moves: ['tide', 'arc', 'quake', 'spiral'], speed: 1.12 } ] },
  { name: 'Истинная Система', model: 'system', scale: 1.7, speed: 1.6, range: 3.4, noShadow: true, col: [0.45, 0.8, 1], end: 'spiral', phases: [
    { moves: ['fan', 'command', 'rain', 'arc'] },
    { at: 0.75, name: 'Перезапись', text: 'Она повторяет тех, кого вы победили', moves: ['echo', 'command', 'fan', 'mark'] },
    { at: 0.5, name: 'Защита записи', text: 'Разбейте три печати', enter: 'seals', moves: ['rain', 'command', 'spiral', 'arc'], speed: 1.1 },
    { at: 0.22, name: 'Стереть носителя', text: 'Приказы идут один за другим: слушайте первое слово', moves: ['command', 'tide', 'command', 'spiral', 'arc'], speed: 1.15 } ] },
].map((b, i) => { const n = i < 6 ? i : Math.min(5, 2 * (i - 6) + 1); return { ...b, phases: b.phases.map(p => ({ at: 1, ...p })), hp: 1, atk: 1, wind: 0.75 - n * 0.03, cd: 1.5 - n * 0.1, boss: true }; });
// Предметы босса: стоят на месте, их нужно разбить. part — доля его здоровья
export const TOTEMS = {
  drum: { name: 'Боевой барабан', model: 'totem', still: true, noShadow: true, hp: 1, atk: 0, speed: 0, range: 0, scale: 1, part: 0.035, col: [1, 0.6, 0.25] },
  seal: { name: 'Печать', model: 'totem', still: true, noShadow: true, hp: 1, atk: 0, speed: 0, range: 0, scale: 1.1, part: 0.025, col: [0.75, 0.4, 1] },
};
// Алтари: цена и действие известны заранее, действуют до конца захода
export const SHRINES = {
  fury: { name: 'Жертва: сила', text: 'Отдать 20% здоровья: +15% урона до конца портала', done: 'Алтарь принял жертву: +15% урона', cost: 0.2, mod: { atk: 1.15 }, col: [1, 0.35, 0.3] },
  shell: { name: 'Жертва: защита', text: 'Отдать 20% здоровья: −15% получаемого урона до конца портала', done: 'Алтарь принял жертву: −15% получаемого урона', cost: 0.2, mod: { def: 0.85 }, col: [0.45, 0.75, 1] },
  greed: { name: 'Жертва: золото', text: 'Отдать 20% здоровья: +40% золота до конца портала', done: 'Алтарь принял жертву: +40% золота', cost: 0.2, mod: { gold: 1.4 }, col: [1, 0.82, 0.3] },
  spring: { name: 'Источник', text: 'Полностью восстановит здоровье и ману, один раз', done: 'Источник вернул силы', heal: true, mod: {}, col: [0.4, 1, 0.7] },
};
// Случайные события портала
export const OMENS = {
  golden: { name: 'Золотой след', text: 'Где-то бродит золотой падальщик. Догоните его', mod: {} },
  horde: { name: 'Большая стая', text: 'В одной из комнат врагов больше, зато там богатый сундук', mod: {} },
  cursed: { name: 'Проклятый портал', text: 'Враги бьют на 15% сильнее, опыт и золото +30%', mod: { gold: 1.3, xp: 1.3 }, hard: { hp: 1, atk: 1.15 } },
};

export const DUNGEONS = [
  { name: 'Забытый склеп', foes: ['slime', 'rat'], rooms: 5, floor: [0.5, 0.54, 0.66], wall: [0.5, 0.52, 0.66], torch: [1, 0.6, 0.25] },
  { name: 'Логово стаи', foes: ['goblin', 'wolf', 'bones'], rooms: 6, floor: [0.46, 0.6, 0.44], wall: [0.42, 0.52, 0.4], torch: [0.8, 0.9, 0.35] },
  { name: 'Крепость орков', foes: ['orc', 'goblin', 'shaman'], rooms: 6, floor: [0.66, 0.54, 0.42], wall: [0.6, 0.46, 0.36], torch: [1, 0.5, 0.18] },
  { name: 'Пепельный собор', foes: ['demon', 'knight', 'stalker'], rooms: 7, floor: [0.62, 0.42, 0.46], wall: [0.6, 0.34, 0.4], torch: [1, 0.3, 0.2] },
  { name: 'Город Древних', foes: ['golem', 'wraith', 'knight', 'stalker'], rooms: 7, floor: [0.4, 0.62, 0.64], wall: [0.36, 0.56, 0.6], torch: [0.3, 1, 0.85] },
  { name: 'Трон Стёртого мира', foes: ['demon', 'wraith', 'golem', 'knight'], rooms: 8, floor: [0.54, 0.44, 0.7], wall: [0.5, 0.4, 0.74], torch: [0.75, 0.4, 1] },
];

// Дерево навыков. branch — ветка, req — какой навык и до какого уровня нужен раньше, mod — прибавка за каждый уровень
export const BRANCHES = { body: 'Клинок', magic: 'Магия', guard: 'Защита', move: 'Движение', shade: 'Тени', mind: 'Путь охотника', ult: 'Предел силы' };
export const SKILLS = {
  wave: { name: 'Рассекающая волна', short: 'Волна', branch: 'magic', mp: 12, cd: 3, lvl: 1, text: 'Летящий разрез, пробивает всех на пути', scale: 'урон навыков' },
  storm: { name: 'Кольцо бури', short: 'Буря', branch: 'magic', mp: 22, cd: 8, lvl: 4, req: ['wave', 1], text: 'Взрыв вокруг вас, отбрасывает и оглушает', scale: 'урон навыков' },
  step: { name: 'Шаг сквозь тень', short: 'Шаг', branch: 'move', mp: 16, cd: 7, lvl: 8, text: 'Мгновенно за спину врага, удар оглушает', scale: 'урон' },
  call: { name: 'Извлечение', short: 'Тени', branch: 'shade', mp: 15, cd: 5, lvl: 1, locked: 'Откроется после первого босса', text: 'Поднимает тени из павших рядом. Без павших лечит и усиливает отряд', scale: 'восприятие' },
  ult: { name: 'Конец ночи', short: 'Конец', branch: 'ult', mp: 50, cd: 40, lvl: 16, text: 'Время замирает, и на всех врагов рядом обрушиваются удары', scale: 'урон и урон навыков' },
  cls: { name: 'Навык класса', short: 'Класс', branch: 'ult', mp: 30, cd: 14, lvl: 10, locked: 'Откроется вместе с классом', text: 'Особое умение вашего класса' },
};
export const PASSIVES = {
  bleed: { name: 'Рваная кромка', branch: 'body', lvl: 3, text: '+6% шанс кровотечения', mod: { bleed: 0.06 } },
  hunt: { name: 'Чутьё охотника', branch: 'body', lvl: 5, req: ['bleed', 1], text: '+15% урона критов', mod: { critMul: 0.15 } },
  heavy: { name: 'Тяжёлая рука', branch: 'body', lvl: 7, text: '+10% урона сильного удара', mod: { heavy: 0.1 } },
  combo: { name: 'Третий удар', branch: 'body', lvl: 12, req: ['heavy', 2], text: '+15% урона последнего удара серии', mod: { combo: 0.15 } },
  charm: { name: 'Чары', branch: 'magic', lvl: 6, req: ['wave', 2], text: '+6% урона навыков', mod: { mag: 0.06 } },
  focus: { name: 'Ясность', branch: 'magic', lvl: 11, req: ['charm', 1], text: '+12% восстановления маны, навыки на 4% дешевле', mod: { regen: 0.12, save: 0.04 } },
  iron: { name: 'Железное тело', branch: 'guard', lvl: 2, text: '+8% здоровья', mod: { hp: 0.08 } },
  guard: { name: 'Закалка', branch: 'guard', lvl: 9, req: ['iron', 2], text: '+8% защиты', mod: { def: 0.08 } },
  last: { name: 'Второе дыхание', branch: 'guard', lvl: 18, req: ['guard', 2], text: 'Раз за портал смертельный удар оставит вас в живых: +10% здоровья', mod: { last: 0.1 } },
  riposte: { name: 'Ответный удар', branch: 'guard', lvl: 6, req: ['iron', 1], text: '+12% урона контратаки после парирования', mod: { riposte: 0.12 } },
  breath: { name: 'Ровное дыхание', branch: 'move', lvl: 7, req: ['wind', 1], text: '+8% восстановления выносливости', mod: { stRegen: 0.08 } },
  wind: { name: 'Лёгкий шаг', branch: 'move', lvl: 4, text: 'Рывок восстанавливается на 6% быстрее', mod: { dodge: 0.06 } },
  fleet: { name: 'Бегун', branch: 'move', lvl: 10, req: ['wind', 2], text: '+3% скорости', mod: { speed: 0.03 } },
  chief: { name: 'Полководец', branch: 'shade', lvl: 10, req: ['call', 1], text: '+6% урона теней и половина места в отряде', mod: { army: 0.06, squad: 0.5 } },
  bond: { name: 'Узы', branch: 'shade', lvl: 13, req: ['call', 2], text: '+10% здоровья теней', mod: { armyHp: 0.1 } },
  voice: { name: 'Голос бездны', branch: 'shade', lvl: 15, req: ['bond', 1], text: '+4% шанса извлечения', mod: { extract: 0.04 } },
  store: { name: 'Чертог теней', branch: 'shade', lvl: 12, req: ['chief', 1], text: '+4 места для хранения теней', mod: { store: 4 } },
  // Скрытые: видны, только когда найдены
  ghost: { name: 'Шаг призрака', branch: 'move', lvl: 1, locked: 'Секрет', hidden: true, text: '+4% скорости и −3% получаемого урона', mod: { speed: 0.04, ward: 0.03 } },
  echo: { name: 'Эхо стали', branch: 'guard', lvl: 1, locked: 'Секрет', hidden: true, text: '+12% урона ответного удара', mod: { riposte: 0.12 } },
  legion: { name: 'Зов легиона', branch: 'shade', lvl: 1, locked: 'Секрет', hidden: true, text: '+5% урона и здоровья теней', mod: { army: 0.05, armyHp: 0.05 } },
  reap: { name: 'Жатва', branch: 'mind', lvl: 10, text: '+1,5% здоровья за победу', mod: { reap: 0.015 } },
  sage: { name: 'Ученик Системы', branch: 'mind', lvl: 6, text: '+4% опыта', mod: { xp: 0.04 } },
  find: { name: 'Кладоискатель', branch: 'mind', lvl: 14, req: ['sage', 2], text: 'Выше шанс редких вещей, +5% золота', mod: { itemLuck: 0.012, gold: 0.05 } },
};
export const NODES = { ...SKILLS, ...PASSIVES };
export const MAX_SKILL = 5;

// Классы: выбираются один раз после главы «Неизвестный класс». mod — прибавки, skill — кнопка «Класс» (логика в classes.js)
export const CLASSES = {
  assassin: { name: 'Ассассин', text: 'Скорость, уклонения и криты', perks: ['+8% шанса крита', 'Рывок на 20% чаще'], mod: { crit: 0.08, dodge: 0.2 }, skill: { name: 'Танец клинков', short: 'Танец', mp: 28, cd: 12, text: 'Проносится через ближайших врагов, каждый удар с повышенным шансом крита' } },
  knight: { name: 'Рыцарь', text: 'Защита и ближний бой', perks: ['+18% здоровья', '+20% защиты'], mod: { hp: 0.18, def: 0.2 }, skill: { name: 'Несокрушимость', short: 'Щит', mp: 26, cd: 16, text: 'Щит поглощает урон 8 секунд, враги вокруг оглушены' } },
  mage: { name: 'Маг', text: 'Заклинания и урон по площади', perks: ['+20% урона навыков', '+30% маны'], mod: { mag: 0.2, mp: 0.3 }, skill: { name: 'Звездопад', short: 'Звёзды', mp: 36, cd: 13, text: 'Звёзды падают на врагов вокруг' } },
  archer: { name: 'Лучник', text: 'Дальний бой', perks: ['Сильный удар пускает стрелу', '+25% урона критов'], mod: { critMul: 0.25 }, skill: { name: 'Град стрел', short: 'Стрелы', mp: 26, cd: 10, text: 'Веер стрел, пробивающих насквозь' } },
  summoner: { name: 'Призыватель', text: 'Призыв существ', perks: ['+15% урона теней', '+1 место в отряде'], mod: { army: 0.15, squad: 1 }, skill: { name: 'Зов стаи', short: 'Стая', mp: 34, cd: 24, text: 'Духи волков сражаются рядом 20 секунд' } },
  reaper: { name: 'Жнец', text: 'Забирает жизненную силу', perks: ['Удары лечат на 3% урона', '+10% здоровья'], mod: { vamp: 0.03, hp: 0.1 }, skill: { name: 'Жатва душ', short: 'Жатва', mp: 30, cd: 14, text: 'Ранит всех вокруг и возвращает здоровье за каждого' } },
};
export const LORD = { name: 'Повелитель теней', text: 'Наследие Первого Охотника. Не заменяет ваш класс, а дополняет его', perks: ['+20% урона теней', '+2 места в отряде', '+10% к извлечению'], mod: { army: 0.2, squad: 2, extract: 0.1 } };

export const RARITY = [['Обычный', '#a9b2c0'], ['Необычный', '#7fd48a'], ['Редкий', '#6fb7ff'], ['Эпический', '#c58bff'], ['Легендарный', '#ffb44d'], ['Мифический', '#ff5d8f'], ['Артефактный', '#7ff0ff']];
// drop — как часто выпадает, def — доля защиты от нагрудника
export const SLOTS = {
  weapon: { name: 'Оружие', drop: 4 }, off: { name: 'Вторая рука', drop: 2 }, helm: { name: 'Шлем', drop: 2, def: 0.4 }, armor: { name: 'Нагрудник', drop: 3, def: 1 }, gloves: { name: 'Перчатки', drop: 2, def: 0.25 },
  boots: { name: 'Обувь', drop: 2, def: 0.25 }, ring: { name: 'Кольцо', drop: 3 }, amulet: { name: 'Амулет', drop: 2 }, relic: { name: 'Артефакт', drop: 1 },
};
export const CELLS = { weapon: 'Оружие', off: 'Вторая рука', helm: 'Шлем', armor: 'Нагрудник', gloves: 'Перчатки', boots: 'Обувь', ring1: 'Кольцо 1', ring2: 'Кольцо 2', amulet: 'Амулет', relic: 'Артефакт' };
export const NAMES = { helm: ['Шлем', 'Капюшон', 'Маска'], armor: ['Доспех', 'Плащ', 'Кольчуга'], gloves: ['Перчатки', 'Наручи'], boots: ['Сапоги', 'Поножи'], ring: ['Кольцо', 'Печать'], amulet: ['Амулет', 'Кулон'], relic: ['Реликвия', 'Осколок', 'Идол'] };
// mag — сколько урона оружия идёт в навыки, reach — дальность; порядок не менять: номер хранится в сохранении
export const WEAPONS = [{ name: 'Меч', hint: 'обычная скорость', atk: 1, rate: 1 }, { name: 'Кинжал', hint: 'быстрый', atk: 0.8, rate: 1.28 }, { name: 'Двуручник', hint: 'медленный', atk: 1.32, rate: 0.8 }, { name: 'Посох', hint: 'усиливает навыки', atk: 0.7, rate: 1, mag: 1.3 }, { name: 'Копьё', hint: 'длинное', atk: 0.95, rate: 0.95, reach: 1.3 }];
export const OFFHANDS = [{ name: 'Щит', def: 0.5 }, { name: 'Дага', atk: 0.22 }];
export const EFFECTS = {
  vamp: { name: 'Жажда', text: 'удары лечат на 2% урона', mod: { vamp: 0.02 } }, thorn: { name: 'Шипы', text: 'возвращает врагу 12% урона', mod: { thorn: 0.12 } }, swift: { name: 'Спешка', text: 'навыки готовы на 7% раньше', mod: { cdr: 0.07 } },
  ward: { name: 'Оберег', text: '−5% получаемого урона', mod: { ward: 0.05 } }, spring: { name: 'Родник', text: '+20% восстановления маны', mod: { regen: 0.2 } }, greed: { name: 'Алчность', text: '+12% золота', mod: { gold: 0.12 } },
  edge: { name: 'Кромка', text: '+4% шанса крита', mod: { crit: 0.04 } }, dusk: { name: 'Сумрак', text: '+8% урона теней', mod: { army: 0.08 } },
};
// Уникальные вещи не выпадают случайно: каждая — один раз и за своё условие
export const UNIQUES = {
  fang: { name: 'Кровавый Клык', how: 'Закрыть портал ранга D три раза', test: s => s.cleared[1] >= 3, slot: 'weapon', type: 1, rank: 1, rar: 5, bon: { agi: 8, per: 6 }, fx: ['vamp', 'edge'] },
  breaker: { name: 'Меч Разрушителя', how: 'Закрыть портал ранга C три раза', test: s => s.cleared[2] >= 3, slot: 'weapon', type: 2, rank: 2, rar: 5, bon: { str: 14, vit: 8 }, fx: ['thorn', 'edge'] },
  shade: { name: 'Теневой Кинжал', how: 'Собрать 12 теней', test: s => s.shadows.length >= 12, slot: 'off', type: 1, rank: 3, rar: 5, bon: { int: 12, per: 10 }, fx: ['dusk', 'swift'] },
  abyss: { name: 'Посох Бездны', how: 'Закрыть портал ранга A три раза', test: s => s.cleared[4] >= 3, slot: 'weapon', type: 3, rank: 4, rar: 6, bon: { int: 24, vit: 10 }, fx: ['swift', 'spring'] },
  crimson: { name: 'Багровый Венец', how: 'Закрыть три красных портала', test: s => s.count.red >= 3, slot: 'helm', type: 0, rank: 2, rar: 5, bon: { str: 10, vit: 10, per: 6 }, fx: ['ward', 'edge'] },
  g_scouts: { name: 'Компас Стёртых карт', how: 'Пятый уровень у Следопытов', test: s => s.rep.scouts >= 1500, slot: 'relic', type: 0, rank: 3, rar: 5, bon: { per: 16, agi: 8 }, fx: ['greed', 'swift'] },
  g_blades: { name: 'Знамя Рассвета', how: 'Пятый уровень у Клинков Рассвета', test: s => s.rep.blades >= 1500, slot: 'relic', type: 0, rank: 3, rar: 5, bon: { str: 16, vit: 8 }, fx: ['edge', 'vamp'] },
  g_circle: { name: 'Осколок звезды', how: 'Пятый уровень у Звёздного Круга', test: s => s.rep.circle >= 1500, slot: 'relic', type: 0, rank: 3, rar: 5, bon: { int: 18, per: 6 }, fx: ['spring', 'swift'] },
  g_hunt: { name: 'Череп безымянного', how: 'Пятый уровень у Охоты на стражей', test: s => s.rep.hunt >= 1500, slot: 'relic', type: 0, rank: 3, rar: 5, bon: { str: 12, per: 12 }, fx: ['edge', 'thorn'] },
  g_coin: { name: 'Весы Торгового Дома', how: 'Пятый уровень у Торгового Дома', test: s => s.rep.coin >= 1500, slot: 'relic', type: 0, rank: 3, rar: 5, bon: { vit: 12, per: 12 }, fx: ['greed', 'ward'] },
  void: { name: 'Клинок Пустоты', how: 'Закрыть портал ранга S три раза', test: s => s.cleared[5] >= 3, slot: 'weapon', type: 0, rank: 5, rar: 6, bon: { str: 26, agi: 16, per: 12 }, fx: ['vamp', 'edge', 'dusk'] },
};
export const WEAPON_ATK = [6, 16, 32, 55, 85, 130], ARMOR_DEF = [4, 9, 16, 26, 38, 54];
export const EPITHETS = [['странника', 'стражи', 'сумерек'], ['волчьей тропы', 'мха', 'гоблинов'], ['грома', 'орды', 'железной горы'], ['пепла', 'павшего ордена', 'алой луны'], ['Древних', 'глубины', 'каменных снов'], ['Первого Охотника', 'стёртых имён', 'последней строки']];
export const GRADES = ['Солдат', 'Воин', 'Командир', 'Генерал', 'Легендарная тень'];
export const SHADE_RAR = ['обычная', 'необычная', 'редкая', 'эпическая', 'легендарная'];
export const ATTACKS = { arc: 'ближний бой', lunge: 'бросок', shot: 'дальний бой' };
export const ORDERS = {
  free: { name: 'В бой', text: 'Нападают на всех вокруг' }, focus: { name: 'Бить цель', text: 'Все вместе бьют того, кого ударили вы' }, guard: { name: 'Защищать', text: 'Держатся рядом, первыми бьют тех, кто напал на вас' },
  hold: { name: 'Стоять', text: 'Держат место, где отдан приказ' }, follow: { name: 'За мной', text: 'Идут за вами, не нападают и лечатся' }, back: { name: 'Отступить', text: 'Уходят в вашу тень и лечатся там, пока не позовёте' },
};
// Навык у каждой тени свой, она применяет его сама. act — что делает (army.js), cd — перезарядка в секундах
export const SHADE_SKILLS = {
  slime: { name: 'Всплеск', act: 'burst', cd: 12, text: 'Бьёт и оглушает всех вокруг' }, rat: { name: 'Рывок падальщика', act: 'leap', cd: 9, text: 'Прыгает к цели, рана кровоточит' },
  goblin: { name: 'Подножка', act: 'trip', cd: 10, text: 'Оглушает одного врага' }, wolf: { name: 'Бросок волка', act: 'leap', cd: 8, text: 'Прыгает к цели, рана кровоточит' },
  bones: { name: 'Залп', act: 'volley', cd: 9, text: 'Три стрелы разом' }, orc: { name: 'Вызов', act: 'taunt', cd: 13, text: 'Отвлекает врагов на себя и терпит вдвое меньше урона' },
  shaman: { name: 'Песнь теней', act: 'heal', cd: 14, text: 'Лечит вас и отряд' }, demon: { name: 'Адский круг', act: 'burst', cd: 11, text: 'Бьёт и оглушает всех вокруг' },
  knight: { name: 'Заслон', act: 'taunt', cd: 12, text: 'Отвлекает врагов на себя и терпит вдвое меньше урона' }, stalker: { name: 'Из засады', act: 'execute', cd: 12, text: 'Добивает раненых: вчетверо сильнее' },
  golem: { name: 'Дрожь земли', act: 'burst', cd: 13, text: 'Бьёт и оглушает всех вокруг' }, wraith: { name: 'Ледяной взгляд', act: 'chill', cd: 11, text: 'Оглушает врагов вокруг цели' },
  boss0: { name: 'Костяной лес', act: 'burst', cd: 10, text: 'Бьёт и оглушает всех вокруг' }, boss1: { name: 'Охота', act: 'leap', cd: 6, text: 'Прыгает к цели, рана кровоточит' }, boss2: { name: 'Боевой барабан', act: 'rally', cd: 16, text: 'Отряд на 5 секунд бьёт на 25% сильнее' },
  boss3: { name: 'Щит ордена', act: 'taunt', cd: 10, text: 'Отвлекает врагов на себя и терпит вдвое меньше урона' }, boss4: { name: 'Прилив', act: 'chill', cd: 10, text: 'Оглушает врагов вокруг цели' }, boss7: { name: 'Казнь', act: 'execute', cd: 9, text: 'Добивает раненых: вчетверо сильнее' },
};
export const SHADE_NAMES = ['Арден', 'Мор', 'Ксар', 'Велен', 'Тарг', 'Ирис', 'Нокт', 'Рагн', 'Сайф', 'Урс', 'Даэн', 'Крей', 'Ольм', 'Фенн', 'Зор', 'Игрит', 'Хальд', 'Эйр', 'Борс', 'Лют'];
export const SHADE_LORE = {
  slime: 'Капля того, что вытекло из разорванной книги.', rat: 'Питался остатками чужих боёв.', goblin: 'Продал племя за ржавый нож и не успел его потратить.', wolf: 'Бежал впереди стаи и первым увидел вас.', bones: 'Стрелял ещё при жизни, а после смерти перестал промахиваться.',
  orc: 'Поклялся не отступать и сдержал слово.', shaman: 'Помнил песни, от которых затягиваются раны.', demon: 'Вычеркнут из книги за то, что смеялся последним.', knight: 'Рыцарь ордена, присягнувший Первому Охотнику.', stalker: 'Выслеживал охотников, пока не выследил вас.', golem: 'Древние вложили в него сон о доме.', wraith: 'Имя стёрли, холод остался.',
  boss0: 'Сторожил склеп, забыв, кого в нём хоронят.', boss1: 'Вожак, которого боялась собственная стая.', boss2: 'Вождь, помнивший имя того, кто носил Систему до вас.', boss3: 'Последний магистр ордена. Преклонил колено второй раз в жизни.', boss4: 'Спал под городом Древних и видел, как рвётся мир.', boss7: 'Казнил тех, кто пытался выйти из красного портала.',
};

// Гильдии города. mod — бонус за каждый уровень репутации, title и relic — награды за 3 и 5 уровень
export const GUILDS = {
  scouts: { name: 'Следопыты', sym: '◇', col: '#7ff0d0', spec: 'Исследователи', text: 'Ищут то, что стёрли с карт.', perk: 'шанс редких вещей', per: '+3%', mod: { itemLuck: 0.005 } },
  blades: { name: 'Клинки Рассвета', sym: '†', col: '#ff8d7c', spec: 'Бойцы', text: 'Верят, что любой портал закрывается сталью.', perk: 'урон', per: '+1%', mod: { atk: 0.01 } },
  circle: { name: 'Звёздный Круг', sym: '✶', col: '#b9a0ff', spec: 'Маги', text: 'Изучают Систему и тех, кого она выбрала.', perk: 'урон навыков', per: '+1,5%', mod: { mag: 0.015 } },
  hunt: { name: 'Охота на стражей', sym: '▲', col: '#ffb44d', spec: 'Охотники на боссов', text: 'Берутся только за тех, у кого есть имя.', perk: 'урон крита', per: '+2%', mod: { critMul: 0.02 } },
  coin: { name: 'Торговый Дом', sym: '●', col: '#ffe08a', spec: 'Торговцы', text: 'Знают цену всему, что выносят из порталов.', perk: 'золото с врагов', per: '+2%, цены в лавках −3%', mod: { gold: 0.02 } },
};
// Контракты: key — счётчик (rank — порталы ранга на день контракта), # — сколько, @ — ранг, from — с какого ранга предлагают
export const CONTRACTS = {
  scouts: [{ key: 'chest', need: 3, text: 'Открыть сундуки: #' }, { key: 'secret', need: 1, text: 'Найти секретную комнату' }, { key: 'rank', need: 1, text: 'Закрыть портал ранга @' }],
  blades: [{ key: 'kill', need: 25, text: 'Победить врагов: #' }, { key: 'elite', need: 2, text: 'Победить элитных врагов: #' }, { key: 'parry', need: 6, text: 'Отразить удары блоком: #' }],
  circle: [{ key: 'cast', need: 15, text: 'Применить навыки: #' }, { key: 'perfect', need: 4, text: 'Уклониться в последний миг: #' }, { key: 'extract', need: 2, from: 1, text: 'Извлечь тени: #' }],
  hunt: [{ key: 'rank', need: 2, text: 'Победить стражей ранга @: #' }, { key: 'fine', need: 1, text: 'Закрыть портал с оценкой A или S' }, { key: 'clear', need: 2, text: 'Победить любых стражей: #' }],
  coin: [{ key: 'earn', need: 250, text: 'Вынести из закрытых порталов золота: #' }, { key: 'forge', need: 3, text: 'Поработать в кузнице, раз: #' }, { key: 'chest', need: 4, text: 'Открыть сундуки: #' }],
};
// Особые поручения на неделю
export const ORDERS_BIG = [{ key: 'clear', need: 6, text: 'Закрыть порталы: #' }, { key: 'kill', need: 120, text: 'Победить врагов: #' }, { key: 'elite', need: 8, text: 'Победить элитных врагов: #' }, { key: 'secret', need: 3, text: 'Найти секретные комнаты: #' }, { key: 'fine', need: 3, from: 1, text: 'Закрыть порталы с оценкой A или S: #' }, { key: 'red', need: 1, from: 1, text: 'Закрыть красный портал' }];
// Жители города из рейтинга: имя, ранг, боевая мощь
export const HUNTERS = [['Вейра Стальная', 5, 5200], ['Ормунд Седой', 5, 4100], ['Кассий Звездочёт', 4, 3000], ['Лиана Тихий Шаг', 3, 2100], ['Брандт Молот', 3, 1500], ['Рун Одноглазый', 2, 1000], ['Мира Искра', 1, 620], ['Тобиас', 1, 400], ['Юный Пек', 0, 230]];
// Настои действуют несколько порталов подряд
export const TONICS = {
  power: { name: 'Настой силы', text: '+12% урона и урона навыков', mod: { atk: 0.12, mag: 0.12 } }, stone: { name: 'Настой камня', text: '+10% здоровья и +15% защиты', mod: { hp: 0.1, def: 0.15 } },
  wind: { name: 'Настой ветра', text: '+8% скорости, выносливость быстрее на 25%', mod: { speed: 0.08, stRegen: 0.25 } }, fortune: { name: 'Настой удачи', text: '+20% золота, редкие вещи чаще', mod: { gold: 0.2, itemLuck: 0.04 } },
  dusk: { name: 'Настой сумерек', text: '+15% урона и здоровья теней', call: true, mod: { army: 0.15, armyHp: 0.15 } },
};
export const SHOPS = {
  guild: { name: 'Гильдия охотников', who: 'Мастер Эдрик', model: 'npc_master', call: 'Гильдия', says: 'Ранг говорит, куда вас пустят. Контракт — зачем вам туда идти.' }, board: { name: 'Доска заданий', call: 'Доска', says: 'Бумага намокла от дождя, но чернила держатся.' },
  smith: { name: 'Кузнец', who: 'Хальга', model: 'npc_smith', call: 'Кузнец', says: 'Сталь помнит, как её держали. Показывайте.' }, trade: { name: 'Торговец', who: 'Саид', model: 'npc_trader', call: 'Торговец', says: 'Беру всё, что вы не можете унести. Кроме долгов.' },
  brew: { name: 'Алхимик', who: 'Ивейн', model: 'npc_alchemist', call: 'Алхимик', says: 'Горькое помогает. Сладкое продают на другой стороне площади.' },
};

// Мировые события. rank — с какого ранга, hard — сложность из трёх, k — размер награды, where — что нужно делать
export const EVENTS = {
  invasion: { name: 'Вторжение монстров', rank: 0, hard: 1, k: 1, cores: 1, text: 'Стая прорвалась во двор. Отбейте три волны.', won: 'Двор снова ваш.' },
  city: { name: 'Защита города', rank: 1, hard: 2, k: 1.4, cores: 1, text: 'Монстры на площади. Сохраните хотя бы один барьер из трёх.', won: 'Город выстоял. Саид обещал скидку и сразу передумал.' },
  world: { name: 'Мировой босс', rank: 1, hard: 3, k: 1.8, cores: 3, text: 'Чужой страж вырвался из своего портала. Он сильнее обычного.', won: 'О таком бое будут рассказывать у фонтана.' },
  red: { name: 'Красный портал', rank: 1, hard: 3, k: 1.2, cores: 1, text: 'Багровая дверь открылась раньше срока. Правила прежние: печати, хозяин, выход.', won: 'Дверь закрыта изнутри.' },
  hunt: { name: 'Охота на легенду', rank: 0, hard: 2, k: 1.2, cores: 1, text: 'В портале вашего ранга видели зверя, у которого есть имя. Найдите его.', won: 'Легенда стала трофеем.' },
  cursed: { name: 'Проклятая территория', rank: 1, hard: 2, k: 1.2, cores: 1, text: 'Портал, где враги сильнее, а золота и опыта больше. Закройте его.', won: 'Проклятие спало вместе с его хозяином.' },
  rift: { name: 'Разлом между мирами', rank: 3, hard: 3, k: 1.8, cores: 3, text: 'Монстры из разных порталов в одном месте, и времени меньше.', won: 'Края сошлись. Пока держат.' },
};

export const STORY = [
  { id: 'first', name: 'Первый портал', text: 'Когда-то мир был одной книгой. Её разорвали, и из разрыва полезли те, кого вычеркнули. Закройте портал ранга E.', goal: s => [+(s.cleared[0] > 0), 1], xp: 150, gold: 80 },
  { id: 'raise', name: 'Тот, кто поднимает', text: 'Система открыла вам то, чего нет ни у одного охотника. Извлеките свою первую тень.', goal: s => [Math.min(1, s.count.extract), 1], xp: 250, gold: 120 },
  { id: 'den', name: 'Логово', text: 'Охотники ранга D больше не возвращаются из логова. Закройте портал ранга D.', goal: s => [+(s.cleared[1] > 0), 1], xp: 700, gold: 250 },
  { id: 'class', name: 'Неизвестный класс', text: 'Гильдия записала вас без класса: Система не даёт им ответа. Она ждёт, пока вы станете сильнее. Достигните 10 уровня.', goal: s => [Math.min(10, s.lvl), 10], xp: 600, gold: 250, gives: 'class' },
  { id: 'squad', name: 'Отряд', text: 'Одного меча мало. Соберите трёх теней.', goal: s => [Math.min(3, s.shadows.length), 3], xp: 900, gold: 300 },
  { id: 'thunder', name: 'Гром за стеной', text: 'Орки помнят имя того, кто носил Систему до вас. Закройте портал ранга C.', goal: s => [+(s.cleared[2] > 0), 1], xp: 2200, gold: 600 },
  { id: 'ash', name: 'Пепел ордена', text: 'Рыцари присягнули Первому Охотнику и пали вместе с ним. Закройте портал ранга B.', goal: s => [+(s.cleared[3] > 0), 1], xp: 5000, gold: 1200 },
  { id: 'lord', name: 'Наследие теней', text: 'Пепел ордена узнал вас. Тени кланяются не герою, а тому, кто займёт пустой трон. Извлеките 12 теней.', goal: s => [Math.min(12, s.count.extract), 12], xp: 7000, gold: 1800, gives: 'lord' },
  { id: 'ancient', name: 'Память Древних', text: 'Древние видели, как он разорвал мир, чтобы спасти свою половину. Закройте портал ранга A.', goal: s => [+(s.cleared[4] > 0), 1], xp: 10000, gold: 2500 },
  { id: 'last', name: 'Последняя строка', text: 'Он ждёт на троне Стёртого мира. Закройте портал ранга S.', goal: s => [+(s.cleared[5] > 0), 1], xp: 20000, gold: 8000 },
];
export const TITLES = [
  { id: 'wake', name: 'Пробуждённый', how: 'Закрыть первый портал', test: s => s.count.clear >= 1, bonus: { vit: 3 } },
  { id: 'hunter', name: 'Истребитель', how: 'Победить 100 монстров', test: s => s.count.kill >= 100, bonus: { str: 5 } },
  { id: 'wind', name: 'Неуловимый', how: '25 точных уклонений', test: s => s.count.perfect >= 25, bonus: { agi: 6 } },
  { id: 'mirror', name: 'Зеркало', how: '30 парирований', test: s => s.count.parry >= 30, bonus: { str: 4, vit: 4 } },
  { id: 'seeker', name: 'Искатель тайн', how: 'Найти 3 секретные комнаты', test: s => s.count.secret >= 3, bonus: { per: 6 } },
  { id: 'pearl', name: 'Ныряльщик', how: 'Собрать 10 жемчужин на рифе', test: s => s.pearls.length >= 10, bonus: { int: 6 } },
  { id: 'shield', name: 'Щит двора', how: 'Отбить прорыв портала', test: s => s.count.broke >= 1, bonus: { vit: 8 } },
  { id: 'lord', name: 'Повелитель теней', how: 'Собрать 10 теней', test: s => s.shadows.length >= 10, bonus: { int: 10 } },
  { id: 'legion', name: 'Голос легиона', how: 'Возвысить тень до генерала', test: s => s.shadows.some(t => t.grade >= 3), bonus: { int: 12, per: 6 } },
  { id: 'red', name: 'Вышедший из красного', how: 'Закрыть красный портал', test: s => s.count.red >= 1, bonus: { str: 6, vit: 6 } },
  { id: 'pure', name: 'Безупречный', how: 'Получить оценку S', test: s => s.best.includes(5), bonus: { agi: 8, per: 4 } },
  { id: 'g_scouts', name: 'Проводник', how: 'Третий уровень у Следопытов', test: s => s.rep.scouts >= 500, bonus: { per: 5 } },
  { id: 'g_blades', name: 'Клинок Рассвета', how: 'Третий уровень у Клинков Рассвета', test: s => s.rep.blades >= 500, bonus: { str: 5 } },
  { id: 'g_circle', name: 'Звёздный ученик', how: 'Третий уровень у Звёздного Круга', test: s => s.rep.circle >= 500, bonus: { int: 5 } },
  { id: 'g_hunt', name: 'Гроза стражей', how: 'Третий уровень у Охоты на стражей', test: s => s.rep.hunt >= 500, bonus: { agi: 5 } },
  { id: 'g_coin', name: 'Партнёр Дома', how: 'Третий уровень у Торгового Дома', test: s => s.rep.coin >= 500, bonus: { vit: 5 } },
  { id: 'saga', name: 'Не тот человек', how: 'Пройти сюжетную кампанию', test: s => s.told.includes('truth'), bonus: { str: 10, agi: 10, vit: 10, int: 10, per: 10 } },
  { id: 'helper', name: 'Свой среди своих', how: 'Выполнить 12 дополнительных заданий глав', test: s => s.told.filter(k => /^c\d+\./.test(k)).length >= 12, bonus: { vit: 8, int: 8 } },
  { id: 'beasts', name: 'Летописец', how: 'Победить каждого из двенадцати обычных врагов', test: s => ['slime', 'rat', 'goblin', 'wolf', 'bones', 'orc', 'shaman', 'demon', 'knight', 'stalker', 'golem', 'wraith'].every(k => s.book[k] > 0), bonus: { per: 8, int: 4 } },
  { id: 'thrones', name: 'Гроза тронов', how: 'Победить всех стражей и хозяев', test: s => BOSSES.every((_, i) => s.book['boss' + i] > 0), bonus: { str: 12, vit: 12 } },
  { id: 'names', name: 'Помнящий имена', how: 'Победить всех особых противников глав', test: s => ['n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n8', 'n9'].every(k => s.book[k] > 0), bonus: { agi: 10, per: 6 } },
  { id: 'world', name: 'Рука мира', how: 'Завершить 15 мировых событий', test: s => s.count.event >= 15, bonus: { str: 8, vit: 8 } },
  { id: 'x_scratch', name: 'Без единой царапины', secret: true, how: 'Найти секрет', test: s => s.secrets.includes('scratch'), bonus: { agi: 8 } },
  { id: 'x_shades', name: 'Король теней', secret: true, how: 'Найти секрет', test: s => s.secrets.includes('shades'), bonus: { int: 8 } },
  { id: 'x_night', name: 'Полуночник', secret: true, how: 'Найти секрет', test: s => s.secrets.includes('night'), bonus: { per: 6 } },
  { id: 'end0', name: 'Хранитель имён', secret: true, how: 'Вернуть имена теням', test: s => s.flags.end === 0, bonus: { int: 12 } },
  { id: 'end1', name: 'Швец миров', secret: true, how: 'Сшить две половины', test: s => s.flags.end === 1, bonus: { vit: 12 } },
  { id: 'end2', name: 'Свободный охотник', secret: true, how: 'Сломать перо', test: s => s.flags.end === 2, bonus: { str: 12 } },
  { id: 'king', name: 'Владыка двух миров', how: 'Победить Первого Охотника', test: s => s.cleared[5] > 0, bonus: { str: 20, vit: 20 } },
];
