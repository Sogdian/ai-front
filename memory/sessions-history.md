# Session History

Append-only журнал рабочих сессий, новые сверху.
Верхняя запись читается при `/start` как контекст «прошлой сессии».
Когда файл превысит ~200 КБ — выделить старый квартал в `sessions-history-YYYY-QN.md`.

---

## [2026-08-03] Taxmon.Front — TM-7569 dpi образа + перевод запросов на TanStack

**Сделано:**
- **Продолжил TM-7569 (ветка `tm-7569-dpi-validation`).** Warning по dpi для уже приложённого образа документа доведён и на `DocumentImageSidePage`, и на `CreateDocumentFormFields` (через `renderFile` + проп `warning` на `FileUploader`). Фичафлаг `ValidateManualDocumentImagesQuality` гасит валидацию на открытии.
- **Перевод запросов образа на TanStack — много итераций правок оператора.** Итог: на каждой странице ОДИН хук `useUploadDocumentImage`, внутри `useMutation` (uploadStorageFile) + `useQuery` (validateDocumentDpi), возврат объектом; компонент реагирует на `documentDpiValidation` эффектом. `createStorageFile`/`getPatchObjectParameters`/save/download — оставлены `client.` (на TanStack только upload + validate). Сделал такой же хук для `CreateDocumentPage`.
- **Инцидент:** по ошибке принял существующий `useDownloadFile.tsx` (скачивание бухдокумента для `CardRequisiteItem`) за отсутствующий и создал коллизию `useDownloadFile.ts` — откатил, download сайдпейджа вернул на `client.`.
- **Обновил все 3 вызова `uploadStorageFile`** под новую сигнатуру (3-й арг `validateDocumentDpi: boolean`): образ/создание `true`, `useExtraFilesUploader` `false`.
- **Память:** новые заметки [[styleguide-tanstack-hooks]] (один хук на страницу, возврат объектом, useQuery для validate, без useCallback, эталоны useOilGasFlow17Card/Form), [[styleguide-feature-flag-read]] (`!!featureFlags?.flags?.X`); правки [[feedback-short-code-comments]] (в queryKeys JSDoc допустим). Запись TM-7569 в `react-base-results.md`.
- **Ревью ветки (/review):** блокер — в `DocumentImageSidePage.tsx` `isDpiValidationEnabled = true` (хардкод в обход флага, `featureFlags` стал unused); минор — оба `validateDocumentDpi` query-ключа = `"document-image-validate-dpi"` (в CreateDocumentPage скопирован).

**Решения:**
- **Конвенция TanStack в проекте** (оператор правил ~5 раз): хук привязан к странице, ВСЕ запросы страницы — в одном хуке; возврат именованным объектом, НЕ `return useMutation(...)`; validate — `useQuery` (декларативный, входы аргументами хука), не мутация и не `fetchQuery`-функция; `useCallback` не добавляют.
- **Грабля:** `useMutation`/`useOilGasFlow17*` — `useMutation` возвращает новый объект каждый рендер (`return { ...result }`), весь объект мутации в депы `useEffect` не класть (зацикливание); в депы — только стабильный `mutateAsync`, а для validate-на-открытии правильнее `useQuery`.

**Следующие шаги:**
1. Убрать хардкод `isDpiValidationEnabled = true` в `DocumentImageSidePage.tsx` (вернуть чтение флага).
2. Решить судьбу общей строки query-ключа `validateDocumentDpi` (дать CreateDocumentPage свою).
3. Проверить в браузере оба сценария (warning на открытии + загрузка/сохранение образа, поведение при флаге off).
4. Отложено: сделать хук сайдпейджа самодостаточным (занести `getPatchObjectParameters` в хук как `useQuery`, чтобы validate не требовал `file` аргументом).

## [2026-07-31] Taxmon.Front — TM-7764 фикс токенов + TM-7734 dpi-валидация образа

**Сделано:**
- **TM-7764 (ветка `tm-7764-chips`) — баг снятия уникального токена после перезагрузки.** Причина: в хранилище сохранялась только склеенная строка `searchUniqueFilter`, а личные кусочки значений (`item.filter`) не сохранялись → при восстановлении `extractUniqueFilters` клал КАЖДОМУ значению всю строку → снятие одного не меняло запрос → таблица не перезапрашивалась. Фикс (вариант «сохранять кусочки», без сети): поле `IFilterColumn.uniqueFilterItems`, кладу его в `setFilter` из HOC и `removeUniqueFilterValue`, при восстановлении беру из него (старый формат — запасной путь). Тест `extractUniqueFilters` — 7 зелёных.
- **TM-7764 рефакторинг + вёрстка.** `removeUniqueFilterValue` переиспользует готовый `setCheckedUniqueFilterItems` вместо дубля перебора. Вернул СВОЮ вёрстку плашки (`<div>`+`<span>`+`<button>`) вместо react-ui `Button` — ушло перебивание `:global(.react-ui-button-text)` и тема; откат по духу коммита `ba6518e1c7`. Удалил мёртвый CSS в `TableHeaderFilterRow.module.less` (`.suggestions &__item` + импорт Spacing).
- **TM-7734 (ветка `tm-7569-dpi-validation`) — dpi-warning для уже приложённого файла.** `initialFiles` не проходят через `validateBeforeUpload`, а per-file warning наружу react-ui не отдаёт (HOC затеняет провайдер). Решение: на открытии зову `validateDocumentDpi`, а warning показываю через свой `renderFile` (подмена `file.status`/`validationResult`) + проп `warning={!!dpiWarning}` на самом `FileUploader` (без него нет жёлтой подсветки — статус в контексте остаётся `Attached`). Сделано в `DocumentImageSidePage.tsx` и `CreateDocumentFormFields.tsx` (открытие на редактирование). Скилл `react-ui-fileuploader` пополнен пунктом 8.
- **TM-7734 фичафлаг + TanStack.** Гашу вызов `validateDocumentDpi` при открытии фичафлагом `ValidateManualDocumentImagesQuality` (только открытие, путь загрузки не трогаю). Перевёл на TanStack ТОЛЬКО `uploadStorageFile` (мутация) и `validateDocumentDpi` (query) — по решению оператора; остальные запросы оставил вызовами `client.`. Хуки колокейшн в `Hooks/` каждого компонента.

**Решения:**
- **Фичафлаг читать `!!featureFlags?.flags?.X`**, не `=== true` (конвенция проекта) — память [[styleguide-feature-flag-read]].
- **Код пишу я, не оператор** (прежняя установка отменена) — память [[feedback-teach-dont-handcode]]. Комментарии короткие/общие; в файлах `queryKeys` JSDoc допустим — память [[feedback-short-code-comments]].
- Изначально перевёл на TanStack ВСЕ запросы + вынес в хуки (эталон `useOilGasFlow17Form`), но оператор сузил до двух методов — откатил остальное к закоммиченной версии.

**Следующие шаги:**
1. Проверить в браузере: TM-7764 (снятие токена после перезагрузки), TM-7734 (dpi-warning на открытии + загрузка/сохранение/скачивание образа, поведение при фичафлаге off).
2. Записать результат TM-7734 в копилку (`react-base-results.md`) — оператор ещё не подтвердил.

## [2026-07-30] Taxmon.Front — TM-7764 токены для всех типов фильтров + обрезка/Hint

**Сделано:**
- **Разбор кода TM-7764** (ветка `tm-7764-chips`) — по просьбе оператора пошагово объяснил `tokens`-мемо в `FilterTokens.tsx` (`Object.entries` → `flatMap` → `filter(selected)` → `map`), с промежуточными значениями. Разобрались, почему `flatMap`, а не `map` (каждая колонка → список выбранных, склеиваем в один плоский).
- **Расследование «Дата документа не даёт токен».** Гипотеза оператора верна: `FilterTokens` читал только `uniqueFiltersState`, а неуникальные фильтры (Дата/Сумма/текст/число/возможные значения) хранятся в `tableState.filter.columns[columnId]` (`IFilterColumn`: `search`/`searchNumber`/`searchFrom`/`searchTo`/`searchDateFrom`/`searchDateTo`/`searchPossibleFilter`), а не в `uniqueFiltersState`.
- **Расширил `FilterTokens` на ВСЕ типы фильтров.** Новый экшен стора `removeColumnFilter(columnId)` (чистит неуникальные поля колонки через `setFilter`, сортировку и `searchUniqueFilter` не трогает). Компонент собирает плашки из двух источников (`uniqueFiltersState` + `filter.columns`); в токене поле `kind` ("unique"|"column") разводит снятие. Значение по типу определяю по наличию полей (как `createFilterQuery`): диапазон дат «24.07.2026 — 30.07.2026», сумма «от 100 до 500» (хелперы `dateRangeText`/`amountRangeText`).
- **Текст плашки.** По решению оператора — «Название_колонки значение» (через пробел, без двоеточия), название из `keyToColumn[columnId].title`, для ВСЕХ плашек, включая уникальные.
- **Обрезка длинного текста + Hint.** Многоточие на внутреннем `<span class="react-ui-button-text">` через `:global(.react-ui-button-text)` (max-width 300px), а НЕ на весь токен — иначе режется крестик. `Hint` с полным текстом включается только при реальной обрезке (`offsetWidth < scrollWidth`, `manual={!isTruncated}`) — по образцу `EllipsisTextWithHint`. Обрезанный span достаю через `ref` на токене + `querySelector`. Одну плашку вынес в подкомпонент `FilterTokenItem` (хуки на плашку в `.map` нельзя). Значение привёл к `string` (нужно для `Hint text` и измерения).
- **`check-ts` чистый** после каждой правки. Обновлял запись TM-7764 в `react-base-results.md` по ходу (уникальные → все типы → обрезка/Hint).

