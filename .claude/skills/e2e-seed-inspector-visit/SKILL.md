---
name: e2e-seed-inspector-visit
description: |
  Как подложить в e2e-тест (`Taxmon.FunctionalTests`, Playwright) посещение инспектора, чтобы оно
  появилось в календаре «Активность инспектора на витрине» и на странице «Активность инспектора»
  раздела «Диагностика». Применять, когда тест зависит от данных об активности инспектора и не может
  надеяться, что они уже есть на стенде. Триггеры-симптомы: «за вчера нет посещений инспектора»
  (тест пропущен или упал); «хочу засетить посещение инспектора в базе»; «в какой базе лежит
  активность инспектора»; ошибка `Table default.otel_logs does not exist. Maybe you meant taxmonLogs.otel_logs`
  (UNKNOWN_TABLE, код 404). Решает: данные лежат не в основной базе, а в ClickHouse в таблице событий
  `otel_logs`, и без имени базы и всех ключей запись календарь не увидит. Разобрано на TM-5762 (2026-11-23).
---

# Подложить посещение инспектора в e2e-тест

## Проблема
Календарь и страница активности инспектора читают журнал посещений, а он хранится не в Postgres
основной базы, а в **ClickHouse**, в таблице событий. Чтобы тест календаря не зависел от того, заходил
ли инспектор на стенд вчера, запись надо вставить самому перед тестом и удалить после него.

## Откуда это известно (код, не догадка)
- Календарь: `useCalendarData.tsx` → `client.getAggregatedAuditData` → `AuditLogController.GetAggregatedAuditData`
  → `AuditLogProvider.GetAggregated` → `AuditLogDataBaseRequester.GetAggregatedLog` (ClickHouse).
- Страница активности: тот же `AuditLogDataBaseRequester.GetAuditLog`.
- Имена таблицы, колонок и ключей: `Taxmon.Audit/Common/HardCodeProvider.cs`, `ClickHouseDbScheme.cs`.
- Событие пишется `InspectorPageVisitBusinessEvent` (`Taxmon.Api/OpenTelemetry/Events/`), имя `InspectorPageVisit_v01`.

## Что должно быть в записи
Таблица `taxmonLogs.otel_logs` (**имя базы обязательно**: без него ClickHouse ищет в `default`).
Запрос приложения отбирает строки по `PREWHERE`, поэтому нужны **все** ключи в `LogAttributes`:

| Колонка / ключ | Значение |
|---|---|
| `Timestamp` | момент визита (из него считается `TimestampTime`, проверено: заполняется само) |
| `ServiceName` | `Taxmon.Api` |
| `LogAttributes['EventName']` | `InspectorPageVisit_v01` (в запросе `startsWith(..., 'InspectorPageVisit')`) |
| `LogAttributes['OrgId']` | id организации, **нижний регистр, с дефисами** |
| `LogAttributes['UserFio']` | любое ФИО, оно же метка для удаления |
| `LogAttributes['InspectorPageVisit_Title']` | название посещённой страницы |
| `LogAttributes['InspectorPageVisit_URL']` | адрес страницы |

Нет любого из пяти ключей `mapContains` — календарь строку не увидит.

## Решение (эталон — `UITests/Diagnostics/Diagnostics.spec.ts`)
1. В `fixtures/clickHouseRequestFixture.ts` есть метод `executeCHQuery`: SQL уходит **телом** запроса
   на `CLICKHOUSE_HOST` с `Authorization: Basic ${CLICKHOUSE_AUTH}`. Готовый `postCHRequest` для INSERT
   не брали: он дописывает к адресу `format JSONEachRow settings ...` (как он ведёт себя на INSERT, не проверяли).
   В тесте добавить `chRequestFixture` в `mergeTests`.
2. `orgId` брать из `getOrganizationIdFromUrl(Urls.FnsInteractionOrg().Diagnostics)`.
3. `beforeEach` вставляет запись, `afterEach` удаляет:
```ts
test.beforeEach("Вставка посещения инспектора за вчера (12:00 по Москве)", async ({ executeCHQuery }) => {
    await executeCHQuery(`
        INSERT INTO taxmonLogs.otel_logs (Timestamp, ServiceName, LogAttributes)
        SELECT
            toDateTime64(toStartOfDay(now('Europe/Moscow')) - INTERVAL 12 HOUR, 9, 'Europe/Moscow'),
            'Taxmon.Api',
            map(
                'EventName', 'InspectorPageVisit_v01',
                'OrgId', '${orgId}',
                'UserFio', 'Тестовый Инспектор',
                'InspectorPageVisit_Title', 'Налог на прибыль',
                'InspectorPageVisit_URL', '/${orgId}/diagnostics'
            )
    `);
});

test.afterEach("Удаление тестового посещения инспектора", async ({ executeCHQuery }) => {
    await executeCHQuery(`
        DELETE FROM taxmonLogs.otel_logs
        WHERE ServiceName = 'Taxmon.Api'
            AND LogAttributes['OrgId'] = '${orgId}'
            AND LogAttributes['UserFio'] = 'Тестовый Инспектор'
    `);
});
```
4. Страница открывается лениво, когда тест запросит фикстуру `diagnosticsPage`; `beforeEach`, который её
   не запрашивает, сработает раньше — календарь загрузится уже с записью.

## Проверка
- На странице «Активность инспектора» появилась строка «Вчера в ЧЧ:мм / название / ФИО» (проверено на стенде 2026-11-23).
- Ручной SELECT по тем же условиям `PREWHERE` (см. `AuditLogDataBaseRequester.PreWherePart`): за вчера `Count >= 1`.

## Заметки и ловушки
- **Метка для удаления — `UserFio`, а не URL.** URL посещения (`/<orgId>/diagnostics`) — обычный адрес,
  такой же может быть у настоящего посещения; удалять по нему нельзя. `UserFio` вместе с `OrgId` — безопасно.
  Если в этой организации появятся другие тесты с записями — у каждого своё ФИО.
- **Час в подписи зависит от пояса компьютера.** Вставляли 12:00 по Москве, оператор в UTC+1 видит «Вчера в 10:00».
  День остаётся «вчера» в поясах от Москвы до UTC+1; для других поясов день может сдвинуться, полдень выбран как запас.
- Календарь считает день по поясу браузера (`getTimezoneOffset`), тест — `subDays(new Date(), 1)` в поясе запускающей машины.
- Без `afterEach` запись копится: каждый прогон добавляет строку, число в календаре в общей организации растёт.
- **Не проверено:** права пользователя ClickHouse на `DELETE` (при отказе `executeCHQuery` покажет текст ответа,
  `afterEach` упадёт); отдельная проверка DDL `taxmonLogs.otel_logs` не делалась (по факту `TimestampTime` заполняется сам).
- Схема на других стендах/окружениях (`CLICKHOUSE_HOST` бывает разным) не проверялась: имя базы `taxmonLogs`
  подсказал ClickHouse в ошибке на текущем стенде.
- Тесты запускает оператор; я проверяю только `prettier`, `eslint`, `tsc --noEmit -p .` (правило в `CLAUDE.md`, раздел «ПРОЕКТ: Taxmon.Front»).
