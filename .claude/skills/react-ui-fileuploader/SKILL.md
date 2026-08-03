---
name: react-ui-fileuploader
description: |
  Ранбук по @skbkontur/react-ui FileUploader в Taxmon.Front (ClientApp).
  Использовать при задачах с образом документа / загрузкой файла через FileUploader:
  скачивание загруженного файла, показ валидации/warning, кастом иконок, спиннер загрузки.
  Триггеры-симптомы: «warning/валидация не показывается после загрузки», «клик открывает окно
  выбора вместо действия», «два одинаковых тултипа», «клик по тултипу срабатывает как клик по файлу»,
  «скачивание по contentUrl → файл недоступен», «как поменять иконку загрузки/крестик».
  Эталон реализации — DocumentImageSidePage.tsx (TM-7569).
---

# react-ui FileUploader — ранбук (Taxmon.Front)

Код-эталон: `ClientApp/src/Commons/CardRequisiteList/Containers/DocumentImageSidePage/DocumentImageSidePage.tsx`.
Второй участок: `.../CreateDocumentPage/Containers/CreateDocumentFormFields/CreateDocumentFormFields.tsx`.

## 1. НЕ размонтировать FileUploader во время загрузки

**Проблема.** Результат `validateBeforeUpload` (Warning/Error), приходящий ПОСЛЕ `await` внутри неё,
применяется библиотекой через `setFileValidationResult`. Если экземпляр к этому моменту размонтирован —
статус уходит в мёртвый экземпляр, при повторном монтировании FileUploader встаёт из `initialFiles`
БЕЗ валидации. Внешне: «warning не показывается» / «валидация сломалась».

**Триггеры/симптомы.** Ремаунт во время `await`: `isUploading ? <Spinner/> : <FileUploader/>`;
перенос FileUploader между разными DOM-родителями/слотами при смене состояния (`setFile` null→объект).

**Решение.** FileUploader держать ПОСТОЯННО смонтированным. Прятать при загрузке только через CSS
(`display:none`, класс), а не ветвлением/переносом. Spinner рисовать отдельным элементом:
```tsx
{isUploading && <Spinner ... />}
<div className={isUploading ? styles.hidden : undefined}>
  <FileUploader ref={...} ... />
</div>
```
Укусило дважды на TM-7569 — это главное правило.

## 2. Скачивание загруженного файла (contentUrl — не ссылка!)

**Проблема.** `uploadStorageFile` возвращает `fileContentPath` — это ПУТЬ в хранилище, не HTTP-адрес.
`<a href={fileContentPath}>` → браузер «Файл недоступен на сайте».

**Решение — два источника по ситуации:**
- Свежезагруженный (fileId ещё нет, до сохранения): байты уже в памяти. Держать их в ref
  (`uploadedFileRef.current = attachedFile.originalFile`, писать в начале `validateBeforeUpload`).
- Сохранённый (есть `fileId`): `client.getStorageFileContent(orgId, fileId)` → `Promise<File>`.
- Оба: `URL.createObjectURL(file)` → `downloadExtraFile(url, name)` из `@/Commons/ExtraFiles/Utils`
  (он сам `a.href=url; a.click()` + `revokeObjectURL`).

## 3. Клик по области файла (скачивание) без открытия окна выбора

**Проблема.** В режиме одного файла строка рендерится ВНУТРИ `<label>` FileUploader — клик по ней
(и по отступам) открывает нативное окно выбора файла.

**Решение.** Обернуть FileUploader своим `<div data-tid="..." onClick>`. В обработчике `preventDefault()`
+ `stopPropagation()` — гасит нативное открытие `<label>`. Крестик удаления библиотека исключает сама
(внутри делает `stopPropagation`). Скачивать только когда файл есть (иначе не мешать открыть выбор).
Свой `data-tid` вешать на обёртку (не завязываться на внутренние `data-tid` библиотеки).

## 4. Клик по портальному тултипу «протекает» в onClick

**Проблема.** Тултип валидации библиотека рендерит в ПОРТАЛЕ (в DOM — вне нашего div). Но React
всплывает события по дереву КОМПОНЕНТОВ, не по DOM → клик по тултипу долетает в наш `onClick`
области файла и срабатывает как клик по файлу (напр. скачивание).

**Решение.** Фильтр по реальному DOM: `if (!event.currentTarget.contains(event.target as Node)) return;`
— портальный контент не входит в наш div в DOM, реальная строка файла — входит.

## 5. Один тултип валидации (без дублей) + открыть по «Сохранить»

**Проблема.** Сообщение об ошибке рисуют ДВА компонента: свой тултип у формы/карточки и родной
тултип FileUploader у файла → на ховере видно два одинаковых.

**Решение.**
- Родной тултип гасим: из `validateBeforeUpload` вернуть `{ message: "", status: Error }` —
  пустой message → библиотека рисует `null` в тултипе, но статус Error (красный) остаётся.
  (Проверено: `renderTooltipContent = !isValid && !error && message ? message : null`.)
- Свой единственный `Tooltip` у файла (`trigger="hover&focus"`), сообщение из своего состояния.
- Открыть его по «Сохранить» императивно: у react-ui `Tooltip` есть публичный `show()` —
  `const ref = useRef<Tooltip>(null)`, `ref.current?.show()`. (Работает при trigger ≠ opened|closed.)