**Решения:**
- **react-ui глобальные классы = `react-ui-<компонент>-<имя>`** — приставка из `prefix()` (`lib/theming/Emotion.js`, `REACT_UI_PREFIX='react-ui'`). Поэтому в DOM класс текста — `react-ui-button-text`, а не `text`; первый селектор `:global(.text)` не совпадал («не работало»). Это штатный «крючок» библиотеки для внешней стилизации внутренностей.
- **Тему react-ui нельзя использовать для произвольного CSS** — тема это фиксированный словарь переменных (цвета/радиусы/размеры), `text-overflow`/`overflow`/`max-width` туда не положить.
- **CSS-модуль (`.module.less`)**: свои классы (`.token`) хешируются (нужно для локальности), библиотечные (`.react-ui-button-text`) заворачиваются в `:global(...)`, чтобы компилятор их НЕ переименовывал и селектор совпал с реальным DOM.

**Следующие шаги:**
1. Проверить всё в браузере (обрезка + Hint, снятие неуникальных плашек, живой фильтр «возможные значения» — там `filterFormatter` применяю только если вернул строку, иначе сырое значение).
2. Кандидат в справку-заметку: механизм CSS-модулей + `:global` и глобальные классы react-ui (оператор спрашивал дважды).
3. Хвост из макета: плашка «Скрытых строк: N» — отдельная механика, в задачу токенов не входит.

## [2026-07-29] Taxmon.Front — TM-7764 токены выбранных фильтров в таблицах

**Сделано:**
- **TM-7764 (ветка `tm-7764-chips`)** — отображение выбранных значений уникальных фильтров в виде токенов-плашек в `UniversalTableWrapper`. Начали с колонки «Документ» в `/primary-registers`, но правки в общем компоненте → заденут все таблицы с уникальными фильтрами. В токенах показываем только значение (`value`), без названия колонки.
- **Источник данных токенов:** `uniqueFiltersState[columnId].items`, где `selected === true`. Это состояние переживает закрытие выпадашки: HOC `withUniqueFilterValues` при размонтировании вызывает `setFilteredUniqueFilterItemsBySelected` — оставляет только выбранные.
- **Новый экшен стора** `removeUniqueFilterValue(columnId, itemId)` (`createUniversalTableStore.ts`): снимает `selected` + пересобирает `searchUniqueFilter` из оставшихся выбранных + `setFilter` (перестройка `query`, сохранение) + сброс выделения строк. Нужен потому, что штатная пересборка запроса живёт в `useEffect` HOC, а он смонтирован только при ОТКРЫТОЙ выпадашке — токен же кликают при закрытой.
- **Новый компонент** `FilterTokens` (`UniversalTableData/Components/FilterTokens`) — читает `uniqueFiltersState`, строит плоский список выбранных (`Object.entries` → `flatMap` → `filter(selected)` → `map`), рисует плашки. Встроен в `TableHeaderFilterRow` рядом со «Сбросить фильтры» (строка рендерится при `query || order`).
- **Стилизация плашки:** прошли react-ui `Token` → кастомный `<div>`+`<button>` → финал: react-ui `Button use="fill"`, значение + `rightIcon` крестик `IconXLight16`.
- **Выравнивание левого края строки фильтров** по тексту строк тела: `margin-left: -8px` на `.suggestions` в `TableHeaderFilterRow.less`. У первой колонки тела класс `.rowCellContainer__isFirstElement { padding-left: 0 }` (текст прижат к краю), у плашки внутренний отступ 8px; -8px компенсирует. Тот же приём, что у ховера строки (`td:first-child::before { left: -8px }`).

**Решения:**
- **react-ui `Button`: скругление и цвет иконки задаются ТЕМОЙ, не CSS-классом** (emotion, высокая специфичность — класс снаружи не перебивает). Радиус — `btnBorderRadius{Small|Medium|Large}` ПО РАЗМЕРУ кнопки. Button по умолчанию `size="small"` (`defaultSizeValue='small'` в `lib/size/constants.js`) → нужен `btnBorderRadiusSmall`, не Medium (на этом потеряли шаг). Цвет иконки — `btnIconColor`, ховер — `btnIconHoverColor`; инлайновый `color` на иконке перекрывает ховер — убирать. Переопределять через `ThemeContext.Provider` + `ThemeFactory.create({...}, currentTheme)`, расширяя тему из `useContext(ThemeContext)` (не `LIGHT_THEME`, чтобы не сбросить остальное).
- При снятии последнего значения колонки `searchUniqueFilter` пустеет → `createFilterQuery` его пропускает (falsy) → фильтр колонки схлопывается, «висяка» нет.
- Работоспособность подтверждена скринами оператора (токены «Авизо»/«Аккредитив» со снятием, «Документ» = уникальный фильтр).

**Следующие шаги:**
1. Решить судьбу плашки «Скрытых строк: N» из макета — отдельная механика (счётчик скрытых фильтром строк), в текущую задачу токенов не входит.
2. Кандидат в скилл: гайд по стилизации react-ui `Button` через тему (радиус/иконка/ховер) — граблей уже несколько.

## [2026-07-29] Taxmon.Front — TM-7807 фикс сборки «Ajv is not a constructor»

**Сделано:**
- Разобрано падение сборки (TeamCity и локально) `TypeError: Ajv is not a constructor` в `schema-utils` (вызов из `terser-webpack-plugin`). Ветка `tm-7807-update-package` (ранее ловилось на `tm-7654`). Корень — НЕ кеш агента, а лишний блок `overrides` в `ClientApp/package.json`: правило `@storybook/react-webpack5: { ajv: ^6.12.4 }` через `builder-webpack5 → webpack-dev-middleware` протекало на ОБЩИЙ (deduped) `schema-utils@4`, которому нужен `ajv 8`. Узел один — на него два требования (`ajv 8` от webpack, `ajv 6` от override). Кто победит, решает версия npm: npm 10 (Node 20) → `ajv 8` (работало «через раз», хотя `npm ls` уже писал `invalid`/`ELSPROBLEMS`); npm 11 (Node 25/26) → `ajv 6` → падение.
- Диагностика: `npm ls schema-utils ajv` (invalid-ребро на общем узле), `npm explain ajv` (протечка через storybook-цепочку), `git log -S` (overrides добавлены в `d17c71e46e [TM-7386] fix eslint`).
- Фикс (коммит `87420cadcc [TM-7807] del ajv`): удалён весь `ajv`-блок `overrides` (eslint, @eslint/eslintrc, fork-ts-checker, @storybook/react-webpack5, ajv-formats). Пин `ajv ^8.12.0` в `devDependencies` ОСТАВЛЕН — это и есть необходимая часть (кладёт `ajv 8` в корень). Дифф — только `package.json` (−16 строк), `package-lock.json` не менялся, лок в синхроне.
- Проверено вживую: скачал портативный Node 25.9.0 (npm 11.12) в черновик (систему не трогал) — с overrides воспроизвёл `Ajv is not a constructor`, без них собирается. Подтвердил на трёх связках: Node 20/npm 10.8, Node 25/npm 11.12, и обновлённой у оператора Node 26.5.0/npm 11.17. После долития master фикс на месте, дерево валидно, сборка зелёная.
- Разобрана структура репо: `E:\Work\NM\taxmon` — один git-монорепо (.NET + фронт). Три независимые системы пакетов: NuGet (`Directory.Packages.props` — что видят бэкендеры в Rider), корневой `package.json` (yarn, husky/nano-staged — обвязка), `ClientApp/package.json` (npm — само приложение). Не связаны (нет `workspaces`).
- Уточнено про установку пакетов: обычный `npm i` — флаг `--legacy-peer-deps` уже лежит в `ClientApp/.npmrc` (из TM-7386, из-за `certificates-list@8.4` vs `react-ui 6`), дописывать руками не нужно.

