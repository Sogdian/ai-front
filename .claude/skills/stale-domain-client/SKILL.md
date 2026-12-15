---
name: stale-domain-client
description: |
  Ошибки `npm run check-ts` в Taxmon.Front сразу после смены ветки или подливки master, похожие на дефект
  ветки: сгенерированный клиент `ClientApp/src/Domain/**` остался от другой ветки — сначала перегенерировать.
  Триггеры: «Property 'getXxx' does not exist on type 'ITaxmonClient'», «Cannot find module
  '@/Domain/Models/...'», ошибки в нетронутых файлах.
---

# Ошибки типов после смены ветки: сначала перегенерировать клиент

## Проблема

`ClientApp/src/Domain/**` — не рукописный код, а сгенерированный клиент к бэкенду:
`ITaxmonClient.ts`, `TaxmonClient.ts` и все модели.

Эта папка **исключена из гита** (`.gitignore:401` — `Taxmon.Front/ClientApp/src/Domain/**`).
Значит при `git checkout` она не меняется: на диске остаётся то, что сгенерировали в прошлый раз.

Отсюда обманчивая картина. Переключился на ветку, где коллега добавил метод контроллера, —
`tsc` говорит, что метода нет. Вернулся на master — ошибки «починились». Выглядит как сломанная
ветка, а на самом деле у тебя просто старый клиент.

## Условия / триггеры

Проверять это **до** любых выводов о ветке, если `check-ts` ругается сразу после
`git checkout`, слияния master или `git pull`, и хотя бы одно из:

- `Property 'getSomething' does not exist on type 'ITaxmonClient'`
- `Cannot find module '@/Domain/Models/...'` или `has no exported member`
- ошибки в файлах, которые ты не менял;
- набор ошибок меняется от переключения веток;
- у коллеги эта же ветка собирается.

## Решение

Из корня репозитория (`E:\Work\NM\taxmon`):

```bash
dotnet build Taxmon.Front.TypeScriptClientGenerator/ -c Release
```

Сборка проекта-генератора и есть генерация: `Reinforced.Typings.settings.xml` задаёт
`RtTargetDirectory` = `..\Taxmon.Front\ClientApp\src\Domain`, файлы кладутся туда.

Ровно это делает CI перед проверкой типов (`.gitlab-ci.yml`, шаблон `.ts_check_template`):
сначала `dotnet build $GENERATOR_FOLDER -c $CONFIGURATION`, потом `npm ci` и `npm run check-ts`.

## Проверка

```bash
npm run check-ts
```

Из `Taxmon.Front/ClientApp`. Если ошибок про `ITaxmonClient` и `@/Domain/...` не осталось —
причина была в устаревшем клиенте. Если остались — вот теперь это дефект ветки, можно разбирать.

## Заметки

- `Domain/**` никогда не появится в `git status` — не искать его там и не пытаться закоммитить.
- Обратная сторона: свои правки в `Domain/**` бессмысленны, следующая генерация их сотрёт.
  Менять надо контроллер или модель на бэкенде.
- У Corpmon свой генератор — `Corpmon.Front.TypeScriptClientGenerator/`, его вывод игнорируется
  отдельной строкой (`.gitignore:406`).
- Прецедент: ошибки типов по ветке дважды выглядели как дефект ветки, а были
  артефактом старой генерации.
