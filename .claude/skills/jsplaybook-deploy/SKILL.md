---
name: jsplaybook-deploy
description: |
  Выложить сайт jsPlaybook (visualJS/site) на GitHub Pages: https://sogdian.github.io/ai-front/.
  Триггеры: /jsplaybook-deploy, «задеплой», «опубликуй сайт», «выложи на pages», «обнови публичную
  ссылку», «почему на sogdian.github.io старая версия». Решает: сайт собирает и выкладывает GitHub
  сам после отправки ветки jsplaybook (или master), но только если менялся сайт; выкладка разрешена только
  из веток в списке среды github-pages; локально сборка для адреса /ai-front/
  ломается из-за Git Bash; всё отправленное в репозиторий видно всем.
---

# /jsplaybook-deploy — сайт jsPlaybook на GitHub Pages

Публичный адрес: **https://sogdian.github.io/ai-front/**. С 2026-12-14 каждый коммит AI OS сразу отправляется
в ту же ветку (правило в CLAUDE.md и `/commit`), поэтому правка сайта выкладывается сама. Работа над
проектом идёт в ветке `jsplaybook` (от master, со всей AI OS; `E:\Work\ai-front` переключён на неё, 2026-12-14).
Этот скилл — проверить, что выкладка прошла, или выложить заново, если она не запустилась.

## Как это устроено (настроено 2026-12-14)

- Репозиторий `Sogdian/ai-front` **публичный**. Удалённый репозиторий в git называется `ai-front`
  (не `origin`): `git push ai-front HEAD`.
- Сборку и выкладку делает GitHub сам: `.github/workflows/jsplaybook-pages.yml` в корне AI OS.
  Срабатывает при отправке веток `jsplaybook` и `master`, **только если менялись файлы `visualJS/site/**` или сам этот файл**.
  Шаги: `npm ci` в `visualJS/site` (Node 24) → `npm run build -- --base=/<имя репозитория>/` → выкладка.
- В Settings → Pages источник — «GitHub Actions» (уже выставлен, трогать не надо).
- Settings → Environments → `github-pages` → Deployment branches: разрешены `master` и `jsplaybook`.
  Ветку не из этого списка GitHub выкладывать не даст: сборка пройдёт, выкладка упадёт.
- Папка сборки `visualJS/site/dist/` в `.gitignore` — в репозиторий не кладётся.

## Процедура

1. **Проверить, что уходит.** `git -C E:\Work\ai-front status --short` — всё нужное закоммичено.
   `git -C E:\Work\ai-front log --oneline @{u}..HEAD` — список коммитов, которые станут
   публичными. Вместе с сайтом уходят и правки памяти (`memory/`, `CLAUDE.md`) — назвать оператору,
   что именно отправляется, если там есть что-то кроме сайта.
2. **Типы:** `npm run check` в `visualJS/site`.
3. **Отправить:** `git -C E:\Work\ai-front push ai-front HEAD`.
4. **Дождаться сборки** — в фоне (`run_in_background`), по открытому API GitHub (без входа, репозиторий публичный):
   ```bash
   for i in $(seq 1 40); do r=$(curl -s "https://api.github.com/repos/Sogdian/ai-front/actions/runs?per_page=1")
     st=$(echo "$r" | grep -m1 '"status"' | sed 's/.*: "\(.*\)".*/\1/')
     co=$(echo "$r" | grep -m1 '"conclusion"' | sed 's/.*: \(.*\),/\1/')
     sha=$(echo "$r" | grep -m1 '"head_sha"' | sed 's/.*: "\(.......\).*/\1/')
     echo "$(date +%T) sha=$sha status=$st conclusion=$co"
     [ "$sha" = "<короткий хеш отправленного коммита>" ] && [ "$st" = "completed" ] && break; sleep 15; done
   ```
   Сборка с выкладкой идёт около минуты. `conclusion="success"` — готово.
5. **Проверить адрес:** `curl -s -o /dev/null -w "%{http_code}" https://sogdian.github.io/ai-front/` → 200,
   в `index.html` пути вида `/ai-front/assets/...`. Затем открыть адрес **в Chrome оператора**
   (Claude in Chrome, не встроенный браузер) и посмотреть снимок экрана. Сразу после выкладки GitHub
   может ещё несколько минут отдавать старую версию из кеша — обновить страницу.

## Ловушки

- **Сборка прошла, выкладка упала с «not allowed to deploy to github-pages».** Ветки нет в списке
  Deployment branches среды `github-pages` — добавить в Chrome оператора (с его согласия: это настройка репозитория).

- **Отправил, а сайт не обновился.** Сборка не запустилась: в отправленных коммитах не было изменений
  в `visualJS/site/**`. Перезапуск без изменений — кнопка «Run workflow» у сборки «jsPlaybook на
  GitHub Pages» на странице Actions репозитория (в Chrome оператора, там он вошёл в GitHub).
- **Локальная сборка с `--base=/ai-front/`** в Git Bash даёт пути `/Program Files/Git/ai-front/...`:
  оболочка переделывает аргумент, похожий на путь. Локально собирать так:
  `MSYS_NO_PATHCONV=1 npm run build -- --base=/ai-front/`. На GitHub (Linux) этой проблемы нет.
- **Не запускать `npx prettier --write`** по файлам сайта: в `visualJS/site` нет настроек Prettier,
  он перепишет весь код на двойные кавычки и короткие строки (так было 2026-12-14, пришлось откатывать).
- **`npm ci` на GitHub** берёт пакеты по `package-lock.json`. Там должны быть адреса
  `registry.npmjs.org` (у сайта свой `.npmrc` на публичный реестр). Если в замке окажется корпоративное
  зеркало `nexus.kontur.host`, сборка на GitHub упадёт — зеркало оттуда недоступно.
- **Журнал кликов** (`kit/log.ts`) на опубликованном сайте не пишется в файлы: отправка идёт только при
  `npm run dev`. Разбирать случаи оператора — по локальному запуску.
- **Страница настроек GitHub во встроенном браузере** отдаёт 404: там оператор не вошёл в GitHub.
  Только Chrome оператора.