**Решения:**
- Корень `Ajv is not a constructor` = широкий override на общий `schema-utils@4` + чувствительность раскладки npm к версии. «Старый кеш агента» из записи TM-7386 — ошибочный диагноз (падение видели ещё тогда, списали на среду).
- Необходимая часть фикса из TM-7386 — `ajv@8` в `devDependencies`; сами `overrides` были лишними (npm сам даёт старым тулзам nested `ajv 6`), а storybook-правило — вредным.
- Совет CI (девопсу): ставить через `npm ci` (строго по локу), а не `npm install` — тогда раскладка не зависит от версии npm агента.
- Память: обновил заметку `build-ajv-not-a-constructor-stale-cache.md` под настоящую причину; создал `feedback-problem-breakdown-format.md` (формат Проблема/Причина/Последствие/Решение/Результат); дописал пометку-исправление в запись TM-7386 в `react-base-results.md`.

**Следующие шаги:**
1. (девопсу) на CI перейти с `npm install` на `npm ci`.
2. При обновлении `@skbkontur/certificates-list` до 9.x — убрать `legacy-peer-deps=true` из `ClientApp/.npmrc` (там уже висит TODO).

## [2026-07-28] Taxmon.Front — TM-7569 скачивание файла по клику + боевой DPI

**Сделано:**
- **Скачивание образа по клику (`DocumentImageSidePage.tsx`).** Реализовано с нуля через несколько итераций. Итог: клик по области файла в `FileUploader` качает файл. Источник байтов: `fileContentPath` из `uploadStorageFile` — это **путь в хранилище, не URL**, напрямую не качается. Поэтому: свежезагруженный файл (fileId ещё нет) — из памяти `uploadedFileRef` (пишу в начале `validateBeforeUpload`, до валидации), сохранённый (есть `fileId`) — через `client.getStorageFileContent(orgId, fileId)`. Оба — `URL.createObjectURL` → `downloadExtraFile` (`@/Commons/ExtraFiles/Utils`).
- **Перехват клика — эволюция:** сначала обёртка в `renderFile` вокруг `FileUploaderFile` с проверкой `data-tid` имени; затем по просьбе — свой `data-tid="DocumentImageFileDownloadArea"` на обёртке всего `FileUploader`, `renderFile` убран. Клик по всей строке = скачивание (замена файла — только удалить+загрузить). `preventDefault`+`stopPropagation` в хендлере, иначе клик проваливается в `<label>` и открывает окно выбора.
- **Тултип-дубли пофикшены.** (1) Клик по портальному тултипу долетал в наш `onClick` (React всплывает по дереву компонентов, не по DOM) → фильтр `event.currentTarget.contains(event.target)`. (2) Фронт-ошибка валидации + собственный тултип `FileUploader` давали два одинаковых тултипа. Свёл к одному: родной гашу возвратом `{ message: "", status: Error }` (пустой текст → библиотека рисует `null`, но красный статус остаётся), свой `Tooltip` (ref, `show()` по «Сохранить») — единственный источник у файла.
- **«Сохранить» при невалидном файле:** `file` при фронт-ошибке остаётся `null`, поэтому раньше показывалось «нет файла». Теперь: если `uploadedFileRef` есть — открываю тултип ошибки у файла (`show()`); если файла нет вовсе — «Загрузите файл…» у карточки.
- **Боевой DPI (проверил через `/check`, staged).** Бэк добавил в контракт: `uploadStorageFile(orgId, type, validateDocumentDpi: boolean, file)` (новый 3-й параметр, оператор передаёт `true` в 2 местах, `false` в `useExtraFilesUploader`) и `response.documentValidationResult?: { isValid, errorMessage }`. Мок заменён на `isValid === false ? Warning(errorMessage ?? запасной) : null`. Второй участок — `CreateDocumentFormFields.tsx` — аналогично. `check-ts` чистый, все 3 вызова обновлены.
- **Дата+автор** («Загружен …, автор») оператор добавил сам из `file.updatedAt`/`updatedBy`.

**Решения:**
- **`FileUploader` НЕЛЬЗЯ размонтировать/переносить во время загрузки** — результат `validateBeforeUpload` (Warning/Error), приходящий после `await`, теряется на мёртвом экземпляре. Укусило **второй раз** (сначала ремаунт между DOM-слотами, теперь `isUploading ? <Spinner/> : <FileUploader/>`). Правильно — держать смонтированным, прятать через CSS `display:none` (`styles.hidden`), Spinner показывать отдельно.
- `fileContentPath` из `uploadStorageFile` — не ссылка, а путь в хранилище: скачивание только из памяти (свежий) или через `getStorageFileContent` по `fileId` (сохранённый).
- Кастомизация иконок `FileUploader`: иконка загрузки — проп `uploaderIcon`, иконка типа файла — `fileTypeIcon`; **крестик удаления — пропа НЕТ** (жёстко `DeleteIcon`), только свой ряд в `renderFile` или CSS-подмена.
- Клик по портальному контенту (тултип) отсекать через `contains(event.target)`, а не через library `data-tid`.

**Следующие шаги:**
1. Мелочь: в `render` тултипа сейчас возврат массива `[message, description]` (склеит без пробела + warning про key) — вернуть строкой (`.filter(Boolean).join(" ")`), если описание нужно.
2. Проверить в браузере: один тултип у файла (ховер и «Сохранить»), спиннер при загрузке, DPI-warning от боевого поля.

## [2026-07-27] Taxmon.Front — TM-7569 FileUploader: DPI-warning, валидация, тема

**Сделано:**
- **TM-7569 (ветка `tm-7569-dpi-validation`), `DocumentImageSidePage.tsx`** — реализован план из `tm-7569-fileuploader-migration.md`: самодельная связка `FileUploaderButton` + `FileInfo` (и промежуточный staged-эксперимент с `ValidationWrapper`+`checkFile`) заменена на единый `FileUploader` с `validateBeforeUpload`. Фронт-проверка (`validateFile`) на ошибке возвращает строку → статус Error (красный) + сообщение; на успехе — своя загрузка `uploadStorageFile` → возврат `{ message, status: FileUploaderFileStatus.Warning }` (DPI-мок, боевой вариант по `isValidImage`/`validationMessage` закомментирован — бэкенд-поля ещё не пришли).
- **Пойман и починен баг «warning не показывается»**: `DocumentImageCard` разводил `children` по слотам `.header`/`.content` в зависимости от пропа `file`; при `setFile` (null→объект) `FileUploader` переезжал между разными DOM-узлами → **ремаунт** во время `await`, и `setFileValidationResult(Warning)` попадал в мёртвый экземпляр. Подтверждено по исходнику (`FileUploader.js`: `setFiles` до `tryValidateAndUpload`). Прошли несколько итераций UI (кнопка вернуть/убрать, стабильный слот) под управлением оператора.
- **Тема через `ThemeContext`/`ThemeFactory`**: `fileUploaderBorderColor: "transparent"` (убрать бледную рамку пустой кнопки, сохранив красную/жёлтую — они на своих токенах `...ColorError/Warning`, жёстко `solid`); `fileUploaderIconColor: colors.textNeutralHeavy` (цвет иконки загрузки, дефолтная `UploadIcon` берёт цвет из этого токена).
- **Второй участок `CreateDocumentFormFields.tsx`** — перенёс только DPI-предупреждение: загрузка ушла из пропа `request` внутрь `validateBeforeUpload` (иначе warning из `request` не отдать), возврат Warning-мока.
- **«Сохранить» не блокировался при фронт-ошибке файла** — интегрировал ошибку образа в `ValidationContainer` через `validationInfo` строки `AttributeBlock` (`type: "submit"`): `validate()` теперь и блокирует сохранение, и открывает тултип по клику «Сохранить». Промежуточный вариант со стор-флагом `isDocumentImageValid` откатил как лишний.

**Решения:**
- Семантика возврата `validateBeforeUpload` у react-ui FileUploader: **строка → Error (красный)**, **объект `{message,status}` → этот статус (Warning=жёлтый)**, **`null` → файл валиден**. Фронт-ошибку нельзя гасить через `removeFile`+`return null` (это «валиден» + без сообщения) — так «валидация не работала» в промежуточной версии.
- Warning показывается только если файл прошёл через `validateBeforeUpload` (получил `validationResult.message`); файл из `initialFiles` — без сообщения, только проп `warning` даёт жёлтый без текста.
- `FileUploader` нельзя переносить между DOM-родителями при смене состояния — ремаунт теряет warning.
- Тултип у самого `FileUploader` — hover-only; чтобы открыть по «Сохранить», ошибка должна идти через `ValidationContainer` (`validationInfo`).
- Перенос строки `\n` в тексте тултипа не работает (HTML схлопывает пробелы); текст рисуется только в общем портированном `[data-tid="Tooltip__content"]` → правка была бы глобальной на все тултипы. Оставили одной строкой (вариант B).

