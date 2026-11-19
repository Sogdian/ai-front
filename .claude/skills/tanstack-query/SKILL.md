---
name: tanstack-query
description: Как в Taxmon.Front работают запросы через TanStack Query 5 — общие настройки клиента, ключи запросов, хуки страниц, мутации, сброс кеша после изменений, обработка ошибок через meta, запросы таблиц УТК и панель разработчика TanStack. Триггеры — «как написать запрос», «как сделать мутацию», «куда положить ключ запроса», «после создания/удаления список не обновился», «данные обновляются только через 3 минуты», «что значит Stale / Fresh / Disabled в Devtools», «почему в ключе null», «как показать ошибку запроса», «как отключить глобальную модалку ошибки», «запрос не должен уходить, пока нет параметра», «прямой await client.xxx в компоненте». Прецеденты — TM-8093 (перевод модуля Svk), TM-8374 (вкладки периода СВК не обновлялись).
---

# TanStack Query в Taxmon.Front

> **Презентация по этому скиллу:** [TanStack Query в Taxmon.Front](https://claude.ai/artifact/BP9QcrTUzRKPcQE1TwiLiF), соответствие разделов слайдам — в конце файла.
> **Правило:** меняешь содержание скилла — в той же сессии обнови затронутые слайды.

Версия: `@tanstack/react-query` 5.90, плагин eslint `@tanstack/eslint-plugin-query` 5.91.
Все пути ниже — от `ClientApp/src/`.

## 1. Картина целиком

TanStack Query — это **кеш ответов сервера**. Компонент не «делает запрос», а говорит:
«мне нужны данные с таким-то ключом». Библиотека сама решает, взять их из кеша или сходить на бек.

```
 компонент ──► хук страницы (useXxxPage)
                    │
                    ├─ useQuery({ queryKey, queryFn, ... })  ── читать данные
                    ├─ useMutation({ mutationFn, onSuccess }) ── изменить данные
                    │        └─ onSuccess → invalidateQueries(ключ) ── «эти данные устарели»
                    ▼
               QueryClient (один на приложение)
                 ├─ кеш: ключ → ответ, время загрузки, статус
                 ├─ общие настройки (staleTime, retry…)
                 └─ общий обработчик ошибок (meta → модалка / страница ошибки / редирект)
```

Где это подключено:

| Что | Файл : строка |
|---|---|
| Единственный `queryClient` и общие настройки | `Api/QueryClient/queryClient.ts:5–25` |
| Провайдер на всё приложение | `Commons/ApplicationContexts/ApplicationDataProviders.tsx:13` |
| Общий обработчик ошибок | `Api/QueryClient/errorHandler.ts` (`handleGlobalError`) |
| Тип `meta` для всех запросов и мутаций | `Typings/react-query.d.ts:4` |
| Правила eslint | `.eslintrc.json:12` (`plugin:@tanstack/query/recommended`), `:40–42` |

## 2. Общие настройки клиента

`Api/QueryClient/queryClient.ts:13–20`:

| Настройка | Значение | Что значит простыми словами |
|---|---|---|
| `staleTime` | 3 минуты | столько времени ответ считается **свежим**: повторный заход на страницу берёт его из кеша и на бек не идёт |
| `refetchOnMount` | `true` | если ответ уже **устарел**, при появлении компонента на экране запрос уйдёт заново |
| `refetchOnWindowFocus` | `false` | возврат во вкладку браузера запрос не повторяет |
| `refetchOnReconnect` | `false` | восстановление сети запрос не повторяет |
| `retry` | `false` | при ошибке запрос не повторяется (у таблиц УТК — своё правило, раздел 7) |
| `gcTime` | не задан → 5 минут | сколько ответ живёт в кеше после того, как его перестали показывать |

**Главное следствие:** изменили данные на беке (создали, удалили, отредактировали) — кеш об этом
не знает. Три минуты страница будет показывать старое, если не сбросить кеш вручную (раздел 5).

## 3. Ключ запроса

Ключ — это массив. По нему кеш различает ответы. Правило: **в ключ входит всё, от чего зависит ответ**.

```ts
// Modules/Svk/Pages/SvkPeriodPage/Hooks/useSvkPeriodPage.tsx
queryKey: [svkQueryKeys.getSvkPeriodPageTabs, organizationId, year, quarter],
```

Поменялся `quarter` → другой ключ → другая запись в кеше → новый запрос. Забыли положить параметр
в ключ → при смене параметра покажется ответ от старого.

**Первый элемент — строка-имя из файла ключей модуля:**

| Модуль | Файл ключей |
|---|---|
| Svk | `Modules/Svk/Data/queryKeys.ts` (`svkQueryKeys`) |
| OilGasFlow17 (эталон) | `Modules/FnsInteraction/Pages/OilGasFlow17/Data/queryKeys.ts` |

Оформление: объект `as const`, значение — строка в стиле `"get-svk-contract-card"`. JSDoc у ключей допустим.
Если ключом пользуются несколько страниц модуля — файл лежит в `Modules/<Модуль>/Data/`, а не в папке
страницы (так сделали в TM-8374: модалки удаления живут на других страницах, чем запрос вкладок).

**Сброс работает по началу ключа.** `invalidateQueries({ queryKey: [svkQueryKeys.getSvkPeriodPageTabs] })`
задевает все записи, чей ключ начинается с этой строки, — для всех организаций, годов и кварталов.

## 4. Хук страницы: `useQuery`

Конвенция команды (полностью — в скилле `/styleguide`, файл `tanstack-hooks.md`):

- **все сетевые запросы — через TanStack Query.** Прямой `await client.xxx(...)` в компоненте или обработчике — нарушение;
- **один хук на страницу**, в нём все её запросы (`useContractDetailsPage`, `useOilGasFlow17Card`);
- хук **возвращает объект** с понятными именами, не `return useQuery(...)`;
- `useCallback` в таких хуках не ставят.

Эталон — `Modules/Svk/Pages/ContractDetailsPage/Hooks/useContractDetailsPage.tsx`:

```ts
const {
    data: contractCard,
    isLoading: isContractCardLoading,
    isError: isContractCardHeaderError,
    error: contractCardError,
} = useQuery({
    queryKey: [svkQueryKeys.getSvkContractCard, organizationId, disclosureRequest],
    queryFn: disclosureRequest ? () => client.getSvkContractCard(organizationId, disclosureRequest) : skipToken,
    meta: { showServerErrorPage: true },
});
```

### Запрос не должен уходить, пока нет параметра

Два способа, оба есть в проекте:

| Способ | Пример | Когда |
|---|---|---|
| `queryFn: x ? () => ... : skipToken` | `useContractDetailsPage`, `ViewResultExecutionSidePage` | параметр может быть `undefined`; TypeScript внутри функции уже знает, что он есть |
| `enabled: !!x` | `useOilGasFlow17Card` (`enabled: !!organizationId`), `useUniversalWrapperTableData.tsx:136` | условие не про тип, а про логику (флаг, «у таблицы нет подвала») |

Выключенный запрос в панели разработчика помечен **Disabled**, `Last updated: never`.

### Ответ нужно разложить в стор формы

`useQuery` даёт `data`, а `useEffect` по `data` кладёт поля в zustand-стор (`useOilGasFlow17Card`:
эффект по `oilGasFlow17Card` → `changeFlowFields`). Сам стор — только копия ответа, **источник — кеш**.
Не писать в стор данные, полученные мимо кеша (`await client.getXxx()` + `setXxx(...)`): при следующем
заходе на страницу кеш перезапишет стор старым ответом (TM-8374, раздел 5).

### Несколько однотипных запросов: `useQueries`

Когда число запросов зависит от данных (список карточек), `useQuery` в цикле вызывать нельзя
(правило хуков React). Пример — `Modules/FnsInteraction/Pages/FnsInteractionSection/Hooks/useFnsInteractionCardsData.ts`:
первый `useQueries` грузит зависимости, второй — по запросу на каждую видимую карточку.

## 5. Изменение данных: `useMutation` и сброс кеша

```ts
// Modules/Svk/Pages/ContractDetailsPage/Containers/ContractAddLinkedRiskSidePage/ContractAddLinkedRiskSidePage.tsx
const handleDeleteRisk = useMutation({
    mutationFn: (linkedIds: string[]) => client.deleteSvkContractCardRisks(organizationId, cardId, linkedIds),
    onSuccess: () => invalidateSvkQueryKeysCache(queryClient, "ContractRisksLink"),
});
```

**Мутация живёт в хуке, а не в теле компонента — если компонент это часть страницы.** Файл в примере выше — старый код, написанный до конвенции; образцом он не является. Своего хука нет — завести (TM-8101: для футеров сценария 12 появились `useDocAcceptRequest12Footer` и `useDocResponseRequest12Footer`). В хук уходит всё, кроме разметки; интерфейс пропов экспортируется из файла компонента, хук принимает пропы одним объектом — образец деления `RequestExtensionDateSidePage` + `useRequestExtension12DateSidePage`.

Граница правила: страница, футер, сайдпейдж, секция — часть страницы, хук положен. **Кнопка и другой листовой элемент управления хука не получают** — у них `useMutation` объявляется прямо в компоненте (TM-8101: `AcceptRequestButton` и `ResponseRequiredButton` сценария 13 остались без хуков по требованию оператора).

- `mutationFn` — **один** аргумент; тело с `return`, явный тип ответа (стайлгайд);
- порядок свойств проверяет eslint (`@tanstack/query/mutation-property-order`, `.eslintrc.json:40`): `onMutate` должен стоять раньше `onError` и `onSettled` — от него TypeScript выводит тип контекста для них;
- в компонент отдают `mutateAsync` (он стабилен между рендерами), а не весь объект мутации — объект новый каждый рендер, в зависимостях `useEffect` он зациклит эффект.

### Что значит `invalidateQueries`

Вызов **не удаляет** данные и **не обязательно** делает запрос. Он помечает записи «устарели», дальше:

| Состояние записи | Что произойдёт |
|---|---|
| запрос сейчас на экране (Observers ≥ 1) | уходит на бек сразу |
| запрос не на экране, но в кеше | ничего; уйдёт при следующем появлении (`refetchOnMount: true` + «устарел») |

Поэтому сброс можно звать **до** перехода на другую страницу (`CreateRisk`: сброс → `history.push`):
страница списка, вернувшись, сама перезапросит.

### Наборы ключей для сброса

Когда одно изменение задевает несколько экранов, набор ключей описан рядом с ключами:

```ts
// Modules/Svk/Data/queryKeys.ts
const contractRisksKeys = [ /* связь «сделка — риск»: списки, счётчики, вкладки на обеих карточках */ ];
export const invalidateSvkQueryKeysCache = (queryClient, page) => { ... };
```

Набор описывают **по связи** («сделка — риск»), а не по странице: тогда после правки обновятся
и соседние карточки (итог ревью TM-8093).

Ещё пример — `Modules/Svk/Pages/SvkPeriodPage/Utils/invalidateSvkPeriodTablesCache.ts` после копирования периода.

### Ловушка TM-8374

Вкладки периода СВК после создания и удаления карточки показывали старые счётчики до трёх минут.
Таблицы при этом были свежими — у них `staleTime: 0` (раздел 7). Устаревал запрос вкладок с общими
тремя минутами. Лечение — после создания и удаления `invalidateQueries([svkQueryKeys.getSvkPeriodPageTabs])`
во всех местах: `Create*`, `Delete*Modal`, сайдпейджи результата выполнения.

## 6. Ошибки: `meta`

Каждая ошибка запроса и мутации попадает в `handleGlobalError` (`Api/QueryClient/errorHandler.ts`).
Что он сделает, решают флаги в `meta` (тип — `Typings/react-query.d.ts`):

| `meta` | Что делает | Пример |
|---|---|---|
| `showServerErrorPage: true` | при 5xx — полноэкранная страница ошибки. **Только у запросов**, у мутаций игнорируется | карточки Svk |
| `redirectOn404: true` | при 404 — переход на `/404` | `Modules/Operations/Pages/OperationCardPage/Hooks/useGetOperationData.tsx:26` |
| `suppress403Redirect: true` | при 403 не уводить на страницу «нет доступа» | — |
| `errorMessage: "..."` или `(error) => "..."` | показать модалку с этим текстом | — |
| `suppressGlobalError: true` | модалку не показывать — ошибку обработает сам компонент | `Commons/TableDataExportButton/Hooks/useHandleTableDataExportButton.tsx:108` |

Порядок в `handleGlobalError`: сначала `handleHttpError` (`Utils/handleHttpError.ts`) — 403 уводит на `/403`
**всегда**, если не задан `suppress403Redirect`; 404 и 5xx — только по флагам. Если он ошибку не забрал,
модалка показывается только при `errorMessage`. Без `meta` и без своего `onError` обычная ошибка (400, 404,
500) попадёт лишь в консоль в режиме разработки — пользователь ничего не увидит.

## 7. Таблицы УТК — свои правила

Таблицы (`UniversalTableWrapper`) не пишут `useQuery` на странице. Запросы шапки, тела и подвала
объявляет `Commons/UniversalTable/UniversalTableWrapper/Hooks/useUniversalWrapperTableData.tsx`:

| Строка | Запрос | Хук | Ключ |
|---|---|---|---|
| `:97` | шапка | `useTableQuery` | `[getTableHeader, disclosureObjectParameters]` |
| `:111` | тело | `useInfiniteTableQuery` (`useInfiniteQuery`, страницы по 100 + 50) | `[getTableBody, disclosure..., filter, sortOrder]` |
| `:131` | подвал | `useTableQuery` | `[getTableFooter, disclosure..., filter, sortOrder]`, `enabled: !!getTableFooter` |

Отличия от общих настроек:

- `staleTime: 0, gcTime: 0` (`useTableQuery.tsx:58`, `useInfiniteTableQuery.tsx:91`), если не передан
  `isCacheRequest`. Таблица устарела сразу после загрузки и **всегда** перезапрашивается при заходе на
  страницу; после ухода её кеш удаляется. Поэтому после создания/удаления таблицу сбрасывать обычно
  не нужно — проблема, если есть, в соседних запросах (вкладки, счётчики);
- смена фильтра или сортировки = новый ключ; пока идёт запрос, показываются прошлые строки
  (`placeholderData: keepPreviousData`);
- повтор при обрыве сети: до двух раз через 2 секунды (`retry` в `useTableQuery.tsx`).

Подробно о колонках таблицы — скилл `/utk-column-config`.

## 8. Одноразовый запрос из обработчика: `queryClient.fetchQuery`

Скачать файл по клику — это не данные для показа, `useQuery` тут не нужен:

```ts
// Modules/FnsInteraction/Pages/OilGasFlow17/Hooks/useOilGasFlow17Form.ts
const downloadTemplate = async () => {
    const file = await queryClient.fetchQuery({
        queryKey: [oilGasFlow17QueryKeys.downloadTemplate],
        queryFn: () => client.downloadExcelTemplate(ExcelTemplateFileModel.OilAndGasBusinessProcessStages),
    });
    if (file) downloadBlob(file, file.name);
};
```

`queryClient` здесь импортирован из `@/Api/QueryClient`. В компонентах и хуках чаще берут его через
`useQueryClient()` — это тот же объект.

## 9. Панель разработчика TanStack

Подключена через `window.__TANSTACK_QUERY_CLIENT__` (`queryClient.ts:36`) — вкладка «TanStack Query»
в DevTools браузера.

| Что видно | Что значит |
|---|---|
| **Fresh** (зелёный) | ответ свежий, при заходе на страницу возьмётся из кеша |
| **Stale** (оранжевый) | ответ устарел; показывается, но при поводе (новый компонент на экране, сброс) уйдёт заново. Не ошибка |
| **Fetching** (синий) | запрос идёт сейчас |
| **Inactive** (серый) | в кеше, но на экране никто не читает (Observers: 0) |
| **Disabled** | `enabled: false` или `skipToken` — запрос объявлен, но не выполняется |
| `null` в ключе | в ключе лежит `undefined` — панель показывает ключ как JSON, а там `undefined` в массиве пишется `null`. Пример — подвал таблицы без `getTableFooter` |
| Observers | сколько компонентов сейчас читают этот ключ |

Кнопка **Invalidate** в панели делает ровно то же, что `invalidateQueries` в коде, — удобно проверить,
обновится ли экран после сброса.

## 10. Шпаргалка «хочу → пишу»

| Хочу | Пишу |
|---|---|
| Загрузить данные для страницы | `useQuery` в хуке страницы, ключ из `Data/queryKeys.ts` |
| Не делать запрос, пока нет параметра | `queryFn: x ? () => ... : skipToken` или `enabled` |
| Создать / изменить / удалить | `useMutation`, в компонент — `mutateAsync` |
| Обновить экран после изменения | `onSuccess` → `invalidateQueries({ queryKey: [ключ] })` или набор ключей модуля |
| Скачать файл по клику | `queryClient.fetchQuery` в функции хука |
| Полноэкранная ошибка при 5xx | `meta: { showServerErrorPage: true }` (только `useQuery`) |
| Своя обработка ошибки без модалки | `meta: { suppressGlobalError: true }` |
| Модалка с текстом при ошибке | `meta: { errorMessage: "..." }` |
| Запросы по списку | `useQueries` |
| Данные таблицы | ничего — запросы внутри `UniversalTableWrapper` |

## 11. Ловушки

- **Прямой `await client.xxx()` + запись в стор** — кеш остаётся со старым ответом и при возврате на страницу перезапишет стор (TM-8374).
- **Забыли параметр в ключе** — при смене параметра покажется ответ для старого значения.
- **После изменения ничего не обновилось** — нет `invalidateQueries`; экран ждёт конца трёх минут `staleTime`.
- **Весь объект мутации в зависимостях `useEffect`** — объект новый каждый рендер, эффект зацикливается. Брать `mutateAsync`.
- **`showServerErrorPage` у мутации** — не сработает, обработчик пропускает его для мутаций.
- **`useQuery` в цикле или по условию** — нарушает правило хуков; для списка — `useQueries`, для условия — `enabled`/`skipToken`.
- **Ждать, что сброс таблицы что-то изменит** — у таблиц УТК и так `staleTime: 0`.

## Презентация

[TanStack Query в Taxmon.Front](https://claude.ai/artifact/BP9QcrTUzRKPcQE1TwiLiF) — 15 слайдов, 2026-11-16.
Соответствие разделов слайдам: §1 → `map`; §2 → `settings`, `stale`; §3 → `key`; §4 → `hook`, `skip`;
§5 → `mutation`, `invalidate`, `case`; §6 → `meta`; §7 → `tables`; §9 → `devtools`; §10 → `cheat`; §11 → `traps`.
Номера страниц в подвалах вписаны руками: вставляешь слайд в середину — сдвигай номера у следующих.
Обновлять через инструмент Artifact по ссылке: `read` файла `project/slides/<id>.html`, правка, публикация в тот же `url`.
