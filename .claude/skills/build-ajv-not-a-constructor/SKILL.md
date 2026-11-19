---
name: build-ajv-not-a-constructor
description: |
  Сборка webpack в Taxmon.Front падает с `TypeError: Ajv is not a constructor` в
  `schema-utils/dist/validate.js` (вызов из `terser-webpack-plugin`). Триггеры-симптомы:
  «сборка падает Ajv is not a constructor»; «у коллеги собирается, у меня нет»; «на агенте CI
  падает, локально идёт»; `npm ls` пишет `invalid` / `ELSPROBLEMS` вокруг `schema-utils` или `ajv`;
  сборка начала падать после смены версии Node или npm. Решает: причина не в кеше и не в старом
  `node_modules` — её создаёт слишком широкий `overrides` в `package.json`, а спусковой крючок
  даёт версия npm. Разобрано на TM-7654 (2026-07-29), пакеты пришли из TM-7386.
---

# `Ajv is not a constructor` при сборке

## Симптом

`npm run build` падает `TypeError: Ajv is not a constructor` в `schema-utils/dist/validate.js`,
вызов из `terser-webpack-plugin` → `new TerserPlugin`.

**Что это значит:** `schema-utils@4` делает `new Ajv()` в расчёте на `ajv 8`, а получает `ajv 6` —
у шестой версии другая форма экспорта, конструктор не находится.

## Настоящая причина

В `ClientApp/package.json` был `overrides` с `"@storybook/react-webpack5": { "ajv": "^6.12.4" }`
(и такой же для `fork-ts-checker`). Он **слишком широкий**: storybook тянет
`webpack-dev-middleware → schema-utils@4`, а этот `schema-utils@4` npm объединяет (`deduped`)
с тем, что у `webpack` и `terser`. В итоге override навязывает `ajv 6` на ОБЩИЙ `schema-utils@4`,
которому нужен `ajv 8`. На одном узле дерева оказываются два требования: `ajv ^8` и `ajv ^6`.

Кто победит — решает алгоритм npm, а он **разный у разных версий npm**:

| Среда | Что достаётся узлу | Итог |
|---|---|---|
| Node 20 → npm 10 | `ajv 8` | сборка идёт, но `npm ls` уже пишет `invalid` / `ELSPROBLEMS` — дерево сломано, просто повезло |
| Node 25/26 → npm 11 | `ajv 6` | падение |

Проверено вживую на портативном Node 25.9.0 / npm 11.12.1: с override падает, без override собирается.

Поэтому «старый `node_modules` на агенте» — лишь частный случай того же: другой npm пересчитывает
раскладку и получает битую. Чистка кеша сама по себе не лечит.

## Диагностика (в `ClientApp`)

```bash
npm ls schema-utils ajv
```

Если у `schema-utils@4` в подграфе `ajv@6` или узел помечен `invalid` — это оно.

```bash
node -v; npm -v
```

Разная версия npm в падающей и рабочей среде — и есть спусковой крючок.

## Лечение (сделано в TM-7654)

Удалить из `overrides` все `ajv`-подпункты: `eslint`, `@eslint/eslintrc`,
`fork-ts-checker-webpack-plugin`, `@storybook/react-webpack5`, `ajv-formats`. Они лишние:
eslint сам тянет `ajv 6`, `schema-utils@4` сам тянет `ajv 8`.

Дифф — только `package.json` (−16 строк), лок не менялся (npm сказал «up to date»).
После этого дерево валидно и собирается и на npm 10, и на npm 11.

## Что к этому отношения не имеет

- `legacy-peer-deps=true` в `ClientApp/.npmrc` (из TM-7386, из-за `certificates-list`) — даёт npm
  больше свободы в раскладке, оставили, к `ajv` не относится.
- Совет для CI: ставить через `npm ci` (строго по лок-файлу), а не `npm install` (пересчёт дерева).

## Смежное

Падения самой установки (`npm ci` / `npm install`) из-за корпоративного зеркала и рабочего VPN —
отдельный скилл `/npm-corporate-mirror`.
