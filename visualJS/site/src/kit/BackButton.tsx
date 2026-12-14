import { useScope } from './scope';

/** Кнопка в окне примера: свернуть его и вернуться в основное пространство. */
export function BackButton() {
  const { onBack } = useScope();
  if (!onBack) return null;
  return (
    <button data-id="item:back" className="chip" onClick={onBack}>
      ← В основное пространство
    </button>
  );
}
