# TM-7569 — перевод загрузки образа документа на FileUploader (предварительные наработки)

> Черновик решения по `DocumentImageSidePage.tsx`. Обновлять по ходу задачи; после завершения — итог в `react-base-results.md` (/task-result), файл можно удалить.
> Дата: 2026-07-24.

## Задача

TM-7569 «Контроль разрешения файла образа документа, приложенного вручную».
Перевести выбор/отображение файла в `DocumentImageSidePage.tsx` с самодельной связки
(`FileUploaderButton` + `FileInfo` + ручной `Tooltip`) на `FileUploader` из `@skbkontur/react-ui`.

**Цель переезда:** состояние **warning** у `FileUploader` — жёлтая подсветка по результату
валидации файла на бэкенде (условие задачи). Красного состояния error у контрола не будет.

## Согласованная схема (от оператора, 2026-07-24)

- **Выбор файла** — `FileUploader`, одиночный режим.
- **Фронтовая проверка** — `validateFile` из `@/Utils`, НЕ меняется: не прошла → файл не принимаем,
  ошибка через текущий механизм (`errorFileData`). К warning отношения не имеет.
- **Бэкендовая проверка** — в `validateBeforeUpload`; при замечаниях возвращает всегда
  `{ message, status: FileUploaderFileStatus.Warning }`, без замечаний → `null`.
- **Warning НЕ блокирует:** файл с предупреждением принимаем и сохраняем.
- Скачивание по клику на имя — только в режиме просмотра (в редактировании не нужно).
- **Показ message — тултипом: `withValidationTooltip={true}`** (текст из `{ message, status: Warning }`
  всплывает при наведении на строку файла, как в OilGasFlow17; в строке рядом с именем не рисуется).
  Восклицательный знак (`withWarningIcon`) — пока не нужен.

## Проверенная механика FileUploader (по исходникам node_modules)

- `validateBeforeUpload` вернул **строку** → статус файла `Error` (красный);
  вернул **объект `{ message, status }`** → статус из объекта (нам — `Warning`);
  вернул `null` → файл чистый. — `FileUploader.js:126-131`.
- Подсветка контрола сама выводится из статуса файла:
  `hasWarning = !!warning || files[0].status === Warning` (`FileUploader.js:277`).
  Проп `warning` нужен только чтобы зажечь состояние извне, без валидации.
- Встроенная загрузка `request` стартует **только если** `validateBeforeUpload` вернул пусто →
  нам `request` НЕ подходит (warning не должен блокировать приём) — загрузка своя
  (`client.uploadStorageFile`), как в текущем `handleFileSelection`.
- Показ `message`: по умолчанию — текстом в строке рядом с именем; при `withValidationTooltip`
  (или view="tile") — только тултипом при наведении (`FileUploaderFile.js:201-212`).
  Нюанс: при зажжённом пропе `error` у строки текст валидации скрывается (`:129`) — нас не касается.
- Имя файла в строке — простой `<span>` без клика (`FileUploaderFile.js:207`);
  кликабелен только крестик удаления. Кликабельное скачивание = только своя отрисовка,
  нам не нужно (см. схему).
- `initialFiles` принимает только настоящие `File[]`. Для файла, уже лежащего на сервере
  (`manualUploadedImage` — только метаданные), нужна пустышка: хелпер `createFile(filename)`
  из `@skbkontur/react-ui/components/FileUploader/fileUtils`; реальные `fileId`/`contentUrl`
  остаются в состоянии страницы.
- Управление списком через `ref` (`FileUploaderRef`): `removeFile(fileId)`, `reset()` —
  понадобится, чтобы убрать из списка файл, не прошедший фронтовую проверку
  (`file.id` приходит в аргументе `validateBeforeUpload`).

## Контракт с бэкендом (решено 2026-07-24)

Бэкенд расширяет `UploadStorageFileResponseModel` (сейчас только `fileContentPath`;
файл `Domain/Models/FileStorage/UploadStorageFileResponseModel.ts` — генерённый, руками не трогать,
придёт при перегенерации клиента). Новые поля (имена согласовать с бэкендером):

- `isValidImage: boolean` — прошла ли проверка;
- `validationMessage?: string` — текст замечания (если текст решат отдавать с бэка,
  иначе фронт хардкодит свой).

Правило перевода на фронте (единственная точка связи, в `validateBeforeUpload`):

```
isValidImage === false → вернуть { message: <текст с бэка или свой>, status: FileUploaderFileStatus.Warning }
иначе → null
```

`FileUploaderFileStatus.Warning` — импорт из react-ui. Warning в `FileValidationStatus`
(validateFile.ts) НЕ добавлять: enum'ы в TS номинальные — член чужого перечисления
не пройдёт check-ts даже с тем же строковым значением, и по смыслу это UI-состояние,
а не причина валидации. Бэкенд статусов не возвращает — только «да/нет (и текст)».

## План точек изменения в DocumentImageSidePage.tsx

1. `FileUploaderButton` + `FileInfo` в карточке → `FileUploader` (multiple={false}).
2. Фронтовая `validateFile` — первой строкой внутри `validateBeforeUpload`:
   не прошла → `errorFileData` (текущий механизм) + убрать файл через `ref.removeFile(file.id)`,
   бэкенд не дёргать, вернуть `null`.
   Прошла → бэкенд-проверка (образец: `handleValidateBeforeUploadFile` в
   `OilGasFlow17ContentForm.tsx`, но возврат ОБЪЕКТОМ со статусом Warning, не строкой).
