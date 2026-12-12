import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { sessionLog } from './log-plugin.mjs';

export default defineConfig({
  plugins: [react(), sessionLog()],
  server: { port: 5180, strictPort: true },
});
