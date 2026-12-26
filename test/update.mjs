// The third walk: a newer version turns up, is downloaded and installed, each only after a button press.
// GitHub is test/hub.js, and a harmless program stands in for the installer. Run: npm run updates
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { root, data, errors, file, open, settled, finish } from './app.mjs';
const need = createRequire(import.meta.url),
  { hub } = need('./hub.js'),
  { version } = need('../package.json');
const shots = process.env.SHOTS,
  dir = path.join(data, 'lumi-update'),
  eq = assert.deepEqual,
  ok = assert.ok,
  here = () => (fs.existsSync(dir) ? fs.readdirSync(dir) : []);
// writes down how it was called, next to itself
const exe = path.join(data, 'stand-in.exe'),
  ran = path.join(dir, 'ran.txt');
fs.writeFileSync(
  path.join(data, 'stand-in.cs'),
  `class P { static void Main(string[] a) { System.IO.File.WriteAllText(
    System.AppDomain.CurrentDomain.BaseDirectory + "ran.txt", string.Join(" ", a)); } }`,
);
execFileSync(path.join(process.env.WINDIR, 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'), [
  '/nologo',
  '/target:winexe',
  '/out:' + exe,
  path.join(data, 'stand-in.cs'),
]);
const h = await hub('9.9.9', Buffer.concat([fs.readFileSync(exe), Buffer.alloc(3 * 1048576)])),
  env = { LUMI_GITHUB: h.url };
fs.writeFileSync(path.join(data, 'prefs.json'), '{"lang":"en"}');
fs.writeFileSync(path.join(data, 'planner.json'), '{"settings":{"k":"settings","name":"Sam"}}');
let app, page;
const go = id => page.click(`#side [data-id="${id}"]`),
  shot = n => shots && page.screenshot({ path: path.join(shots, 'u-' + n + '.png') }),
  press = t => page.click(`#upd button:has-text("${t}")`),
  says = t => settled(async () => assert.match(await page.textContent('#upd'), t)),
  pill = () => page.locator('#side .news'),
  half = () => settled(async () => eq(await page.getAttribute('#upd [role=progressbar]', 'aria-valuenow'), '50'));
const left = () => new Promise(r => app.process().once('exit', r));
try {
  // it looks by itself and says so at the side; nothing is downloaded
  [app, page] = await open(env);
  await settled(async () => eq(await pill().textContent(), 'New version: 9.9.9'));
  ok(await pill().isVisible());
  ok(await page.locator('#toast').isHidden());
  await shot('today');
  // that leads to the card, which has to be on the screen then
  await pill().click();
  await settled(async () => {
    const b = await page.locator('#upd').boundingBox();
    ok(b.y >= 36 && b.y + b.height <= (await page.evaluate(() => innerHeight)), JSON.stringify(b));
  });
  await says(new RegExp(`Installed version: ${version}\\.`));
  eq([h.downloads(), here()], [0, []]);
  await shot('offer');
  // stopped half way
  h.half = true;
  await press('Download (3 MB)');
  await half();
  await shot('half');
  await press('Cancel');
  await page.waitForSelector('#upd button:has-text("Download (3 MB)")');
  await settled(() => eq(here(), []));
  // a broken connection is told, without disturbing what is being typed
  await press('Download (3 MB)');
  await half();
  await page.fill('#s_name', '');
  await page.keyboard.type('Sa');
  h.cut();
  await says(/broke off/);
  await page.keyboard.type('mi');
  eq(await page.inputValue('#s_name'), 'Sami');
  await shot('broken');
  // downloaded: it still waits for a press
  h.half = false;
  await press('Download (3 MB)');
  await page.waitForSelector('#upd button:has-text("Install now")');
  ok(!(await page.textContent('#upd')).includes('broke off'));
  await shot('ready');
  await go('today');
  await page.fill('#dump', 'typed just before');
  eq(await pill().textContent(), 'Ready to install: 9.9.9');
  eq(here(), ['Lumi-Setup-9.9.9.exe']);
  // the installer gets started, and the app makes way for it without losing anything
  await pill().click();
  const gone = left();
  await press('Install now');
  await gone;
  await settled(() => eq(fs.readFileSync(ran, 'utf8'), '/S --updated --force-run'));
  eq(file().settings.name, 'Sami');
  // how the installer starts the new version
  h.version = version;
  [app, page] = await open(env, ['--updated']);
  await page.waitForSelector(`#toast >> text=You now have version ${version}`);
  await settled(async () => eq(await page.inputValue('#dump'), 'typed just before'));
  ok(await pill().isHidden());
  await go('setup');
  await says(/This is the newest one/);
  await shot('newest');
  // switched off: it does not even ask
  await page.click('[data-a=pnews]');
  await settled(() => eq(JSON.parse(fs.readFileSync(path.join(data, 'prefs.json'), 'utf8')).news, false));
  const closed = left();
  await app.evaluate(({ app }) => setTimeout(() => app.quit(), 0));
  await closed;
  h.version = '9.9.9';
  h.hits.length = 0;
  [app, page] = await open(env);
  await page.waitForTimeout(1500);
  eq(h.hits, []);
  ok(await page.locator('#toast').isHidden());
  // by hand it still works, and there a failure is told
  await go('setup');
  h.answer = (q, r) => {
    r.writeHead(503);
    r.end();
  };
  await press('Check for updates');
  await says(/could not be reached/);
  await shot('offline');
  h.answer = null;
  await press('Check for updates');
  await says(/New version: 9\.9\.9/);
  ok(await pill().isHidden(), 'switched off means nothing at the side');
  // the file from last time is still good, so it is not fetched again
  const before = h.downloads();
  await press('Download (3 MB)');
  await page.waitForSelector('#upd button:has-text("Install now")');
  eq(h.downloads(), before);
  // a file that was changed in the meantime is never started
  fs.rmSync(ran);
  fs.appendFileSync(path.join(dir, 'Lumi-Setup-9.9.9.exe'), 'x');
  await press('Install now');
  await says(/damaged/);
  eq(here(), []);
  // an installer that cannot start: told, and the app stays
  h.version = '9.9.10';
  h.file = Buffer.from('not a program');
  await press('Check for updates');
  await says(/9\.9\.10/);
  await press('Download');
  await press('Install now');
  await says(/did not start/);
  ok(await page.locator('#upd button:has-text("Install now")').isEnabled());
  // switched on again: it looks right away
  h.version = '9.9.11';
  h.file = Buffer.alloc(3 * 1048576, 'x');
  h.hits.length = 0;
  await page.click('[data-a=pnews]');
  await settled(async () => ok(await pill().isVisible()));
  await settled(() => eq(h.hits, ['/repos/faenn8/lumi-planner/releases/latest']));
  // closing Lumi half way through a download is no error
  let said = '';
  app.process().stderr.on('data', x => (said += x));
  h.half = true;
  await press('Download (3 MB)');
  await half();
  const end = new Promise(r => app.process().once('exit', r));
  await app.evaluate(({ app }) => setTimeout(() => app.quit(), 0));
  eq(await end, 0);
  assert.doesNotMatch(said, /error|reject|destroyed/i);
  eq(errors, []);
  console.log('updates passed');
} catch (e) {
  console.error(e);
  await page?.screenshot({ path: path.join(shots || root, shots ? 'fail3.png' : 'docs/fail.png') }).catch(() => {});
  process.exitCode = 1;
} finally {
  h.close();
  await finish(app);
}
