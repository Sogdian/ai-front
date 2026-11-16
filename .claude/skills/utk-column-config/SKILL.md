---
name: utk-column-config
description: |
  Как настраивается колонка универсальной таблицы (УТК, `UniversalTableWrapper`) в Taxmon.Front:
  что такое `formatter`, `Component`, `filter`, `filterFormatter`, `columnType`, где каждый из них
  работает, когда его писать на странице через `extendColumnTypeToConfig`, откуда берутся сортировка и окно
  фильтра в шапке, как ведут себя колонки с датами (`DateOnly`, `DateTimeInUtc`, `DateMsk`).
  Триггеры: задача «отформатировать ячейку», «поменять фильтр или сортировку колонки», «нарисовать в ячейке
  свой компонент»; «не понимаю, чем formatter отличается от Component»; «добавил filter: ..., а фильтр в шапке
  не появился»; «в ячейке прочерк вместо моего компонента»; «в подсказке при сжатой колонке не то, что в ячейке»;
  «в окне сортировки "А → Я" вместо "По возрастанию"»; «откуда берутся подписи пунктов сортировки»; «чему равен
  keyValue в фильтре»;
  «фильтр по дате режет по часам браузера, а не по Москве»; «кнопка "Сегодня" считает не по МСК»; «фильтр по дате
  уходит на день раньше»; «в ячейке появилось время 03:00, которого нет в данных»; 400 `filter-can-not-be-applied`.
  Прецеденты — TM-8086 (2026-10-02, `DocRequests12Table.tsx`), TM-8030 (2026-10-13, `InquiriesPageTable.tsx`).
---

# Настройка колонки УТК