**Следующие шаги:**
1. Перед ревью — переключить DPI-мок (`return {…Warning}` всегда) на боевой по `isValidImage` в обоих файлах, когда бэкенд добавит поля в `UploadStorageFileResponseModel`.
2. `CreateDocumentFormFields`: решить по дублированию тултипа (родной `withValidationTooltip` у `FileUploader` + `ValidationWrapper` формы) — оставить оба или один источник.
3. Закоммитить (ветка `tm-7569-dpi-validation`, всё не закоммичено).

## [2026-07-23] Taxmon.Front — TM-7569 тултип ошибки файла: разбор ref/forwardRef

**Сделано:**
- Хвосты прошлых сессий закрыты: TM-7423 и TM-7386 оператор дорешал сам, вопросы сняты.
- **TM-7569 (контроль разрешения файла образа документа), `DocumentImageSidePage.tsx`** — разобрана проблема «errorFileData выставлен, а тултип с ошибкой не показывается». Причина найдена по исходникам `@skbkontur/react-ui`: Tooltip вешает нативные слушатели (`mouseenter`/`focusin`) на DOM-узел потомка; узел добывается через ref (проверка `isRefableElement`: DOM-тег / классовый / forwardRef / memo), иначе запасной путь `getRootNode(RenderContainer)` возвращает ПОРТАЛЬНЫЙ контейнер (null до открытия), а не якорь. `DocumentImageCard` — функциональный компонент без forwardRef → слушатели не вешались вообще → тултип не открывался ни по фокусу, ни по наведению. Самодельный проп `cardRef` тултипу не виден — ему нужен настоящий ref.
- Фикс: `DocumentImageCard` обёрнут в `forwardRef` по командному образцу `KebabMenu` (функция `(props, ref)` + `export const X = forwardRef(XComponent)`), в `DocumentImageSidePage` проп `cardRef={cardRef}` заменён на `ref={cardRef}` (Popup объединяет наш ref со своим через mergeRefs). `check-ts` чистый, оператор подтвердил — тултип заработал.
- По запросу оператора объяснил простыми словами механику ref/forwardRef (у него слабое понимание ref).

**Решения:**
- Правило для проекта: потомок `Tooltip`/`Hint` из react-ui обязан уметь принимать ref (DOM-тег, классовый компонент или forwardRef) — иначе тултип полностью глухой при выставленном состоянии. Быстрая альтернатива — проп `useWrapper` у Tooltip (оборачивает в span, может задеть стили).
- Известный остаточный нюанс: `cardRef.current?.focus()` на уже сфокусированной карточке не даст повторного события фокуса — тултип может не переоткрыться при втором «Сохранить» подряд.

**Следующие шаги:**
1. **TM-7569 в работе. Важно:** после фикса оператор переработал карточку (проп `icon`, Radio справа, проп `file` убран) — и текущая версия вернулась к `React.FC` + проп `cardRef` БЕЗ forwardRef. В таком виде тултип снова не подпишется на события — вернуть forwardRef в новую версию `DocumentImageCard`.
2. По завершении TM-7569 — записать результат в `react-base-results.md` (/task-result).

## [2026-07-22] Taxmon.Front — TM-7386 иконки и TS-фиксы + TM-7423 разбор утечки стора

**Сделано:**
- **TM-7386 (ветка `tm-7386-update-packages`) — иконки по требованиям.** Оператор заменил запасную иконку файла без формата в `FileIcon.tsx` (`IconDocTextLight20` → `IconDocTextSolid16`, цвет `textNeutralSoft`). Я нашёл второй источник той же контурной иконки в карточке документа — `getIconByRequisite.tsx` (ссылки-реквизиты «Договор»/«Документ-основание») — и заменил на `IconDocTextSolid16`; цвет перенесён внутрь функции (возвращает готовый JSX, а не компонент), чтобы «Контрагент» (`IconPeople1Light16`) не перекрашивался; в `CardRequisiteItem.tsx` — `linkIcon: icon`. Закоммичено `64fa78726f` («fix bug 2, 2.1»).
- **TM-7386 — merge мастера + фиксы TS.** Проверил package.json/lock после merge: пришёл ровно один пакет `@skbkontur/typography@^1.0.1` (react 16.9–20 — совместим с нашим 18.3.1), правки TM-7386 (axios/ajv/overrides/logos/storybook/.npmrc) не задеты, конфликт-маркеров нет. Установка — `npm install --legacy-peer-deps` как задокументировано (в ветке и `.npmrc` с флагом). `check-ts` упал 3 ошибками: код из мастера (`FnsInteractionCard.tsx`, `MacroeconomicFactors22Block.tsx`) импортировал типы из закрытых в иконках v2 путей (`helpers/forwardRef`, `internal/BaseIcon` — папок физически нет). Заменил на публичный `import type { IconComponent } from "@skbkontur/icons"` (корень пакета отдаёт `IconProps`/`IconComponent`; прецедент — `fileIconTypes.ts`). ESLint `no-restricted-imports` на корневой импорт: правило уровня warn, против импорта компонентов; `import type` стирается при компиляции — оператор подавил комментарием в обоих файлах. Закоммичено `22a63afd1d` («fix after merge»), `check-ts` чистый. Запись TM-7386 в `react-base-results.md` дополнена эпизодом.
- **TM-7423 (ветка `tm-7423-sc22-draft`) — разбор замечания ревьюера про утечку zustand-стора между организациями** в `CreateMacroeconomicFactors22Content.tsx`. По коду замечание валидно и даже шире: стор — глобальный синглтон без сброса при размонтировании; проверки `hasMainFormInStore`/`hasApplicationFormInStore` и `!sanctionsList.length` не отличают «данные этой организации» от чужих; возможен гибрид (главная форма B + анкета/санкции A). НО: серия ручных тестов оператора не воспроизвела баг. Причина найдена в коде: переключение организаций — `<a href="/{id}">` в `OrganizationListItem.tsx` = полная перезагрузка приложения, стор в памяти обнуляется; входы на форму защищены («Новый отчёт» сбрасывает всё). Эксперимент оператора: при замене на внутренний переход (Link/history.push) утечка реальна — санкции организации A видны под B (подтверждено).
- Вчерашний остаток TM-7423 закрыт оператором: закоммичено `8d02e350bb` («add STORAGE_KEY»).

**Решения:**
- Типы иконок v2 — публичные `IconProps`/`IconComponent` из корня `@skbkontur/icons`; предупреждение `no-restricted-imports` для импорта только типов подавлять комментарием осознанно.
- Цвет иконки только для части случаев — переносить в функцию-источник (возвращать JSX), а не задавать в месте отрисовки на все иконки разом.
- TM-7423: замечание ревьюера подтверждено как реальный дефект логики, но сценарий недостижим в текущем UI (переключатель = перезагрузка). Выбор — ответ ревьюеру с оговоркой или защитная привязка стора к организации — за оператором, ещё не принят.

**Следующие шаги:**
1. TM-7423 — оператору решить: ответить ревьюеру (сценарий недостижим, риск при переводе переключателя на SPA-навигацию) или привязать стор к организации защитно.
2. TM-7386 — ветка в чистом состоянии (`check-ts` зелёный, всё закоммичено) — пушить/отдавать на ревью по готовности.

## [2026-07-21] Taxmon.Front — TM-7646 финал, TM-7423 черновик по организациям, скиллы review/check/task-result

