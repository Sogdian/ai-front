# Пример дизайн-ревью: [TM-4997] Интеграция TanStack Query (гибридный подход)

> Автор документа: Галикеев Рамиль Рустамович. Отредактировано 28.10.2025, решение принято 15.10.2025.
> Сохранено 2026-09-11 как **образец оформления** дизайн-ревью в команде — структура один в один с чек-листом (`design-review-checklist.md`).
> Использовать как ориентир по объёму, тону и глубине проработки (первый повод — TM-7806, EntityPickerSidePage).

---

## 1. Контекст и масштаб решения

Ссылка на задачу: TM-4997 Интеграция TanStack Query в проект (гибридный подход) — In Progress

### Суть задачи

Сейчас загрузка данных выполняется вручную через `useEffect`, где разработчик сам управляет:
- состоянием загрузки (`setIsLoading`);
- обработкой ошибок (`try/catch`);
- перезапросами;
- кэшированием;
- хранением серверных данных в Zustand.

Это создаёт императивный код, дублирование логики и расхождение в поведении между разными модулями.

Задача — перевести загрузку данных на декларативную модель с помощью TanStack Query, чтобы:
- использовать встроенные состояния (`isLoading`, `isFetching`, `isPending`, `isError`, `error`);
- заменить флаги перезапроса на `refetchQueries`, `invalidateQueries` или `refetch`;
- централизовать обработку ошибок (тост по умолчанию, редирект на 403);
- унифицировать подход к запросам;
- поддержка кэширования.

TanStack Query позволит стандартизировать работу с серверными данными, улучшить поддержку и расширяемость приложения, а также упростить тестирование и кэширование.

Его внедрение, в конечном счете, затронет все модули, которые выполняют HTTP-запросы. Планируется поэтапный переход, начиная с ключевых разделов приложения, с целью минимизировать риски.

### Желаемый результат

- Код загрузки данных декларативный и лаконичный.
- Флаги ручного обновления отсутствуют.
- Повторные запросы выполняются через `refetchQueries`, `invalidateQueries` или `refetch`.
- Ошибки (403, тост по умолчанию) обрабатываются централизованно.
- Поведение всех экранов с загрузкой данных становится единообразным.

### Анализ альтернатив

| Вариант | Плюсы | Минусы |
|---|---|---|
| Redux Toolkit Query (RTK Query) | Централизованное состояние и DevTools; сильная типизация, встроенный кэш; развитое сообщество | Требует полной миграции на Redux, а в проекте уже используется Zustand как основное состояние |
| SWR (Vercel) | Минимальный API; отлично подходит для простых данных без мутаций | Не поддерживает централизованную обработку ошибок; меньше возможностей для кастомных meta-полей и перезапросов |
| Zustand + useEffect (ручное управление) | Нет внешних зависимостей; полный контроль над процессом | Императивная логика, дублирование try/catch и loading-флагов; нет кэширования и дедупликации; поведение запросов отличается между модулями |

**Почему TanStack Query**
- Поддерживается и развивается сообществом.
- Имеет встроенные механизмы кэширования, дедупликации и повторных запросов без дополнительной обёртки.
- Легко интегрируется с существующей инфраструктурой (HttpClient, Zustand).
- Предоставляет строгую типизацию и возможность расширения через `meta` и `queryKey`.
- Позволяет централизовать обработку ошибок, упростить тестирование и снизить количество ручного кода.
- Использование TanStack Query рекомендуется в инженерном пути (Zustand + Query).

### Что меняется

| Область | Было | Стало |
|---|---|---|
| UI-компоненты | Хранят флаги загрузки, ошибок, `useEffect` с запросами | Подписаны на `useQuery`/`useMutation`, логика запроса вынесена |
| API-вызовы | Локальные вызовы `client.method()` в компонентах через try/catch | Обёрнуты в `useQuery`/`useMutation` и QueryClient |
| Состояние | Локальное (через `useState`), через Zustand, кастомное кэширование через глобальный контекст | Управляется Query-кэшем |
| Обновление данных | Через различные флаги (костыли) | Через `refetchQueries`, `invalidateQueries` или `refetch` |
| Обработка главных ошибок | В каждом месте отдельно (try/catch) | Централизованно через глобальный обработчик |

### Риски пересечения подходов

