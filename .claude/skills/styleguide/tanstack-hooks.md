# Хуки TanStack Query

Конвенция проекта (оператор поправлял несколько раз на TM-7734, TM-7613, TM-8101).
Устройство самих запросов — ключи, сброс кеша, `meta`, запросы таблиц УТК — в скилле `/tanstack-query`.

**Эталоны** (`ClientApp/src/Modules/FnsInteraction/Pages/OilGasFlow17/Hooks/`):
- `useOilGasFlow17Card.ts` — `useQuery` плюс `useMutation` в одном хуке страницы.
- `useOilGasFlow17Form.ts` — `useMutation` плюс императивный `queryClient.fetchQuery` в функции.

## Главные правила

- **Все сетевые запросы — через TanStack Query.** Прямой `await client.xxx(...)` в компоненте или
  в обработчике — нарушение стайлгайда: запрос оформляется `useQuery`/`useMutation` внутри хука
  (подтверждено оператором 2026-09-29 на TM-7613).
- **Один хук на страницу.** Все запросы страницы — в ОДНОМ хуке (`useXxxCard`/`useXxxForm`/
  `useUploadDocumentImage`), не раскладывать по отдельным файлам-хукам на каждый запрос.
- **Хук — только для компонента-части страницы, не для кнопки** (оператор сказал прямо 2026-11-18,
  TM-8101). Граница: страница, её футер, сайдпейдж, секция — часть страницы, им хук положен.
  Кнопка и прочий листовой элемент управления хука не получают: я завёл `useAcceptRequestButton`
  и `useResponseRequiredButton` для двух кнопок 13 сценария — оператор велел удалить и оставить код
  в самих компонентах `AcceptRequestButton` / `ResponseRequiredButton`. То есть у кнопки
  `useMutation` **объявляется в теле компонента**, и это не нарушение пункта выше, а его граница.
- **Нет подходящего хука — создать новый** (оператор повторил 2026-11-18, TM-8101): у компонентов
  `DocAcceptRequest12Footer` / `DocResponseRequest12Footer` своего хука не было, я объявил мутации
  в теле компонента — оператор велел завести `Hooks/useDocAcceptRequest12Footer.tsx` и
  `Hooks/useDocResponseRequest12Footer.tsx`. В хук уходит всё, кроме разметки: мутации, цепочка
  подписания, модалка сертификата, `useMemo`-флаги кнопок и обработчики; компонент получает из хука
  готовый объект и рисует JSX. Образец деления — `RequestExtensionDateSidePage` плюс
  `useRequestExtension12DateSidePage`: интерфейс пропов экспортируется из файла компонента,
  хук его импортирует и принимает пропы одним объектом.
- **С TanStack не используем `try / catch`** (оператор сказал прямо 2026-11-19, TM-8101,
  `useSignModalLogic.tsx`). Ошибку запроса ведёт сама библиотека: колбэки `onError` / `onSettled`
  и `meta` у `useMutation` / `useQuery` плюс общий обработчик в
  `Api/QueryClient/queryClient.ts`. Оборачивать `mutateAsync` / `fetchQuery` в `try / catch` не надо.
  В `/check` и `/review` такой `try / catch` — замечание; при правке кода убирать, не добавлять.
  Следствие: если результат вызова в обработчике не нужен, брать `mutate`, а не `mutateAsync` —
  `mutateAsync` после `onError` всё равно отклоняет промис, и без `catch` это необработанная ошибка.
- **Контрпример в коде правило не отменяет.** Я нашёл в проекте `CreateOperationReport31Footer.tsx`
  и `ContractAddLinkedRiskSidePage.tsx`, где `useMutation` объявлен в компоненте, и сделал так же —
  оператор поправил. Старый код, написанный до конвенции, образцом не является.
- **Возврат — объект** с именованными членами: `return { xxxMutation, data, someFn }`.
  Не писать `return useMutation(...)` / `return useQuery(...)` напрямую.
- **`useCallback` в этих хуках не добавляют** — функции плоские (оператор явно против).
- **`organizationId: string`** (не `| undefined`), без проверок в `queryFn`/`mutationFn` по нему.

## Query (декларативно, внутри хука)

```ts
const { data: documentDpiValidation } = useQuery({
    queryKey: [queryKeys.validateDocumentDpi, organizationId, file?.fileId, file?.name],
    queryFn: () => file ? client.validateDocumentDpi(organizationId, {...}) : Promise.reject(new Error("disabled")),
    enabled: !!file && isDpiValidationEnabled,
});
```

Параметры (файл, флаг) приходят в хук аргументами. Компонент реагирует на `data` через `useEffect`
(как `useOilGasFlow17Card` на `oilGasFlow17Card`). Ключи — в `Data/queryKeys.ts`.

## Mutation

`mutationFn` — ОДИН аргумент-переменные, тело в `{ return ... }`, явный тип возврата:

```ts
const uploadStorageFileMutation = useMutation({
    mutationFn: (file: File): Promise<UploadStorageFileResponseModel> => {
        return client.uploadStorageFile(organizationId, StorageFileType.Common, true, file);
    },
});
```

Порядок свойств проверяет eslint (`@tanstack/query/mutation-property-order`): `onMutate` раньше
`onError` и `onSettled` — от него TypeScript выводит тип контекста для них.

## Императивный одноразовый запрос

Скачивание: `queryClient.fetchQuery({ queryKey, queryFn })` из `@/Api/QueryClient` в возвращаемой
функции (см. `downloadTemplate` в `useOilGasFlow17Form`).

## Грабли

`useMutation` возвращает НОВЫЙ объект каждый рендер (`return { ...result, ... }` в исходнике v5) —
весь объект мутации в депы `useEffect` класть нельзя, эффект зацикливается; стабилен только
`mutateAsync`. Но для проверки при открытии правильный путь — `useQuery` (сам гасит устаревшее
через `signal`), а не мутация в эффекте.