**Сделано:**
- **TM-7646 (ветка `tm-7646-page-container-margin`) — все замечания ревьюера закрыты, закоммичено** (`4c3c328c57` add headerPaddingBottom, `90fcb2296b` create headerPaddingBottomStyle). Разобрал с оператором три замечания: (1) «сырая CSS строка не нужна» — проп `headerPadding?: string` разрешал больше, чем нужно по задаче; фактика подтвердила (во всех 5 вызовах менялся только нижний отступ) → `headerPaddingBottom?: number`; (2) «зачем less-переменная на одно место — заинлайнить» — вместо `--header-padding` в `.less` теперь инлайновый `paddingBottom` в `style` (инлайн сильнее класса, перебивает только низ из `padding: 24px 40px`), `.less` вернулся к master; (3) «унести style в переменную» — вычисление вынесено до `return` в `headerPaddingBottomStyle`. По ходу поймал в JSDoc неверный дефолт (40px → 24px: в `padding: 24px 40px` первое значение — верх/низ) и опечатку «отступы». Запись TM-7646 в `react-base-results.md` переписана под итоговую реализацию с историей ревью.
- **TM-7423 (ветка `tm-7423-sc22-draft`) — черновик сценария 22 виден во всех организациях.** Нашёл корень: `Utils/formsLocalStorage.ts`, единый `STORAGE_KEY = "macroeconomicFactors.forms"` без организации. Подсказал направление (образцы — сценарии 11/14/33 с `getLocalStoreKey(orgId)`); оператор сам провёл фикс: ключ `${orgId}_${STORAGE_KEY}`, `organizationId` первым параметром через все 15 функций файла и ~20 вызовов в 8 файлах. Через /check и /review довели до чистого состояния: ловил промежуточные дыры (запись в общий ключ при чтении из орг-ключа; `clearStoredMacroeconomicForms` со старым ключом; разнобой порядка параметров; два пропущенных `organizationId` в зависимостях эффектов — `useMacroeconomicFactors22Page`, `SanctionsList`). Итог: чисто, не закоммичено (всё в индексе). Запись TM-7423 в `react-base-results.md` создана.
- **Новые скиллы:** `/review` (ревью всей ветки: коммиты + дифф от точки ответвления, три точки; чек-лист: соответствие задаче, все вызовы при смене интерфейса, JSDoc-факты, мусор, откаты) и `/check` (незакоммиченные правки; ловушка «после git add обычный git diff пуст — смотреть --cached»; если всё пусто — проверять HEAD). `/task-result` — единый скилл записи результатов: perf → `react-perf-results.md`, остальное → `react-base-results.md`; `/goal-result` влит в него и удалён.
- **Починил кодировку `sessions-history.md`:** шапка и запись 2026-06-17 были испорчены (UTF-8 прочитан как Windows-1251 и сохранён — «Р¶СѓСЂРЅР°Р»»). Обратное преобразование (cp1251-байты → UTF-8) только для 18 повреждённых строк, с защитой от ложных срабатываний (U+FFFD → пропуск). Остальные файлы E:\Work\ai-front чисты (проверено поиском).
- **Усилена память `feedback-switch-task-read-branch`:** нарушил правило (предложил «переключиться на ветку», когда оператор уже переключил, сказав «Вернемся к TM-7646»); оператор указал. В память дописано жёстко: НИКОГДА не предлагать переключение — ветка уже переключена, код читаю сам немедленно.

**Решения:**
- Интерфейс компонента должен разрешать ровно то, что нужно по задаче: перед выбором типа пропа смотреть фактические вызовы (TM-7646: все 5 мест меняли только низ → узкий числовой проп вместо CSS-строки).
- Ключи черновиков в local storage всегда включают идентификатор организации; образцы в кодовой базе: `get11ScenarioLocalStoreKey` / `getLocalStoreKey` (14) / `get33ScenarioLocalStoreKey`.
- Обязательный параметр в низовой функции (`readStorage(organizationId)`) превращает TypeScript в чек-лист всех мест вызова.
- TM-7423, открытый вопрос: старые черновики под общим ключом остаются мусором в local storage; чистить ли одноразово — решает оператор до пуша.

**Следующие шаги:**
1. TM-7423 — оператору: решить вопрос со старым общим ключом, прогнать `check-ts`, закоммитить (всё в индексе, ветка `tm-7423-sc22-draft`).
2. TM-7646 — запушить и ответить ревьюеру (все три замечания закрыты).
3. Скиллы `/review`, `/check`, `/task-result` — обкатаны в этой сессии; имя `/review` совпадает со встроенной командой ревью GitHub PR (проектный скилл в приоритете; если понадобится встроенная — переименовать, например в `/review-branch`).

## [2026-07-21] Taxmon.Front — TM-7386 разбор regenerator-runtime + ответ ревьюеру

**Сделано:**
- Разобрал с оператором, почему в TM-7386 понадобилась строка `import "regenerator-runtime/runtime";` в `src/index.tsx`. Причина — не наш код, а **внешний скрипт CandyForms** (грузится с сервера Контура для страницы декларации, `FormExternCandyVisualizer`), собранный старым способом и ищущий функцию `regeneratorRuntime` в `window`. Раньше её туда клал побочным эффектом один из старых мажоров (`react-ui@5` / `certificates-list@8.2` / `side-menu@3`); после апгрейда мажоров в TM-7386 новые версии перестали это делать → `window.regeneratorRuntime = undefined` → CandyForms падает `ReferenceError`. Наш собственный код через `preset-env` c `useBuiltIns: "usage"` + `corejs: 3.46` тянет `regenerator-runtime` сам, но не гарантирует **порядок** относительно загрузки CandyForms. Явный импорт в `index.tsx` гарантирует, что функция попадёт в `window` первым делом.
- Разобрал альтернативы: (1) локализовать импорт в модуль `FormExternCandyVisualizer` — микровыигрыш (полифил только в чанк декларации) ценой хрупкости; (2) уговорить Контур пересобрать CandyForms без зависимости от глобалки — правильно, но не наше и небыстро; (3) отказаться от CandyForms — вне бюджета. Оставили как есть.
- Разобрал замечание ревьюера про `@babel/plugin-transform-runtime`. Проверил [ClientApp/babel.config.js](E:\Work\NM\taxmon\Taxmon.Front\ClientApp\babel.config.js): плагин **не подключен**, стоит `preset-env` с `useBuiltIns: "usage"` + `corejs: 3.46`. Ключевой аргумент: `@babel/plugin-transform-runtime` меняет сборку **нашего** кода (заменяет глобальные хелперы на локальные импорты), но проблема — в **чужом** уже собранном скрипте CandyForms, до которого наш сборщик не дотягивается. Более того, переход на этот плагин **ухудшит** конкретно этот кейс: сейчас `regenerator-runtime` попадает в `window` автоматически через `preset-env` (наш ручной импорт лишь гарантирует ранний порядок), а после включения плагина `window.regeneratorRuntime` перестанет заполняться вовсе → CandyForms будет падать всегда, и ту же самую строку в `index.tsx` придётся оставить специально ради него. Ревьюер по духу прав (глобалка — не идеально), но его совет — про правильную перестройку сборки нашего кода, а не про этот конкретный симптом.
- Обновил [react-base-results.md](E:\Work\ai-front\memory\react-base-results.md) — в записи TM-7386 добавил новый подраздел `### TM-7386 доп. эпизод: regeneratorRuntime is not defined в FormExternCandyVisualizer` с блоками Проблема / Что сделал / Результат / Разбор замечания ревьюера (2026-07-21) / Доп. Раньше про этот эпизод в записи TM-7386 не было ничего (был только в верхней записи `sessions-history.md` за 2026-07-20).
- По ходу сессии оператор дважды одёрнул за жаргон («глобалка», «попроще»). Тон объяснений скорректирован — совсем без сленга, с аналогиями (правило кофе в офисе vs кулер для курьера).

**Решения:**
- **TM-7386, регенератор:** оставить `import "regenerator-runtime/runtime"` в `src/index.tsx` как есть. Ревьюеру ответить: проверил `babel.config.js` — `@babel/plugin-transform-runtime` не подключен, `regenerator-runtime` и так попадает в `window` через `preset-env` (наш ручной импорт лишь гарантирует ранний порядок относительно чужого скрипта CandyForms); переход на плагин — правильная перестройка сборки нашего кода, но конкретно эту проблему (чужой уже собранный скрипт) он не решает и даже ухудшит (полифил всё равно придётся оставить специально ради CandyForms).

**Следующие шаги:**
1. TM-7386 — сформулировать ответ ревьюеру по регенератору (см. решение выше).

## [2026-07-20] Taxmon.Front — TM-7654 разбор замечания про pageStore + итерация 4 (React.memo подкомпоненты)

