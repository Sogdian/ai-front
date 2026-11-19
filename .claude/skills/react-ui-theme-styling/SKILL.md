---
name: react-ui-theme-styling
description: |
  Как менять внешний вид компонентов `@skbkontur/react-ui` в Taxmon.Front: скругление, цвет иконки,
  ховер и прочие токены задаются ПЕРЕМЕННЫМИ ТЕМЫ через emotion, а не CSS-классом снаружи.
  Триггеры-симптомы: «добавил класс, скругление не поменялось»; «мой CSS на кнопку не применяется»;
  «как поменять радиус кнопки»; «как перекрасить иконку в кнопке»; «ховер иконки не работает»;
  «поменял тему, а сбросились другие стили». Решает: класс снаружи молча не применяется —
  у темы выше специфичность, и правка выглядит как «ничего не произошло».
  Разобрано на TM-7764 (`FilterTokens` в УТК).
---

# Стилизация `@skbkontur/react-ui` — через тему, а не через класс

## Правило

У компонентов `@skbkontur/react-ui` внешний вид (скругление, цвет иконки, ховер) задаётся
**переменными темы** через emotion с высокой специфичностью. Обычным CSS-классом снаружи это
**не переопределить** — класс молча не применяется, и выглядит это как «правка не сработала».

## Токены `Button`

**Радиус:** `btnBorderRadius{Small|Medium|Large}` — выбирать по РАЗМЕРУ кнопки.
`Button` по умолчанию `size="small"` (`defaultSizeValue='small'` в
`@skbkontur/react-ui/lib/size/constants.js`), поэтому без пропа `size` нужен
`btnBorderRadiusSmall`, а не `Medium`. Это частая ошибка: правишь `Medium`, ничего не меняется.

**Иконка:** цвет — `btnIconColor`, ховер — `btnIconHoverColor`. Инлайновый `color` на самой иконке
(`<IconX color={...} />`) перекрывает ховер темы — убирать, если ховер нужен.

## Как переопределять

Обернуть в `ThemeContext.Provider` со значением:

```tsx
const currentTheme = useContext(ThemeContext);

<ThemeContext.Provider
    value={ThemeFactory.create({ btnBorderRadiusSmall: "78px", btnIconColor, btnIconHoverColor }, currentTheme)}
>
    ...
</ThemeContext.Provider>
```

Два условия:
- **Расширять текущую тему** (`currentTheme` из `useContext(ThemeContext)`), а НЕ `LIGHT_THEME` —
  иначе сбросятся остальные настройки приложения.
- **Провайдер вешать точечно** вокруг нужных кнопок, а не на всё приложение.

Эталон приёма в проекте — `ThemeContextSidebarProvider.tsx`.

## Тот же принцип у других компонентов

Это общее свойство react-ui, не только кнопки. Токены `FileUploader` — в скилле
`/react-ui-fileuploader`. Реализация токенов фильтров, где это всплыло — TM-7764,
`Commons/UniversalTable/UniversalTableData/Components/FilterTokens`.
