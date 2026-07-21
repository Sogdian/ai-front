---
name: storybook-story
description: Создать Storybook-story для React-компонента в проекте Taxmon.Front. Триггеры — /storybook-story, «напиши/добавь сториз для компонента», «опиши компонент в сторибуке», «сделай сторибук для». Проект — `E:\Work\NM\taxmon\Taxmon.Front\ClientApp`, конвенции команды описаны ниже.
---

# /storybook-story — создание Storybook-story по конвенциям Taxmon.Front

## Когда вызывать
- Явно: «напиши сториз для X», «опиши компонент X в сторибуке», «добавь storybook для X», `/storybook-story`.
- Автоматически: если оператор пишет новый переиспользуемый UI-компонент (в `Components/`, `Commons/`) и по контексту логично покрыть его сторибуком.

## Где живут story-файлы (важно!)
Все сториз в этом проекте лежат ТОЛЬКО в `E:\Work\NM\taxmon\Taxmon.Front\ClientApp\src\Commons\Storybook\`.
Это задано в `.storybook/main.ts`:
```
stories: ["../src/Commons/Storybook/**/*.mdx", "../src/Commons/Storybook/**/*.stories.@(js|jsx|mjs|ts|tsx)"]
```
Не создавай story-файлы рядом с компонентом — сторибук их не подхватит.

## Структура папки для нового компонента
```
src/Commons/Storybook/Components/<ComponentName>/
  └── <ComponentName>.stories.tsx
```
Если сториз требуют вспомогательные данные — рядом можно создавать `.ts`-файлы с моками (как `addAisRequests.ts` в `AisRequestsContainer/`).

## Шаблон файла (по конвенции проекта)

```tsx
import React from "react";

import { LIGHT_THEME, ThemeContext } from "@skbkontur/react-ui";
import type { Meta, StoryObj } from "@storybook/react";

import { <ComponentName> } from "@/Modules/.../<ComponentName>";

/** Meta */

const meta: Meta<typeof <ComponentName>> = {
    title: "Modules/<ModuleName>/Components/<ComponentName>",   // путь в сайдбаре
    component: <ComponentName>,
    tags: ["autodocs"],                                         // ← ВСЕГДА, иначе Docs не сгенерится
    parameters: {
        layout: "padded",   // "centered" для карточек, "padded" для широких, "fullscreen" без отступов
    },
};

export default meta;

/** Story */

const storyDecorators = [
    (Story: React.FC) => (
        <ThemeContext.Provider value={LIGHT_THEME}>
            <div style={{ width: "840px" }}>
                <Story />
            </div>
        </ThemeContext.Provider>
    ),
];

type Story = StoryObj<typeof <ComponentName>>;

export const Basic: Story = {
    args: {
        /* пропсы для этой сториз */
    },
    decorators: storyDecorators,
};
```

## Правила заполнения

### `title`
Отражает реальный путь компонента в исходниках. Формат: `Modules/<Module>/Components/<Component>` или `Modules/<Module>/Containers/<Container>`. Существующие сториз для ориентира:
- `Modules/AisDocRequests/Components/AisRequest/Containers/AisRequests/AisRequestsContainer`
- `Modules/FnsInteraction/Components/AttributeBlock`

### `tags: ["autodocs"]` — обязательно
В конфиге стоит `autodocs: "tag"` — Docs генерируется ТОЛЬКО для сториз с этим тегом. Без него не будет автогенерённой страницы документации с таблицей пропсов.

### `parameters.layout`
- `"centered"` — компонент по центру, вокруг фон. Для карточек, модалок, мелких блоков.
- `"padded"` — с отступами, во всю ширину. Для футеров, длинных форм, широких элементов.
- `"fullscreen"` — без отступов вообще. Для страниц целиком.

### Декораторы — минимум необходимого
Декоратор должен воспроизвести всё, от чего компонент внешне зависит:
- **`ThemeContext.Provider` + `LIGHT_THEME`** — почти всегда нужно (@skbkontur/react-ui-компоненты требуют).
- **`<MemoryRouter>`** — если компонент внутри использует `useParams`, `useHistory`, `<Link>` и т.д. Пример — `AisRequestsContainer.stories.tsx`.
- **Фиксированная ширина** через `<div style={{ width: "..." }}>` — если компонент разъезжается на всю ширину или наоборот сжимается.
- **Мокированные стор-провайдеры** — только если совсем без них не обойтись. Лучше подумать, нельзя ли перенести зависимость в проп.

### Колбэки в `args`
В проекте не используется `@storybook/test` (`fn()`-actions). Пиши обычные no-op стрелки:
```ts
const commonHandlers = {
    onSend: () => { /* preview only */ },
    onDeleteDraft: () => { /* preview only */ },
};
```

### Сториз — одно состояние = одна сториз
Названия — `PascalCase` (`Basic`, `WithDeleteDraft`, `SendDisabled`, `AutosavePending`). Не пиши в один `args` сразу все возможные комбинации — пусть пользователь через Controls их сам пощёлкает.

### Комментарии-описания
Каждой значимой сториз — короткий JSDoc-комментарий сверху. Он попадёт в Docs как описание карточки:
```ts
/** Автосохранение — статус «Сохраняем изменения» (Pending). */
export const AutosavePending: Story = { ... };
```

## Что покрывать
- **Basic / Default** — минимальный набор пропсов, только обязательные.
- **Все булевые пропсы** — по одной сториз с включённым (`disabled`, `loading`, `error`, `sticky` и т.д.).
- **Все значимые enum-состояния** — если проп-статус, показать каждое (Pending / Success / Error).
- **Комбинация всего** — «FullFeatured», чтобы дизайнер видел компонент в максимально насыщенном виде.

Не покрывать сториями промежуточные комбинации — их можно проверить через Controls.

## Запуск и проверка
1. `npm run storybook` в `E:\Work\NM\taxmon\Taxmon.Front\ClientApp` — открывает http://localhost:6006/.
2. Найти компонент в левом сайдбаре по `title`. Проверить, что появляется отдельная запись **📄 Docs** (если её нет — забыт `tags: ["autodocs"]`).
3. Пощёлкать сториз, покрутить `Controls`, убедиться что компонент отрисовывается корректно во всех состояниях.
4. `npx tsc --noEmit -p tsconfig.json` — проверить типы.

## Образцы в проекте (смотреть ПЕРЕД созданием нового)
- `src/Commons/Storybook/Components/AisRequestsContainer/AisRequestsContainer.stories.tsx` — с роутером и мок-данными.
- `src/Commons/Storybook/Components/AttributeBlock/AttributeBlock.stories.tsx` — с `autodocs`-тегом.
- `src/Commons/Storybook/Components/FnsCreateDisclosureFooter/FnsCreateDisclosureFooter.stories.tsx` — свежий пример, много сториз для одного компонента (Basic / SendDisabled / AutosavePending / AutosaveSuccess / WithDeleteDraft / Sending / FullFeatured).

## Частые ошибки
- Забыл `tags: ["autodocs"]` → нет вкладки Docs.
- Положил файл рядом с компонентом (не в `src/Commons/Storybook/`) → сторибук не подхватит.
- Компонент использует `useParams`, а декоратор без `<MemoryRouter>` → крашится.
- Слишком много `Story`-ей ради разных комбинаций одного и того же → лучше через Controls.
