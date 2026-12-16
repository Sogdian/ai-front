import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { installClickLog } from './kit/log';
import { applySavedTheme } from './kit/theme';
import { installTips } from './kit/tip';
import './styles.css';

applySavedTheme();
installClickLog();
installTips();

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
