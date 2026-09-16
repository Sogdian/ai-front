# TM-0000 — прямое подключение локального фронта к тестовому стенду (ветка `tm-0000-test-web-proxy`)

> Рабочая заметка по разбору ветки от 2026-08-13. Живёт до закрытия задачи; итог — в `react-base-results.md`.

## Задача

Задавать в `.env` адрес стенда, например `STAND_URL=https://taxmon.testkontur-dev1.ru`, и запускать только
`start_react_app.cmd`. Прежний порядок — запуск `start_debug_front.cmd`
(`E:\Work\NM\taxmon\.scripts\taxmon\launching`), который поднимал локальный ASP.NET и перенаправлял запросы
на площадку из `taxmon.front.settings.local.json` (`E:\Work\NM\taxmon\Taxmon.Front\bin\Debug\settings`,
блок `TaxmonSettings`: `UseLocalHost: false`, `ZoneName: "taxmon-dev1"`).
Итоговый адрес локального фронта — `https://localhost.testkontur.ru:3000/<orgId>`.

## Что в ветке

Один коммит `46ab503672` «[TM-0000] feat: add fron proxy», два файла:

- `ClientApp/package.json` — скрипт `"start:stand": "webpack serve --env stand"`;
- `ClientApp/webpack.config.js` — `module.exports` стал функцией `(env) => ...`: без `--env stand` отдаёт
  прежний конфиг, со `--env stand` читает `process.env.STAND_URL`, ставит
  `devServer.host = "localhost.testkontur.ru"` и добавляет прокси на `/api`, `/files`, `/knowledge`.

Незакоммиченное: выравнивание отступа у `start:stand` в `package.json`.

## Проверенные факты

**Версии прокси-слоя.** `webpack-dev-server@5.2.3` объявляет зависимость `http-proxy-middleware: ^2.0.9`,
резолвится **2.0.10** (проверено `require.resolve` от пакета wds). То есть в проекте прокси-слой **v2**,
а не v3.

**Как v2 читает обработчики событий** — `node_modules/http-proxy-middleware/dist/_handlers.js:24-40`:
```js
const proxyEventsMap = { error: 'onError', proxyReq: 'onProxyReq', proxyRes: 'onProxyRes', ... };
```
Имена только с префиксом `on`. Форма `on: { proxyReq }` — это **v3**, в v2 она молча игнорируется.
Схема wds не отсекает лишний ключ: `lib/options.json`, `definitions.Proxy` — массив произвольных объектов.
wds просто передаёт объект в `createProxyMiddleware(proxyConfig)` (`lib/Server.js:2257-2276`).
Ключ `context` — наоборот, синтаксис v2, и для установленной версии он верен.

**Пути, по которым фронт ходит на бэкенд** (список префиксов в прокси полон):
- `/api` — весь клиент: `new TaxmonClient(browserFetchWithPolyfill, "/")`
  (`src/Commons/ApplicationContexts/ApplicationProviders.tsx:15`), методы строят `api/...`
  (`src/Domain/TaxmonClient.ts`), склейка — `HttpClient.url()`;
- `/files` — ссылки на скачивание (шаблоны excel в СВК, вложения);
- `/knowledge` — база знаний, `src/Commons/Sidebar/Sidebar.tsx:80`.

Других корневых путей в `src` нет. Вебсокетов и SSE в коде нет (`EventSource`/SignalR не используются,
`event-source-polyfill` — транзитивный пакет), поэтому `ws: true` прокси не нужен.

**`index.html` серверных вставок не содержит** (`ClientApp/public/index.html` — чистый шаблон
HtmlWebpackPlugin), локальный ASP.NET для отдачи страницы не требуется.

**Обычный `npm start` новым режимом не задет.** Вызов конфига без `--env stand` в отдельном процессе:
`devServer.host` не переопределён, `proxy` отсутствует. Общий объект `config` мутируется только внутри
stand-ветки, а webpack вызывает функцию конфига один раз за процесс.

**Отсутствие `STAND_URL`** приводит к понятной ошибке до старта, а не к падению внутри прокси.

**Сертификат dev-сервера** — `E:\Work\NM\taxmon\.secrets\aspnetapp.pfx`: `Subject: CN=localhost`,
расширения SAN нет вовсе, годен до 25.11.2026. Для адреса `https://localhost.testkontur.ru:3000`
имя не совпадает.

**Переменные окружения.** `require("dotenv/config")` в `webpack.config.js:3` был и раньше, `dotenv@10`.
`.env` в `.gitignore`; в `.env.example` — единственная строка `NODE_ENV=development`.

## Замечания по ветке

1. 🔴 **Заголовки Origin/Referer не подставляются.** `on: { proxyReq }` — форма v3, установлена v2
   (см. выше). Запуск не падает, заголовки просто остаются от `localhost.testkontur.ru:3000`
   (`changeOrigin` меняет только `Host`). Если BFF стенда проверяет Origin/Referer у мутирующих запросов,
   POST/PUT будут отбиваться, а причина по симптомам не читается. Имя опции для v2 — `onProxyReq`.
2. 🟡 **`.env.example` не дополнен** переменной `STAND_URL` — она есть только в тексте исключения.
3. 🟡 **Сертификат на `CN=localhost`** — браузер предупредит о несовпадении имени; до принятия исключения
   не поднимется и соединение HMR (wss на тот же хост).
4. 🟡 **Новый порядок запуска нигде не описан** — ни README для `ClientApp`, ни упоминания скриптов
   `start_debug_front.cmd` / `start_react_app.cmd` в `*.md` репозитория. Знание живёт только в комментарии
   внутри `webpack.config.js`.

## Не проверено

Утверждение из комментария в конфиге, что кука `auth.sid` приходит с `Domain=.testkontur.ru` и потому
валидна на `localhost.testkontur.ru`. На этом держится вся схема: если домен куки окажется узким
(например `Domain=taxmon.testkontur-dev1.ru`), запросы через прокси пойдут без авторизации.
Проверяется только на стенде — открыть инструменты разработчика после логина и посмотреть атрибуты куки.