**Сделано:**
- **Разбор замечания ревьюера** «сама модалка полностью рендерится при вводе символа; думаю, это связано с `pageStore` без селекторов». Наблюдение верно, диагноз неверный: при вводе `pageStore` не трогается (значения полей идут в `useRequestResponseSidePageFormStore` — отдельный стор), поэтому подписка на `pageStore` не может быть причиной ре-рендера сайдпейджа при вводе. Настоящая причина: сайдпейдж сам подписан на 13 полей form-store через раздельные селекторы + вся разметка в одном компоненте без границ по полям. Оператору разложил: (1) что такое `pageStore` — глобальный zustand-singleton страницы `AisDocRequestsPage`, хранит `pageTitle`/`aisRequests`/`sidePages` и т.д.; (2) как связан с сайдпейджем — приходит пропом, но внутри `RequestResponseSidePage` сам `useAisDocRequestsPageStore()` не вызывается, значит подписки на pageStore у сайдпейджа нет; (3) при каких условиях меняется — открытие/закрытие сайдпейджей, `toggleAisRequest`, `addNewDocument`/`updateDocument`/`deleteDocument`, `setAisRequestsRefuse`, `setErrors`, `setGlobalStatusCode`, загрузка данных; (4) сайдпейдж ре-рендерится от изменения pageStore не через свою подписку, а через ре-рендер родителя `AisDocRequestsPage` (тот подписан на весь стор через `useAisDocRequestsPageStore()` без селектора); (5) поля сайдпейджа и pageStore не связаны — стыкуются только в момент сабмита (`addNewDocument`/`updateDocument`) односторонне.
- **Общая часть замечания валидна** как гигиена: `useAisDocRequestsPageStore()` без селектора вызывается в 3 местах (`useAisDocRequestsPage`, `AisRequestsContainer`, `AcceptRequestFooter`) — любое изменение любого поля pageStore ре-рендерит их все. Это отдельная задача, не про ре-рендер сайдпейджа при вводе.
- **Оператор закоммитил итерацию 4 (`287c5d2c`, «[TM-7654] [front-end] add React.memo»):** два поля без валидации (`docNumber`, `sum`) вынесены в отдельные компоненты `RequestResponseInput` / `RequestResponseCurrencyInput`, обёрнутые в `React.memo`. Каждый сам подписывается на своё поле через раздельный селектор `useRequestResponseSidePageFormStore(state => state.field)`. В массиве `responseAttributes` — теперь `<RequestResponseInput />` / `<RequestResponseCurrencyInput />` без пропов. Механика: пустые пропы + React.memo → изоляция от родителя; собственная подписка → ре-рендер только при смене своего поля. Плюс над `useMemo` на JSX (итерации 1–2): не нужно поддерживать deps вручную, изоляция границы выражена компонентом.
- **Ограничение сохраняется:** поля с валидацией (`knd`, `spvdok`, `docDate`, `file`) идут через `AttributeRow` со встроенным `ValidationWrapper` — регрессия итерации 3 не устраняется вынесением в мемо-подкомпонент, потому что `AttributeBlock`/`AttributeRow` рендерится на уровне родителя, `ValidationWrapper` пересобирает пропы контрола через `cloneElement`. Обход — либо ручной `ValidationWrapper` в `value` (без `validationInfo` на строке), либо правки в `AttributeRow` (мемоизация `renderMessage`, `React.memo` на строку) — не в user code.
- **Родитель по-прежнему ре-рендерится:** `useRequestResponseSidePage` держит все 13 селекторов; при вводе в `docNumber` селектор `state.docNumber` в хуке фаертится, `RequestResponseSidePage` рендерится. Устранение — вынесение всех полей в свои мемо-подкомпоненты и удаление соответствующих селекторов из общего хука. Проф-замер после итерации 4 не переснимал.
- Обновил `react-perf-results.md` — добавил итерацию 4 в запись TM-7654.

**Решения:**
- Формулировка ответа ревьюеру: наблюдение подтверждаем, но причина другая — модалка ре-рендерится из-за form-store, `pageStore` при вводе не трогается. Селекторы у `pageStore` имеет смысл сделать отдельной задачей (улучшат ре-рендеры страницы/контейнеров), но не устранят ре-рендер сайдпейджа при вводе.
- Терминология: «модалка» → «сайдпейдж» (это `SidePage` из react-ui, боковая панель справа, а не центральная модалка). Поправился по ходу разговора.
- Паттерн итерации 4 (`React.memo` + собственная подписка) применим для полей без валидации; для полей с валидацией через `AttributeRow` — не работает.

**Следующие шаги:**
1. TM-7654 — оператору решить, катить ли итерацию 5 (вынести оставшиеся поля без активной валидации в мемо-подкомпоненты + подумать, что делать с полями с валидацией: либо возвращать ручной `ValidationWrapper`, либо принять регрессию). Замер после итерации 4 — по желанию (Profiler → Ranked → commit ввода символа).
2. Общая гигиена pageStore: заменить `useAisDocRequestsPageStore()` без селектора на точечные селекторы в `useAisDocRequestsPage`, `AisRequestsContainer`, `AcceptRequestFooter` — отдельной задачей, не в этом PR.
3. При финализации PR TM-7654 — включить в описание урок из итерации 4: паттерн «React.memo подкомпонент + своя подписка» как альтернатива `useMemo` на JSX; ограничение — не работает для полей внутри `AttributeRow` со встроенным `ValidationWrapper`.

## [2026-07-20] Taxmon.Front — TM-7386 фиксы после react-ui 6 (иконки, полифил, action-кнопка, RadioGroup, ComboBox mask) + TM-7654 итерация 3

**Сделано:**
- **TM-7654 итерация 3 (переезд на встроенный `ValidationWrapper` в `AttributeRow`):** после мержа master в `AttributeRow` появились пропы `validationInfo`/`validationTooltipPosition`. Ручные `ValidationWrapper` из user code удалены. Найдены и разобраны два бага: (1) у поля «Код по КНД» пропадала красная рамка при невалидном значении — `value` там был Fragment (инпут + подсказка), `React.cloneElement(Fragment, {error})` пропадал; починил вынесением подсказки в `customRow` (штатный `IAttributeBlockCustomRow`); (2) регрессия перф — соседний `Input` стал ре-рендериться при вводе в другое поле, потому что встроенный `ValidationWrapper` в `AttributeRow` строится заново каждый рендер (свежий `renderMessage: validationTooltip(pos)`) → `cloneElement` пересобирает пропы Input → PureComponent Input видит смену. Из user code не устраняется (только ручной wrapper или правки в `AttributeRow`). Обновил `react-perf-results.md` — итерация 3 с обоими багами и уроком.
- **`categoryToIconComponent.ts`:** после мержа master file пришёл с неймингом `FileType<Name>Icon16Solid`, а в ветке TM-7386 пакет `@skbkontur/icons` bumped до `^2.0.11`, где этот нейминг НЕ существует (v2 переехал на `Icon<Name><Variant><Size>`). Разобрался через git history (коммит от TM-6975 в master) и `git show origin/master:.../package.json` (master сидит на `^1.20.2`). Поправил на `IconFileType<Name>Solid16` — те же графические иконки (FileType/Solid/16px) под именами v2.
- **Полная проверка импортов иконок в проекте:** 168 уникальных subpath-путей `@skbkontur/icons/Icon...`, все существуют в v2.0.11 (сверил с `exports` в `node_modules/@skbkontur/icons/package.json`). 8 файлов с `import type { IconProps }` — тип есть в корне пакета. Точечная проверка по запросу оператора в 10 модулях (Documents/DocumentsCard, ExtraFiles, AdditionalFiles*, Svk ResultExecutions, Inquiries, InspectorActivityPage, OilGasFlow17, AisFoSection, AisDocRequests) — везде ок.
- **`regeneratorRuntime is not defined` в `FormExternCandyVisualizer`:** внешний скрипт CandyForms (грузится с сервера Контура) требует глобальный `regeneratorRuntime`. Раньше подтягивался неявно через один из старых пакетов (`@skbkontur/react-ui@5`, `certificates-list@8.2`, `side-menu@3`), после апгрейда мажоров — перестал. Добавил явный `import "regenerator-runtime/runtime";` в `src/index.tsx` (пакет уже транзитивно в node_modules).
- **`SelectionField.tsx` (форма создания документа, контрагент/договор):** иконки были `Light20` (20×20), должны быть `Light16` (16×16). Заменил `IconPeople1Light20` → `IconPeople1Light16` и `IconDocTextLight20` → `IconDocTextLight16` (позже оператор перевёл на нейминг v2 `People1Icon16Light`/`DocTextIcon16Light` — визуально тот же результат).
- **`ControlProceduresTableButton` (действие "Добавить результат выполнения" в таблице КП, СВК):** серый фон кнопки при hover строки. Расследовал: CSS `TableRow.less`/`TableCell.less` идентичны master; переменная `@color-shape-faint-neutral-alpha` тоже существует. Настоящая причина — `@skbkontur/react-ui@6.1`: **дефолт `use` у `Button` изменён с `'default'` на `'outline'`** (`Button.js:95`: `isThemeGTE(theme, '6.1') ? 'outline' : 'default'`). Кнопки без явного `use` стали прозрачными → сквозь них просвечивал серый фон hover-строки. Восстановил `.less` до master (`ControlProceduresTableButton.less` — TODO про прозрачность, без background). Финальное решение: `use="fill"` в TSX + CSS `.wrapperButton button { box-shadow: 0 0 0 1px @color-line-neutral-pale !important; background-color: @color-shape-const-heavy-white !important }` с покрытием `:hover`, `:active`, `:active:hover` (specificity 0-3-1 против emotion 0-3-0 у react-ui).
- **`CreateStateSupport23ItemContent.tsx`:** RadioGroup вertical align съезжает при переходе на react-ui 6 (внутренний рендер `Radio` в v6 → `display: inline-flex; align-items: baseline` + nbsp-якорь для абсолютного кружка → baseline flex-бокса не совпадает с baseline текста label). У AttributeBlock есть штатный проп `verticalAlign` — поставил `"center"` (оператор поправил `middle`→`center`) на трёх строках. Появились TS-ошибки TS2322 в `organizationAttributes`/`contractAttributes` (без явной типизации TS выводил `verticalAlign: string`); починил через `useMemo<IAttributeRowProps[]>(...)`.
- **Полная проверка всех RadioGroup в проекте (23 файла):** большинство уже с `alignItems="center"`/`verticalAlign` (оператор поправил в последнем коммите и uncommitted). Поправил ещё 2 файла: `ReportTitle.tsx` («Подписант»), `CounterpartySubForm.tsx` (2 FormRow: isResident, isInterdependent). Части файлов с RadioGroup без обёртки FormRow/AttributeRow (SidePage.Container, Form.Group и т.п.) не требуют правки — там нет label рядом.
- **`ChildrenOrganizationsFormItem.tsx` ComboBox ИНН — mask/подчёркивания оставались после валидации:** сначала убрал `mask`/`maskChar` целиком (сломал UX — пропали `_` при вводе). Правильный фикс: в `handleUnexpectedInputInn` очистить `_` перед записью в стор: `value.replace(/_/g, "")`. У `ComboBox` (в отличие от MaskedInput) нет пропа `unmask` — `onUnexpectedInput` при blur отдаёт строку с маской (`"1_________"`). После очистки при рендере `renderValue` возвращает чистое `"1"`, подчёркиваний не будет. Проверил проект: **это единственный `ComboBox` с `mask`** (multiline-regex дал false-positives для соседних MaskedInput в CreateInquiryForm/Period).

