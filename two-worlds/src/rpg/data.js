// Все числа и тексты игры. Баланс настраивается здесь.
export const RANKS = ['E', 'D', 'C', 'B', 'A', 'S'];
export const RANK_LEVEL = [1, 8, 16, 26, 38, 50];
export const RANK_COLOR = ['#9fb0c4', '#7fd48a', '#6fb7ff', '#c58bff', '#ffb44d', '#ff5d5d'];
export const RANK_RGB = [[0.6, 0.72, 0.85], [0.45, 0.9, 0.5], [0.4, 0.7, 1], [0.8, 0.5, 1], [1, 0.7, 0.3], [1, 0.3, 0.3]];

export const STATS = {
  str: ['Сила', 'урон оружием'], agi: ['Ловкость', 'скорость и шанс крита'], vit: ['Выносливость', 'здоровье и защита'],
  int: ['Интеллект', 'мана и урон навыков'], per: ['Восприятие', 'криты, добыча, извлечение теней'],
};

// hp и atk — множители к общей формуле уровня; range — дальность удара; wind — замах в секундах
export const FOES = {
  slime: { name: 'Слизень', model: 'slime', hp: 0.8, atk: 0.8, speed: 1.5, range: 1.2, wind: 0.65, cd: 1.5, scale: 0.8, lunge: 4 },
  rat: { name: 'Падальщик', model: 'beast', hp: 0.6, atk: 0.75, speed: 2.9, range: 1.5, wind: 0.45, cd: 1.6, scale: 0.6, lunge: 6 },
  goblin: { name: 'Гоблин', model: 'goblin', hp: 0.85, atk: 0.9, speed: 2.6, range: 1.4, wind: 0.5, cd: 1.3, scale: 0.75 },
  wolf: { name: 'Волк', model: 'wolf', hp: 0.75, atk: 1, speed: 3.6, range: 1.9, wind: 0.42, cd: 1.7, scale: 0.9, lunge: 8 },
  orc: { name: 'Орк', model: 'orc', hp: 1.4, atk: 1.25, speed: 2.1, range: 1.8, wind: 0.7, cd: 1.6, scale: 1.12 },
  shaman: { name: 'Шаман', model: 'mage', hp: 0.7, atk: 0.9, speed: 1.9, range: 7, wind: 0.8, cd: 2.2, scale: 0.95, shot: [0.5, 1, 0.4] },
  demon: { name: 'Демон', model: 'demon', hp: 1.1, atk: 1.2, speed: 3.1, range: 1.8, wind: 0.5, cd: 1.3, scale: 1.05, lunge: 5 },
  knight: { name: 'Павший рыцарь', model: 'knight', hp: 1.5, atk: 1.15, speed: 2.1, range: 1.9, wind: 0.65, cd: 1.5, scale: 1.05 },
  golem: { name: 'Древний голем', model: 'golem', hp: 2.1, atk: 1.5, speed: 1.5, range: 2, wind: 0.9, cd: 1.9, scale: 1.35 },
  wraith: { name: 'Призрак', model: 'mage', hp: 0.8, atk: 1.05, speed: 2.3, range: 7.5, wind: 0.7, cd: 1.9, scale: 1.1, shot: [0.5, 0.8, 1] },
};
export const BOSSES = [
  { name: 'Костяной страж', model: 'skeleton', scale: 1.75, speed: 1.9, range: 2.6, moves: ['arc', 'slam', 'arc', 'charge'] },
  { name: 'Серый Клык', model: 'wolf', scale: 2.1, speed: 3.3, range: 2.7, moves: ['charge', 'arc', 'arc', 'summon'] },
  { name: 'Вождь Гром-Ург', model: 'orc', scale: 2, speed: 2.1, range: 3, moves: ['arc', 'slam', 'charge', 'rain'] },
  { name: 'Рыцарь Пепла', model: 'knight', scale: 1.9, speed: 2.5, range: 3, moves: ['arc', 'fan', 'charge', 'slam', 'arc'] },
  { name: 'Змей Бездны', model: 'serpent', scale: 1.5, speed: 2.9, range: 2.8, moves: ['fan', 'charge', 'rain', 'arc', 'charge'] },
  { name: 'Первый Охотник', model: 'lord', scale: 1.9, speed: 2.7, range: 3.2, moves: ['arc', 'charge', 'fan', 'rain', 'slam', 'summon'], noShadow: true },
].map((b, i) => ({ ...b, hp: 1, atk: 1, wind: 0.75 - i * 0.03, cd: 1.5 - i * 0.1, boss: true }));

