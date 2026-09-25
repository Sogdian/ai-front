# FnsInteraction — аудит переиспользования компонентов

> Дата: 2026-09-23. Основано на графе импортов всего `ClientApp/src` (3200 файлов, 8731 связь,
> сборные `index.ts` раскрыты) + попарное сравнение кода всех `.tsx` модуля (419 файлов).
> Каждый пункт проверен чтением кода. То, что метрика нашла, а чтение не подтвердило,
> вынесено в раздел «Что проверено и отброшено» в конце — там же сказано, почему.
> Про ограничение метода счёта — см. «Как это считалось»: число файлов в графе не равно
> силе зависимости, всё названное поимённо проверено по реальным строкам импорта.

---

## 1. Лежит внутри одной Pages — используется из другой Pages

Такой компонент по факту общий, но живёт как частный. Соседняя страница импортирует его по длинному
пути через чужую папку, и при правке под свою страницу ломается чужая.

### Реакт-компоненты

| Компонент | Где лежит | Кто использует |
|---|---|---|
| `DraftContinueButton` | `InformationStructurePage/Components` | IncomeInformationByOkved, InvestmentProject24, MacroeconomicFactors22, OrganizationSolvency33, StateSupport23 — **5 чужих страниц** |
| `FactorAnalysisStatus` | `FactorAnalysisRequestCard/Components` | MineralsFactorAnalysisCard, MineralsForecast30 |
| `AisTaxAmountForecastCardEditSidePage` | `AisTaxAmountForecastCard/Containers` | MineralsForecast30CardContent |
| `AisTaxAmountForecastCardViewSidePage` | `AisTaxAmountForecastCard/Containers` | MineralsForecast30CardContent |
| `FactorAnalysisCardSidePage` | `FactorAnalysisRequestCard/Containers/SidePage` | MineralsFactorAnalysisCard/MineralsCardTable |
| `ResponseNotRequiredInformationBadgeValue` | `FactorAnalysisRequestCard/Components` | MineralsFactorAnalysisCard/MineralsCardRequisites |
| `AisDocRequestsGlobalStatus` | `AisDocRequests/Components` | AisExplanationRequest |
| `ErrorsComponent` | `AisDocRequests/Components/Errors` | AisExplanationRequest |
| `RequestRequisiteItem` | `AisDocRequests/Components` | AisExplanationRequestContent |
| `RisksPresenceChooseDocumentSidePage` | `RisksPresence/Components` | OperatingReport31/Components/DocumentId |

### Не компоненты, но та же проблема (для полноты картины)

- `AisFoSection/Store/createFieldsStore` — используют 5 файлов страницы **AisDocRequests**.
---

## 2. Обратная зависимость: общая папка тянет из Pages

Это отдельный случай — не «не вынесли наверх», а «вынесли наверх половину».
Общий компонент зависит от конкретной страницы, то есть общим он не является.

- `FnsInteraction/Components/FactorRequestsTableStatusColumn` → `Pages/AisFactorRequests/Data/AisFactorRequestsDataMapping`
- `FnsInteraction/Components/FormatStatusFilter` → `Pages/AisFactorRequests/Data/AisFactorRequestsDataMapping` + `aisFactorRequestsMetrics`

---

## 3. Связи с другими модулями

### Снаружи внутрь FnsInteraction

Прямо внутрь страницы (мимо общих папок модуля):
- `Commons/UniversalTable/UniversalTableData/.../TableRowAction.tsx` → `Pages/PublishInquiryCardPage/Containers/DocumentListTableButton`
- `Commons/UniversalTable/UniversalTableWrapper/Utils/createHeaderConfig.ts` → `Pages/FactorAnalysisRequestCard/Components/FactorAnalysisCommentRequiredCell`
- `Modules/Svk/Pages/SvkPeriodPage/.../ImportResultExecutionsModal.tsx` → `Pages/OilGasFlow17/Data/queryKeys`

