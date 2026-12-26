// The fifth walk: changing repeating things, paid bills, the keyboard, money signs, waking up. Run: npm run everyday
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { root, data, errors, file, kinds, open, settled, finish } from './app.mjs';
const shots = process.env.SHOTS,
  eq = assert.deepEqual,
  ok = assert.ok;
const event = o => ({ k: 'event', prep: 0, rep: '', at0: 1, done: false, ...o }),
  task = o => ({ k: 'task', day: '', min: 15, star: 0, steps: [], at0: 1, done: false, ...o });
const seed = {
  'event-w': event({ text: 'Training', day: '2027-01-04', time: '18:00', rep: 'w' }),
  'event-d': event({ text: 'Pills', day: '2027-03-01', time: '08:00', rep: 'd' }),
  'event-l': event({ text: 'Lunch', day: '2027-03-11', time: '11:00' }),
  'bill-1': {
    k: 'bill',
    text: 'Fridge',
    amount: 900,
    day: '2027-03-01',
    rep: '',
    type: 'bill',
    at0: 1,
    done: true,
    doneDay: '2027-03-01',
  },
  'task-1': task({ text: 'one' }),
  'task-2': task({ text: 'two', at0: 2 }),
  'task-3': task({ text: 'three', at0: 3 }),
  'task-4': task({ text: 'four', at0: 4 }),
};
fs.writeFileSync(path.join(data, 'prefs.json'), '{"lang":"en"}');
fs.writeFileSync(path.join(data, 'planner.json'), JSON.stringify(seed));
let app, page;
const go = id => page.click(`#side [data-id="${id}"]`),
  has = () =>
    page.evaluate(() => [
      document.activeElement.dataset.a || document.activeElement.id,
      document.activeElement.dataset.id,
    ]),
  save = async () => {
    await page.click('#dlg .go');
    await settled(async () => eq(await page.locator('#dlgF > *').count(), 0));
  };
try {
  [app, page] = await open();
  await app.evaluate(({ ipcMain }) => {
    globalThis.rang = [];
    ipcMain._invokeHandlers.set('notify', (e, ...a) => void globalThis.rang.push(a));
  });
  const rang = () => app.evaluate(() => globalThis.rang.splice(0));
  await page.clock.install({ time: new Date(2027, 2, 10, 12, 0) });
  await page.reload();
  await page.waitForSelector('#main:not([inert])');

  // a repeating thing opened on one day and set to "never" stays on that day
  await page.evaluate(() => openEd('event', 'event-w', {}, null, '2027-03-15'));
  await page.selectOption('#f_rep', '');
  await save();
  await settled(() => eq(file()['event-w'].day, '2027-03-15'));
  // unless another day was picked
  await page.evaluate(() => put([['event-w', { ...S.get('event-w'), day: '2027-01-04', rep: 'w' }]]));
  await page.evaluate(() => openEd('event', 'event-w', {}, null, '2027-03-15'));
  await page.selectOption('#f_rep', '');
  await page.fill('#f_day', '2027-03-20');
  await save();
  await settled(() => eq(file()['event-w'].day, '2027-03-20'));

  // a paid bill that gets a new date or a repeat is due again; a new name leaves it paid
  const bill = async o => {
    await page.evaluate(() => openEd('bill', 'bill-1'));
    for (const k in o) k === 'rep' ? await page.selectOption('#f_rep', o[k]) : await page.fill('#f_' + k, o[k]);
    await save();
  };
  await bill({ text: 'Fridge, big' });
  await settled(() => eq([file()['bill-1'].text, file()['bill-1'].done], ['Fridge, big', true]));
  await bill({ day: '2027-04-15', rep: 'm' });
  await settled(() => eq([file()['bill-1'].done, file()['bill-1'].doneDay], [false, '']));

  // the sign of the money stands where the language puts it
  const cash = (l, s, n) =>
    page.evaluate(
      ([l, s, n]) => {
        lang.set(l);
        put([['settings', { ...set_(), k: 'settings', sign: s }]]);
        const x = window.cash_(n);
        lang.set('en');
        return x.replace(/\s/g, ' ');
      },
      [l, s, n],
    );
  await page.evaluate(() => (window.cash_ = n => cash(n)));
  eq(await cash('hu', '€', 12990.5), '12 990,50 €');
  eq(await cash('de', '€', -500), '-500 €');
  eq(await cash('en', '€', -500), '-€500');
  eq(await cash('en', '€', 12990.5), '€12,990.50');
  eq(await cash('hu', 'Ft', 4990), '4990 Ft');

  // with the keyboard only: the next thing gets the focus, and holding Enter does not run through the list
  await go('thoughts');
  await page.focus('#view [data-a=toDay][data-id^="task-1"]');
  await page.keyboard.press('Enter');
  await settled(async () => eq(await has(), ['toDay', 'task-2|2027-03-10']));
  await page.focus('#view [data-a=drop]');
  await page.keyboard.down('Enter');
  await page.keyboard.down('Enter');
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await page.waitForTimeout(150);
  eq(await page.evaluate(() => all('task').length), 3);
  await go('setup');
  await page.focus('[data-a=ring]');
  await page.keyboard.press('Space');
  await settled(async () => eq((await has())[0], 'ring'));
  await page.keyboard.press('Space');
  await settled(async () => ok(await page.isChecked('[data-a=ring]')));
  await go('today');
  await page.focus('[data-a=tset][data-id="25"]');
  await page.keyboard.press('Enter');
  await settled(async () => eq(await has(), ['tset', '25']));
  await page.focus('[data-a=tgo]');
  await page.keyboard.press('Enter');
  await settled(async () => eq((await has())[0], 'tgo'));
  await page.keyboard.press('Enter');

  // the computer slept through two things: one message about both when it wakes up, and only one
  await rang();
  await page.clock.runFor(60000);
  eq(await rang(), []);
  await page.clock.fastForward(24 * 36e5); // 12:01 the next day
  await page.clock.runFor(61000);
  const L = await rang();
  eq(L.length, 1);
  assert.match(L[0][1], /Pills \(08:00\), Lunch \(11:00\)/);
  await page.clock.runFor(180000);
  eq(await rang(), []);
  // nothing to say about what was ticked, or when reminders are off
  eq(errors, []);
  console.log('everyday passed');
} catch (e) {
  console.error(e);
  await page?.screenshot({ path: path.join(shots || root, shots ? 'fail5.png' : 'docs/fail.png') }).catch(() => {});
  process.exitCode = 1;
} finally {
  await finish(app);
}
