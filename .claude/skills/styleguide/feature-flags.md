# Чтение фичафлага

Булев фичафлаг читать через `!!`, а не сравнением с `true`:

```ts
const isX = !!featureFlags?.flags?.SomeFlag;
```

Так принято в проекте (оператор поправил).

## Как применять

- Источник флагов — `useGlobalState()` → `featureFlagsData.featureFlags.flags.<Флаг>`
  (грузятся один раз глобально, `flags` — словарь `{ [key: string]: boolean }`).
- Приведение — `!!featureFlags?.flags?.Флаг`, не `=== true`. В проекте встречается и `=== true`,
  но предпочтение — `!!`.
