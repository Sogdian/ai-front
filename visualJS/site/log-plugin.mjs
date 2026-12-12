// Журнал сеанса для `npm run dev`: страница шлёт записи на /__log, сервер дописывает их
// в logs/<сеанс>.jsonl (одна строка — одна запись). GET /__log/latest отдаёт записи последнего сеанса.
import { appendFileSync, mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = fileURLToPath(new URL('./logs', import.meta.url));

function latestFile() {
  let files;
  try {
    files = readdirSync(DIR).filter((f) => f.endsWith('.jsonl'));
  } catch {
    return null;
  }
  if (files.length === 0) return null;
  files.sort((a, b) => statSync(join(DIR, a)).mtimeMs - statSync(join(DIR, b)).mtimeMs);
  return join(DIR, files[files.length - 1]);
}

/** @returns {import('vite').Plugin} */
export function sessionLog() {
  return {
    name: 'jsplaybook-session-log',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__log', (req, res) => {
        if (req.method === 'GET' && req.url === '/latest') {
          const file = latestFile();
          const lines = file ? readFileSync(file, 'utf8').split('\n').filter(Boolean) : [];
          res.setHeader('Content-Type', 'application/json');
          res.end(`[${lines.join(',')}]`);
          return;
        }
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end();
          return;
        }
        let body = '';
        req.on('data', (chunk) => {
          body += chunk;
        });
        req.on('end', () => {
          try {
            const { session, records } = JSON.parse(body);
            const name = String(session).replace(/[^\w-]/g, '_');
            mkdirSync(DIR, { recursive: true });
            appendFileSync(join(DIR, `${name}.jsonl`), records.map((r) => JSON.stringify(r)).join('\n') + '\n');
            res.statusCode = 204;
          } catch {
            res.statusCode = 400;
          }
          res.end();
        });
      });
    },
  };
}
