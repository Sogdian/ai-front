# Селекторы zustand-стора

**Правило:** один селектор — одно значение. Каждое поле стейта и каждый action берём
**отдельным вызовом** хука стора.

## Как правильно

```tsx
const docNumber = useRequestResponseSidePageFormStore(state => state.docNumber);
const docDate = useRequestResponseSidePageFormStore(state => state.docDate);
const sum = useRequestResponseSidePageFormStore(state => state.sum);
// ...
const reset = useRequestResponseSidePageFormStore(state => state.reset);
const removeFile = useRequestResponseSidePageFormStore(state => state.removeFile);
```

## Как **не** надо (без явной необходимости)

```tsx
const { docNumber, docDate, sum, ... } = useStore(
    useShallow(({ docNumber, docDate, sum, ... }) => ({ docNumber, docDate, sum, ... }))
);
```

## Почему

1. **Количество ререндеров одинаковое** — и с `useShallow`, и с раздельными селекторами компонент
   рендерится при изменении любого выбранного поля. Разницы в скорости рендера нет.
2. **Работы на каждое изменение стора меньше:** без промежуточного объекта-корзинки и без
   поверхностного сравнения полей — просто одно сравнение по ссылке на каждый селектор.
3. **Проще читается:** каждая переменная — один явный источник в сторе.
4. **`useShallow` — обходной приём**, оправданный только когда селектор возвращает **производный**
   объект (например `state => ({ hasErrors: state.errors.length > 0, count: state.items.length })`).
   Для «взять готовые куски стора» не нужен.

## Почему это работает правильно с точки зрения ссылок

Стор на базе `fieldsStoreCreator` использует `immer` и structural sharing (повторное использование
неизменившихся ветвей). При `field.change(value)` immer пересоздаёт **только** ветку изменённого
поля, все остальные поля остаются с **теми же ссылками**.

Пример: `id.change(42)` → `state.id` новый объект, а `state.docNumber` / `state.sum` — те же ссылки.

Следствия:
- Отдельный селектор `state => state.docNumber` возвращает **ту же ссылку** до и после изменения
  `id` → zustand для этого хука ререндер не вызывает.
- `useMemo` с депой `[docNumber, ...]` при изменении `id` не пересчитывается. Мемоизация JSX
  (`docNumberField` и прочие) работает как задумано.

## Когда `useShallow` всё-таки нужен

- Селектор возвращает новый производный объект из нескольких полей:
  `useShallow(state => ({ isReady: !!state.a && !!state.b }))`.
- Селектор возвращает массив или срез с фильтрацией: `useShallow(state => state.items.filter(...))`.

## Триггеры применения

- Пишу новый компонент, который читает из zustand-стора → сразу раздельные селекторы.
- Ревью старого кода со связкой `useShallow` + выборка простых полей → предложить переписать.
- Замечание ревьюера «вынести в селекторы» — это именно про этот паттерн.

## Связанное

- Паттерн взят из TM-7654 (ветка `tm-7654-ais-doc-requests`), ревью формы `RequestResponseSidePage`.
- Стор-хелпер: `Modules/FnsInteraction/Pages/AisFoSection/Store/createFieldsStore.tsx` —
  immer и `Field<T> = { value, change }`.
- Гранулярные подписки — база, на которой работает мемоизация полей, см. `usememo.md`.
