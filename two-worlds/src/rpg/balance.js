// Все числа прогрессии в одном месте: опыт, производные показатели, ранги, вещи, сила врагов.
export const XP = { base: 70, line: 85, square: 3.4 };          // опыт до следующего уровня: base + line·ур + square·ур²
export const LEVEL_UP = { pts: 5, sp: 1 };
export const HERO = {
  atk: 6, mag: 8, magPerInt: 1.5, def: 2, defPerVit: 0.4, hp: 40, hpPerVit: 6, hpPerLvl: 6, hpPerArmor: 3, mp: 20, mpPerInt: 3, mpPerLvl: 2, mpRegen: 0.028,
  crit: 0.03, critPerPer: 0.004, critPerAgi: 0.002, critMax: 0.75, critMul: 1.6, speed: 3.5, speedPerAgi: 0.005, speedMax: 1.45, ratePerAgi: 0.004, rateMax: 1.4, squad: 2, squadMax: 8,
};
export const CAPS = { vamp: 0.12, vampHit: 0.04, cdr: 0.4, save: 0.4, dodge: 0.45, ward: 0.4, thorn: 0.5, bleed: 0.5, extract: 0.35, luck: 0.4, itemLuck: 0.12 };
export const LUCK = { perPer: 0.0015, item: 0.0004, rarity: 6 }; // rarity: во сколько раз удача 1.0 поднимает шанс редкой вещи

// Испытание ранга открывается, когда хватает уровня и закрытых порталов своего ранга
export const RANK_UP = [{ lvl: 6, clears: 1 }, { lvl: 14, clears: 2 }, { lvl: 24, clears: 2 }, { lvl: 36, clears: 3 }, { lvl: 48, clears: 3 }];
export const TRIAL_TIME = 150;

// Враги: множители к общей формуле уровня для каждого ранга портала
// (подобрано автоигроком: заход стоит 1,2–2 полоски здоровья на любом ранге, страж держится 45–50 секунд)
export const FOE_HP = [0.95, 1.1, 1.3, 1.6, 1.75, 2], FOE_ATK = [0.8, 1.15, 1.35, 1.8, 1.95, 2.3], BOSS_HP = [0.85, 1.1, 1.45, 1.9, 2.1, 2.5];

// Бой: выносливость, парирование, серии. Время в секундах
export const FIGHT = {
  st: 100, stPerVit: 0.3, stMax: 180, stRegen: 34, wait: 0.55, dodgeCost: 26, parryCost: 14, parryBack: 24, perfectBack: 20,
  stance: 0.42, window: 0.24, parryCd: 0.25, block: 0.55, counter: 1.6, stun: 1.6, bossStun: 1.1, bossOpen: 2.4,
  heavy: 2.1, third: 1.5, finish: 1.3, rush: 1.45, exact: 1.15, answer: 1.6, rushTime: 0.4, beat: [0.6, 0.92], chainStep: 0.01, chainMax: 20, chainTime: 2.2,
};
// Опасные зоны: lock — за сколько до удара метка перестаёт двигаться
export const ZONE = { still: 0.6, lock: 0.45, burn: 0.3, burnEvery: 0.6 };
// Боссы: смена фазы, печати, барабан, щит. Время в секундах, доли — от полного здоровья или урона
export const BOSS = { turn: 1.1, minWind: 0.42, adds: 4, burn: 6, blinkWind: 0.5, huntWind: 0.42, dive: 1.5, diveWarn: 0.75, sealStun: 2, sealOpen: 4.5, drumHeal: 0.006, drumSpeed: 1.2, wall: 0.4, wallBack: 8, wallOpen: 2.2 };
// Подземелья: шансы событий и ловушки. spikes: щелчок, шипы, взвод; flame: тихо, искрит, горит
export const DUNGEON = { time: 330, timeRank: 45, omen: 0.45, mimic: 0.3, rare: 0.12, boom: 0.3, boomDmg: 3, urnPotion: 0.08, traps: 2.2, trapsRank: 0.35, trap: 0.7, trapFoe: 1.2, spikes: [0.5, 0.35, 1.6], flame: [2.2, 0.7, 1], dart: 2.6, trialTime: 60 };
// Красный портал: появляется после каждых every закрытых порталов
export const RED = { every: 4, lvl: 2, time: 90, hard: { hp: 1.2, atk: 1.15 }, loss: 0.5, xp: 1.5, luck: 0.35, loot: 3, ore: 3 };
// Оценка: очки за время, целость и зачистку; gold — прибавка к золоту захода
export const GRADE = { time: 30, pace: 1.7, hurt: 40, bars: 3, kill: 30, marks: [['S', 90], ['A', 78], ['B', 62], ['C', 44], ['D', 0]], gold: { S: 0.5, A: 0.3, B: 0.15, C: 0.05, D: 0 } };
export const AI = { flee: 0.3, fury: 0.35, sidestep: 0.45, calls: 2, shield: 0.25, broken: 1.1, wardEvery: 8, wardTime: 2, mend: 0.03, mendWait: 2.5, stone: 0.62, haste: 1.3, blastR: 2.2, blast: 1.3, burstR: 2.1, hideFrom: 3.4, runner: 25 };

