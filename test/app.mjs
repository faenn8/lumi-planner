// Opens the real app on an empty, temporary data folder. Shared by the walks through the screen.
import { _electron } from 'playwright-core';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
export const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const data = fs.mkdtempSync(path.join(os.tmpdir(), 'lumi-')),
  old = fs.mkdtempSync(path.join(os.tmpdir(), 'lumi-old-')); // old stands in for the folder of the version called Pinknight
export const errors = [],
  pushed = [],
  file = () => JSON.parse(fs.readFileSync(path.join(data, 'planner.json'), 'utf8')),
  kinds = k => Object.values(file()).filter(d => d.k === k);
export const ntfy = http.createServer((q, r) => {
  let b = '';
  q.on('data', c => (b += c)).on('end', () => {
    pushed.push({ m: q.method, u: q.url, ...(b ? JSON.parse(b) : {}) });
    r.end('{}');
  });
});
await new Promise(r => ntfy.listen(0, '127.0.0.1', r)); // stands in for ntfy.sh
let last = 'start',
  opened = 0;
setTimeout(() => {
  console.error(`Stuck. Starts so far: ${opened}. The last check was: ${last}`);
  process.exit(1);
}, +process.env.LIMIT || 240000).unref(); // never hangs without a word
const SLOW = 20000; // a busy computer may need this long; a quick one never waits for it
export const open = async (env = {}, args = []) => {
  opened++;
  const a = await _electron.launch({
      ...(process.env.EXE ? { executablePath: process.env.EXE, args } : { args: [root, ...args] }),
      timeout: 60000,
      env: {
        ...process.env,
        LUMI_DATA: data,
        LUMI_OLD: old,
        LUMI_NTFY: `http://127.0.0.1:${ntfy.address().port}`,
        ...env,
      },
    }),
    p = await a.firstWindow();
  p.setDefaultTimeout(SLOW);
  p.on('pageerror', e => errors.push(e.message));
  p.on('console', m => m.type() === 'error' && errors.push(m.text()));
  // SIZE=1024x768 walks through on a small screen, which is what the build computer at GitHub has
  const size = process.env.SIZE?.split('x').map(Number);
  if (size) await a.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setSize(w, h), size);
  await p.waitForSelector('#main:not([inert])');
  return [a, p];
};
// Tries until the checks inside pass, instead of guessing how long saving takes.
export const settled = async f => {
  const end = Date.now() + SLOW;
  last = String(f).slice(0, 200);
  for (;;)
    try {
      return await f();
    } catch (e) {
      if (Date.now() > end) throw e;
      await new Promise(r => setTimeout(r, 40));
    }
};
export const finish = async app => {
  ntfy.close();
  await app?.evaluate(({ app }) => app.exit()).catch(() => {});
  await new Promise(r => setTimeout(r, 1000));
  try {
    for (const f of [data, old]) fs.rmSync(f, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
  } catch {
    console.warn('Temporary folder left behind: ' + data);
  }
};
