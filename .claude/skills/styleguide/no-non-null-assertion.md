# Запрет `!` (non-null assertion)

Восклицательный знак («значение точно есть») в аргументе запроса писать нельзя.
Так оператор поправил мой код в TM-8101 (2026-11-18, `DocAcceptRequest12Footer`):

```ts
// нельзя
const requestId = requestModel?.disclosureObjectParameters?.demandInquiryObjectParameters!.requestId;
mutationFn: (): Promise<File> => {
    return client.generateDemandReplyProtocolFile(organizationId, requestId!);
}

// как надо
const requestId = requestModel?.disclosureObjectParameters?.demandInquiryObjectParameters?.requestId;
mutationFn: (): Promise<File> => {
    return requestId
        ? client.generateDemandReplyProtocolFile(organizationId, requestId)
        : Promise.reject(new Error("requestId is required"));
}
```

Две части правила:
- **Необязательную цепочку писать до конца** — `?.` на каждом шаге, а не `?.a?.b!.c`.
- **Перед запросом значение проверять**, и в ветке «нет значения» возвращать
  `Promise.reject(new Error("<имя> is required"))`.

## Почему

`!` отключает проверку типов, но не меняет поведение в рантайме: если значения нет, запрос уйдёт
с `undefined` в адресе и упадёт на бекенде непонятной ошибкой. Явная проверка даёт понятную ошибку
и попадает в общий перехватчик TanStack как обычный отказ мутации. Правило
`@typescript-eslint/no-non-null-assertion` в проекте включено предупреждением, то есть команда
к нему и ведёт.

## Как применять

- Писать так сразу в новом коде и в строках, которые переношу.
- **Скопированные параметры остаются как были.** Оператор уточнил (2026-11-18): если я вынес код
  в новую функцию, но аргументы перенёс один в один — `file.id!`, `file.contentUrl!`, `file.name!`
  в `loadDocumentContent` — то так и оставляем. Функция новая, а параметры просто скопированы,
  переписывать их не надо. Правило про проверку касается значений, которые я подставляю сам.
- **Старые `!` рядом не трогать.** Оператор сказал прямо (2026-11-18): изменения точечные — если
  `requestId!` лежит в коде, который я по задаче не правлю, он остаётся как есть. Исправлять весь
  файл «раз уж открыли» не надо.
