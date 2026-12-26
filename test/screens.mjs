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
const middle = async q => {
  const b = await page.locator(q).first().boundingBox();
  return [b.x + b.width / 2, b.y + b.height / 2];
};
const add_ = async (k, o) => {
  await page.evaluate(k => A.new(k), k);
  for (const f in o) await page.fill('#f_' + f, o[f]);
  await page.click('#dlg .go');
  await settled(async () => eq(await page.locator('#dlgF > *').count(), 0));
};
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
  // twice a day is two entries, and the message says both times
  await page.fill('#dump', 'pills every day 7:10 and 19:10\nstretching every monday and friday 8:00 and 18:00');
  await page.click('[data-a=sortIt]');
  await page.waitForSelector('#toast >> text=pills: 07:10, 19:10');
  await settled(() => {
    const of = t =>
      kinds('event')
        .filter(e => e.text === t)
        .map(e => [e.time, e.rep, e.wd]);
    eq(of('pills'), [
      ['07:10', 'd', undefined],
      ['19:10', 'd', undefined],
    ]);
    eq(of('stretching'), [
      ['08:00', 'w', [0, 4]],
      ['18:00', 'w', [0, 4]],
    ]);
  });
  await page.fill('#quickT', 'call Sam 9:00 and 21:00');
  await page.press('#quickT', 'Enter');
  await settled(() => eq(kinds('event').filter(e => e.text === 'call Sam').length, 2));
  await page.evaluate(() =>
    put([...S].filter(([, d]) => d.k === 'event' && d.text !== 'Name day').map(([id]) => [id, null])),
  );
  // a line that could mean several days is not hidden behind "Sorted"
  await page.fill('#dump', 'milk\nmonday to friday 9:00 course');
  await page.click('[data-a=sortIt]');
  await page.waitForSelector('#toast >> text=went to Thoughts as you wrote it');
  await settled(() => ok(kinds('task').some(t => t.text === 'monday to friday 9:00 course' && !t.day)));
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
  delete process.env.SIZE; // from here on the sizes are the test's own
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
  // a double click is one click: not two payments, not two things let go
  for (const [k, o] of [
    ['bill', { text: 'Weekly box', amount: '5', day: T }],
    ['task', { text: 'Old one', day: '2026-01-02' }],
    ['task', { text: 'Old two', day: '2026-01-02' }],
    ['task', { text: 'Old three', day: '2026-01-02' }],
  ])
    await add_(k, o);
  await go('today');
  await page.locator('li:has-text("Weekly box") [data-a=paid]').first().dblclick({ delay: 20 });
  await page.waitForTimeout(400);
  eq(kinds('money').length, 1);
  await page.locator('[data-a=drop]').first().click();
  await page.waitForTimeout(700);
  await page.mouse.dblclick(...(await middle('[data-a=drop]')), { delay: 90 });
  await page.waitForTimeout(400);
  eq(kinds('task').filter(t => t.text.startsWith('Old')).length, 1);
  // the plus buttons do count every press
  const glasses = () => page.locator('.n').first().textContent().then(parseFloat);
  const before = await glasses();
  await page.locator('[data-a=wat][data-id="1"]').dblclick({ delay: 90 });
  await settled(async () => eq(await glasses(), before + 2));
  // half hours are written the way the language writes them
  await page.evaluate(() => A.lang('hu'));
  await go('today');
  await page.click('[data-a=slp][data-id="0.5"]');
  await page.click('[data-a=slp][data-id="0.5"]');
  await page.waitForSelector('.n >> text=7,5');
  await go('health');
  await page.waitForSelector('#view li >> text=7,5 óra');
  await page.evaluate(() => A.lang('en'));
  // the smallest window
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(940, 600));
  // long words and long names stay inside their cards
  const LONG = 'Megszentségteleníthetetlenségeskedéseitekért';
  await page.click('#side [data-id=today]');
  for (const [k, o] of [
    ['habit', { text: LONG }],
    ['habit', { text: 'a habit with a very long name that needs quite a few lines to fit in there' }],
    ['since', { text: 'No takeaway', day: '2020-01-01' }],
    ['journal', { text: 'Page', day: T, note: LONG + LONG + LONG }],
    ['bill', { text: 'Subscription to the newspaper', amount: '4990', day: T }],
    ['routine', { text: 'Morning', steps: LONG + LONG }],
  ])
    await add_(k, o);
  const spills = () =>
    page.evaluate(() => {
      const L = [];
      if (document.documentElement.scrollWidth > innerWidth) L.push('the page is wider than the window');
      for (const e of document.querySelectorAll('#view *')) {
        if (e.closest('svg') || !e.clientWidth) continue;
        const c = getComputedStyle(e);
        if (e.scrollWidth > e.clientWidth + 1 && c.overflow === 'visible' && !c.display.startsWith('inline'))
          L.push(e.tagName + ' ' + e.className + ': ' + e.textContent.slice(0, 40));
      }
      for (const e of document.querySelectorAll('#view button.nm, #view .grow'))
        if (e.clientWidth && e.clientWidth < 70 && e.textContent.length > 12) L.push('squeezed: ' + e.textContent);
      for (const e of document.querySelectorAll('.hab .e')) {
        const a = e.getBoundingClientRect(),
          b = e.previousElementSibling.getBoundingClientRect();
        if (a.bottom > b.bottom + 1) L.push('Edit is below its habit');
      }
      return L;
    });
  const zoom = async z => {
    await page.evaluate(z => A.zoom(z), z);
    await settled(async () => eq(await page.evaluate(() => Math.round((outerWidth / innerWidth) * 10) / 10), z));
  };
  for (const z of [1, 1.3, 2]) {
    await zoom(z);
    for (const p of [
      'today',
      'week',
      'calendar',
      'habits',
      'routines',
      'money',
      'personal',
      'vision',
      'health',
      'setup',
    ]) {
      await go(p);
      if (p === 'personal') await page.click('[data-a=sub][data-id=j]');
      eq([z, p, await spills()], [z, p, []]);
    }
  }
  await zoom(1);
  // half of a small laptop screen, and every width up to the usual one
  await page.evaluate(d => {
    const o = { mood: 'Hard day', sleep: 7.5, water: 8, move: 45 };
    put([['day-' + d, { ...dd(d), ...o, good: 'Baked a cake with my mother and talked a lot' }]]);
  }, T);
  const L = [];
  for (const l of ['hu', 'de', 'en']) {
    await page.evaluate(l => A.lang(l), l);
    for (const [w, h] of [
      [540, 400],
      [683, 728],
      [700, 600],
      [800, 600],
      [940, 600],
      [1100, 700],
      [1250, 700],
    ]) {
      await app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setSize(w, h), [w, h]);
      await settled(async () => eq((await bounds()).width, w));
      await settled(async () => eq(await page.evaluate(() => innerWidth), w));
      for (const p of await page.evaluate(() => PAGES)) {
        await page.evaluate(p => {
          tab = p;
          render(true);
        }, p);
        for (const x of await spills()) L.push([l, w, p, x].join(' '));
      }
    }
  }
  eq(L, []);
  await page.evaluate(() => A.lang('en'));
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(940, 600));
  // a sum stays on one line, however long
  await page.evaluate(() => A.new('money'));
  await page.fill('#f_text', 'Flat');
  await page.fill('#f_amount', '12345678.25');
  await page.fill('#f_day', T);
  await page.click('#dlg .go');
  await go('money');
  await settled(async () => assert.match(await page.locator('.tile strong').nth(1).textContent(), /12.345.683/));
  eq(
    await page
      .locator('.tile strong')
      .evaluateAll(L => L.map(e => Math.round(e.clientHeight / parseFloat(getComputedStyle(e).lineHeight)))),
    [1, 1, 1],
  );
  // a save that did not work is tried again without a click
  await app.evaluate(({ ipcMain }) => {
    const L = ipcMain._invokeHandlers,
      real = L.get('save');
    L.set('save', () => {
      L.set('save', real);
      throw new Error('disk');
    });
  });
  await page.fill('#capText', 'saved a little later');
  await page.press('#capText', 'Enter');
  await page.waitForSelector('#note >> text=could not be saved');
  await settled(() => ok(kinds('task').some(t => t.text === 'saved a little later')));
  await page.waitForSelector('#note', { state: 'hidden' });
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
