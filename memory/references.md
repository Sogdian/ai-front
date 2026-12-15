# References

> Стабильные ID, пути, адреса, endpoints. Загружается ТОЛЬКО по необходимости (не при `/start`).
> **Секреты (API-ключи, пароли, токены) сюда НЕ писать** — они в `.env`/секрет-хранилище.

## Инфраструктура
- **Код проекта:** `E:\Work\NM\taxmon\Taxmon.Front` (командный репозиторий — файлы AI-OS сюда НЕ класть)
- **AI-OS этого проекта:** `E:\Work\ai-front` (память, скиллы, хуки)
- *(остальные стабильные пути/ID/адреса добавляй по мере появления)*

## Учебные презентации оператора

Привязаны к скиллам: правишь содержание скилла — в той же сессии обнови затронутые слайды. Обновлять
инструментом Artifact по ссылке: `read` файла слайда `project/slides/<id>.html`, правка, публикация в тот же `url`.
Номера страниц в подвалах вписаны руками: вставляешь слайд в середину — сдвигай номера у следующих.

- **[Колонка УТК: пять ключей](https://claude.ai/artifact/YEUYZvAinkp3qTyJWdwo3z)** — к `/utk-column-config`, 16 слайдов.
  Разделы скилла → слайды: §1 → `sources`, `merge`, `map`; §2 → `formatter`, `component`, `together`, `filter`,
  `filter-show`, `filterformatter`, `coltype`; §3 → `cheat`; §4 → `example`; §5 → `dates`, `today`; §6 → `traps`.
  Номера строк кода в заметках к слайдам сверять при изменении §8.
- **[Подписи сортировки в УТК: TM-7585](https://claude.ai/artifact/NVFwWL7hj2yHpV52274JDe)** — к `/utk-column-config`,
  только §9, 19 слайдов. §9 → `chain`, `keyvalue`, `sorting`, `default-param`, `two-defaults`, `typemap`; разбор
  замечания ревьюера — `verdict`, `why-default`, `duplicate`, `year`, `options`, `answer`; «`PossibleValuesNumeric`» → `round2`.
- **[TanStack Query в Taxmon.Front](https://claude.ai/artifact/BP9QcrTUzRKPcQE1TwiLiF)** — к `/tanstack-query`, 15 слайдов.
  §1 → `map`; §2 → `settings`, `stale`; §3 → `key`; §4 → `hook`, `skip`; §5 → `mutation`, `invalidate`, `case`;
  §6 → `meta`; §7 → `tables`; §9 → `devtools`; §10 → `cheat`; §11 → `traps`.
- Файлы-выгрузки и конспект по УТК (`Колонка УТК четыре ключа.pptx`, `Подписи сортировки в УТК TM-7585.pptx`,
  `Мое понимание.ts в CELL_TYPE_TO_C.txt`) — в `memory/2026/results/` рядом с `utk-results.md`.

## Вики команды
- **Чек-лист дизайн-ревью по техническим задачам:** https://wiki.skbkontur.ru/pages/viewpage.action?pageId=994380430 — конспект сохранён в `memory/2026/design-review/design-review-checklist.md`
