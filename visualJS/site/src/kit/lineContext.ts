import { createContext } from 'react';

/** Номер строки кода, в которой стоит слово: из него слово без своего id получает data-id. */
export const LineContext = createContext<number | null>(null);
