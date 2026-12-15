import { useRef, useState } from 'react';
import { shake } from './motion';
import { Icon } from './icons';

interface Props {
  /** Часть data-id: btn:<id>-less, input:<id>, btn:<id>-more. */
  id: string;
  label: string;
  title: string;
  value: number;
  min: number;
  max: number;
  step: number;
  text: (v: number) => string;
  parse: (text: string) => number | null;
  onApply: (v: number) => void;
}

/** Настройка в шапке: − число +. Введённое подходящее число применяется сразу (как «Скорость»). */
export function SettingField({ id, label, title, value, min, max, step, text, parse, onApply }: Props) {
  const [input, setInput] = useState(() => text(value));
  const inputRef = useRef<HTMLInputElement | null>(null);

  const apply = (v: number) => {
    onApply(v);
    setInput(text(Math.min(max, Math.max(min, v))));
  };

  /** Enter: применить число из поля. Не подходит — поле дрожит, остаётся прежнее. */
  const submit = () => {
    const v = parse(input);
    if (v === null) {
      shake(inputRef.current ?? undefined, 5, 360);
      setInput(text(value));
      return;
    }
    apply(v);
    inputRef.current?.blur();
  };

  return (
    <div className="speed" title={title}>
      {label}
      <button
        data-id={`btn:${id}-less`}
        className="chip icon-btn"
        title="Меньше"
        disabled={value <= min}
        onClick={() => apply(value - step)}
      >
        <Icon name="minus" />
      </button>
      <input
        ref={inputRef}
        data-id={`input:${id}`}
        className="speed-input"
        inputMode="decimal"
        value={input}
        onChange={(e) => {
          setInput(e.target.value);
          // Число подходит — применяется сразу, без Enter; поле не переписывается, пока его набирают.
          const v = parse(e.target.value);
          if (v !== null) onApply(v);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') submit();
          if (e.key === 'Escape') setInput(text(value));
        }}
        onBlur={() => setInput(text(value))}
      />
      <button
        data-id={`btn:${id}-more`}
        className="chip icon-btn"
        title="Больше"
        disabled={value >= max}
        onClick={() => apply(value + step)}
      >
        <Icon name="plus" />
      </button>
    </div>
  );
}