- Тултипу нужен реальный элемент-якорь: обёртка НЕ `display:contents` (нет бокса → сломанное
  позиционирование), а напр. `inline-block`.

## 6. Фронт-валидация: file остаётся null

**Проблема.** При фронт-ошибке (`validateFile`) `setFile` не вызывается → `file === null`. Логика
«Сохранить» ошибочно показывает «нет файла», хотя файл выбран (просто невалиден). Также клик по
файлу проваливается в выбор (см. §3), т.к. проверяли только `file`.

**Решение.** Признак «файл выбран» — `uploadedFileRef.current` (пишется в начале `validateBeforeUpload`
до валидации), а не `file`. По «Сохранить»: если `uploadedFileRef.current` есть — показать тултип
ошибки у файла (`show()`); если нет — «Загрузите файл…» у карточки.

## 7. Кастомизация иконок

- Иконка «Загрузить файл» → проп `uploaderIcon` (по умолчанию `UploadIcon`; цвет — токен темы
  `fileUploaderIconColor`, но при своей иконке токен уже не влияет).
- Иконка ТИПА файла (слева) → проп `fileTypeIcon` у `FileUploaderFileProps`.
- **Крестик удаления → пропа НЕТ** (жёстко `DeleteIcon` в `FileUploaderFileStatusIcon`). Только свой
  ряд через `renderFile` (теряешь встроенный warning/статус/крестик) либо CSS-подмена (хрупко).

## 8. Warning/валидация на УЖЕ прикреплённом (initial) файле

**Проблема.** `initialFiles` НЕ проходят через `validateBeforeUpload` (он зовётся только для файлов,
добавленных пользователем — drop/выбор, см. `handleChange`). Поэтому warning/ошибку для файла,
пришедшего с сервера при открытии, штатным путём не показать. Наружу тоже никак: `FileUploaderRef` —
только focus/blur/reset/removeFile; обернуть своим `FileUploaderControlProvider` бесполезно — HOC
`withFileUploaderControlProvider` всегда создаёт ВНУТРЕННИЙ провайдер, он затеняет наш, `_FileUploader`
читает свой.

**Решение — через `renderFile`.** `renderFile(props)` получает `props.file` (`{id, status, validationResult}`),
и `FileUploaderFile` берёт статус/текст тултипа именно из него (`props.file.validationResult.message`,
`props.file.status`), плюс есть проп строки `warning`. Значит подменяем:
```tsx
renderFile={p =>
  warningText
    ? <FileUploaderFile {...p} warning
        file={{ ...p.file, status: FileUploaderFileStatus.Warning,
                validationResult: FileUploaderFileValidationResult.error(warningText) }} />
    : <FileUploaderFile {...p} />}
```
**ВАЖНО — нужны ОБА:** одного `renderFile` мало. Он красит только ОТРИСОВКУ строки, а жёлтая подсветка
берётся из `hasWarning` на уровне всего контрола (`FileUploader.js`: `!!warning || files[0].status===Warning`).
Статус файла в контексте у initial-файла остаётся `Attached` (renderFile его не меняет), поэтому ещё надо
выставить проп самого контрола: `<FileUploader warning={!!warningText} .../>`. Симптом «тултип есть, а жёлтой
подсветки нет» = забыли этот проп. (При обычной загрузке жёлтое включается само — там `files[0].status`
становится `Warning` через `validateBeforeUpload`.)
Выглядит ровно как штатный warning (та же жёлтая строка + `withValidationTooltip`). Публичный путь:
`FileUploaderFile` и `FileUploaderFileValidationResult` экспортируются из
`@skbkontur/react-ui/components/FileUploader/*` (тот же глубокий путь, что и рабочий `createFile`;
`exports` пакета открывает `./components/*`). Валидацию initial-файла дёргать самому на монтировании
(в DocumentImageSidePage — `client.validateDocumentDpi(...)` по данным `manualUploadedImage`).
Текст сбрасывать при выборе нового файла и удалении — там снова работает `validateBeforeUpload`.
Эталон — DocumentImageSidePage.tsx (TM-7734).

## Заметки / edge cases
- Семантика возврата `validateBeforeUpload`: строка → Error(красный) с текстом; объект `{message,status}`
  → этот статус; `null` → файл валиден. Гасить фронт-ошибку через `removeFile`+`return null` НЕЛЬЗЯ
  (это «валиден» без сообщения).
- Warning из бэка (боевой DPI, TM-7569): `uploadStorageFile(orgId, type, validateDocumentDpi: boolean, file)`;
  ответ `documentValidationResult?: { isValid, errorMessage }`; отдавать Warning при `isValid === false`.
- Тема FileUploader — через `ThemeContext.Provider`+`ThemeFactory` (`fileUploaderBorderColor`,
  `fileUploaderIconColor`); красная/жёлтая рамки на своих токенах `...ColorError/Warning`.

## Проверка
- `check-ts` (`npx tsc --noEmit` в `ClientApp`) по затронутым файлам.
- В браузере (оператор сам): warning показывается после загрузки; клик по файлу качает, а не открывает
  выбор; окно/тултип не дублируются; спиннер при загрузке не ломает валидацию.
