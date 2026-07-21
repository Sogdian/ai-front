# Проект: walbi-mirror bot (lsr)

> Профиль проекта в AI OS. **Код живёт не здесь**, а в `E:\Work\NM\taxmon\Taxmon.Front` (отдельный git-репозиторий, деплоится на VPS).
> Этот файл — указатель и краткая карта. Активные задачи — в `E:\Work\ai-front\memory\focus.md`.

## Где что
- **Код:** `E:\Work\NM\taxmon\Taxmon.Front`
- **Операционные правила, архитектура, edge cases:** `E:\Work\NM\taxmon\Taxmon.Front\CLAUDE.md` (читать при работе с ботом)
- **README пользователя:** `E:\Work\NM\taxmon\Taxmon.Front\README.md`
- **Стабильные ID/пути/адреса:** `E:\Work\ai-front\memory\references.md`
- **Активные задачи:** `E:\Work\ai-front\memory\focus.md`

## Что это
Зеркалирует DCA-позиции walbi-агента 18139 «Traffic Light Custom» на Bybit subaccount через Tiger broker.
Два сервиса под pm2 на VPS:
- **watcher** (`src/walbi-watcher.js`) — playwright опрашивает walbi каждую секунду, шлёт события на webhook.
- **webhook** (`src/walbi-webhook-server.js`, порт 3003) — выставляет L1+L2+TP+SL на Bybit, держит state.

## Рабочий цикл
- Начало сессии по боту: открыть Claude Code в `E:\Work\ai-front`, добавить `E:\Work\NM\taxmon\Taxmon.Front` как рабочую директорию, сказать `/start`.
- Конец: `/finish` (журнал в `memory/sessions-history.md`).
- Статус инфраструктуры: команда `проснись` (правило 12 в lsr/CLAUDE.md).
