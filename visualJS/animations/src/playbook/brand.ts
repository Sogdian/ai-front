// jsPlaybook — визуальный язык курса. Один цвет и одна форма — одна роль.
//
// Имена (ключи объекта и переменные, которые их держат) — синие клавиши клавиатуры.
// Значения — оранжевые глянцевые капсулы.
// Ключевые слова языка — фиолетовые.
// Имя переменной с объектом — тёмная бирка.
// Всё, что создаёт код, вылетает из своей строки кода; всё, что печатает
// console.log, прилетает в консоль и становится текстом.

export const INK = {
  name: "#2563eb",
  nameSoft: "rgba(59,130,246,0.16)",
  value: "#ea580c",
  keyword: "#7c3aed",
  text: "#1e293b",
  muted: "#64748b",
  faint: "#94a3b8",
};

export const MAT = {
  cap: "#3b82f6",
  capInk: "#ffffff",
  pill: "#f97316",
  pillInk: "#3b1405",
  plate: "#ffffff",
  well: "#eef2f8",
  tab: "#1e293b",
  tabInk: "#ffffff",
  colon: "#94a3b8",
  glass: "#e6efff",
  rim: "#3b82f6",
  titleCap: "#ffffff",
};

export const FONT = {
  mono: 'Consolas, "Cascadia Code", monospace',
  ui: 'Bahnschrift, "Segoe UI", sans-serif',
};

// Ширина символа Consolas в долях кегля.
export const MONO_ADVANCE = 0.5498;
