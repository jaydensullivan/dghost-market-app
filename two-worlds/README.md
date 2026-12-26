# «Два мира: Пробуждение»

RPG-мини-апп бота @dghostactivitybot (Shady): `/rpg` и кнопка в `/games`. Живёт на том же сайте, что и
маркет, — https://app.dghostmarket.uz/two-worlds/ — но с ним не связан: ни монет, ни денег, ни запросов к API.

- `src/rpg/balance.js` — числа прогрессии, `data.js` — тексты, враги, навыки, классы, вещи; `stats.js` — все производные показатели;
  `items.js` — вещи и кузница; `classes.js` — умения классов.
- `src/rpg/combat.js` — блок, парирование, выносливость, серия; `ai.js` — поведение врагов и особенности элиты.
- `src/rpg/bosses.js` — фазы и приёмы боссов; `zones.js` — опасные места на полу; `rooms.js` — содержимое подземелий, красный портал, оценка.
- `src/rpg/shadows.js` — извлечение, показатели и эволюция теней; `army.js` — тени в бою, приказы, навыки.
- `src/city.js` — город: вид, стены, жители; `src/rpg/town.js` — лавки; `guilds.js` — контракты и репутация; `townui.js` — их экраны.
- `src/rpg/story.js` — все тексты сюжета; `tale.js` — главы, разговоры, секреты; `events.js` — мировые события; `taleui.js` — их экраны.
- `src/cloud.js` — сохранение в Telegram CloudStorage (у каждого аккаунта своё); без Telegram — в браузере.
- `src/music.js` и `src/sound.js` — музыка и звуки; `src/quality.js` и `src/cull.js` — скорость; `src/rpg/options.js` и `src/rpg/menuui.js` — настройки и заглавный экран.
- `src/rpg/save.js` — проверка сохранений; тесты — `tests/two-worlds*.test.js`; ТЗ и отчёты по этапам — `docs/two-worlds/`.
- Нужен WebGL2. Сохранение хранится у игрока и его можно подделать, поэтому награды чата за игру не выдаём.
