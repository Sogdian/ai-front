// Значки кнопок рисунками: символы шрифта (❚❚ ▶ ■ ←) стоят на разной высоте и не встают по центру.

const PATHS = {
  pause: <path d="M4.5 3h2.5v10H4.5zM9 3h2.5v10H9z" fill="currentColor" />,
  play: <path d="M5 2.8 13 8l-8 5.2z" fill="currentColor" />,
  stop: <rect x="3.5" y="3.5" width="9" height="9" rx="1.5" fill="currentColor" />,
  back: <path d="M13 8H3.5M7.5 4 3.5 8l4 4" />,
  reset: <path d="M12.6 9.2A4.8 4.8 0 1 1 11.4 4.3M12 2.2v2.6H9.4" />,
  wires: <path d="M3 5.5h9.5M10 3l2.5 2.5L10 8M13 10.5H3.5M6 8l-2.5 2.5L6 13" />,
  sound: (
    <>
      <path d="M2.5 6h2.5l3.5-3v10L5 10H2.5z" fill="currentColor" stroke="none" />
      <path d="M10.8 5.6a3.4 3.4 0 0 1 0 4.8M12.6 3.8a6 6 0 0 1 0 8.4" />
    </>
  ),
  minus: <path d="M4 8h8" />,
  plus: <path d="M4 8h8M8 4v8" />,
};

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 14 }: { name: IconName; size?: number }) {
  return (
    <svg
      className="icon"
      viewBox="0 0 16 16"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {PATHS[name]}
    </svg>
  );
}
