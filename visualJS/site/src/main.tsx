import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { installClickLog } from './kit/log';
import { applySavedTheme } from './kit/theme';
import './styles.css';

applySavedTheme();
installClickLog();

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
