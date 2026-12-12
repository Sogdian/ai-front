import type { Plugin } from 'vite';

/** Журнал сеанса для `npm run dev`: пишет клики и изменения сцены в logs/<сеанс>.jsonl. */
export function sessionLog(): Plugin;
