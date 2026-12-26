// The fourth walk: what the pages say about the day, a new month, searching, the size of the window. Run: npm run screens
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { root, data, errors, file, kinds, open, settled, finish } from './app.mjs';
const { iso, add, monday } = createRequire(import.meta.url)('../app/lib.js');
const T = iso(new Date()),
  shots = process.env.SHOTS,
  eq = assert.deepEqual,
  ok = assert.ok;
const seed = {
  'habit-1': { k: 'habit', text: 'Walk', goal: 7, at0: 1, done: false },
  [`day-${T}`]: { k: 'day', day: T, h: ['habit-1'], ev: [] },
  'event-1': { k: 'event', text: 'Name day', day: T, time: '', prep: 0, rep: '', at0: 1, done: false },
  'task-1': {
    k: 'task',
    text: 'Moving',
    day: '2027-06-01',
    min: 15,
    star: 0,
    steps: [{ t: 'Dobozt venni', d: false }],
    at0: 1,
    done: false,
  },
  'map-1': {
    k: 'map',
    text: 'House',
    at0: 1,
    done: false,
    nodes: [
      { i: 'n1', p: 'r', t: 'Kitchen' },
      { i: 'n2', p: 'n1', t: 'Kávéfőző' },
    ],
  },
};
fs.writeFileSync(path.join(data, 'prefs.json'), '{"lang":"en"}');
fs.writeFileSync(path.join(data, 'planner.json'), JSON.stringify(seed));
let app, page;
const go = id => page.click(`#side [data-id="${id}"]`),
  bounds = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getBounds());
try {
  [app, page] = await open();
  // something without a time has no box to tick, so it must not hold the day back from 100
  await settled(async () => assert.match(await page.textContent('.ring .num'), /^100%/));
  // one line, two days, no time: a to-do on each day
  await page.fill('#dump', 'cleaning monday and wednesday');
  await page.click('[data-a=sortIt]');
  await settled(() => eq(kinds('task').filter(t => t.text === 'cleaning').length, 2));
  // "This week" on the habits page is this week, wherever the week page was left
  await go('week');
  await page.click('header [data-a=wk][data-id="7"]');
  await go('habits');
  await settled(async () =>
    eq(await page.locator(`#view input[data-a=hab][data-id="habit-1|${monday(T)}"]`).count(), 1),
  );
  // a second click on Calendar goes back to this month
  await go('calendar');
  const title = await page.textContent('h1');
  await page.click('header [data-a=mo][data-id="1"]');
  await settled(async () => assert.notEqual(await page.textContent('h1'), title));
  await go('calendar');
  await settled(async () => eq(await page.textContent('h1'), title));
  // searching: without accents, inside steps, inside maps
  const find = async t => {
    await go('thoughts');
    await page.fill('#find', t);
    await page.press('#find', 'Enter');
  };
  await find('dobozt');
  await page.waitForSelector('#view li >> text=Moving');
  await find('kavefozo');
  await page.click('#view li >> text=House');
  await settled(async () => assert.match(await page.textContent('.bub.c'), /Kávéfőző/));
  // the window opens where it was left
  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0].setBounds({ x: 40, y: 30, width: 1000, height: 640 }),
  );
  const was = await bounds();
  await app.close();
  [app, page] = await open();
  eq(await bounds(), was);
  const full = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isMaximized());
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].maximize());
  await settled(async () => ok(await full()));
  await app.close();
  [app, page] = await open();
  await settled(async () => ok(await full()));
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].unmaximize());
  await settled(async () => eq(await bounds(), was));
  // unless that place is gone, like a second screen that was unplugged
  await app.close();
  const prefs = JSON.parse(fs.readFileSync(path.join(data, 'prefs.json'), 'utf8'));
  fs.writeFileSync(
    path.join(data, 'prefs.json'),
    JSON.stringify({ ...prefs, at: { x: 90000, y: 90000, width: 1000, height: 640 } }),
  );
  [app, page] = await open();
  ok((await bounds()).x < 20000);
  // the last evening of the year, with Lumi left open
  await page.clock.install({ time: new Date(2026, 11, 31, 23, 58, 30) });
  await page.reload();
  await page.waitForSelector('#main:not([inert])');
  await go('year');
  await page.waitForSelector('text=Starts in 1 day.');
  await go('calendar');
  await page.waitForSelector('h1 >> text=December');
  await page.clock.runFor(120000);
  await page.waitForSelector('h1 >> text=January');
  await go('today');
  await page.waitForSelector('h1 >> text=/Jan/');
  eq(errors, []);
  console.log('screens passed');
} catch (e) {
  console.error(e);
  await page?.screenshot({ path: path.join(shots || root, shots ? 'fail4.png' : 'docs/fail.png') }).catch(() => {});
  process.exitCode = 1;
} finally {
  await finish(app);
}