- Возможен гибридный режим (часть модулей на `useEffect`, часть уже на `useQuery`).
- Нужно контролировать единообразие — не допускать возвращения к ручным `useEffect` в новых модулях.
- Следует синхронизировать TanStack Query с Zustand, если часть данных кэшируется в сторе.

## 2. Архитектура и устойчивость

### Граница ответственности

| Слой | За что отвечает |
|---|---|
| HttpClient | Выполняет HTTP-запросы, бросает `HttpError(statusCode)` |
| TanStack Query | Управляет асинхронным состоянием (loading/error/success), кэшем, refetch |
| UI-компоненты | Подписаны на `useQuery`, `useMutation`, рендерят состояние данных |
| Zustand (по необходимости) | Хранит локальные данные, не дублирует Query-состояния |

### Новые элементы

Добавляется централизованный `QueryClient` с глобальными обработчиками ошибок, который будет интегрирован в компонент `ApplicationDataProviders`:

```ts
new QueryClient({
    queryCache: new QueryCache({
        onError: (error: unknown, query) => {
           // здесь будет вызываться универсальный обработчик ошибки 403 и базовый тост (handleQueryError)
        },
    }),
    mutationCache: new MutationCache({
        onError: (error: unknown, _variables, _context, mutation) => {
          // здесь будет вызываться универсальный обработчик ошибки 403 и базовый тост (handleQueryError)
        },
    }),
    defaultOptions: {
        // дефолтные настройки для всех запросов
    },
});
```

### Устойчивость

- Query обеспечивает кэширование и дедупликацию.
- Меньше ручных `useEffect` → меньше утечек и гонок.
- Поведение становится предсказуемым и единообразным.

### Возможные риски

- Если часть логики кэшируется в Zustand, возможен конфликт данных → важно разделить зоны ответственности: server state → Query, client/UI state → Zustand.
- При неправильном `queryKey` возможны коллизии кэша → следует использовать строгую типизацию и именование ключей.

### Ограничения

- Не предназначен для постоянных соединений (WebSocket, SSE).
- Поведение кэша зависит от корректности `queryKey` — важно задать конвенцию именования.

## 3. План внедрения

| № | Шаг | Как | Критерий готовности |
|---|---|---|---|
| 1 | Настроить `QueryClientProvider` и глобальный `QueryClient` с обработкой ошибок | Подключить к корню приложения | Клиент настроен — указаны дефолтные настройки и есть универсальный обработчик ошибок |
| 2 | Добавить `useQuery` и `useMutation` в одном разделе на выбор | Проверка refetch и invalidate | Данные обновляются без перезагрузки страницы, есть кэширование |
| 3 | Перевести остальные API-вызовы на `useQuery` / `useMutation` | Пошагово, без поломки логики | Нет ручных запросов в коде |
| 4 | Удалить устаревшие состояния и эффекты | После подтверждения стабильности | Нет `setIsLoading` и try/catch вокруг API |

## 4. Примеры и схемы

Наглядно, как будет выглядеть базовый запрос в коде.

**Пример useQuery**

```ts
const { data, isLoading, isError } = useQuery({
  queryKey: ['inquiry', orgId, reqId],
  queryFn: () => client.getResubmissionInquiry(orgId, reqId),
});

// Пример invalidate
const queryClient = useQueryClient();
queryClient.invalidateQueries(['inquiry', orgId, reqId]);
```

**Пример useMutation**

```ts
const queryClient = useQueryClient();

const { mutate: saveInquiry, isPending } = useMutation({
  mutationFn: (values: InquiryUpdatePayload) =>
    client.updateResubmissionInquiry(values),
  onSuccess: () => {
    SingleToast.push("Изменения сохранены");
    queryClient.invalidateQueries(['inquiry', orgId, reqId]);
  },
});

// В компоненте
const handleSubmit = (values) => {
  saveInquiry(values);
};
```

**Общий пример с Zustand**