Универсальный табличный компонент зависит от двух конкретных страниц FnsInteraction — то есть от
модуля, который сам по себе должен на него опираться, а не наоборот.

В общие папки модуля — проверено, замечаний нет. Модуль Inquiries берёт из `FnsInteraction/Components`
и `FnsInteraction/Utils` три вещи (`InformationBadge`, `AisNalog3Unavailable`,
`organizationHasIntegrationWithAisNalog3`), и все три лежат там, где должны. Импорт из общей папки
чужого модуля сам по себе нарушением не является — для того общие папки и заводят.

### Изнутри наружу

- `FnsInteraction/Pages/OperatingReport31/Hooks/useTaxPeriodComboItems.tsx` → `Modules/Inquiries/Pages/InquiriesPage/Utils`,
  берётся одна функция `defaultComboboxItemsFilter`. Единственная зависимость FnsInteraction на другой модуль.

### Documents

Связей нет ни в одну сторону — проверено сплошным поиском по импортам. Ни один файл `Modules/Documents`
не упоминает FnsInteraction, и FnsInteraction не импортирует Documents.

### Шум, который в список не идёт

`Routing/Routes/applicationRoutes.tsx` (40 импортов страниц) и `Commons/Storybook/**` (19 импортов) —
это нормальные точки входа: роутер обязан знать страницы, сториз обязаны знать компонент.

---

## 4. Почти одинаковые компоненты

Все пункты ниже проверены чтением кода.

**A. Заглушка «нет интеграции с АИС "Налог-3"» — 8 отдельных компонентов.**
При том что общая версия с пропсами (`title`, `icon`, `textClassName`) уже существует:
`FnsInteraction/Components/AisNalog3Unavailable`, её используют всего 4 страницы + модуль Inquiries.

Дубли — все на одном и том же `EmptyStateMessage`, отличаются только текстом, иконкой и классами:
- `InvestmentProject24PageUnavailable` и `MacroeconomicFactors22PageUnavailable` — **совпадают посимвольно**,
  включая один и тот же `data-tid="NoIntegrationWithAisNalog3ErrorMessage.Title"` на двух разных страницах
- `AisFactorRequestsUnavailable` и `MineralsFactorAnalysisPageUnavailable` — совпадают, различие в одной
  строке (`React.FC` против нетипизированной стрелки)
- `TaxAmountForecastUnavailable` — та же разметка, другой текст
- `OilGasFlow17Unavailable` — та же разметка, своя иконка
- `RisksPresenceUnavailable` — та же разметка, своя иконка
- `NoIntegrationWithAisNalog3ErrorMessage` (PublishInquiriesSection) — та же разметка + кнопка «Подробнее»

Отдельно стоят `AisDocRequestsSectionUnavailable` и `AisFoSectionUnavailable` — это другой тип заглушки
(крошки + заголовок + Alert), но между собой они тоже почти идентичны: разница в двух текстах и в том,
что один берёт `organizationId` из пропса, другой из `props.match.params`.

**B. `RisksPresenceRegisterDocumentNameCell` и `RisksPresenceTableDocumentNameCell`** — оба в
`RisksPresence/Components`. Файлы совпадают полностью, кроме имени компонента и имени less-модуля.

**C. Шапка карточки со статусом отправки — 3 варианта.**
- `FnsInteraction/Components/CardHeaderStatus` (общий)
- `MacroeconomicFactors22/Components/MacroeconomicFactors22CardHeader` — **совпадает с общим посимвольно**,
  те же пропсы, тот же `data-tid`
- `InvestmentProject24/Components/InvestmentProject24CardHeader` — та же логика, но пропсы названы иначе
  (`createdAt`/`createdBy`/`isAccepted` вместо `submittedDate`/`submittedBy`/`submittedStatus`)
  и добавлены две проверки на «не показывать пустое»

**D. `FnsInteraction/Components/FnsOkvedPicker` и `StateSupport23/Components/StateSupport23OkvedPicker`.**
Разница ровно одна: у второго `ReferencePickerSidePage` получает `width={700}`. Общая версия уже лежит
в `Components`.

