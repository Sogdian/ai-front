# Эталонный цикл оптимизации — кандидат A: AisRequestsContainer

> Образцовый проход baseline → фикс → замер. Используется как шаблон для остальных кандидатов.
> Файлы (актуальные пути после переименования в TM-6222 и правки 2026-10-12; в `Modules/FnsInteraction/Pages/DocRequests12/`):
> - `Containers/DocRequests12/DocRequests12ContainerComponent.tsx` (раньше `AisDocRequests/Containers/AisRequests/AisRequestsContainer.tsx`)
> - `Hooks/useAisRequests12Container.tsx` (раньше `useAisRequestsContainer.tsx`)
> - рендерится списком: `Containers/DocRequests12Page/DocRequests12Page.tsx` (`.map` по `pageStore.aisRequests`)
> - Ниже названия и номера строк в «Найденных проблемах» и в «Шаге 2» — на момент первого прохода, до переименования.

## Найденные проблемы
### Проблема 1 — inline `value={{}}` в Context.Provider (AisRequestsContainer.tsx:70)
`value={{ aisRequest, events: events.current }}` → новый объект каждый рендер → все потребители контекста (Details, Spvdok, Controls, Refuse, Documents) перерисовываются всегда.
Важно: `events` — это `useRef` (стабилен), `events.current` — EventEmitter, созданный один раз. Значит смысл value меняется только при смене `aisRequest`. Идеально под `useMemo`.

**Уточнение 2026-10-12 (по замеру в Profiler):** `useMemo` на `value` в одиночку ничего бы не дал. `Details`/`Spvdok`/`Controls`/`Refuse`/`Documents` создаются в JSX самого контейнера и не обёрнуты в `memo`, поэтому перерисовываются вместе с ним, а не из-за контекста. Настоящая причина лишних рендеров при клике на один пункт списка была другой: контейнер вызывал `useDocRequests12PageStore()` без селектора, а страница передавала ему `pageStore` пропсом — при любом действии стора перерисовывались все контейнеры списка (было 4 из 4). Закрыто через `React.memo` на контейнере + точечные селекторы + удаление пропа `pageStore`, см. запись «Лишний перерендер пунктов требования (DocRequests12)» в `react-perf-results.md` (запись 1, сверху). После этого `useMemo` на `value` и `memo` на детях — только точечный выигрыш: у тронутого пункта `aisRequest` поменялся законно, потребители обновляются так и так.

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
- [x] Проблема 1 (inline `value={{}}` в Context.Provider) — разобрана 2026-10-12 по замеру: сама по себе она не источник лишних рендеров; лишние рендеры соседних пунктов устранены `memo` на контейнере и точечными селекторами (было 4 из 4 пунктов, стало 1). `useMemo` на `value` намеренно не добавлялся. Ветка `tm-0000-perf-new-res`, номер задачи будет добавлен.
- [ ] Остаток: `useDocRequests12PageStore()` без селектора в `DocAcceptRequest12Footer` и `useAisDocRequests12Page` — отдельной задачей
- [ ] Best-practice занесён в вики
