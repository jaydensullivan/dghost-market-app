#!/usr/bin/env bash
# Сборка мини-аппа для Cloudflare Pages: в dist/ попадают только файлы,
# которые раздаются пользователям (белый список — всё из git, кроме
# служебного). GitHub Pages эту сборку не использует.
#
# Cloudflare Pages: Build command — bash tools/build-pages.sh
#                   Build output directory — dist
# Проверка локально: bash tools/build-pages.sh && npx wrangler pages dev dist
set -euo pipefail
cd "$(dirname "$0")/.."

rm -rf dist
mkdir dist

# Не публикуем: скрытые папки (.claude, .github, .impeccable), tools/,
# tests/, docs/, все *.md, настройки GitHub Pages (CNAME, _config.yml) и
# тестовую страницу viewer-test.html.
EXCLUDE='^(\.|tools/|tests/|docs/|dist/)|(^|/)[^/]*\.md$|^(_config\.yml|CNAME|viewer-test\.html)$'
git ls-files -z | grep -zvE "$EXCLUDE" | xargs -0 cp --parents -t dist/

cp tools/pages/_headers tools/pages/_redirects tools/pages/404.html dist/

# Самопроверка: служебное не попало, всё, что подключают страницы, на месте.
fail=0
leaked=$(cd dist && find . \( -path './.*' -o -path './tools*' -o -path './tests*' \
  -o -path './docs*' -o -name '*.md' -o -name CNAME -o -name _config.yml \) -print)
if [ -n "$leaked" ]; then
  echo "❌ В dist попали служебные файлы:"; echo "$leaked"; fail=1
fi
for page in index.html embed.html go.html 404.html _headers _redirects; do
  [ -f "dist/$page" ] || { echo "❌ Нет dist/$page"; fail=1; }
done
# Локальные src/href страниц (без http и //): app-*.js?v=…, app.css?v=…, картинки.
for page in index.html embed.html go.html; do
  for ref in $(grep -oE '(src|href)="/?[A-Za-z0-9_][A-Za-z0-9_./-]*(\?[^"]*)?"' "dist/$page" \
      | sed -E 's/^(src|href)="//; s/"$//; s/\?.*$//' | sort -u); do
    [ -f "dist/${ref#/}" ] || { echo "❌ $page ссылается на $ref — файла нет в dist"; fail=1; }
  done
done
# Лениво загружаемые модули (DG_3D_SRC, DG_ADMIN_SRC, DG_I18N_SRC …) указаны
# в HTML строками вида 'app-3d.js?v=NN', не атрибутом src.
for ref in $(grep -ohE "[A-Za-z0-9_-]+\.(js|css)\?v=[0-9]+" dist/index.html dist/embed.html \
    | sed -E 's/\?.*$//' | sort -u); do
  [ -f "dist/$ref" ] || { echo "❌ HTML подключает $ref — файла нет в dist"; fail=1; }
done
[ "$fail" = 0 ] || exit 1

echo "✅ dist: $(find dist -type f | wc -l) файлов, $(du -sh dist | cut -f1)"
