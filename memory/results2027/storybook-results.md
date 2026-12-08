# Результаты задач по Storybook

> Копилка задач по полугодовой цели «Возродить Storybook» (`focus.md`): процессы, правила, документация, публичный стенд.
> Сюда идут задачи, где менялась сама инфраструктура Storybook (версии, конфиг, сборка, публикация), писались или обновлялись истории,
> правила и документация по ним. Обычная задача, где story лишь добавлена к своему компоненту, — в копилку той задачи.
> Формат записи — два блока (правила в скилле `/task-result`, эталон — запись TM-8030 в `utk-results.md`: заголовки `####`, коротко):
> Блок 1 «Проблема / Что сделал / Результат» — для ревьюера: человеческим языком, без кода и путей к файлам,
> перечисления через `--`; Блок 2 «Дополнительно» — служебный: код, пути, коммиты, даты, файлы, хвосты.
> **Новые записи добавляй сверху.**

---

## [TM-8457](https://yt.skbkontur.ru/issue/TM-8457) Обновление Storybook до 11.0.2. Фронт

#### Проблема:
Storybook в проекте работал на версии 8.6.19, а в реестре уже была 11.0.2. Три мажорные версии между ними меняют состав пакетов и формат конфигурации, поэтому одним номером версии не обойтись.

#### Что сделал:
-- Обновил Storybook с 8.6.19 до 11.0.2 по ступеням: 9.1.21, 10.6.10, 11.0.2.
-- Перевёл конфигурацию и истории под новые версии: отдельные дополнения объединены в основной пакет, типы историй берутся из пакета для React с webpack.
-- Поднял сторонние дополнения (Chromatic, компилятор swc) до версий, которые работают с новым Storybook.
-- Исправил настройки сборки Storybook: в новой версии конфиг загружается как ES-модуль, и прежний способ получить путь к папке src перестал работать.
-- Добавил настройки Storybook в проверку типов и исправил ошибку типов, которую раньше никто не видел.

#### Результат:
-- Storybook собирается на 11.0.2, проверка типов и линтер без ошибок.
-- Настройки Storybook теперь проверяются командой проверки типов, раньше они выпадали из проекта.
-- Разобрался, что все пакеты Storybook должны стоять одной версии, и что делают автоматические правки команды обновления.

### Дополнительно
- **Путь по ступеням (2026-12-08).** Ветка `tm-8457-storybook-update`, семь коммитов: `b9421676d2` (9.1.21), `3d8785862e` (10.6.10), `662cd22d9a` (fix v10), `826ed3b3ed` (fix ts errors), `d8807b0bf4` (refactoring), `cdf5092e74` (11.0.2), `7af8717900` (refactoring). Версии в `ClientApp/package.json` записаны точно, без `^`, как и были: `storybook`, `@storybook/react-webpack5`, `@storybook/addon-docs`, `@storybook/addon-links` — 11.0.2; `eslint-plugin-storybook` 0.8.0 → 11.0.2; `@storybook/addon-webpack5-compiler-swc` 1.0.6 → 4.0.7; `@chromatic-com/storybook` ^1.9.0 → 5.6.1. Из списка ушли `@storybook/addon-essentials`, `addon-interactions`, `@storybook/react`, `@storybook/test`. Команда `npx storybook@<версия> upgrade` (флага `-D` нет, он у `npm install`); первое обновление дало 9.1.21, почему не сразу 11.0.2 — по изменениям в файлах не видно.
- **Автоматические правки команды обновления (на переходе 8 → 9).** `consolidated-imports` (`@storybook/test` и другие встроены в основной пакет), `remove-addon-interactions`, `renderer-to-framework` (`Meta`, `StoryObj`, `Preview` импортируются из `@storybook/react-webpack5`, а не из `@storybook/react`; заменено в 17 файлах историй и в `.storybook/preview.ts`; `react-webpack5` реэкспортирует `@storybook/react`, типы те же), `remove-essential-addons` (в `main.ts` добавлен `@storybook/addon-docs`), `remove-docs-autodocs` (в типах Storybook 11 у `docs` остались `defaultName` и `docsMode`; страницы документации и раньше строились только у историй с тегом `autodocs`, их 7 из 17). Побочные эффекты команды: переформатировала `package.json` и `package-lock.json` с отступом 4 пробела на 2 (вернул, diff `package.json` с 259 до 13 строк) и поправила пустые строки и запятые в `main.ts`; тронула корневой `package.json` (убрала `"dependencies": {}`, вернул как в master); при переходе на 11 создала `AGENTS.md`, `skills-lock.json`, `.agents/` и `.claude/` с инструкциями для ИИ-помощников из `storybookjs/skills` — в коммит не попали, в проекте не нужны.
- **Ошибки сборки на пути (2026-12-08).** (1) `@chromatic-com/storybook` 1.9.0 — дополнение для Storybook 8, на 10 сборка падала: `Could not resolve "@storybook/manager-api"` (и `theming`, `types`, `components`) в `dist/manager.mjs`; команда `upgrade` сторонние дополнения не трогает; помогла 5.6.1 (в её `peerDependencies` Storybook ^10.6 и ^11.0), записана точной версией. (2) `ReferenceError: __dirname is not defined` в `.storybook/webpackFinal.ts`: Storybook 10 грузит конфиг как ES-модуль; заменил на `path.dirname(fileURLToPath(import.meta.url))` (константа `storybookDir`). (3) `TS7053` на `config.resolve.alias["@"]` — в типах webpack `alias` бывает и объектом, и списком; ошибка была и в master (строка 40), просто папка `.storybook` не входила ни в один `tsconfig`. Лечение: `".storybook/**/*"` в `include` в `ClientApp/tsconfig.json` и перепись блока: `config.resolve = { ...config.resolve, alias: { ...config.resolve?.alias, "@": srcDir } }` (так же дописывает `alias` сам Storybook в `@storybook/react-webpack5/dist/preset.js`; если `alias` придёт списком, он развернётся в объект с ключами `"0"`, `"1"` — сейчас список никто не передаёт). (4) Путь к `src` в трёх правилах webpack заменён на общую константу `srcDir`.
- **Проверки (2026-12-08).** `npm run check-ts` — 0 ошибок (теперь с `.storybook`); `npm run lint` — 0 ошибок, 1548 предупреждений (на master не сравнивал), в историях правила Storybook молчат; prettier по изменённым файлам — без замечаний; `npx storybook build` в 11.0.2 — успешно (24 МБ), предупреждения: импорт `./webpackFinal` без расширения (рекомендуют `.ts`; пробовал, в коммит не вошло), шаблон `*.mdx` не находит файлов (их в проекте нет), два о большом размере файлов сборки. `package-lock.json` совпадает с `package.json`, старых пакетов 8-й версии в lock нет.
- **Даты и файлы:** 2026-12-08, ветка `tm-8457-storybook-update`; `ClientApp/package.json`, `package-lock.json`, `tsconfig.json`, `.storybook/main.ts`, `preview.ts`, `webpackFinal.ts`, 17 файлов `*.stories.tsx` в `src/Commons/Storybook/` (замена одной строки импорта: в 15 файлах `import type`, в 2 обычный `import`).
- **Открытый хвост.** (1) Запуск `npm run storybook` в браузере и просмотр историй на 11.0.2 не проверялись: проверена только сборка `storybook build`. (2) Папка `ClientApp/storybook-static` (результат `build-storybook` по умолчанию) в `.gitignore` не добавлена: пока в ней пустые папки, после удачной сборки появятся десятки мегабайт. (3) Название задачи в заголовке записано по смыслу, точное название в YouTrack не сверял.
