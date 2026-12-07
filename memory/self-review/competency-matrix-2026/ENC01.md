# ENC01 Кругозор в проекте

## Критерий

Успешно включился в процессы, которые помогают ему развивать кругозор и технические навыки в рамках обычной работы над задачами.

Подробно:
- Знает на верхнем уровне устройство сервиса/продукта команды. В частности, понимает что обсуждают старшие и ведущие.
- Быстро разбирается в своих задачах. Понимает, куда вносить правки в проекте либо самостоятельно, либо уточнив у членов команды. Не переспрашивает то, что уже спрашивал.
- Расследует несложные баги, участвует в дежурствах (если такой процесс есть в команде).
- Проводит ревью (если такой процесс есть в команде), на котором находит не только стилистические проблемы.
- Может обосновать решение по своим задачам. Не только решения, которые принял сам, но и в тех случаях, когда решение ему подсказал тимлид.
- Осознает финальную цель работы, которую он сам делает. Если ему объяснил тимлид, то он запомнил и все понял. Сам уточняет финальную цель, если она ему не полностью понятна
- Проводит рефакторинг небольших существующих компонентов кода

## Ответ прошлого года (2025)

Могу выполнять задачи в разных проектах (Taxmon, Corpmon), где есть схожий код (фичи), но в основном реализации разные, в итоге в каждом проекте есть свой контекст, а переключение между контекстами у меня проблем не вызывало
Иногда (в сложных задачах) задаю уточняющие вопросы по реализации фичи фронтендерам
В остальных задачах мне было понятно, что надо делать и к какому решению нужно прийти в итоге
По всем своим задачам обосновывал решения фронтенд команде, иногда корректировали решение при необходимости
Выполненные задачи по исправлению багов:

TM-5625 ТМК СВК. В графике закрытия поправить фильтр поиска по ФИО для последнего обновления

MR
Проблема: баг описан в тикете
Что сделал: в задаче поправил работу фильтра на фронте
Результат: пользователь смог вводить ФИО без получения ошибки в интерфейсе
TM-4964 В подразделах взаимодействия с ФНС при открытии сайдпейджа ломается стрелка назад

MR
Проблема: баг описан в тикет
Что сделал: в задаче поправил работу стрелки назад с помощью useHistory
Результат: пользователь смог использовать переход назад без проблем
TM-2817 При открытии сайдпейджа статусов запросов не видно сайдпейдж запросов

MR
Проблема: баг описан в тикете
Что сделал: в задаче поправил вложнность SidePage, чтобы отображался родитель (первый SidePage)
Результат: пользователю улучшили UI отображение и понимание вложенности сайдпейджа
Проведенные ревью: (где оставлял замечания другим разработчикам)

Задача TM-5543 MR
Задача TM-4342 MR
Задача TM-5805 MR
Задача TM-5368 MR
Задача TM-5827 MR
Чек-лист дизайн-ревью по техническим задачам
Задача TM-5966 MR
Задача TM-5729 MR
Задача TM-5968 MR
Задача TM-6211 MR
Процесс проведения технического дизайн-ревью
Задача TM-5988 MR
Задача TM-5962 MR
Задача TM-5707 MR - ревью контрактов бекендера
Задача TM-6450 MR
Задача TM-5601 MR
Задача TM-6435 MR
Задача TM-6457 MR
Выполненные задачи по рефакторингу:

TM-5929 Избавиться от кастомного компонента UploadFileInput и заменить его FileUploader
MR

Проблема: в проекте использовался кастомный компонент UploadFileInput, с тех пор в библиотеке Контура появился новый компонент FileUploader
Что сделал: избавился от кастомного компонента UploadFileInput и заменил его на контуровской FileUploader
Результат: польза в том, что больше не надо будет поддерживать кастомный компонент при обновлении дизайна, меньше риск допустить баги
TM-6127 СВК. Перевести с useContext на Zustand в КП и Сделках
MR

Проблема: в качестве стора для некоторых старых фич использовался useContext, который больше не используется в новых фичах
Что сделал: переписал код с использования в качестве стора useContext на Zustand
Результат: перевел несколько фич на технологии используемые в проекте, позволит держать в команде один контекст по стеку
TM-6128 СВК ТМК. Рефакторинг обработки ошибки проверки уникальности кодов
MR

