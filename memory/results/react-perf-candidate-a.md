# Эталонный цикл оптимизации — кандидат A: AisRequestsContainer

> Образцовый проход baseline → фикс → замер. Используется как шаблон для остальных кандидатов.
> Файлы:
> - `Modules/FnsInteraction/Pages/AisDocRequests/Containers/AisRequests/AisRequestsContainer.tsx`
> - `Modules/FnsInteraction/Pages/AisDocRequests/Hooks/useAisRequestsContainer.tsx`
> - рендерится списком: `.../Containers/AisDocRequestsPage/AisDocRequestsPage.tsx:128` (`.map`)

## Найденные проблемы
### Проблема 1 — inline `value={{}}` в Context.Provider (AisRequestsContainer.tsx:70)
`value={{ aisRequest, events: events.current }}` → новый объект каждый рендер → все потребители контекста (Details, Spvdok, Controls, Refuse, Documents) перерисовываются всегда.
Важно: `events` — это `useRef` (стабилен), `events.current` — EventEmitter, созданный один раз. Значит смысл value меняется только при смене `aisRequest`. Идеально под `useMemo`.

### Проблема 2 — подписка на ВЕСЬ стор (useAisRequestsContainer.tsx:16) 🔴 глубже
`const formStore = useRequestResponseSidePageFormStore(state => state);`
Селектор возвращает весь стор → каждый `AisRequestsContainer` в списке перерисовывается на ЛЮБОЕ изменение формы (например, ввод символа в сайд-странице). `formStore` при этом используется ТОЛЬКО внутри `editDocument` (по событию), реактивная подписка не нужна.

### Мелочь — `handleTogglerIcon` пересоздаётся каждый рендер (AisRequestsContainer.tsx:46)
Значимо только если `AisRequests.Top` мемоизирован; оборачиваем в `useCallback` для чистоты.

## Шаг 1 — BASELINE (делает оператор в браузере, ДО правок)
1. Запустить ClientApp (`npm start` в `ClientApp`), открыть страницу AIS doc requests со списком из нескольких запросов.
2. React DevTools → вкладка **Profiler** → шестерёнка → включить **"Record why each component rendered"**.
3. Записать сценарий: нажать Record → **ввести символ в поле формы добавления документа** (сайд-страница) → Stop.
4. Зафиксировать: сколько `AisRequestsContainer` (и его детей) перерисовалось и почему. Ожидаемо — перерисовка ВСЕХ элементов списка из-за Проблемы 2.
5. Второй сценарий: тоггл одного элемента списка → сколько лишних рендеров соседей из-за Проблемы 1.
6. Числа записать в `react-perf-results.md`.

## Шаг 2 — ФИКС (применяется ПОСЛЕ baseline, на отдельной ветке — НЕ на tm-4297)
**AisRequestsContainer.tsx:**
```tsx
import { useCallback, useMemo } from "react";
// ...
const handleTogglerIcon = useCallback(() => {
    aisRequest.id && pageStore.toggleAisRequest(aisRequest.id);
}, [aisRequest.id, pageStore]);

const contextValue = useMemo(
    () => ({ aisRequest, events: events.current }),
    [aisRequest, events]
);
// ...
<AisRequestsContext.Provider value={contextValue}>
```
**useAisRequestsContainer.tsx — убрать реактивную подписку:**
```tsx
// было: const formStore = useRequestResponseSidePageFormStore(state => state);
// стало: брать состояние лениво внутри editDocument, без подписки
function editDocument(documentId: string) {
    const formStore = useRequestResponseSidePageFormStore.getState();
    // ...остальное без изменений
}
```
(Проверить, что стор — стандартный zustand с `.getState()`; что `editDocument` не нуждается в реактивном чтении формы — по коду не нуждается.)

## Шаг 3 — ПОВТОРНЫЙ ЗАМЕР
Повторить сценарии Шага 1. Ожидаемо:
- ввод в форму больше НЕ перерисовывает элементы списка (Проблема 2 устранена);
- тоггл элемента не дёргает потребителей контекста соседних элементов (Проблема 1).
Записать «стало» в `react-perf-results.md`. Это и есть «подтверждённое снижение» из критерия цели.

## Статус
- [x] Baseline снят (React DevTools Highlight updates + Profiler)
- [x] Фикс применён — Проблема 2 (`getState()` вместо подписки на весь стор)
- [x] Повторный замер: было — перерисовывался весь список пунктов; стало — 0 лишних. См. `react-perf-results.md` (запись 1)
- [ ] Проблема 1 (inline `value={{}}` в Context.Provider) — отложена, следующий заход
- [ ] Best-practice занесён в вики