export const DUNGEONS = [
  { name: 'Забытый склеп', foes: ['slime', 'rat'], rooms: 5, floor: [0.5, 0.54, 0.66], wall: [0.5, 0.52, 0.66], torch: [1, 0.6, 0.25] },
  { name: 'Логово стаи', foes: ['goblin', 'wolf'], rooms: 6, floor: [0.46, 0.6, 0.44], wall: [0.42, 0.52, 0.4], torch: [0.8, 0.9, 0.35] },
  { name: 'Крепость орков', foes: ['orc', 'goblin', 'shaman'], rooms: 6, floor: [0.66, 0.54, 0.42], wall: [0.6, 0.46, 0.36], torch: [1, 0.5, 0.18] },
  { name: 'Пепельный собор', foes: ['demon', 'knight'], rooms: 7, floor: [0.62, 0.42, 0.46], wall: [0.6, 0.34, 0.4], torch: [1, 0.3, 0.2] },
  { name: 'Город Древних', foes: ['golem', 'wraith', 'knight'], rooms: 7, floor: [0.4, 0.62, 0.64], wall: [0.36, 0.56, 0.6], torch: [0.3, 1, 0.85] },
  { name: 'Трон Стёртого мира', foes: ['demon', 'wraith', 'golem', 'knight'], rooms: 8, floor: [0.54, 0.44, 0.7], wall: [0.5, 0.4, 0.74], torch: [0.75, 0.4, 1] },
];

export const SKILLS = {
  wave: { name: 'Рассекающая волна', short: 'Волна', slot: 1, mp: 12, cd: 3, lvl: 1, text: 'Летящий разрез, пробивает всех на пути' },
  storm: { name: 'Кольцо бури', short: 'Буря', slot: 2, mp: 22, cd: 8, lvl: 4, text: 'Взрыв вокруг вас, отбрасывает и оглушает' },
  step: { name: 'Шаг сквозь тень', short: 'Шаг', slot: 3, mp: 16, cd: 7, lvl: 8, text: 'Мгновенно за спину врага, удар оглушает' },
  call: { name: 'Извлечение', short: 'Тени', slot: 4, mp: 15, cd: 5, lvl: 1, locked: true, text: 'Поднимает тени из павших рядом. Без павших лечит и усиливает отряд' },
  ult: { name: 'Конец ночи', short: 'Конец', slot: 5, mp: 50, cd: 40, lvl: 16, text: 'Время замирает, и на всех врагов рядом обрушиваются удары' },
};
export const PASSIVES = {
  bleed: { name: 'Рваная кромка', lvl: 3, text: '+6% шанс кровотечения за уровень' },
  iron: { name: 'Железное тело', lvl: 2, text: '+8% здоровья за уровень' },
  hunt: { name: 'Чутьё охотника', lvl: 5, text: '+15% урона критов за уровень' },
  reap: { name: 'Жатва', lvl: 10, text: '+1,5% здоровья за победу' },
  chief: { name: 'Полководец', lvl: 10, text: '+1 тень в отряде за два уровня, +6% урона теней' },
};
export const MAX_SKILL = 5;

