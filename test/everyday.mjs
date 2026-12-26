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
  await bill({ day: '2027-04-01' });
  await settled(() => eq([file()['bill-1'].done, file()['bill-1'].doneDay], [false, '']));
  await page.evaluate(() => put([['bill-1', { ...S.get('bill-1'), done: true, doneDay: '2027-03-10' }]]));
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
  await page.focus('#view [data-a=toDay][data-id^="task-3"]');
  await page.keyboard.press('Enter');
  await settled(async () => eq(await has(), ['toDay', 'task-4|2027-03-10'])); // not back at the top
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

  // two thoughts in a row in the small window: it does not close under the second one
  await app.evaluate(({ ipcMain }) => {
    const L = ipcMain._invokeHandlers,
      real = L.get('closeCapture');
    globalThis.closed = 0;
    L.set('closeCapture', (...a) => (globalThis.closed++, real(...a)));
  });
  const opens = app.waitForEvent('window'),
    closed = () => app.evaluate(() => globalThis.closed);
  await app.evaluate(() => process.emit('lumi-test-capture'));
  const cap = await opens;
  await cap.waitForFunction(() => document.getElementById('t').placeholder);
  await cap.fill('#t', 'first thought');
  await cap.press('#t', 'Enter');
  await cap.waitForFunction(() => document.getElementById('t').value === '');
  await cap.type('#t', 'second');
  await page.waitForTimeout(1000);
  eq(await closed(), 0);
  await cap.press('#t', 'Enter');
  await settled(async () => eq(await closed(), 1));
  await settled(() => eq(kinds('task').filter(t => /thought|second/.test(t.text)).length, 2));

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
  await page.clock.fastForward(36e5); // another nap, with nothing on: not a word about the morning
  await page.clock.runFor(61000);
  eq(await rang(), []);

  // "Pick one for me" while looking at a day that is over: it goes on today, not on a day it would be late for
  const picked = async n => {
    await page.evaluate(n => {
      put(all('task').map(t => [t.id, null]));
      put([['task-p', { k: 'task', text: 'pick me', day: '', min: 15, star: 0, steps: [], done: false, at0: 1 }]]);
      A.dayTo(add(today(), n));
    }, n);
    await page.click('#view [data-a=pick]');
    return page.evaluate(() => diff(today(), S.get('task-p').day));
  };
  eq(await picked(2), 2); // planning ahead stays possible
  eq(await picked(0), 0);
  eq(await picked(-3), 0);
  await go('today');

  // a thought the disk refused: the small window keeps it, the planner does not, and trying again saves one copy
  await app.evaluate(({ ipcMain }) => {
    const L = ipcMain._invokeHandlers;
    globalThis.realSave = L.get('save');
    L.set('save', () => {
      throw new Error('disk full');
    });
  });
  await app.evaluate(() => process.emit('lumi-test-capture'));
  await cap.waitForFunction(() => document.getElementById('m').textContent.startsWith('Enter'));
  const held_ = t => page.evaluate(t => all('task').filter(x => x.text.includes(t)).length, t);
  for (const t of ['only one of me', 'soup in 3 minutes']) {
    await cap.fill('#t', t);
    await cap.evaluate(() => (document.getElementById('m').textContent = ''));
    await cap.press('#t', 'Enter');
    await cap.waitForFunction(() => document.getElementById('m').textContent.startsWith('That didn’t save'));
    eq(await cap.inputValue('#t'), t);
  }
  eq(
    [await held_('only one of me'), await page.evaluate(() => all('event').filter(x => x.text === 'soup').length)],
    [0, 0],
  );
  ok(await page.isHidden('#toast')); // it said "Saved to Thoughts"
  await app.evaluate(({ ipcMain }) => ipcMain._invokeHandlers.set('save', globalThis.realSave));
  await cap.fill('#t', 'only one of me');
  await cap.press('#t', 'Enter');
  await settled(() => eq(kinds('task').filter(t => t.text === 'only one of me').length, 1));
  eq(await held_('only one of me'), 1);

  // saved, closed and opened again within a moment: the closing left over from the first one leaves the new one alone
  const says = t => settled(async () => ok((await cap.textContent('#m')).startsWith(t)));
  await cap.waitForTimeout(800);
  await app.evaluate(() => process.emit('lumi-test-capture'));
  await says('Enter');
  await cap.fill('#t', 'quick one');
  await cap.press('#t', 'Enter');
  await says('Saved');
  const before = await closed();
  await cap.press('#t', 'Escape');
  await settled(async () => eq((await closed()) - before, 1));
  await app.evaluate(() => process.emit('lumi-test-capture'));
  await says('Enter');
  await cap.waitForTimeout(1000);
  eq((await closed()) - before, 1);

  // asleep when it was time to get ready: said once on waking, while there is still time for it
  const wake = async (...t) => {
    await page.clock.pauseAt(new Date(2027, 2, ...t));
    await page.clock.runFor(61000);
    return (await rang()).filter(x => !/^Meanwhile/.test(x[0])).map(x => x.join(': '));
  };
  await wake(12, 12, 0);
  await page.evaluate(() => {
    const e = (id, text, time, prep) => [
      id,
      { k: 'event', text, day: today(), time, prep, rep: '', at0: 1, done: false },
    ];
    put([e('event-g1', 'Doctor', '14:00', 60), e('event-g2', 'Gym', '14:05', 60), e('event-g3', 'Call', '13:27', 60)]);
    A.evt('event-g2');
  });
  eq(await wake(12, 13, 20), ['Doctor: Start getting ready now. It is at 14:00.', 'Call: At 13:27. Starting soon.']);
  await page.clock.runFor(180000);
  eq(await rang(), []);

  // asleep through last evening: the one message names it and says it was yesterday. Older days are left alone.
  const meanwhile = async (...t) => {
    await page.clock.pauseAt(new Date(2027, 2, ...t));
    await page.clock.runFor(61000);
    const L = (await rang()).filter(x => /^Meanwhile/.test(x[0]));
    ok(L.length < 2);
    return L[0]?.[1];
  };
  await page.evaluate(() =>
    put([
      ['event-m', { k: 'event', text: 'Meds', day: today(), time: '20:00', prep: 0, rep: '', at0: 1, done: false }],
    ]),
  );
  eq(await meanwhile(13, 6, 51), 'Doctor (yesterday, 14:00), Meds (yesterday, 20:00)'); // the ticked one stays out
  eq(await meanwhile(18, 8, 30), 'Pills (yesterday, 08:00), Pills (08:00)');

  // "This week" at the side is this week, whichever day was opened before; the arrows still go elsewhere
  const weekShown = () => page.getAttribute('#win', 'data-f');
  const thisWeek = await page.evaluate(() => 'week-' + monday(today()) + '|win');
  await page.evaluate(() => A.dayTo('2027-04-20'));
  await go('week');
  eq(await weekShown(), thisWeek);
  await page.click('#view [data-a=wk][data-id="7"]');
  ok((await weekShown()) > thisWeek);
  await page.evaluate(() => A.dayTo('2027-04-20'));
  await page.keyboard.press('Control+2');
  eq(await weekShown(), thisWeek);

  // quick taps: the redraw left over from one tap must not take the button away under the next one
  await go('today');
  await page.clock.runFor(100); // the click above has its own redraw waiting
  const glasses = () => page.evaluate(() => dd(cur).water),
    had = await glasses(),
    plus = await page.locator('[data-a=wat][data-id="1"]').boundingBox();
  await page.mouse.move(plus.x + plus.width / 2, plus.y + plus.height / 2);
  for (let i = 0; i < 5; i++) {
    await page.mouse.down();
    await page.clock.runFor(40);
    await page.mouse.up();
    await page.clock.runFor(30);
  }
  eq((await glasses()) - had, 5);
  await page.clock.runFor(100);
  eq(await page.textContent('.glass + .g .num'), `${had + 5} / 8`); // and the page caught up after the last one

  // every text can be read, in dark and light looks, on every page
  await page.evaluate(() => {
    const d = today();
    put([
      ['habit-1', { k: 'habit', text: 'Walk', goal: 7, at0: 1, done: false }],
      ['habit-2', { k: 'habit', text: 'Read', goal: 7, at0: 2, done: false }],
      ['day-' + d, { ...dd(d), h: ['habit-1'], good: 'Sun', water: 3, mood: 'Good' }],
      ['week-' + monday(d), { k: 'week', win: 'Slept well' }],
      ['month-' + d.slice(0, 7), { k: 'month', goals: 'Walk more', refl: 'Tea' }],
      ['since-1', { k: 'since', text: 'No takeaway', day: '2027-01-01', at0: 1, done: false }],
      ['money-1', { k: 'money', text: 'Tea', amount: 5, dir: 'out', day: d, cat: '', at0: 1, done: false }],
      ['map-1', { k: 'map', text: 'House', nodes: [{ i: 'a', p: 'r', t: 'Kitchen' }], at0: 1, done: false }],
      ['wish-1', { k: 'wish', text: 'Headphones', amount: 5, at0: 1, done: false }],
      ['goal-1', { k: 'goal', text: 'Run', steps: [{ t: 'Shoes', d: true }], at0: 1, done: false }],
      ['trip-1', { k: 'trip', text: 'Vienna', day: d, note: 'Tea', at0: 1, done: false }],
      ['bill-9', { k: 'bill', text: 'Cat food', amount: 5, day: d, rep: 'm', type: 'buy', at0: 1, done: false }],
      ['verse-1', { k: 'verse', text: 'Be still', ref: 'Psalm', at0: 1, done: false }],
      ['task-9', { k: 'task', text: 'Old', day: '2027-01-02', min: 15, star: 1, steps: [], at0: 1, done: false }],
      ['settings', { ...set_(), k: 'settings', off: [] }],
    ]);
  });
  const unreadable = look =>
    page.evaluate(async look => {
      const bad = new Set(),
        parts = c => {
          const m = c.match(/[\d.]+/g).map(Number),
            by = c.startsWith('color(') ? 255 : 1;
          return [m[0] * by, m[1] * by, m[2] * by, m[3] ?? 1];
        },
        over = (t, b) => [0, 1, 2].map(i => t[i] * t[3] + b[i] * (1 - t[3])).concat(1),
        light = a =>
          a
            .slice(0, 3)
            .map(v => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
            .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0),
        ratio = (a, b) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);
      // all the colours that can be right behind an element
      const behind = e => {
        const glass = [];
        for (let x = e.matches('.hab .e') ? e.previousElementSibling : e; x; x = x.parentElement) {
          const c = getComputedStyle(x),
            stops = [...c.backgroundImage.matchAll(/rgba?\([^)]*\)|color\(srgb[^)]*\)/g)].map(m => parts(m[0])),
            solid = stops.filter(s => s[3] === 1),
            b = parts(c.backgroundColor);
          if (solid.length) return solid.map(s => glass.reduceRight((under, g) => over(g, under), s));
          if (b[3] === 1) return [glass.reduceRight((under, g) => over(g, under), b)];
          if (b[3] > 0) glass.push(b);
        }
        return [[255, 255, 255, 1]];
      };
      const look_ = () => {
        for (const e of document.querySelectorAll('#view *, #side *, #cap *, dialog[open] *')) {
          const field = e.matches(
            'input:not([type=checkbox], [type=range], [type=color], [type=file]), textarea, select',
          );
          if (!e.getClientRects().length || e.disabled || e.closest('svg, .fold, .sq, .ring')) continue;
          if (!field && ![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
          const c = getComputedStyle(e),
            size = parseFloat(c.fontSize),
            need = size >= 24 || (size >= 18.6 && +c.fontWeight >= 700) ? 3 : 4.5,
            colours = [c.color, ...(e.placeholder ? [getComputedStyle(e, '::placeholder').color] : [])];
          for (const t of colours)
            for (const b of behind(e)) {
              const r = ratio(over(parts(t), b), b);
              if (r < need)
                bad.add(
                  `${look} ${tab}: ${e.tagName} "${(e.value || e.textContent || e.placeholder).trim().slice(0, 30)}" ${r.toFixed(1)}`,
                );
            }
        }
      };
      put([['settings', { ...set_(), look }]]);
      for (const p of PAGES) {
        tab = p;
        render(true);
        look_();
      }
      const more = (p, f) => {
        tab = p;
        f();
        render(true);
        look_();
      };
      more('calendar', () => (year = true));
      year = false;
      more('maps', () => (mapId = 'map-1'));
      mapId = null;
      for (const [p, L] of Object.entries({ vision: 'gl', money: 'xbs', personal: 'tj', faith: 'p' }))
        for (const t of L) more(p, () => (sub[p] = t));
      for (const t of ['buy', 'wish']) more('buys', () => (sub.buys = t));
      sub = {};
      more('today', () => put([['day-' + today(), { ...dd(today()), energy: 'low' }]]));
      put([['day-' + today(), { ...dd(today()), energy: 'ok' }]]);
      openEd('event', null, { day: today(), rep: 'w' });
      look_();
      $('dlg').close();
      openFold('maps');
      look_();
      $('fdlg').close();
      return [...bad];
    }, look);
  await page.evaluate(() => put([['settings', { ...set_(), mbg: '#7d7f86', mhot: '#8a7f7f' }]])); // about the worst own colours
  for (const look of ['night', 'pink', 'sky', 'forest', 'graphite', 'lilac', 'sand', 'mint', 'mine'])
    eq(await unreadable(look), []);
  eq(errors, []);
  console.log('everyday passed');
} catch (e) {
  console.error(e);
  await page?.screenshot({ path: path.join(shots || root, shots ? 'fail5.png' : 'docs/fail.png') }).catch(() => {});
  process.exitCode = 1;
} finally {
  await finish(app);
}