**E. `FnsInteraction/Components/FactorRequestsTableStatusColumn` и
`TaxAmountForecast/Components/TaxAmountForecastTableStatusColumn`.**
Разница только в том, какой функцией берут описание статуса (`getAisFactorRequestsMetaByStatusTitle`
против `getTaxAmountForecastMetaByStatusTitle`) и в типе статуса. Разметка и логика идентичны.

**F. `FactorAnalysisStatus` и `AisTaxAmountForecastStatus`.**
Оба вызывают один и тот же `getSubmitInformationStatusData` и рисуют одну и ту же разметку с одним
`data-tid="StatusInList"`. Разница — в типе пропса `status`.

**G. `ResponseNotRequiredInformationBadgeValue` (FactorAnalysisRequestCard) и
`ResponseNotRequiredInformationBadge` (MineralsForecast30).**
Одна и та же ссылка через `createDisclosureLink` и одна и та же фраза «На этот запрос можно не отвечать».
Разница в середине текста и в том, что первый принимает ещё `currentPeriod`.

**H. Пять таблиц страниц.** `OilGasFlow17PageTable`, `StateSupport23PageTable`,
`InvestmentProject24PageTable`, `MacroeconomicFactors22PageTable`, `OperatingReportPageTable`.
Все — обёртка над `UniversalTableWrapper` с одинаковой заглушкой «Вы еще не подавали сведения»,
одинаковым `paramsExtend` (`settingsButton: false`, `dataTidKey`, `withoutHashInKey: true`) и колонками
из `FnsInteraction/Components`. Отличаются именами методов заголовка/тела и составом колонок.
Прочитаны две из пяти — совпадают вплоть до порядка свойств.

**I. Четвёрка RisksPresence 25/26/27/28 — четыре полных комплекта.**
`Page`, `Card`, `CardContent`, `CardFooter` плюс три хука `use*RisksPresenceCard`.
Прочитаны две пары `CardFooter`: файлы совпадают полностью, кроме одной строки — какой стор вызывают
(`useCounterpartyRisksPresenceStore` против `usePeriodRisksPresenceStore`). Дублируется и объявление
пропсов целиком, включая громоздкий тип `UseMutationResult`. В `CardContent` картина та же: отличие —
имя стора, остальное общее.

**J. `MineralsFactorAnalysisPageTable` и `MineralsForecast30PageTable`.**
Отличий три: имена методов заголовка/тела, ключ одной колонки (`TaxDescription` против `TaxName`)
и `dataTidKey`. Всё остальное совпадает, включая одинаковое выражение-очиститель
`cellValue.replace(/\b[a-zA-Z]+\b/g, "")`.

**K. `FnsInteraction/Components/FnsDeleteInformationModal` и `StateSupport23DeleteItemModal`.**
Одинаковые кнопки, иконка, размеры, тексты и даже `data-tid` («DeleteButton», «CancelDeleteButton»).
Единственное отличие — заголовок: в общей версии он жёстко задан («Удалить черновик?»), в копии
приходит из функции. Общая версия уже лежит в `Components`.

**L. `CreateInvestmentProject24Footer` и `CreateStateSupport23Footer`.**
Девять пропсов с одинаковыми именами, одинаковая разметка, те же две модалки и те же тексты кнопок.
Отличия выглядят не замыслом, а расхождением копий: у первого на кнопке отправки `loading={isFormSending}`
и проставлены `data-tid`, у второго — `disabled={isFormSending}` и `data-tid` нет.

**M. `AisFactorRequestsSection` и `TaxAmountForecastSection`** — скопирован весь контейнер страницы.
Совпадают состав импортов, `useRequestModel`, отправка метрики через `sectionVisitTrackedRef`,
ветки загрузки/ошибки/заглушки, крошки и заголовок. Отличаются названием страницы, `PageTypeModel`,
типом заглушки и компонентом таблицы.
**Копии уже разошлись по поведению:** `AisFactorRequestsSection` отдельно обрабатывает код 401
(`isUnauthorized` — при нём показывается пустота, а не сообщение об ошибке), в `TaxAmountForecastSection`
этой ветки нет вообще.