```tsx
const SomeComponent = ({ orgId, reqId }: { orgId: string; reqId: string }) => {
  const queryClient = useQueryClient();

  // Zustand для UI-фильтров и локального состояния
  const { filters, setFilters, setSelectedItem } = useSomeStore((state) => ({
    filters: state.filters,
    setFilters: state.setFilters,
    setSelectedItem: state.setSelectedItem,
  }));

  // Серверные данные через Query
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['inquiry', orgId, reqId, filters],
    queryFn: () => client.getResubmissionInquiry(orgId, reqId, filters),
  });

  const { isLoading: isDeleting, mutate } = useMutation({
    mutationFn: (itemId: string) => client.deleteInquiryItem(orgId, reqId, itemId),
    onSuccess: () => {
      // Перезапрос данных после удаления
      queryClient.invalidateQueries(['inquiry', orgId, reqId, filters]);
      // Сброс выбора
      setSelectedItem(undefined);
    },
  });

  const handleChangeFilter = (newFilters) => {
    setFilters(newFilters);
  };

  const handleUpdate = () => {
    refetch();
    // Или полностью инвалидировать кэш по ключу
    // queryClient.invalidateQueries(['inquiry', orgId, reqId, filters]);
  };

  const handleDelete = (itemId) => {
    mutate(itemId);
  };

  return (
    <div>
      <div>
        <div onClick={() => handleChangeFilter({ status: 'open' })}>
          Фильтр
        </div>
        <div onClick={handleUpdate}>Обновить</button>
      </div>

      {isLoading && <p>Загрузка...</p>}
      {isError && <p>Ошибка при загрузке</p>}

      <div>
        {data?.map((item) => (
          <div key={item.id}>
            {item.name}
            <div onClick={() => handleDelete(item.id)} disabled={isDeleting}>
              Удалить
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
```

**Схема**

Схема показывает поток ошибок: от HttpClient, через QueryClient, к глобальному обработчику, который вызывает `SingleToast` или `history.push`. Это позволяет UI оставаться декларативным и не зависеть от реализации ошибок в каждом компоненте.

Узлы схемы:
- UI-компонент (рендерит по data/error)
- `useQuery` / `useMutation` (queryKey, queryFn, meta)
- HttpClient — throws HttpError
- QueryClient (history, meta, SingleToast)
- `QueryCache.onError` / `MutationCache.onError`
- `history.push('/403')` / `SingleToast.push(...)`

**Типизация meta для useQuery / useMutation**

Чтобы `meta` в `useQuery` и `useMutation` имела единый тип и была доступна во всех обработчиках ошибок, нужно добавить расширение типов:

```ts
declare module "@tanstack/react-query" {
    interface Register {
        queryMeta: {
            errorMessage?: string;
            suppressGlobalError?: boolean;
        };
        mutationMeta: {
            errorMessage?: string;
            suppressGlobalError?: boolean;
        };
    }
}
```

## 5. Итоги

- Все серверные запросы переводятся на TanStack Query.
- Глобальные ошибки (403, 500?) обрабатываются централизованно.
- Для обновления данных — `refetchQueries`, `invalidateQueries` или `refetch`.
- Ручные `useEffect`-вызовы API считаются deprecated.

### Проверка успешности

| Критерий | Чем проверяется |
|---|---|
| ✅ Отсутствие ручных запросов в компонентах | Проверяется код-ревью |
| ✅ Унифицированное поведение при 403 | В QueryClient |
| ✅ Нет дублирования загрузки данных | Проверяется по логам и devtools |
| ✅ Простая читаемость и отсутствие флагов | Проверяется на ревью кода |

### Долг / на потом

- Перевести `useRequestPageableModel` на TanStack Query с `infiniteQuery`.

**Результат:** принято 15.10.2025.

---

## Что взять из этого примера как образец

- **Разделы ровно по чек-листу**, в том же порядке и с теми же названиями.
- **Альтернативы — таблицей** «вариант / плюсы / минусы», после неё отдельный блок «почему выбрали это».
- **«Что меняется» — таблицей «было / стало»** по областям, а не сплошным текстом.
- **Границы ответственности — таблицей** «слой / за что отвечает».
- **План внедрения — нумерованной таблицей** с критерием готовности на каждый шаг.
- **Код в примерах — короткие фрагменты** на каждый ключевой случай, плюс один сводный пример «как это выглядит целиком».
- **Схема описана и словами тоже** — поток данных/ошибок перечислен узлами.
- **Итоги — списком утверждённых правил**, отдельная таблица «критерий успеха / чем проверяется», отдельный блок «долг / на потом», в конце дата принятия.
- **Отдельный блок «риски пересечения подходов»** — честно про гибридный режим, пока миграция не закончена.