**Решения:**
- Правильный аналог старого `use="default"` в react-ui 6 (заливка + рамка) — `use="fill"` + CSS рамка. Deprecated-warning избегаем ценой `!important` на нескольких состояниях (`:hover`, `:active`, `:active:hover`).
- Обход бага с прозрачностью hover в `fill`: `background-color: @color-shape-const-heavy-white !important` перекрывает `btnFillHoverBg` (полупрозрачный).
- Для составного `value` в `AttributeRow` (Fragment из инпута + подсказки) `validationInfo` на строке не работает (проп `error` через `cloneElement` уходит во Fragment и теряется) — либо ручной `ValidationWrapper` внутри `value`, либо вынести подсказку в отдельный `customRow`. Задокументировано в JSDoc `IAttributeRowProps.validationInfo` (`attributeTypes.ts:24`).
- Для `ComboBox` c `mask` в user-коде обязательно чистить символы маски в `onUnexpectedInput` — библиотечного `unmask` там нет.
- Массивы AttributeBlockItem с полем `verticalAlign` требуют явной типизации `useMemo<IAttributeRowProps[]>(...)` — иначе TS выводит `string` вместо литерала.
- При падении в стороннем скрипте из-за `regeneratorRuntime` — не пытаться чинить сторонний код, а добавить полифил явным импортом в точке входа.

**Следующие шаги:**
1. TM-7386 — оператору финально пройти визуально: SelectionField (иконки 16×16), ControlProceduresTableButton (белый фон + рамка при hover/click/hover+click), RadioGroup в 23 файлах (label по центру radio), FormExternCandyVisualizer (страница декларации не падает).
2. TM-7654 — при финализации итерации 3 добавить в PR-описание урок про регрессию перф от встроенного `ValidationWrapper` в `AttributeRow` (из user code не устраняется — либо жить с этим, либо предложить команде мемоизировать `renderMessage` и обернуть `AttributeRow` в `React.memo`).
3. Если появится второй ComboBox с `mask` — применить тот же паттерн (`value.replace(/_/g, "")` в `onUnexpectedInput`); зафиксировать как правило в чек-листе для react-ui 6 миграции.

## [2026-07-16] Taxmon.Front — TM-7646 headerPadding, TM-7654 AttributeBlock + разбор мемоизации, стайлгайд useMemo

**Сделано:**
- TM-7646 (PageContainer.tsx): добавил проп `headerPadding?: string` для управления отступами шапки. Реализация через CSS-переменную `--header-padding` с fallback `24px 40px` (консистентно с уже существующими `--header-width`, `--footer-height` в том же компоненте). Дефолт сохранён — старые страницы не меняются. Запись в `react-base-results.md`.
- TM-7654 (итерация 2, ветка `tm-7654-ais-doc-requests`): оператор перевёл разметку `RequestResponseSidePage.tsx` с `FormRow`/`Form.Root` на общий `AttributeBlock`. Провёл ревью diff: указал на закомментированный старый код (тело функции + JSX), лишний `import React`, `handleInputChange` объявлена после `useMemo` (работает через замыкание, но плохо читается), замену `<Form.FieldTips>` на `<div className={styles.kndText}>` (стилизация может отличаться), добавленное `font-weight: 400` у `.label` (стоит понять зачем).
- TM-7654 замечания ревьюера: (1) `useCallback` с `handleInputChange` не даёт эффекта, потому что в местах вызова стоит инлайн-стрелка `value => handleInputChange(field, value)` — она пересоздаётся каждый рендер. Функция объявлена простым `const`, из depов `useMemo` убрана — работает, потому что чистая (все данные через аргументы, ничего из окружения не читает). Линтер молчит. (2) Замечание «вынести в селекторы» = переписать `useShallow`-выборку 9 полей на 9 раздельных `useRequestResponseSidePageFormStore(state => state.field)` — паттерн зафиксирован в стайлгайде, применение в коде — следующим шагом.
- Разбор мемоизации на реальном коде и Profiler'е. Моя первая ошибка: сказал «мемоизация не даёт эффекта» без проверки цепочки ссылок и без учёта того, что `AttributeBlock` внутри тоже мемоизирует `items`. На деле оптимизация работает: `sumField`/`kndField` держат стабильные ссылки через `useMemo` без изменения deps, React при сравнении дочерних JSX-элементов родителя видит ту же ссылку и пропускает рендер поддерева. Оператор подтвердил в Highlight updates: при вводе в «Номер документа» соседние «Сумма»/«КНД» не подсвечиваются.
- Эксперимент оператора: (1) снял `useMemo` для контейнерного `responseAttributes` — картина в Highlight updates не изменилась → бесполезен, снят. (2) Снял `useMemo` для трёх полей — соседи стали ре-рендериться → нужны обязательно. Запись в `react-perf-results.md` обновлена (итерация 2 с уроками).
- Новая ветка `tm-7560-improvement-measures` (файл `SvkImprovementMeasureForm.tsx`): разобрал `useMemo` для `attributes` и `value`. Ответ — `useMemo` для `attributes` скорее лишний (depы = `formData`, `validations` — то же, что вызывает ре-рендер), `useMemo` вокруг каждого `value` — нужен для тех же причин, что в TM-7654. Оператор проверил экспериментально на «Исполнителях» и «Примечании» — подтвердилось.
- Создал стайлгайд `styleguide-usememo.md` (reference): базовый принцип, правило подмножества depов, правильный/неправильный паттерн, комбинация «useMemo на каждый value + просто массив», ограничение с `ValidationWrapper` (при активной валидации инжектирует новые ссылки в children — memo эффекта не даёт), способ проверки через Highlight updates, триггеры применения, реальные кейсы TM-7654 и TM-7560.
- Feedback-память добавлена: (1) `feedback-switch-task-read-branch` — «переключился к TM-XXXX» = git checkout, читаю коммиты ветки и конкретный код, а не рассуждаю абстрактно; (2) `feedback-mark-uncertainty-no-drive-by-claims` — не выдавать необоснованное как факт, не дописывать «для полноты» разделы; (3) `feedback-no-slang-no-jargon` — не «перф», «bailout», «отмазки», «скипнуть». Стайлгайд `styleguide-zustand-selectors` тоже был создан в этой сессии — один селектор = одно значение, `useShallow` только для производных.

**Решения:**
- `useMemo` для `handleInputChange` снят: при инлайн-стрелке в вызове стабильная ссылка на функцию эффекта не даёт. Функция чистая — работает без обёртки и без включения в depы. Хрупкость (кто-то добавит чтение стейта — появится тихая ошибка) осознана, зафиксирована в комментарии к стайлгайду и в записи задачи.
- `useMemo` для контейнерного массива снимаем, если его depы содержат все источники ре-рендера компонента. Кэш никогда не срабатывает, работа только лишняя. Полезен только когда depы — подмножество источников ре-рендера (внешний рендер от родителя без изменения формы) — таких сценариев в наших формах нет.
- Мемоизировать надо **листовые** тяжёлые поддеревья (каждое `value` отдельно с точечными depами по своему полю), а не контейнер. Причина: `useMemo` не умеет частично кэшировать содержимое массива — при пересчёте функции все `value` внутри собираются заново, все получают новые ссылки, React рендерит все поддеревья.
- Ограничение `ValidationWrapper` из `@skbkontur/react-ui-validations`: при активной валидации каждый рендер вкладывает в children новые ссылки на `onBlur`/`onChange` — обход стороннего кода не делаем, эффект от `useMemo` у полей с активной валидацией частичный.

