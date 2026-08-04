# Проект: Taxmon.Front

> Профиль проекта в AI OS. **Код живёт не здесь**, а в `E:\Work\NM\taxmon\Taxmon.Front`
> (командный git-репозиторий). Этот файл — указатель и краткая карта.
> Активные задачи и цели — в `E:\Work\ai-front\memory\focus.md`.

## Где что

- **Код:** `E:\Work\NM\taxmon\Taxmon.Front`
- **Фронтенд:** `E:\Work\NM\taxmon\Taxmon.Front\ClientApp` — здесь идёт вся повседневная работа
- **Активные цели и стримы:** `E:\Work\ai-front\memory\focus.md`
- **Результаты задач:** `memory\react-base-results.md` (обычные задачи), `memory\react-perf-results.md` (цель по производительности React), `memory\js-ts-gaps-results.md` (цель по пробелам в JS/TS)
- **Стабильные ID/пути/адреса:** `E:\Work\ai-front\memory\references.md`
- **Конвенции команды по коду** — в памяти агента: стайлгайды по селекторам zustand, хукам TanStack Query, `useMemo`, чтению фичафлагов

В самом репозитории `Taxmon.Front` файлов `CLAUDE.md` и `README.md` нет — вся мета живёт здесь, в AI OS.

## Что это

Веб-приложение на ASP.NET Core (`Taxmon.Front.csproj`, `Startup.cs`, `Controllers/`, `Pages/`),
которое отдаёт одностраничное приложение из `ClientApp/`.

**Стек фронтенда** (из `ClientApp/package.json`):

| Что | Версия |
|---|---|
| React | 18.3 |
| TypeScript | 5.9, `strict: true` |
| zustand (состояние) | 4.5 |
| TanStack Query (запросы) | 5.90 |
| @skbkontur/react-ui (компоненты) | 6.1 |
| webpack (сборка) | 5.104 |

Плюс jest (тесты), storybook (витрина компонентов), less-модули (стили), eslint + prettier.

**Разделы `ClientApp/src`:** `Api`, `Commons`, `Components`, `Data`, `Domain`, `External`,
`Hooks`, `Modules`, `Routing`, `Styles`, `Types`, `Typings`, `Utils`.
Страницы и бизнес-логика — в `Modules/`, общие компоненты — в `Commons/`, модели данных — в `Domain/Models`.

## Команды

Всё запускается из `ClientApp/`:

```bash
npm start
```

| Команда | Что делает |
|---|---|
| `npm start` | локальная сборка с пересборкой на лету (`webpack serve`) |
| `npm run build` | сборка |
| `npm run check-ts` | проверка типов (`tsc`) |
| `npm run lint` | проверка линтером; `npm run lintfix` — с автоисправлением |
| `npm test` | тесты в режиме слежения; `npm run test-ci-env` — разово |
| `npm run storybook` | витрина компонентов на порту 6006 |

Продакшен-сборку локально не делаем — её показывает GitLab.

## Рабочий цикл

1. Открыть Claude Code в `E:\Work\ai-front`, добавить `E:\Work\NM\taxmon\Taxmon.Front` рабочей директорией, сказать `/start`.
2. Взять задачу → `git checkout` нужной ветки (переключение задачи = переключение ветки, не разговор по памяти).
3. По ходу правок — `/check` (незакоммиченные изменения) или `/review` (вся ветка от master).
4. Задача доведена → `/task-result` (запись в нужную копилку), затем `/commit` по явной просьбе.
5. Конец сессии → `/finish` (журнал в `memory/sessions-history.md`).

## Не выяснено

- Куда и как деплоится, какие окружения.
- Требования к версии Node и менеджеру пакетов.
- Порядок код-ревью в команде (кто ревьюер, где обсуждение).
