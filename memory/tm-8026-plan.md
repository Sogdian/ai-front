# TM-8026 — Ручные запросы. Перевод списка запросов на универсальную таблицу

> Рабочая заметка по задаче. Живёт до её закрытия.
> Задача: «Ручные запросы. Доработать список запросов по требованиям приказа. Перевод на УТК. Фронт».
> Ветка: `tm-8027-change-inquiries-table` (номер ветки не совпадает с номером задачи — так завёл оператор).
> План составлен 2026-09-04, работа начинается 2026-09-05.

## Что уже сделано в ветке (2026-09-04)

Маршрут списка запросов перенесён из корня `applicationRoutes` внутрь `fnsInteractionPage`
(`applicationRoutes.fnsInteractionPage.inquiriesPage`). Обновлены три обращения:
`Routing/Data/specialPath.ts` (строки 15 и 32) и `DeclarationRenderChoosePage.tsx:18`.
На регистрацию маршрута перенос не влияет — маршруты собираются рекурсивным обходом
`flattenRoutes(applicationRoutes)`. `tsc` — 0 ошибок. Не закоммичено на момент записи.

## Решение по объёму: вариант 1

Взят минимальный вариант: замена таблицы + `PageContainer` (стандарт разработки команды).
Замена `useInMemoryDataStorage` на `useInquiriesPageStore` **в объём не входит** — это хранилище
черновика формы просмотра запроса, к таблице отношения не имеет, а сам `useInquiriesPageStore`
сейчас обслуживает форму создания запроса и под форму просмотра его пришлось бы расширять.

Важно: «полный рефакторинг `useConnectTableWithPageableModel`» из отвергнутого варианта 2
отдельной работой не является — после замены таблицы этот хук просто удаляется.

## Блокер

`UniversalTableWrapper` не принимает готовые данные: `getTableHeader` и `getTableBody` —
обязательные пропсы типа `keyof ITaxmonClient`, компонент сам ходит на сервер за структурой
колонок и телом таблицы. В `ITaxmonClient` для запросов инспекторов есть только
`getInquiries(orgId, search, skip, take)` — плоский список моделей.

Методы `getInquiriesTableHeader` / `getInquiriesTableBody` **добавляет бэкенд**. Клиент
генерируется из бэка (`Reinforced.Typings`), поэтому шаг 2 начинается только после их появления.

## Шаг 1 — перевод страницы на `PageContainer` (можно делать сразу, от бэка не зависит)

Файл: `Modules/Inquiries/Pages/InquiriesPage/Containers/InquiriesPage/InquiriesPage.tsx`.

Сейчас шапка собрана вручную: `Breadcrumbs` + `PageTitle` + `Gapped` с полем поиска и кнопкой
создания запроса. Всё закрывается пропсами `PageContainer`:

- хлебные крошки и кнопка «назад» — `crumbTitle`, `staticCrumbs`, `isGoBack`, `onGoBack`;
- поиск и кнопка «Создать запрос» — `headerContent` вместе с `isRightHeaderContent`;
- `isFillContent` — чтобы пустое состояние таблицы центрировалось (понадобится и на шаге 2).

Отдельным коммитом, чтобы дифф шага 2 остался читаемым.

## Шаг 2 — замена таблицы (после появления эндпоинтов)

- **Удалить `Tables/InquiriesTable/`** целиком (88 строк) вместе с `mapInquiryModel`.
- **Удалить `Hooks/useConnectTableWithPageableModel.tsx`** (64 строки) и его экспорт из
  `Hooks/index.ts`. Хук вручную выставляет признаки загрузки, дозагрузки, пустоты и ошибки
  и сам подгружает следующую страницу по наблюдателю — всё это Wrapper делает сам
  в `useUniversalWrapperTableData`.
- **`Hooks/useInquiriesPage.ts`** — убрать `useRequestPageableModel`; тело таблицы грузит Wrapper.
  Останутся `organizationId`, `inquiryId` и работа с поиском.
- **Три кастомные ячейки** (`FormatLocalDateFromUtcRelative`, `FormatDateHideCurrentYear`,
  `HaveReplyCellComponent`) переложить в `extendColumnTypeToConfig` по типу колонки —
  сами колонки будет присылать сервер.
- **Подсветка строк по сроку ответа** (`getInquiryExpireStatus` → `rowClassName`) — в `modifyRowsData`.
  Проверить, что сервер отдаёт срок ответа и признак ответа в теле таблицы.
- **Пустые состояния** — `emptyResultComponent` вместо `EmptyResultMessage`; сообщение
  «Мы ничего не нашли по запросу» заменяется встроенным сообщением таблицы.
- **Открытие карточки** — сейчас `searchInquiry(inquiries.models, id)` ищет запрос среди
  загруженных моделей; моделей на фронте не останется, переход пойдёт по идентификатору строки
  через `onRowClickById`.
- **Чтение стора таблицы прямо в `InquiriesPage.tsx`** (`isEmptyInitialResultBody`, `isEmptyBody`)
  убрать — эти признаки выставляет Wrapper.

## Открытый вопрос к постановке

**Куда девается строка поиска.** Сейчас это отдельное поле, `query` уходит параметром
в `getInquiries`. В универсальной таблице фильтрация живёт в фильтрах колонок. Нужно решить:
переносим поиск в фильтры таблицы или оставляем отдельным полем и прокидываем в модель запроса.
Без ответа шаг 2 придётся переделывать.

## Побочный эффект

После шага 2 общий хук `Hooks/useRequestPageableModel.tsx` перестаёт использоваться в проекте —
`Modules/Inquiries/Pages/InquiriesPage/Hooks/useInquiriesPage.ts` его последнее место применения.
Удаление — на усмотрение, отдельно от этой задачи.

## Эталон

`Modules/FnsInteraction/Pages/PublishInquiriesSection/`:
- `Containers/PublishInquiriesSection/PublishInquiriesSection.tsx` — страница на `PageContainer`;
- `Tables/DocumentPublishInquiriesTable/DocumentPublishInquiriesTable.tsx` — обёртка над
  `UniversalTableWrapper` с `extendColumnTypeToConfig` и `emptyResultComponent`;
- `Hooks/usePublishInquiriesSection.ts` — данные страницы через `useQuery`, состояние таблицы
  через `tableStateHandler`.