**Следующие шаги:**
1. TM-7654 финализация перед коммитом итерации 2: удалить закомментированный старый код, убрать `import React`, поднять `handleInputChange` над `useMemo`, разобраться с `font-weight: 400` у `.label` и стилем `div.kndText` (сравнить с прежним `Form.FieldTips`). Применить раздельные селекторы zustand по замечанию ревьюера (заменить `useShallow` на 9 отдельных `state => state.field`).
2. TM-7560 (`SvkImprovementMeasureForm`): обернуть каждое `value` в `useMemo` с точечными depами (`[formData.name, validations.name]` и т.д.); снять `useMemo` с контейнерного `attributes` вместе с `eslint-disable`.
3. TM-7646 — довести до коммита (если ещё не).

## [2026-07-12] Taxmon.Front — TM-7386 финал, TM-7397 %-fix, perf формы ответа на требование

**Сделано:**
- TM-7386 доведён до готового к ревью: связка react-ui 5→6 + side-menu/react-ui-addons/react-ui-validations/mass-actions-panel, icons v1→v2 (474 использования), certificates-list 8.4.0, logos/support-center/plugin-js, добавлены `@emotion/react`, `axios`, `@svgr/webpack`, `@testing-library/dom`. Разобраны 5 breaking changes react-ui 6 + 192 deprecation-места (Button use=*, Link, ignoreOutsideClick, borderless, Spinner type→size). check-ts 0, webpack чист, 429 тестов зелёные.
- Инфраструктурные штрихи TM-7386: `.npmrc` c `legacy-peer-deps=true` (иначе `npm ci` в CI падает — certificates-list@8.4 ждёт react-ui 5); `jest.config.json` — `moduleNameMapper` для `@skbkontur/icons/(.+)` (Jest 27 не понимает `exports` из package.json); `webpack.config.js` — правило `.svg?react` → `@svgr/webpack` для certificates-list 8.3+.
- TM-7386 добивка: после чистой переустановки npm упал `webpack serve` с `Cannot find module 'ajv/dist/compile/codegen'`. Причина: в корне `node_modules` может лежать только одна версия пакета, npm положил `ajv@6` (её просят eslint / fork-ts-checker), а `ajv-keywords@5` из свежего `@pmmmwh/react-refresh-webpack-plugin → schema-utils@4` требует `ajv@8`. Пробовали точечный override `"ajv-keywords@^5": {"ajv": "^8.8.2"}` — не сработал в связке с `--legacy-peer-deps`. Помог глобальный override `"ajv": "^8.12.0"`.
- TM-7397 (баг Сценарий 24: инвестпроект с `%` в наименовании не открывается в read-only). Причина: react-router v4 декодирует path через `decodeURI`, а мы кодировали `projectId` через `encodeURIComponent` — асимметрия для `%` ломала разбор. Фикс: вынес пару `encodeProjectId`/`decodeProjectId` в новый `Utils/projectIdCodec.ts` (url-safe base64 через `TextEncoder`/`TextDecoder`, без deprecated `escape`/`unescape`), подменил в `investmentProject24Routes.ts` и `useInvestmentProject24ViewItemPage.ts`. Обратную совместимость со старыми URL не тянули.
- TM-7654 (тесты для projectIdCodec): 15 тестов (round-trip для латиницы/кириллицы/%/`/`/эмодзи + инварианты url-safe). Полифил `TextEncoder`/`TextDecoder` из `util` положен локально в тестовый файл — оператор специально держит `setupTests.ts` минимальным.
- React-perf (кандидат C, Сценарий 25 — форма «Ответ на требование» в AisDocRequests): при вводе символа перерисовывалась вся форма. Причины: `useRequestResponseSidePage` подписан на весь стор через `state => state`, `FormInput` не мемоизирован. Фикс: `React.memo(FormInput)` — главное; `useShallow` с точечным набором полей; `useMemo` для validations; 8 handler-ов в `useCallback`; handler-ы читают стор через `.getState()` внутри своего тела (как в TM-7422). Замер Profiler: commit ввода символа **12.6 мс → 9.8 мс** (~22% ↓), соседние `FormInput` больше не рендерятся.
- Память: `react-perf-results.md` — новая запись «Сценарий 25»; `react-base-results.md` — обновлена запись TM-7386 (финальный статус + урок про npm overrides) и добавлена запись TM-7397. Новые auto-memory feedback'и: `feedback-no-jargon-peer` (не жаргонить про peer-deps), `feedback-suggest-candidates-no-fix` (при предложении кандидатов — только проблема, без «как чинить»). Указатель `other-tasks-results-pointer` перенаправлен с ошибочно созданного `other-tasks-results.md` на правильный `react-base-results.md`.

**Решения:**
- Формулу base64 в `projectIdCodec.ts` пишем современно (`TextEncoder`/`TextDecoder`), но эталон `createDisclosureLink.ts` не трогаем — оператор откатил рефакторинг эталона.
- React-perf в форме ответа на требование: `useShallow` замена `state => state` **не даёт выигрыша сама по себе** (стор чисто-формовый, любое изменение = поле формы). Оставили как правильную привычку. Реальный эффект — только от `React.memo(FormInput)`; остальное — обвязка для стабильных пропов.
- Один `FormInput` (тот, у кого активна валидация) всё равно ре-рендерится — `ValidationWrapper` из `@skbkontur/react-ui-validations` каждый рендер инжектирует новые ссылки на `onBlur/onChange/onValueChange`, `React.memo` их не видит. Обход не пытались — упирается в сторонний код.
- Обратную совместимость старых URL инвестпроектов в TM-7397 не поддерживаем (вариант A, осознанно).

**Следующие шаги:**
1. По TM-7386 — оператору визуально пройти в браузере: цвета Modal/SidePage (обновлены в 6.1), кнопки без явного `use` (стал `outline`), тему `side-menu` 4, иконки v2 (могут отличаться пиксельно).
2. По React-perf кандидату C — записать коммит и оформить PR; при желании — вторая волна оптимизации (мемоизация `FileUploader` × 2, `initialFiles` через `useMemo`, `DatePicker`).
3. По TM-7654 — при появлении второго теста с `TextEncoder` вынести полифил из тестового файла в `setupTests.ts` (сейчас — локально, чтобы не трогать общий сетап).

## [2026-06-17] Taxmon.Front — старт полугодовой цели React-perf + план

**Сделано:**
- Изучил проект: Taxmon.Front — это ASP.NET Core (net9.0) хост + React/TS SPA (`ClientApp`), стек @skbkontur/react-ui + react-query + zustand. Ветка `tm-4297-svk-pw-tests` (Svk pw-тесты).
- Зафиксировал полугодовую цель оператора (оптимизация рендеринга/производительности React) как стрим в focus.md + указатель в нативной памяти.
- Составил рабочие документы стрима: `react-perf-plan.md` (5 фаз, метрика «до/после»), `react-perf-checklist.md` (анти-паттерны под стек), `react-perf-candidate-a.md` (эталонный цикл).
- Нашёл 2 кандидата с лишними ререндерами: A — `AisRequestsContainer` (inline `value={{}}` в Context + подписка на весь zustand-стор, в `.map`-списке); B — `UserProvider`/`UserContext` (inline value в глобальном контексте).
- Записал правило работы (feedback): обучать, не выдавать готовый код — оператор пишет сам, прокачивает хард-скиллы (JS/TS базовый).

**Решения:**
- Память проекта ведём в `E:\Work\ai-front\memory\` (источник истины), в нативной — только тонкие указатели.
- Код команды НЕ правим: baseline снимается первым, фикс — на отдельной ветке (не на tm-4297).
- Расхождение в памяти: `projects/taxmon/README.md` описывает чужой проект (walbi-bot), CLAUDE.md в полях TBD — пока НЕ актуализировал (оператор не просил).

**Следующие шаги:**
1. Оператор снимает baseline по кандидату A в браузере (React DevTools Profiler) по протоколу из `react-perf-candidate-a.md`.
2. Затем — в режиме обучения: оператор сам пишет фикс (useMemo для value контекста, убрать подписку на весь стор), агент ведёт сократически и ревьюит.
3. Завести `react-perf-results.md` при первом замере (числа до/после).