Проблема: в задаче на фронте обрабатывалась только первая ошибка из массива приходящая с бекенда
Что сделал: добавил обработку всех ошибок из массива приходящего с бекенда (масштабировал решение)
Результат: в случае добавления новых ошибок на бекенде, на фронте не нужно будет делать новый рефакторинг (обрабатывать новые ошибки)
TM-5328 ТМК СВК. Удалить неиспользуемый модуль SVK в проекте corpmon
MR

Проблема: задача описана в тикете
Что сделал: удалил неиспользуемый модуль Svk, который переехал из другого проекта при создании текущего, поправил зависимости для использования актуального модуля SvkExtended по СВК
Результат: очистил проект от неиспользуемого лишнего кода

## Новый ответ (2026)

#### Продукт и проект

-- За год были задачи во всех частях Taxmon: СВК, Витрина (документы, ручные запросы), универсальная таблица и сценарии АИС Налог-3:
"11": [TM-7159](https://yt.skbkontur.ru/issue/TM-7159), [TM-7994](https://yt.skbkontur.ru/issue/TM-7994), [TM-7999](https://yt.skbkontur.ru/issue/TM-7999), [TM-8070](https://yt.skbkontur.ru/issue/TM-8070)
"12": [TM-7595](https://yt.skbkontur.ru/issue/TM-7595), [TM-8086](https://yt.skbkontur.ru/issue/TM-8086), [TM-8101](https://yt.skbkontur.ru/issue/TM-8101), [TM-8244](https://yt.skbkontur.ru/issue/TM-8244)
"13": [TM-7895](https://yt.skbkontur.ru/issue/TM-7895), [TM-8086](https://yt.skbkontur.ru/issue/TM-8086), [TM-8101](https://yt.skbkontur.ru/issue/TM-8101)
"17": [TM-7372](https://yt.skbkontur.ru/issue/TM-7372)
"22": [TM-7373](https://yt.skbkontur.ru/issue/TM-7373), [TM-7423](https://yt.skbkontur.ru/issue/TM-7423), [TM-7456](https://yt.skbkontur.ru/issue/TM-7456), [TM-7888](https://yt.skbkontur.ru/issue/TM-7888)
"23": [TM-7372](https://yt.skbkontur.ru/issue/TM-7372), [TM-7373](https://yt.skbkontur.ru/issue/TM-7373)
"24": [TM-7373](https://yt.skbkontur.ru/issue/TM-7373), [TM-7397](https://yt.skbkontur.ru/issue/TM-7397)
"25": [TM-7654](https://yt.skbkontur.ru/issue/TM-7654)
"31": [TM-7372](https://yt.skbkontur.ru/issue/TM-7372)
"33": [TM-7372](https://yt.skbkontur.ru/issue/TM-7372)
-- Принимаю участие в обсуждении проблем / задач (с компонентами, процессами или инструментами) в подкоманде.
-- Участвую в обсуждении правил команды: за год вынес на [летучку](https://wiki.skbkontur.ru/pages/viewpage.action?pageId=1107098314) много вопросов, по ним приняты договорённости (подробно — в селф-ревью, «Другие результаты»).

#### Работа над задачами

-- Во всех задач сам нахожу, куда вносить правки. В сложных уточняю у фронтендеров и бекендеров: например, в [TM-7615](https://yt.skbkontur.ru/issue/TM-7615) договорился с бекендером о новом поле в модели вложения, без которого задачу нельзя было сделать на фронте.
-- Перед сложными задачами, которые меняют реализацию во многих местах проекта, готовлю дизайн-ревью до реализации: [TM-7806](https://yt.skbkontur.ru/issue/TM-7806) (общий сайдпейдж выбора строк) прошёл дизайн-ревью по чек-листу команды.
-- Решения по своим задачам обосновываю на ревью, а при необходимости корректирую: 
* [MR TM-7163](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1377)
* [MR TM-7569](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1307)
* [MR TM-7796](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1324)
* [MR TM-8093](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1483).


#### Выполненные задачи по исправлению багов

[TM-7163](https://yt.skbkontur.ru/issue/TM-7163) Операции. Переход из операции в декларацию. Некорректная история хлебных крошек. Фронт
* [MR](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1377)
* **Проблема**: после перехода «Операции → карточка операции → декларация», возврата кнопкой браузера и повторного захода цепочка хлебных крошек задваивалась.
* **Что сделал**:
-- Нашёл три независимые причины: ошибка в обрезке цепочки при добавлении крошки; крошки декларации, которая после ухода со страницы остаётся скрытой в памяти; внешний редактор формы терял часть адреса.
-- Исправил все три.
-- Написал тесты на построение цепочки крошек.
* **Результат**:
-- цепочка крошек строится правильно и в сценарии из задачи, и в соседнем «декларация → регистр → назад».

[TM-5716](https://yt.skbkontur.ru/issue/TM-5716) Реестр ПУД. Перемещение строки «Всего» вместе со столбцом. Фронт
* [MR](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1542)
* **Проблема**: в таблицах с итоговой строкой при перетаскивании первого столбца итог «Всего: N» уезжал вместе с ним, хотя относится ко всей таблице. Баг был во всех таблицах с итогами.
* **Что сделал**:
-- Нашёл причину в общей строке итогов: бекенд кладёт «Всего» в ячейку под первым столбцом, и при перестановке столбцов оно ездило вместе с ним.
-- Сделал так, что «Всего» всегда стоит в первой видимой ячейке, а суммы остальных столбцов ездят за своими столбцами.
-- Если в первой видимой ячейке уже есть сумма своего столбца, «Всего» показывается строкой над ней.
-- Написал тесты на размещение итогов при переносе и скрытии столбцов.
* **Результат**:
-- «Всего» остаётся в первой видимой ячейке при любой перестановке и скрытии столбцов, во всех таблицах с итогами.

[TM-8374](https://yt.skbkontur.ru/issue/TM-8374) СВК. В списке не сразу обновляются данные при удалении/создании карточек. Фронт
* [MR](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1500)
* **Проблема**: в модуле СВК после создания или удаления сделки, риска, контрольной процедуры или результата выполнения вкладки страницы периода (счётчики и признак «период пустой») могли показывать старые данные до трёх минут.
* **Что сделал**:
-- После создания и удаления этих карточек сбрасываю кеш нужных запросов.
-- Убрал ручные перезапросы вкладок и хранение тех же данных в сторе в обход кеша.
-- Исправил ещё три ошибки после загрузки связей из файла: не обновлялись колонки связей в таблицах, счётчики на вкладках карточек и списки связанных объектов.
-- Собрал ключи запросов модуля в общий список, чтобы ошибку в ключе ловила проверка типов.
* **Результат**:
-- после создания, удаления и загрузки из файла таблицы, вкладки и счётчики обновляются сразу.

#### Проведённые ревью (где оставлял замечания другим разработчикам)

-- [MR TM-5982](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/976)
-- [MR TM-6597](https://git.skbkontur.ru/tm/csharp-and-frontend/basic-services/taxmon.import/-/merge_requests/58)
-- [MR TM-4443](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/994)
-- [MR TM-6694](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1001)
-- [MR TM-6697](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1008/)
-- [TM-5761](https://yt.skbkontur.ru/issue/TM-5761)
-- [MR TM-4273](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1030)
-- [MR TM-6698](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1034)
-- [MR TM-6831](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1041)
-- [MR TM-6832](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1050), [тред](https://chat.skbkontur.ru/kontur/pl/dtnxzpmxu7rbjxnfgmqkkxk7ia)
-- [MR TM-6884](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1059)
-- [MR TM-6944](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1084), [тред](https://chat.skbkontur.ru/kontur/pl/xnwcshu3qt8g9n9nyit8717d4y)
-- [MR TM-6902](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1057), [тред](https://chat.skbkontur.ru/kontur/pl/zbykqxqdajdh3kw1ogf6res6ory)
-- [MR TM-6099](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1089)
-- [MR TM-6946](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1092)
-- [MR TM-7092](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1090/)
-- [MR TM-7019](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1081)
-- [MR TM-7208](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1122) Заметил неправильную иконку, скопированную из другой задачи, и предложил переиспользовать общий компонент вместо новой копии.
-- [MR TM-4524](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1171)
-- [MR TM-7048](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1182)
-- [MR Colors2.0.](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1192)
-- [MR TM-7455](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1231) Пустой список по умолчанию создавался заново при каждой отрисовке, из-за этого мемоизация пересчитывалась, пока грузятся данные. Разработчик исправил.
-- [MR TM-7593](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1281)
-- [MR TM-7560](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1256)
-- [MR TM-7558](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1285)
-- [MR TM-7410](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1291/)
-- [MR TM-7255](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1283)
-- [MR TM-7382](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1298)
-- [MR TM-7748 & TM-7751](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1305) Группировка в универсальной таблице: страница «Операции» по ошибке осталась на запросах реестра услуг, на которых проверяли группировку; правка в общем коде таблицы сбрасывала ширины колонок после изменения размера в соседних таблицах.
-- [MR TM-7863](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1329) Туристический налог: проверка соответствия файла виду налога не была дополнена для нового налога и не сработала бы; лишняя строка в данных; название пункта списка выбивалось из ряда остальных.
-- [MR TM-7425](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1326)
-- [MR TM-7886](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1366) Скрытие строк таблицы: панель массовых действий работала с общим стором мимо своей таблицы; строка скрывалась, если её идентификатор совпадал со значением любой колонки; скрытые строки попадали в фильтры и после перезагрузки превращались в лишний фильтр.
-- [MR TM-8021](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1372) Выгрузка таблиц с прогрессом: при ошибке выгрузки терялся код для поддержки; окно превышения лимита могло открыться пустым; тест проверял не то, что написано в его названии.
-- [MR TM-7949](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1386)
-- [MR TM-8018](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1398)
-- [MR TM-8140](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1405)
-- [MR TM-7894](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1407)
-- [MR TM-6683](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1391)
-- [MR TM-8097](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1428)
-- [MR TM-8233](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1436)
-- [MR TM-7584](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1432)
-- [MR TM-8039](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1395)
-- [MR TM-5982](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1463)
-- [MR TM-7402](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1450)
-- [MR TM-8102](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1484)
-- [TM-8348] Аудит зависимостей фронтенда
-- [MR TM-8104](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1523)

#### Выполненные задачи по рефакторингу

[TM-5911](https://yt.skbkontur.ru/issue/TM-5911) Привести в порядок типизацию, избавившись от ts-ignore. Фронт
* [MR](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1408)
* **Проблема**: в коде фронтенда в 30 файлах стояло 62 подавления проверки типов. Под ними копились расхождения между кодом и типами, компилятор про них молчал, а часть ошибок проявлялась только во время работы приложения.
* **Что сделал**:
-- Для каждого подавления выяснил, какую ошибку оно прятало, и исправил её.
-- Типизировал утилиты перетаскивания колонок универсальной таблицы, контекстное меню раскрытия, форматирование денег и дат, ряд мелких компонентов.
-- Удалил устаревшие подавления, под которыми ошибки уже не было.
* **Результат**:
-- Подавлений проверки типов в коде фронтенда не осталось: было 62, стало ноль.
-- Нашлись настоящие ошибки, которые они прятали: падающая кнопка сброса фильтра, пустая вкладка при клике по файлу без ссылки, лишние поля в модели, сломанные примеры в Storybook.

[TM-8076](https://yt.skbkontur.ru/issue/TM-8076) Общий компонент кнопки выбора значения из справочника в сайдпейдже. Фронт
* [MR](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1456)
* **Проблема**: кнопка «Выбрать» с открытием сайдпейджа справочника была написана четыре раза в разных модулях. Копии отличались мелочами, и любую правку приходилось вносить в каждую.
* **Что сделал**:
-- Сделал один общий компонент выбора значения из справочника.
-- Перевёл на него все места: ответ на требование, реквизиты инвестпроекта, господдержка, форма риска СВК.
-- Удалил четыре старые копии.
* **Результат**:
-- Выбор из справочника в сайдпейдже везде выглядит и работает одинаково и правится в одном месте.

[TM-8093](https://yt.skbkontur.ru/issue/TM-8093) Svk. Перевод запросов модуля на TanStack Query. Фронт
* [MR](https://git.skbkontur.ru/tm/csharp-and-frontend/extended-services/taxmon/-/merge_requests/1483)
* **Проблема**: страницы и формы модуля СВК (сделки и операции, риски, контрольные процедуры) грузили данные старым механизмом: общего кеша не было, после изменений вкладки приходилось перезагружать вручную, код состояний загрузки и ошибки дублировался.
* **Что сделал**:
-- Перевёл на TanStack Query три страницы, списки связанных сущностей, сайдпейджи добавления связей и справочники в формах.
-- Удаление сделки и добавление и удаление связей перевёл на мутации.
-- Завёл единый список ключей запросов модуля и сброс кеша по связям между сущностями.
-- По ревью: после правки сущности обновляются и соседние карточки, исправил закрытие панели после сохранения и зависание окна удаления.
* **Результат**:
-- В модуле СВК не осталось старого механизма запросов.
-- После изменения связи список и счётчик на вкладке обновляются сами.