**N. `AisFactorRequestsDataMapping` и `TaxAmountForecastDataMapping`** — не компоненты, но те же
два справочника статусов, что стоят за парой E. Одинаковые заголовки, иконки и цвета; у первого
пять статусов, у второго три. **Прямая улика копирования:** во втором файле собственный справочник
так и остался с именем из первого — `mapAisFactorRequestsDocflowStatuses`, хотя к факторному анализу
он отношения не имеет.

---

## 5. То же самое за пределами FnsInteraction

Отдельная проверка по всему проекту: кто из одного модуля лезет **внутрь `Pages` другого модуля**.
Роутер и сториз из подсчёта убраны — это законные точки входа.

### `WorkerTaskLogMessageFileAttachments` (назван оператором)

Живёт в `Modules/WorkersState/Pages/WorkerStatePage/Components/WorkerTaskLogMessageFileAttachments`.
Используют два модуля:
- свой — `WorkersState/.../WorkerTaskLogMessage.tsx`, через относительный путь `../`
- чужой — `ReportingPackages/.../ReportingPackagesWorkersLogMessage.tsx`, через полный путь
  `@/Modules/WorkersState/Pages/WorkerStatePage/Components/...`

Три уточнения, которые видно только в коде:

1. **В коде уже стоит пометка.** Над импортом в ReportingPackages написано
   `// TODO Не использовать компонент из другого модуля`. То есть проблему знают, но компонент так и
   остался в странице WorkersState.
2. **Переезжает не один файл, а четыре.** `WorkerTaskLogMessageFileAttachments` тянет за собой
   `WorkerTaskLogMessageFileAttachmentsButton`, `WorkerTaskLogMessageFileAttachmentsList` (оба — соседние
   папки в том же `Components`) и `../../Utils/openFileAttachmentInNewTab` — утилиту страницы WorkerStatePage.
3. **Сами обёртки тоже почти одинаковые.** `WorkerTaskLogMessage` и `ReportingPackagesWorkersLogMessage` —
   один и тот же `HiddenTooltip` с одинаковой подстановкой `"—"` на пустое сообщение, одна и та же проверка
   `fileAttachments.length > 0` и один и тот же блок с вложениями. Оба принимают один тип
   `LogMessageInfoModel`. Отличия: у первого фон строки берётся из `getLogMessageBgStyle(level)`, у второго
   фона нет, зато у тултипа задан `childrenClassName`. То есть переиспользуется не только вложение,
   а вся строка лога — просто её скопировали.

### `Documents/Pages/CreateDocumentPage` — четыре обращения из модуля Inquiries

- `Components/SelectionField` — реакт-компонент, идёт в `InquiriesPage/Containers/CreateInquiryForm`
- хук `useCreateDocumentSelectionListDisclosures` — туда же
- типы `SelectionFieldCatalog` и `SelectionFieldPresentation` — читают три файла Inquiries
  (`CreateInquiryForm`, `InquiryCardForm`, `SelectionItem`)
- функция `formatCreateDocumentDateForContractBaseLabel` — в `InquiriesPage/Utils/inquiriesPageHelpers.ts`

Это самый широкий кросс-модульный случай в проекте по числу точек входа, но не по объёму:
из страницы берут один компонент, один хук, два типа и одну функцию.

### Универсальный табличный компонент зависит от шести страниц пяти модулей

`Commons/UniversalTable` — общий код, но импортирует конкретные ячейки и кнопки из модулей:
- `createHeaderConfig.ts` → `Diagnostics/.../AisLogDirection`, `Diagnostics/.../AisLogStatus`,
  `FnsInteraction/.../FactorAnalysisCommentRequiredCell`
