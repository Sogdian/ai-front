import { createContext, useContext } from 'react';

/** Предмет мира, в котором стоит сцена: id и стоит ли он перед зрителем (только тогда он работает). */
export interface Scope {
  id: string;
  active: boolean;
}

export const ScopeContext = createContext<Scope>({ id: '', active: true });

export const useScope = (): Scope => useContext(ScopeContext);