> **Презентации по этому скиллу (две, у каждой своя тема):**
> - [Колонка УТК: пять ключей](https://claude.ai/artifact/YEUYZvAinkp3qTyJWdwo3z) — настройка колонки целиком
>   (16 слайдов, 2026-11-12, пятый ключ добавлен 2026-11-13). Соответствие разделов слайдам: §1 → `sources`,
>   `merge`, `map`; §2 → `formatter`, `component`, `together`, `filter`, `filter-show`, `filterformatter`,
>   `coltype`; §3 → `cheat`; §4 → `example`; §5 → `dates`, `today`; §6 → `traps`.
>   **Номера страниц в подвалах слайдов вписаны руками:** вставляешь слайд в середину — сдвигай номера у всех
>   следующих.
> - [Подписи сортировки в УТК: TM-7585](https://claude.ai/artifact/NVFwWL7hj2yHpV52274JDe) — только раздел 9
>   (19 слайдов, 2026-11-13, второй круг ревью добавлен 2026-11-16). Соответствие: §9 → `chain`, `keyvalue`,
>   `sorting`, `default-param`, `two-defaults`, `typemap`; разбор замечания ревьюера — `verdict`, `why-default`,
>   `duplicate`, `year`, `options`, `answer`; подраздел «`PossibleValuesNumeric`» → `round2`.
>
> **Правило:** меняешь содержание скилла (ключи, таблицы, правила для дат, ловушки, шпаргалку, подписи сортировки,
> адреса в коде) — в той же сессии обнови и затронутые слайды нужной презентации. Обновлять через инструмент
> Artifact по её ссылке: сначала `read` нужного файла слайда (`project/slides/<id>.html`), правка, затем публикация
> в тот же `url`. Номера строк кода в заметках к слайдам — тоже часть презентации, сверять их при изменении §8.

## 1. Картина целиком (прочитать первым)

Настройку колонки собирают **три участника**, по очереди. Каждый следующий дописывает или перекрывает
только то, что указал сам; остальное остаётся от предыдущего.

```
  ① Бек                       ② Заготовка по типу              ③ Страница
  (заголовок таблицы)          (общая для всех таблиц)          (extendColumnTypeToConfig)
  ─────────────────            ─────────────────────            ──────────────────────────
  columnId: "LastRepliedAt"    тип DateTimeInUtc →              LastRepliedAt: {
  columnType: DateTimeInUtc      filter: DateUtc                  filter: DateMsk,        ← перекрыл
  filterable: true               formatter: время браузера        formatter: время МСК,   ← перекрыл
  sortable: true                 columnType: DateTimeInUtc      }
                       │                     │                              │
                       └─────────────────────┴──────────────────────────────┘
                                             ▼
                          итоговая настройка колонки
                                             │
              ┌──────────────────────────────┼──────────────────────────────┐
              ▼                              ▼                              ▼
         ЯЧЕЙКА                        ШАПКА КОЛОНКИ                  ЗАПРОС НА БЕК
   formatter, Component          filter, filterFormatter          columnType + filter
   (что видно в строке           (какое окно открывается:         (как превратить выбранные
    и в подсказке)                фильтр + сортировка)             даты в строку фильтра)
```

- **① Бек** решает: какие колонки есть, их тип (`columnType`), можно ли фильтровать (`filterable`) и сортировать
  (`sortable`), список значений для выбора (`possibleValues`). Это фронт не меняет — только бек.
- **② Заготовка по типу** — словарь `CELL_TYPE_TO_CONFIG`: «колонке такого типа — такой фильтр, такой формат,
  такой компонент». Работает для **всех** таблиц проекта сразу. Править его — значит менять все таблицы.
- **③ Страница** — проп `extendColumnTypeToConfig` у `UniversalTableWrapper`. Ключ — `columnId` колонки с бека
  (`CreatedAt`, `Status`…), значение — что поменять **только в этой таблице**. Это и есть то место, где вы пишете
  `formatter` / `filter` / `columnType` / `Component`.

Где посмотреть, что прислал бек: Network → запрос `getXxxTableHeader` → у каждой колонки `meta`
(`columnId`, `columnType`, `filterable`, `sortable`). Или в C#-файле `...TableHeaderProvider.cs` — там
вызовы `CreateColumn("Название", "ColumnId", TableColumnTypeModel.Тип, filterable, sortable, ...)`.

## 2. Пять ключей

### `formatter` — «какой ТЕКСТ показать»

- **Что это:** обычная функция `(value: string) => string`. Получает значение ячейки, как оно пришло с бека
  (строка), возвращает текст.
- **Где работает:**
  1. текст в ячейке, если у колонки нет `Component`;
  2. **подсказка**, которая всплывает, когда текст обрезан узкой колонкой — она всегда берётся из `formatter`,
     даже если есть `Component`;
  3. то, что получит `Component` в `children`.
- **Когда писать:** нужно показать значение иначе, чем оно пришло: дата `2026-10-01T21:00:00Z` → «2 октября»,
  код статуса `Answered` → «Ответ отправлен», байты → «1,2 МБ».
- **Нельзя:** вернуть пустую строку. Пустой результат таблица считает «значения нет» и рисует прочерк `—`,
  **до** того как дойдёт до `Component` — ваш компонент не появится.

### `Component` — «нарисовать ячейку САМОМУ»

- **Что это:** React-компонент с пропсами `ICustomCell`. Нужен, когда одного текста мало: иконка, цвет, плашка,
  кнопка, несколько строк.
- **Что получает:**
  - `children` — уже готовый текст из `formatter`;
  - `cellRawData` — сырые данные ячейки с бека (массив, значение лежит в `cellRawData[0].value`);
  - ещё `link`, `rowState`, `payload`, `rowIndex` — для особых случаев.
- **Два способа написать** (оба есть в `InquiriesPageTable`):
  - **обёртка над текстом** — берёт `children` и только оформляет (цвет, стиль). Пример `InquiryDueDateColumn`:
    `<span className={styles.text}>{children}</span>`. Текст по-прежнему делает `formatter`;
  - **свой рисунок по сырому значению** — берёт `cellRawData[0].value` и рисует что хочет. Пример
    `InquiryStatusColumn`: достаёт код статуса и рисует `<InquiriesFormatStatus status={...} />` (цветная метка).
- **Важно:** даже с `Component` задавайте `formatter`, который даёт **понятный текст** — иначе подсказка при
  обрезке покажет сырой код, а пустой `formatter` спрячет компонент за прочерком (см. выше).

### `filter` — «какое ОКНО открыть по клику на заголовок»

- **Что это:** значение из списка `FilterType`. Выбирает компонент окна в шапке колонки. **В этом же окне живёт
  и сортировка** — отдельного ключа для сортировки нет.

  | `FilterType` | Что в окне | Заготовка ставит для типа |
  |---|---|---|
  | `SimpleWord` | поиск по тексту + сортировка | `String`, `FileName`, статусы СВК |
  | `Simple` | **только сортировка**, поиска нет (поэтому при `sortable: false` окно не показывается) | `FilesCount`, `FileSize` |
  | `Amount` | «больше / меньше / от–до» + сортировка | `Number`, `Money`, `MoneyWithCurrency` |
  | `Date` | календарь «с–по», кнопки «Сегодня/Неделя…», сортировка | `DateTime`, `DateOnly` |
  | `DateUtc` | то же окно дат | `DateTimeInUtc` |
  | `DateMsk` | то же окно дат, но «Сегодня» и границы суток — по Москве | — (только вручную на странице) |
  | `PossibleValues` | галочки из `possibleValues` с бека + сортировка «А → Я» | `ConstantValues` |
  | `PossibleValuesNumeric` | то же окно (тот же компонент `PossibleValues`), подписи сортировки «По возрастанию / По убыванию» | — (только вручную на странице; ветка TM-7585, на master пока нет) |
  | `Word`, `Number`, `FactorAnalysisCommentRequiredFilter` | особые | — |

- **Окно в шапке появится, только если одновременно:** у колонки есть `filter` (из заготовки или со страницы)
  **и** бек разрешил фильтр или сортировку (`filterable` или `sortable`). Внутри окна часть «фильтр» видна при
  `filterable`, часть «сортировка» — при `sortable`.
  - Колонка «№» в списке запросов: `filterable: false`, `sortable: true` → окно `Amount` открывается, но в нём
    только сортировка.
  - Нет `filter` → нет окна → нет и сортировки, даже если бек её разрешил.
  - Написать `filter` на странице, когда бек прислал `filterable: false`, бесполезно: включает фильтр только бек.
- **Когда писать на странице:** заготовка по типу дала не то окно. Чаще всего — `DateMsk` для дат.
- **Подписи пунктов сортировки** внутри окна задаются отдельно и не ключом колонки — см. раздел 9.

### `filterFormatter` — «чем подписать ВАРИАНТ в окне галочек»

- **Что это:** функция `(value: string) => ReactNode`. Возвращает **готовую разметку**, и фильтр вставляет её как
  есть — **вместо `alias` с бека**. То есть `alias` при наличии `filterFormatter` не показывается вообще.
- **Что приходит на вход:** `value` — код варианта (`"Success"`), а не `alias` (`"Ошибок не выявлено"`). Оба
  приходят с бека в `possibleValues` заголовка колонки:

  ```json
  "possibleValues": [
      { "alias": "Ошибок не выявлено", "value": "Success" },
      { "alias": "Выявлены ошибки",    "value": "ErrorsDetected" }
  ]
  ```

- **Где работает:** только в окне `PossibleValues` (и `PossibleValuesNumeric` — тот же компонент) — `PossibleValues.tsx:70`,
  `{filterFormatter ? filterFormatter(value) : alias}`. Остальные фильтры получают его в пропсах и игнорируют.
  То есть из девяти фильтров его читает один.
- **Где НЕ работает:** в ячейке таблицы. Ячейку рисуют `formatter` и `Component`; `filterFormatter` — только окно
  фильтра. Нужна одинаковая метка и там и там — писать оба (пример `Status` в разделе 4).
- **Когда писать на странице:** когда `alias` с бека не годится как подпись — нужна иконка, цвет, плашка.
- **Конвенция команды (проверено 2026-11-13):** `filterFormatter` задаётся **только на странице**, в
  `extendColumnTypeToConfig`. В заготовках по типу (`CELL_TYPE_TO_CONFIG`) его нет ни у одной колонки — в отличие
  от `filter` и `Component`, которые там живут. Не переносить его в заготовку: `createHeaderConfig.ts` — файл `.ts`,
  JSX в нём не соберётся, и это осознанная граница «фильтр и компонент ячейки — свойство типа, оформление
  вариантов — дело страницы».
- **Ловушка:** компонент напрямую передать нельзя (ошибка TS2322: он ждёт объект пропсов, а не строку) —
  оборачивать в стрелку: `(value: string) => <InquiriesFormatStatus status={value as InquiryThreadStatusModel} />`.

### `columnType` — «метка ТИПА колонки»

- **Что это:** тип с бека (`DateOnly`, `DateTimeInUtc`, `String`, `Number`…). По нему выбирается заготовка ②,
  и его же читают несколько мест таблицы.
- **Где работает (проверено по коду):**
  - **запрос фильтра по дате:** только при `columnType === DateTimeInUtc` выбранные даты переводятся в UTC
    (с `Z` на конце). Для остальных типов уходят как есть;
  - колонки-галочки (`CheckBox`) и денежные (`Money*`) — по типу у них отключается растягивание мышью;
  - окно «по уникальным значениям» — только для типа `String`, и то лишь на реестрах сервисов с `filterType: Default`
    (`Hooks/useColumnFilter.tsx:29`).
- **Когда писать на странице:** **почти никогда.** Тип и так приходит с бека. Единственный известный случай —
  бек объявил колонку не тем типом, что реально присылает (см. раздел 5, исключение `CurrentDueDate`). Об этом
  нужно сказать бекендеру: правильнее, чтобы бек объявил тип сам.
- **Не путать с похожими именами:**
  - `filterType` (без «column») — тоже с бека, `Default` / `Substring`, про способ поиска по строке. Это не `filter`;
  - `filter` — какое окно открыть (фронт), `columnType` — что за данные (бек).

## 3. Шпаргалка «хочу → пишу»

| Хочу | Пишу на странице | Не пишу |
|---|---|---|
| Показать значение другим текстом | `formatter` | — |
| Иконку, цвет, плашку в ячейке | `Component` (+ `formatter` для подсказки) | — |
| Покрасить готовый текст | `Component`, читающий `children` | — |
| Другие подписи вариантов в окне галочек | `filterFormatter` | — |
| Числовые подписи сортировки («По возрастанию») у колонки с галочками | `filter: FilterType.PossibleValuesNumeric` (раздел 9) | правку `createSortTitle` |
| Поменять подписи сортировки иначе (другие строки, один пункт) | ничего на странице — ключа нет, правится `createSortTitle` (раздел 9) | — |
| Даты: «Сегодня» и границы суток по Москве | `filter: FilterType.DateMsk` | `columnType` |
| Включить фильтр у колонки | ничего — это бек (`filterable: true` + поддержка в запросе) | `filter` |
| Включить сортировку | ничего — это бек (`sortable: true`) | — |
| Поменять окно фильтра (например, `Amount` → `PossibleValues`) | `filter` | — |
| Покрасить всю строку по значению ячеек | `modifyRowsData` (проп обёртки, не колонки) | — |

## 4. Разбор примера: `InquiriesPageTable.tsx` (ветка `tm-8028-improve-inquiries-table`)

Путь: `ClientApp/src/Modules/Inquiries/Pages/InquiriesPage/Tables/InquiriesTable/InquiriesPageTable.tsx`.
Типы колонок — из `Services/Inquiries/InquiryThreadsTableHeaderProvider.cs`.

| Колонка | Тип с бека | Что дала заготовка ② | Что дописала страница ③ | Зачем |
|---|---|---|---|---|
| `CreatedAt` «Создан» | `DateTimeInUtc` | `filter: DateUtc`, `formatter`: время по часам браузера | `filter: DateMsk`, `formatter: formatMoscowDateTime` | показывать и фильтровать по Москве, а не по поясу браузера |
| `CurrentDueDate` «Ответить до» | `DateOnly` | `Component: FormatDateOnly`, `filter: Date`, `formatter: dateFormatter`, серый цвет `shaded` | `columnType: DateTimeInUtc`, `filter: DateMsk`, `formatter` с `hideTime`, `Component: InquiryDueDateColumn` | бек объявил дату без времени, а шлёт момент с `Z` — см. исключение в разделе 5; компонент-обёртка задаёт свой цвет текста |
| `LastRepliedAt` «Последний ответ» | `DateTimeInUtc` | как у `CreatedAt` | `filter: DateMsk`, `formatter` по МСК | как у `CreatedAt` |
| `Status` «Статус ответа» | `ConstantValues` | `filter: PossibleValues` | `formatter` → текст статуса, `filterFormatter` → цветная метка в списке галочек, `Component: InquiryStatusColumn` → цветная метка в ячейке | в ячейке и в фильтре — метка; `formatter` даёт текст для подсказки |
| остальные (`Number`, `Year`, `TaxDescription`…) | `Number` / `String` / `ConstantValues` | `Amount` / `SimpleWord` / `PossibleValues` | ничего | заготовки хватает |

Отдельно — `modifyRowsData`: это не настройка колонки, а правка строк после загрузки. Здесь по трём ячейкам
(срок, дата ответа, статус) строке ставится класс «скоро истекает / просрочен».

## 5. Колонки с датами

Сначала посмотреть, **что реально приходит** в значении ячейки: Network → `getXxxTableBody` → поле `value`.

| Что приходит | Тип с бека | `formatter` | `filter` | `columnType` на странице |
|---|---|---|---|---|
| момент времени: `2026-10-01T21:30:00Z` | `DateTimeInUtc` | `moscowDateFromUtc(value, {...})` | `DateMsk` | не писать (уже есть) |
| дата без времени: `2024-04-18` | `DateOnly` | `formatDate(value, { hideTime: true })` | `DateMsk` | **не писать** |
| момент с `Z`, хотя бек объявил `DateOnly` | `DateOnly` | `moscowDateFromUtc(value, { hideTime: true, ... })` | `DateMsk` | **писать** `DateTimeInUtc` (временно) |

Почему так:

- **`moscowDateFromUtc` на дате без времени вреден:** он дописывает `Z`, переводит в Москву и показывает
  выдуманное «03:00».
- **`columnType: DateTimeInUtc` на настоящем `DateOnly` вреден:** страница перекрывает тип с бека (настройка
  страницы применяется последней), и «Сегодня 02.10» уходит на бек как `01.10 21:00Z … 02.10 20:59Z` вместо
  `02.10 00:00 … 23:59`. Бек сравнивает даты без времени и может взять вчерашний день (проверено в Network,
  2026-10-02).
- **Исключение `CurrentDueDate` (TM-8030):** бек объявил `DateOnly`, а шлёт `…T22:00:00Z`. Без
  `columnType: DateTimeInUtc` «Сегодня» уходит без перевода (`2026-10-13T00:00:00.000`), и запись `22:00Z`,
  показанная как «14 октября», находится по «Сегодня» 13.10. С ним — границы с `Z`
  (`>=2026-10-12T21:00:00.000Z AND <=2026-10-13T20:59:59.999Z`). Проверено в Network, 2026-10-13.
- **`DateMsk` на `DateOnly`** для запроса ничего не меняет (перевода нет), нужен ради кнопок «Сегодня/Неделя…»:
  они берут число по Москве. Разница видна, когда у пользователя и в Москве разные сутки (23:30 по UTC+2 — в Москве
  уже следующий день). Решение TM-8086: ставить, чтобы все даты таблицы вели себя одинаково (аналитика: МСК).

Что происходит при выборе «Сегодня»:

1. Окно фильтра подставляет число: по Москве, если `filter: DateMsk`, иначе по часам браузера.
2. Выбор записывается в стор таблицы (`setFilter`), там строится строка запроса (`createFilterQuery` →
   `createQueryFromSearchDate`). **Здесь** даты переводятся в UTC — только если `columnType === DateTimeInUtc`;
   `DateMsk` тогда решает, от московской или браузерной полуночи считать.
3. Готовая строка уходит в запрос `getXxxTableBody`, поле `filter` (видно в Network).
4. Бек сравнивает записи с границами из строки. Про `DateMsk` и `columnType` он ничего не знает.

## 6. Ловушки

- **Прочерк вместо компонента** — `formatter` вернул `""`. Таблица проверяет пустоту раньше, чем `Component`.
- **Подсказка не совпадает с ячейкой** — `Component` рисует одно, а `formatter` (свой или из заготовки) даёт
  другое. Подсказка всегда из `formatter`.
- **Фильтр в шапке не появился** — бек прислал `filterable: false` и `sortable: false`, или у колонки нет `filter`.
- **400 `query:filter-can-not-be-applied`** — окно шлёт операторы, которые бек не принимает. Например, `Amount`
  (заготовка для `Number`) шлёт `>=`, `<=`, а при нажатии пункта «больше/меньше» — ещё `>` и `<` (TM-8030, «№»).
- **Компонент в `filterFormatter` напрямую** — TS2322. Оборачивать в стрелку.
- **Правка в `CELL_TYPE_TO_CONFIG` ради одной таблицы** — заденет все таблицы с этим типом. Для одной таблицы —
  только `extendColumnTypeToConfig`.

## 7. Как проверить

- **Тип и флаги колонки:** Network → `getXxxTableHeader` → `meta` колонки.
- **Значение как пришло:** Network → `getXxxTableBody` → `value` ячейки (`"2024-04-18"` или с `T…Z`).
- **Что ушло на бек при фильтре:** тот же `getXxxTableBody`, поле `filter`.
- **Пояс браузера:** в консоли `Intl.DateTimeFormat().resolvedOptions().timeZone`. Разница между заготовкой
  `DateTimeInUtc` и московским `formatter` видна, только если пояс не `Europe/Moscow` (у оператора был
  `Europe/Budapest`, разница в час).

## 8. Где это в коде (`ClientApp/src/Commons/UniversalTable/`)

| Что | Файл : строка |
|---|---|
| Заготовки по типу `CELL_TYPE_TO_CONFIG` | `UniversalTableWrapper/Utils/createHeaderConfig.ts:37` |
| Склейка «заготовка + страница» (`lodash.merge`, ключ страницы — `columnId`) | `createHeaderConfig.ts:154` (`buildConfigResolver`) |
| Склейка «бек + результат выше» (результат идёт последним и перекрывает бек) | `createHeaderConfig.ts:192–211` (`createHeaderCell`) |
| Список ключей настройки колонки (`IHeaderCell`) | `UniversalTableData/Types/universalTableDataTypes.ts:92` |
| Пропсы своего компонента ячейки (`ICustomCell`) | `universalTableDataTypes.ts:65` |
| `formatter` → текст и подсказка | `UniversalTableData/Table/Body/TableCell/TableCell.tsx:69, 73` |
| Пустой текст → прочерк (раньше `Component`) | `TableCell.tsx:107` (проверка), `:156` (`Component`) |
| Когда в шапке есть окно (`hasFilter`) | `UniversalTableData/Table/Header/HeaderCell/HeaderCell.tsx:85–86` |
| `filter` → компонент окна (`filterMap`); один компонент может стоять за несколькими значениями | `UniversalTableData/Table/Header/HeaderCell/Dropdown.tsx:23–35` |
| Значение `filter` уходит в окно пропом `filterType` | `Dropdown.tsx:140`, окно «Все фильтры» — `AllFilters/AllFiltersColumnDropdown.tsx:80` |
| Список значений `FilterType` | `UniversalTableData/Types/filterTypes.ts:11` |
| Галочки + `filterFormatter` + сортировка | `UniversalTableData/Filter/PossibleValues/PossibleValues.tsx`: выбор подписей по `filterType` — `:29`, `filterFormatter` — `:70`, `Sorting` — `:75–79` (ветка TM-7585) |
| Блок сортировки и его подписи по умолчанию | `UniversalTableData/Filter/BaseFilter/Sorting.tsx:27–32`, пункты — `:55`, `:61` |
| Базовый объект подписей и исключения по колонкам | `UniversalTableData/Utils/createSortTitle.ts` |
| `columnId` → `keyValue` в фильтре | `createHeaderConfig.ts:201` → `TableHeaderRow.tsx:42` → `HeaderCell.tsx:193` → `Dropdown.tsx:145` |
| Перевод дат в UTC по `columnType` | `UniversalTableData/Utils/createQueryFromSearchDate.ts:50–57` |
| Где берутся `columnType` и `filter` для запроса | `UniversalTableData/Utils/createFilterQuery.ts:55, 68` |

## 9. Подписи сортировки (кто их задаёт)

Отдельного ключа колонки для сортировки нет. Блок сортировки рисует **сам компонент фильтра**, внутри своей
разметки. Отсюда главное следствие: **нет `filter` → нет и сортировки в шапке**, даже если бек прислал
`sortable: true`.

### Два разных «по умолчанию» — называть раздельно

Путаница в разговоре почти всегда из-за того, что словом «дефолт» называют то одно, то другое.

| Как называть | Что это | Когда срабатывает |
|---|---|---|
| **базовый объект `createSortTitle`** | «А → Я» / «Я → А» / «По умолчанию» | когда `keyValue` не совпал ни с одним исключением внутри функции |
| **значение по умолчанию параметра `sortTitle` в `Sorting.tsx`** | «По возрастанию» / «По убыванию» / «По умолчанию» | только когда фильтр **не передал `sortTitle` вовсе** |

Это не «дефолт, который можно перебить». Это два независимых источника подписей, и какой сработает — решает
фильтр, а не колонка. Значение по умолчанию параметра подставляется **строго при `undefined`**: передали объект —
пусть даже с теми же строками — и оно уже не берётся.

### Кто что передаёт

| Фильтр | Передаёт `sortTitle`? | Что видит пользователь |
|---|---|---|
| `SimpleWordFilter` (`:162`) | всегда, из `createSortTitle` | «А → Я», кроме колонок-исключений |
| `PossibleValues` при `filter: PossibleValues` (`:78`) | да, из `createSortTitle` | то же |
| `PossibleValues` при `filter: PossibleValuesNumeric` (`:78`) | нет — передаёт `undefined` | «По возрастанию» из `Sorting.tsx` |
| `AmountFilter` (`:167`), `NumberFilter` (`:96`), `SimpleFilter` (`:36`) | нет | «По возрастанию» из `Sorting.tsx` |
| `DateFilter` (`:183–188`) | **пытается, но мимо** — см. ловушку ниже | «По возрастанию» из `Sorting.tsx` |

### `keyValue` — это `columnId` с бека

`createSortTitle(keyValue)` сравнивает не какие-то свои названия, а идентификаторы колонок из ответа бека:

```
createHeaderConfig.ts:201   key: meta?.columnId
TableHeaderRow.tsx:42       keyValue={column.key}
HeaderCell.tsx:193          keyValue={keyValue}
Dropdown.tsx:145            keyValue={keyValue}   → в сам фильтр
```

Тот же идентификатор служит ключом в `extendColumnTypeToConfig` на странице. Два исключения, на фильтры не
влияют: ячейка-группировка приходит без `meta` и получает ключ `uniqueId("columnId_")` (фильтра у неё нет);
колонка, поднятая в верхнюю строку шапки, оставляет в нижней дубль с суффиксом `__noForRender` — он нужен только
для ячеек данных.

### Исключения по колонкам

Все живут внутри `createSortTitle` и подбираются по `columnId`:

| Колонка (`columnId`) | Тип с бека | Что подставляется | Зачем |
|---|---|---|---|
| `SpvDocCodePlusName` | `String` | «Сначала пустые», вторая подпись — пустая строка | нужен один пункт вместо двух |
| `Year` «Год» | `String` (окно `SimpleWord`) | «По возрастанию» / «По убыванию» | в колонке годы, буквенные подписи неверны |

**Пустая подпись скрывает пункт меню** (`Sorting.tsx:55`, `:61`). Так у `SpvDocCodePlusName` остаётся один пункт.

### Числовые подписи у колонки с галочками: `PossibleValuesNumeric`

Через `PossibleValues` идут и колонки-счётчики (`RisksCount`, `ControlProceduresCount`, `ContractsCount` в СВК:
в ячейке число, фильтр «есть / нет», нужны «По возрастанию»), и текстовые перечисления — `TaxDescription` «Налог,
сбор или страховой взнос», `CreatedByUserName` «Инспектор» (нужны «А → Я»). Значит, решение должно приниматься по
колонке, а не для всего фильтра.

Раньше (до 2026-11-16) это делал список имён колонок СВК внутри `createSortTitle`. Ревьюер попросил не привязывать
общую функцию к колонкам страниц, и в ветке TM-7585 сделано так:

```
filterTypes.ts:22   PossibleValuesNumeric = "PossibleValuesNumeric"
Dropdown.tsx:34     [FilterType.PossibleValuesNumeric]: PossibleValues   ← тот же компонент, не копия
PossibleValues.tsx:29   const possibleValuesNumeric = filterType === FilterType.PossibleValuesNumeric;
PossibleValues.tsx:78   sortTitle={!possibleValuesNumeric ? sortTitle : undefined}
страница:           extendColumnTypeToConfig: { RisksCount: { filter: FilterType.PossibleValuesNumeric } }
```

- **Приём «несколько значений `filter` → один компонент»** уже был: `Date`, `DateUtc`, `DateMsk` открывают один
  `DateFilter`, а он смотрит на проп `filterType` (`DateFilter.tsx:41`). Значение `filter` колонки приходит в окно
  пропом `filterType` и в шапке (`Dropdown.tsx:140`), и в окне «Все фильтры» (`AllFiltersColumnDropdown.tsx:80`).
- **Почему `undefined`, а не `false`:** запасные подписи `Sorting` подставляются только при `undefined`.
  `cond && sortTitle` при ложном `cond` даёт `false` — TS2322 и пропавшие пункты меню (проверено запуском).
- **Заготовка по типу** `ConstantValues` осталась `PossibleValues`. Новая колонка-счётчик по-прежнему получит
  «А → Я», пока страница не укажет `PossibleValuesNumeric`, — но теперь это видно в настройке таблицы, а не
  спрятано в общей функции.
- Колонки СВК, где стоит `PossibleValuesNumeric`: `SvkContractsTable` и `SvkControlProceduresTable` — `RisksCount`;
  `SvkRisksTable` — `ControlProceduresCount`, `ContractsCount`.

**Чего нет:** ключа с самими строками подписей в настройках колонки (`IHeaderCell`). Выбрать «буквенные или
числовые» у колонки с галочками можно через `filter`; любые другие строки — только правкой `createSortTitle`.

### Ловушка: подписи `DateFilter` до меню не доходят

```tsx
// DateFilter.tsx:183–188 — так НЕ работает
return <Sorting {...{ sortUpTitle, sortDownTitle, sortDefaultTitle }} {...props} />;
```

`Sorting` читает один проп-объект `sortTitle`, а здесь передают три отдельных пропса. Лишние пропсы при
раскрытии объекта в JSX TypeScript не ругает, поэтому код собирается, а строки «Сначала старые» / «Сначала новые»
никуда не попадают — колонки с датами показывают «По возрастанию» / «По убыванию». На master то же самое.
Правильно: `<Sorting {...props} sortTitle={{ sortUpTitle, sortDownTitle, sortDefaultTitle }} />`.

## Не выяснено

- `DateTimeParser.TryParseDateInKnownFormats` (`Disclosure.Common`) знает только `dd.MM.yyyy` и `d/M/yyyy`.
  Какую строку получает `ApplyFilters` в `DemandInquiriesTableProvider` после разбора запроса, по коду не видно.
  Если формат не подходит — разбор вернёт `null`, и `continue` молча пропустит фильтр. Проверять на стенде:
  фильтр «Создано» должен реально отбирать строки.