3. Загрузка на сервер — своя, ИЗ `validateBeforeUpload` (вопрос закрыт 2026-07-24):
   бэкендовая проверка приходит в ответе самого `uploadStorageFile`, поэтому порядок один —
   `validateFile` → прошла → `uploadStorageFile` → по `isValidImage` вернуть Warning-объект
   или `null`. `onAttach` для загрузки не используется.
4. Ошибка «файл не выбран» при сохранении — кандидат: `ValidationWrapper` + `checkFile`
   (`validationHelpers.tsx:282`, сообщение «Загрузите файл» готово; образец —
   `FileReportComponent.tsx:50`). Не согласовано с оператором отдельно.
5. Отмирает: ручной `Tooltip` вокруг карточки (вчерашняя история с forwardRef),
   очистка `errorFileData` в трёх местах — пересмотреть по новой схеме.

## Статус реализации (2026-07-27)

Итоговая схема (по решению оператора 2026-07-27, check-ts + eslint чистые) — **единый `FileUploader`**
(кнопку `FileUploaderButton` отменили), выбор и валидация через его штатный `validateBeforeUpload`:
- `FileUploader` (`multiple={false}`, `ref={fileUploaderRef}`, `withValidationTooltip`, `validationSummary="enabled"`,
  `validationTooltipPosition="right middle"`, `initialFiles={file ? [createFile(file.name)] : []}`, `onRemove`).
- `handleValidateBeforeUpload(attachedFile: FileUploaderAttachedFile)`: `validateFile` (с `checkEmpty: true`) →
  на ошибке **возврат строки** (`message` + `description`) → FileUploader ставит статус Error (красный) + текст;
  на успехе `uploadStorageFile` → `setFile(contentUrl)` → `setRadioValue(Manual)` →
  возврат `{ message, status: FileUploaderFileStatus.Warning }` (жёлтый).
- Показ текста ошибки/предупреждения — штатно контролом: саммари (`validationSummary="enabled"`) + тултип
  (`withValidationTooltip`) при наведении. Работает, т.к. файл проходит через `validateBeforeUpload`.
- Механика возврата (проверено по `FileUploader.js` → `tryValidateAndUpload`): строка → Error; объект `{message,status}`
  → статус из объекта; `null` → файл валиден. Поэтому фронт-ошибку НЕЛЬЗЯ гасить через `removeFile`+`return null`
  (это «файл в порядке» + без сообщения) — именно так «валидация не работала» в промежуточной версии.

**ЗАГЛУШКА (блокер бэкенда).** `UploadStorageFileResponseModel` пока только `fileContentPath`,
полей `isValidImage`/`validationMessage` нет. Сейчас `handleValidateBeforeUpload` возвращает Warning ВСЕГДА (мок);
рядом закомментирован боевой вариант `return response.isValidImage === false ? { …Warning } : null`.

**Ключевой нюанс (проверено по `FileUploader.js`).** Warning показывается только потому, что `FileUploader`
не размонтируется в момент валидации: `DocumentImageCard` теперь всегда рендерит `children` в контент-блоке
(убран проп `file` и ветвление header/content). Иначе при `setFile` (null→есть) контрол переезжал между DOM-узлами,
размонтировался, и `setFileValidationResult(Warning)` попадал в мёртвый экземпляр — warning не появлялся.

**Отклонения от исходного плана (осознанные):**
- План п.«красного error у контрола не будет» НЕ выполнен: фронт-ошибки показываем красным в самом контроле
  (это единственный рабочий способ показать сообщение — см. механику возврата выше). errorFileData для фронт-ошибок
  больше не используется.
- Ручной `Tooltip` вокруг карточки + `errorFileData` оставлены ТОЛЬКО под «файл не выбран» при сохранении
  (`handleSaveForm`, status `NoFile`).
- Плановый п.4 (`ValidationWrapper` + `checkFile`) НЕ вводился.

## Второй участок: CreateDocumentFormFields.tsx (2026-07-27)

Тот же образ документа грузится на странице создания документа
(`Modules/Documents/Pages/CreateDocumentPage/Containers/CreateDocumentFormFields`).
Туда перенесли только **DPI-предупреждение** (по решению оператора).

Отличия от SidePage:
- Файл в сторе — настоящий `File` (`setDocumentImageFile(file.originalFile)`), `initialFiles` без `createFile`.
- Загрузка раньше шла через проп `request` — его убрали: `request` стартует только после пустого
  `validateBeforeUpload`, warning оттуда не отдать. Всё свели в `handleValidateBeforeUpload`
  (фронт-проверка → строка; иначе `uploadStorageFile` + `createStorageFile` + `patchUserDocument` +
  `setDocumentImageFile` → возврат `{ …Warning }`-мока; на ошибке загрузки — строка «Ошибка загрузки файла»).
- Контрол в строке `AttributeBlock`, ремаунт-проблемы нет; `DocumentImageCard` не участвует.
- Показ текста warning: `withValidationTooltip`/`validationSummary` НЕ заданы → сообщение рисуется строкой
  рядом с именем файла (дефолт), не тултипом. При желании выровнять с SidePage — добавить эти пропы.
- Визуальную тему (прозрачная рамка + цвет иконки) сюда НЕ переносили.

## Командные образцы

- `OilGasFlow17ContentForm.tsx` + `FileReportComponent.tsx` (OilGasFlow17) —
  FileUploader + validateBeforeUpload (фронт+бэкенд) + ValidationWrapper;
  режим просмотра = отдельный `FileWithIconButton` со скачиванием.
- `validationHelpers.tsx` — командные проверки для react-ui-validations, есть `checkFile`.
