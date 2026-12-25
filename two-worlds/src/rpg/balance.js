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
export const AI = { flee: 0.3, fury: 0.35, sidestep: 0.45, calls: 2, shield: 0.25, broken: 1.1, wardEvery: 8, wardTime: 2, mend: 0.03, mendWait: 2.5, stone: 0.62, haste: 1.3, blastR: 2.2, blast: 1.3, burstR: 2.1, hideFrom: 3.4 };

// Вещи
export const DROP = [null, [0.33, 0.35, 0.36, 0.36, 0.36, 0.36], [0.17, 0.19, 0.21, 0.22, 0.23, 0.24], [0.05, 0.065, 0.08, 0.095, 0.11, 0.125], [0.012, 0.018, 0.024, 0.03, 0.036, 0.042], [0, 0.002, 0.005, 0.008, 0.012, 0.017], [0, 0, 0, 0.002, 0.004, 0.006]];
export const ITEM = { rarMul: 0.17, bonBase: 1.5, bonRank: 1.3, upStep: 0.1, awake: 0.15 };
export const FORGE = { gold: 40, goldRank: 70, goldRar: 0.4, pow: 1.4, safe: 10, max: 15, fail: 0.12, ore: 4 };
export const RAISE = { ore: 6, gold: 200 }, REROLL = { ore: 3, rar: 2 }, AWAKE = { ore: 20, gold: 2000 };