- `TableCellAction.tsx` → `ExtraFiles/.../ExtraFilesTableButton`,
  `ReportingPackages/.../PublishReportingPackageButton`
- `TableRowAction.tsx` → `FnsInteraction/.../DocumentListTableButton`,
  `Svk/.../ControlProceduresTableButton`

Три кнопки в таблицах (`ExtraFilesTableButton`, `PublishReportingPackageButton`,
`DocumentListTableButton`, `ControlProceduresTableButton`) подключены к таблице одинаковым способом —
похоже на одну роль, размазанную по четырём модулям. Глазами не сверял.

### Остальное

- `Svk/.../ImportResultExecutionsModal` → `FnsInteraction/Pages/OilGasFlow17/Data/queryKeys`
- `FnsInteraction/.../useTaxPeriodComboItems` → `Inquiries/Pages/InquiriesPage/Utils` (см. раздел 3)

---

## Что проверено и отброшено

Метрика похожести выдала ещё четыре группы. Прочитал каждую — это не ошибки, а осознанно
сделанные наборы. В список не идут.

- **`InformationBadge` и чужой модуль.** 31 использование, из них 30 внутри FnsInteraction.
  Одного потребителя снаружи мало, чтобы говорить, что компонент лежит не там.
- **`FnsCorrectionNumberInput` и `FnsReportingYearInput`** (оба в `Components/FnsReportFormFields`).
  Одинаковая обёртка над `MaskedInput`, но разные маски (`999` против `9999`), разные `data-tid`
  и разное назначение. Это семейство заготовок, сделанное нарочно; сведение их в одну только запутает.
- **`BoldTextColumn` и `RisksPresenceDeclarationColumn`.** Совпадает форма (`<span>` вокруг `children`),
  но не смысл: первый делает текст жирным (`font-weight: bold`), второй — приглушённо-серым
  (`color: @color-text-neutral-soft`). Метрика поймала оболочку, а вся суть — в стилях, и они разные.
- **Шаги `InvestmentProject24`** (`ExpenseAmountStep`, `FinancingAmountStep` и ещё четыре).
  Каждый — обёртка в четыре строки: взять проект, проверить на пустоту, отрисовать
  `InvestmentProject24EditableStep` со своим `*StepContent`. Отличается ровно то, ради чего шаг
  и существует. Лежат одной папкой, названы как набор — сделано намеренно.

---

## Как это считалось

- Граф импортов: разбор всех `import`/`export ... from` по `ClientApp/src`, алиас `@/` разрешён по
  `tsconfig.json`. Сборные файлы `index.ts`/`index.tsx` (те, что состоят из строк `export * from "./X"`)
  раскрыты рекурсивно — без этого кросс-страничные связи не видны, потому что почти все импорты идут
  через папку, а не через файл.
- **Важное ограничение этого приёма.** Раскрытие отвечает на вопрос «какие страницы связаны», но
  завышает силу связи: одна строка импорта через папку превращается в графе в столько рёбер, сколько
  файлов перечислено в её `index.ts`. Поэтому число файлов в графе — не мера зависимости. Везде, где
  в отчёте названо, что именно берут из чужого места, цифра проверена по реальной строке импорта,
  а не взята из графа.
- Похожесть: код нормализован (убраны импорты, комментарии, строковые литералы приведены к заглушке),
  разбит на 5-словные окна, сравнение по доле общих окон (мера Жаккара). Порог 0.55, отсечены файлы
  короче 40 токенов и пары с разницей в размере больше чем вдвое.
- Скрипты: `graph.js`, `analyze2.js`, `analyze3.js`, `analyze4.js`, `dupes.js` во временной папке сессии.
- Раздел 5 считался по всему проекту, не только по FnsInteraction: правило «файл из `Modules/A` импортирует
  файл, лежащий внутри `Modules/B/Pages/**`». `Routing/**` и `Commons/Storybook/**` исключены, тесты и
  сториз тоже.