export const RARITY = [['Обычный', '#a9b2c0'], ['Необычный', '#7fd48a'], ['Редкий', '#6fb7ff'], ['Эпический', '#c58bff'], ['Легендарный', '#ffb44d']];
export const WEAPONS = [{ name: 'Меч', atk: 1, rate: 1 }, { name: 'Кинжал', atk: 0.8, rate: 1.28 }, { name: 'Двуручник', atk: 1.32, rate: 0.8 }];
export const WEAPON_ATK = [6, 16, 32, 55, 85, 130], ARMOR_DEF = [4, 9, 16, 26, 38, 54];
export const EPITHETS = [['странника', 'стражи', 'сумерек'], ['волчьей тропы', 'мха', 'гоблинов'], ['грома', 'орды', 'железной горы'], ['пепла', 'павшего ордена', 'алой луны'], ['Древних', 'глубины', 'каменных снов'], ['Первого Охотника', 'стёртых имён', 'последней строки']];
export const GRADES = ['Солдат', 'Воин', 'Командир'];

export const STORY = [
  { name: 'Первый портал', text: 'Когда-то мир был одной книгой. Её разорвали, и из разрыва полезли те, кого вычеркнули. Закройте портал ранга E.', goal: s => [+(s.cleared[0] > 0), 1], xp: 150, gold: 80 },
  { name: 'Тот, кто поднимает', text: 'Система открыла вам то, чего нет ни у одного охотника. Извлеките свою первую тень.', goal: s => [Math.min(1, s.count.extract), 1], xp: 250, gold: 120 },
  { name: 'Логово', text: 'Охотники ранга D больше не возвращаются из логова. Закройте портал ранга D.', goal: s => [+(s.cleared[1] > 0), 1], xp: 700, gold: 250 },
  { name: 'Отряд', text: 'Одного меча мало. Соберите трёх теней.', goal: s => [Math.min(3, s.shadows.length), 3], xp: 900, gold: 300 },
  { name: 'Гром за стеной', text: 'Орки помнят имя того, кто носил Систему до вас. Закройте портал ранга C.', goal: s => [+(s.cleared[2] > 0), 1], xp: 2200, gold: 600 },
  { name: 'Пепел ордена', text: 'Рыцари присягнули Первому Охотнику и пали вместе с ним. Закройте портал ранга B.', goal: s => [+(s.cleared[3] > 0), 1], xp: 5000, gold: 1200 },
  { name: 'Память Древних', text: 'Древние видели, как он разорвал мир, чтобы спасти свою половину. Закройте портал ранга A.', goal: s => [+(s.cleared[4] > 0), 1], xp: 10000, gold: 2500 },
  { name: 'Последняя строка', text: 'Он ждёт на троне Стёртого мира. Закройте портал ранга S.', goal: s => [+(s.cleared[5] > 0), 1], xp: 20000, gold: 8000 },
];
export const TITLES = [
  { id: 'wake', name: 'Пробуждённый', how: 'Закрыть первый портал', test: s => s.count.clear >= 1, bonus: { vit: 3 } },
  { id: 'hunter', name: 'Истребитель', how: 'Победить 100 монстров', test: s => s.count.kill >= 100, bonus: { str: 5 } },
  { id: 'wind', name: 'Неуловимый', how: '25 точных уклонений', test: s => s.count.perfect >= 25, bonus: { agi: 6 } },
  { id: 'seeker', name: 'Искатель тайн', how: 'Найти 3 секретные комнаты', test: s => s.count.secret >= 3, bonus: { per: 6 } },
  { id: 'pearl', name: 'Ныряльщик', how: 'Собрать 10 жемчужин на рифе', test: s => s.pearls.length >= 10, bonus: { int: 6 } },
  { id: 'shield', name: 'Щит двора', how: 'Отбить прорыв портала', test: s => s.count.broke >= 1, bonus: { vit: 8 } },
  { id: 'lord', name: 'Повелитель теней', how: 'Собрать 10 теней', test: s => s.shadows.length >= 10, bonus: { int: 10 } },
  { id: 'king', name: 'Владыка двух миров', how: 'Победить Первого Охотника', test: s => s.cleared[5] > 0, bonus: { str: 20, vit: 20 } },
];
