import { createContext, useContext } from 'react';

/** Предмет мира, в котором стоит сцена: id, работает ли он, как вернуться из него в основное пространство. */
export interface Scope {
  id: string;
  active: boolean;
  onBack?: () => void;
}

export const ScopeContext = createContext<Scope>({ id: '', active: true });

export const useScope = (): Scope => useContext(ScopeContext);