// Тени. Массивы — по ступеням: солдат, воин, командир, генерал, легенда
export const SHADOW = {
  common: 0.55, elite: 0.4, perSkill: 0.05, perRank: 0.02, perLvl: 0.015, min: 0.08, max: 0.95, rarUp: [0.3, 0.18, 0.1, 0.05], // извлечение и редкость
  hp: [1, 1.8, 3, 3.8, 4.7], atk: [1, 1.5, 2.3, 2.7, 3.2], def: [0, 0.05, 0.1, 0.16, 0.22], defMax: 0.4, speed: 0.04, scale: [1, 1.12, 1.2, 1.3, 1.4], rar: 0.06, rank: 0.03,
  lvl: [0, 12, 26, 42, 56], ess: [0, 15, 40, 110, 260], core: [0, 0, 2, 5, 10], kills: [0, 0, 15, 60, 150], wins: [0, 0, 0, 3, 8], // условия эволюции
  train: 3, ahead: 5, store: 24, failEss: 1, eliteEss: 2, bossEss: 6, bossEssRank: 3, bossCore: 1, redCore: 3,
  chief: [0, 0, 0.08, 0.12, 0.16], skill: [0.7, 1, 1.3, 1.6, 2], skillCd: [1, 1, 0.85, 0.75, 0.65], back: [12, 12, 10, 8, 6], // командир, сила навыка, его перезарядка, возвращение после гибели
  heal: 0.04, healHero: 0.035, healSquad: 0.12, rally: 5, rallyUp: 0.25, lazy: 6, lazyHit: 0.2, // lazy: герой не бьёт столько секунд — урон теней по стражу падает
};

// Город. Цены растут с рангом; скидку даёт Торговый дом
export const TOWN = {
  gear: 6, potion: 25, potionRank: 30, herb: 15, herbRank: 12, ore: 18, oreRank: 12, orePack: 5,
  craft: { rare: { rar: 2, gold: 160, ore: 8, oreRank: 5, cores: 0 }, epic: { rar: 3, gold: 450, ore: 20, oreRank: 10, cores: 2 } },
  brew: 8, brewRank: 8, brewHerb: 2, tonic: 40, tonicRank: 60, tonicHerb: 3, tonics: 2, tonicRuns: 2, strong: 1.6, ess: 5, essHerb: 2, essOre: 4, chestHerb: 1,
};
// Гильдии: steps — репутация для уровней 0–5, gifts — подарки за уровень, perk — во сколько раз действует бонус гильдии на уровне
export const GUILD = {
  active: 4, gold: 70, goldRank: 110, xp: 60, xpLvl: 22, rep: 50, big: 4, bigRep: 3, discount: 0.03, steps: [0, 100, 250, 500, 900, 1500], week: { kill: 60, clear: 5, contract: 3 },
  gifts: [null, { gold: 150, herb: 3 }, { ore: 15, herb: 3 }, { cores: 2 }, { ore: 30, ess: 30 }, { cores: 5, gold: 2000 }],
};

// Сюжет: награда за дополнительные задания главы; zero — сколько секретов открывают нулевую главу. bosses — сила сюжетных боссов
export const TALE = { side: 120, sideCh: 160, zero: 5, foeHp: 1.5, throne: { hp: 1.35, atk: 1.35 }, truth: { hp: 1.7, atk: 2 }, silent: 30, mirrors: 7, shades: 20 };
// Мировые события: новое каждые hours часов, quiet — доля тихих часов в процентах, from — с какой главы
export const EVENT = {
  hours: 3, quiet: 20, from: 3, waves: 3, wave: 4, gold: 220, goldRank: 260, ore: 5, oreRank: 4, xp: 0.3, luck: 0.12, beastHp: 1.9,
  barriers: [[-8.6, 6.4], [-1, 6.8], [7.6, 5.6]], barrierHp: 2.6, barrierHit: 0.4, barrier: { name: 'Барьер', model: 'totem', still: true, noShadow: true, hp: 1, atk: 0, speed: 0, range: 0, scale: 1.15, col: [0.4, 0.75, 1] },
  beasts: [['wolf', 'Луногрыз'], ['orc', 'Старый Тар'], ['stalker', 'Немая Королева'], ['golem', 'Шагающий Холм'], ['demon', 'Уголёк']],
  run: { cursed: { hard: { hp: 1.15, atk: 1.35 }, mod: { gold: 1.6, xp: 1.4 } }, rift: { hard: { hp: 1.05, atk: 1.1 }, mod: { xp: 1.3 }, time: 0.75 }, world: { hard: { hp: 1.6, atk: 1.25 } } },
};

// Вещи
export const DROP = [null, [0.33, 0.35, 0.36, 0.36, 0.36, 0.36], [0.17, 0.19, 0.21, 0.22, 0.23, 0.24], [0.05, 0.065, 0.08, 0.095, 0.11, 0.125], [0.012, 0.018, 0.024, 0.03, 0.036, 0.042], [0, 0.002, 0.005, 0.008, 0.012, 0.017], [0, 0, 0, 0.002, 0.004, 0.006]];
export const ITEM = { rarMul: 0.17, bonBase: 1.5, bonRank: 1.3, upStep: 0.1, awake: 0.15 };
export const FORGE = { gold: 40, goldRank: 70, goldRar: 0.4, pow: 1.4, safe: 10, max: 15, fail: 0.12, ore: 4 };
export const RAISE = { ore: 6, gold: 200 }, REROLL = { ore: 3, rar: 2 }, AWAKE = { ore: 20, gold: 2000 };

// --- Полировка (этап 8) ---
// Сложность: atk — урон героя, def — полученный урон, gold и xp — награды. Самый первый портал мягче, пока не пройден ни один.
export const DIFF = [
  { name: 'Спокойная', text: 'Враги бьют на 35% слабее, награды прежние.', mod: { atk: 1.1, def: 0.65, gold: 1, xp: 1 } },
  { name: 'Обычная', text: 'Как задумано.', mod: { atk: 1, def: 1, gold: 1, xp: 1 } },
  { name: 'Суровая', text: 'Враги бьют на 35% сильнее, а живут на четверть дольше, опыт и золото +20%.', mod: { atk: 0.8, def: 1.35, gold: 1.2, xp: 1.2 } },
];
export const FIRST = { atk: 1.25, def: 0.45 };
