# «Два мира: Пробуждение»

RPG-мини-апп бота @dghostactivitybot (Shady): `/rpg` и кнопка в `/games`. Живёт на том же сайте, что и
маркет, — https://app.dghostmarket.uz/two-worlds/ — но с ним не связан: ни монет, ни денег, ни запросов к API.

- `src/rpg/balance.js` — числа прогрессии, `data.js` — тексты, враги, навыки, классы, вещи; `stats.js` — все производные показатели;
  `items.js` — вещи и кузница; `classes.js` — умения классов.
- `src/cloud.js` — сохранение в Telegram CloudStorage (у каждого аккаунта своё); без Telegram — в браузере.
- `src/rpg/save.js` — проверка сохранений; тесты — `tests/two-worlds*.test.js`; ТЗ и отчёты по этапам — `docs/two-worlds/`.
- Нужен WebGL2. Сохранение хранится у игрока и его можно подделать, поэтому награды чата за игру не выдаём.
