// Тема оформления: ставится атрибутом data-theme на <html>, цвета — переменные в styles.css. Хранится в localStorage.

const KEY = 'jsplaybook.theme';

export const THEMES = [
  { id: 'darcula', title: 'Тёмная' },
  { id: 'light', title: 'Светлая' },
  { id: 'sand', title: 'Песочная' },
] as const;

export type ThemeId = (typeof THEMES)[number]['id'];

const isTheme = (v: string | null): v is ThemeId => THEMES.some((t) => t.id === v);

export function getTheme(): ThemeId {
  const v = localStorage.getItem(KEY);
  return isTheme(v) ? v : 'darcula';
}

export function setTheme(id: ThemeId): void {
  document.documentElement.dataset.theme = id;
  localStorage.setItem(KEY, id);
}

/** Поставить сохранённую тему до первого показа страницы: иначе мелькнёт тёмная. */
export function applySavedTheme(): void {
  document.documentElement.dataset.theme = getTheme();
}
