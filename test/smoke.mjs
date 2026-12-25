// Opens the real app with an empty, temporary data folder and clicks through it. Run: npm run smoke
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { root, data, old, errors, pushed, file, kinds, open, settled, finish } from './app.mjs';
const shots = process.env.SHOTS;
fs.writeFileSync(path.join(data, 'prefs.json'), '{"lang":"en"}'); // the long walk is in English; Hungarian and German follow at the end
let [app, page] = await open();
const go = id => page.click(`#side [data-id="${id}"]`),
  shot = async n => {
    if (shots) {
      await page.evaluate(() => (document.getElementById('toast').hidden = true));
      await page.screenshot({ path: path.join(shots, n + '.png') });
    }
  };
const form = async o => {
  for (const k in o) {
    const f = page.locator('#f_' + k);
    if ((await f.evaluate(e => e.tagName)) === 'SELECT') await f.selectOption(o[k]);
    else await f.fill(o[k]);
  }
  await page.click('#dlg .go');
};
try {
  await page.fill(
    '#dump',
    'dentist tomorrow 4pm\nedzés minden hétfő 18:30\nwalk every day 11:55pm\nbuy flowers\nBook the flights <b>x</b>',
  );
  await page.click('[data-a=sortIt]');
  await settled(() => {
    assert.equal(kinds('event').length, 3);
    assert.equal(kinds('task').length, 2);
  });
  await page.fill('#capText', 'Reply to Anna');
  await page.click('[data-a=capToday]');
  await page.fill('#capText', 'Renew passport');
  await page.click('[data-a=capToday]');
  await page.click('.focus [data-a=edit]');
  await form({ steps: 'Open laptop\nFind the email' });
  await page.waitForSelector('text=First tiny step: Open laptop');
  await page.click('[data-a=step]');
  await page.waitForSelector('text=First tiny step: Find the email');
  await page.fill('#quickT', 'lunch with Sam 1pm');
  await page.press('#quickT', 'Enter');
  await page.waitForSelector('text=lunch with Sam');
  for (let i = 0; i < 3; i++) await page.click('[data-a=wat][data-id="1"]');
  await page.click('[data-a=slp][data-id="0.5"]');
  await page.click('[data-a=mov][data-id="10"]');
  await page.click('[data-a=mood][data-id^=Good]');
  await page.click('[data-a=evt]');
  await settled(() => {
    const d = kinds('day')[0];
    assert.deepEqual([d.water, +d.sleep, d.move, d.mood, d.ev.length], [3, 7, 10, 'Good', 1]);
  });
  for (const h of ['Move for 10 minutes', 'Phone down by 10']) {
    await page.click('[data-a=new][data-id=habit]');
    await form({ text: h });
  }
  await page.click('[data-a=hab]');
  await go('habits');
  await page.click('[data-a=new][data-id^=since]');
  await form({ text: 'scrolling in bed', day: '2026-12-01' });
  await page.click('[data-a=slip]');
  await settled(() => {
    assert.ok(kinds('since')[0].best >= 20);
  });
  await go('library');
  await page.click('[data-a=new]');
  await form({ text: 'Atomic Habits', status: 'reading', at: '40', pages: '320' });
  await go('money');
  await page.click('[data-a=sub][data-id=b]');
  await page.click('header [data-a=new]');
  await form({ text: 'Rent', amount: '150000', day: '2027-01-31', rep: 'm' });
  await page.click('[data-a=paid]');
  await settled(() => {
    assert.equal(kinds('bill')[0].day, '2027-02-28');
  });
  await go('year');
  await page.locator('#w_Money').fill('2');
  await page.locator('#w_Family').fill('8');
  await page.waitForSelector('text=Lowest right now: Money');
  await settled(async () => assert.equal(await page.locator('.px button').count(), 365));
  await shot('year');
  await go('maps');
  await page.click('[data-a=new]');
  await form({ text: 'My 2027 focus' });
  await page.click('[data-a=map]');
  for (const t of ['Health', 'Work', 'Travel', 'Home', 'Friends']) {
    await page.fill('#branchT', t);
    await page.press('#branchT', 'Enter');
  }
  await settled(async () => assert.equal(await page.locator('.bub:not(.c)').count(), 5));
  await page.click('.bub:has-text("Travel")');
  await page.fill('#branchT', 'Vienna by train');
  await page.press('#branchT', 'Enter');
  await page.click('[data-a=node][data-id=r]');
  await page.waitForSelector('text=1 inside');
  await shot('maps');
  await page.click('.bub:has-text("Travel")');
  await page.click('[data-a=nodeDel]');
  await page.click('#toast [data-a=undo]');
  await settled(() => {
    assert.equal(kinds('map')[0].nodes.length, 6);
  });
  await go('vision');
  await page.click('header [data-a=new]');
  await page.setInputFiles('#f_photo', path.join(root, 'build', 'icon.png'));
  await page.waitForSelector('text=Photo added');
  await form({ text: 'A calm year' });
  await page.waitForFunction(() => document.querySelector('.pol img')?.naturalWidth > 0);
  for (const id of ['week', 'calendar', 'thoughts', 'routines', 'health', 'personal', 'buys', 'setup']) {
    await go(id);
    await settled(async () => assert.ok(await page.locator('#view h1').first().isVisible(), id));
    await settled(async () =>
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), id + ' is too wide'),
    );
  }
  await page.fill('#s_name', 'Sam');
  await page.press('#s_name', 'Tab');
  await go('today');
  await page.waitForSelector('text=, Sam');
  await shot('today');
  if (shots) {
    await page.evaluate(() => scrollTo(0, 760));
    await page.waitForTimeout(100);
    await shot('today-lower');
    await page.evaluate(() => scrollTo(0, 0));
  }
  await settled(async () => assert.equal(await page.locator('#view b').count(), 0, 'typed HTML must stay text'));
  await go('setup');
  await page.click('[data-a=look][data-id=pink]');
  await go('today');
  await settled(async () => assert.equal(await page.evaluate(() => document.documentElement.dataset.look), 'pink'));
  await shot('today-pink');
  await go('setup');
  await page.click('[data-a=look][data-id=night]');
  // the shortcut's window: opens while a dialog is up, saves, then hides; Esc hides it too
  await go('today');
  await page.click('[data-a=new][data-id=habit]');
  const press = () => app.evaluate(({ Menu }, x) => process.emit('lumi-test-capture'), 0);
  const opened = app.waitForEvent('window');
  await press();
  const cap = await opened;
  await cap.waitForSelector('#t');
  const visible = t =>
      app.evaluate(
        ({ BrowserWindow }, t) => BrowserWindow.getAllWindows().some(w => w.getTitle() === t && w.isVisible()),
        t,
      ),
    until = async (v, t = 'Catch a thought') => {
      for (let i = 0; i < 150 && (await visible(t)) !== v; i++) await new Promise(r => setTimeout(r, 100));
      await settled(async () => assert.equal(await visible(t), v));
    };
  await until(true);
  await cap.waitForTimeout(200);
  if (shots) await cap.screenshot({ path: path.join(shots, 'capture.png') });
  await cap.fill('#t', 'call the bank <i>x</i>');
  await cap.press('#t', 'Enter');
  await until(false);
  assert.ok(kinds('task').some(t => t.text === 'call the bank <i>x</i>' && !t.day));
  await page.click('#dlg [data-a=close]');
  await press();
  await until(true);
  await cap.press('#t', 'Escape');
  await until(false);
  await go('setup');
  // reminders on the phone: nothing leaves before it is switched on, and switching off takes everything back
  assert.equal(pushed.length, 0);
  await page.click('[data-a=phone]');
  await page.waitForSelector('#topic');
  await settled(() => assert.ok(pushed.filter(x => x.delay).length >= 2));
  await page.waitForTimeout(500);
  const code = await page.textContent('#topic'),
    planned = pushed.filter(x => x.delay);
  assert.match(code, /^lumi-/);
  assert.ok(planned.length >= 2);
  assert.ok(planned.every(x => x.topic === code));
  assert.ok(planned.some(x => x.title === 'dentist'));
  await page.click('[data-a=phoneTest]');
  await page.waitForSelector('text=It should reach your phone');
  assert.ok(pushed.some(x => x.title === 'Hello from Lumi'));
  if (shots) {
    await page.locator('#topic').scrollIntoViewIfNeeded();
    await shot('phone');
  }
  await go('today');
  await page.fill('#quickT', 'last minute thing in 2 minutes');
  await page.press('#quickT', 'Enter');
  await settled(() => assert.ok(pushed.some(x => x.title === 'last minute thing')));
  await page.waitForTimeout(500);
  const late = pushed.filter(x => x.title === 'last minute thing');
  assert.equal(late.length, 1);
  assert.equal(late[0].delay, undefined);
  await go('setup');
  const n = pushed.length;
  await page.click('[data-a=phone]');
  await settled(() => {
    assert.equal(pushed.slice(n).filter(x => x.m === 'DELETE').length, planned.length);
  });
  // "in 3 minutes", from the plan and from the bar at the top
  await go('today');
  await page.fill('#quickT', 'tea in 3 minutes');
  await page.press('#quickT', 'Enter');
  await page.fill('#capText', 'kenyér 20 perc múlva');
  await page.press('#capText', 'Enter');
  await settled(() => {
    for (const t of ['tea', 'kenyér'])
      assert.ok(
        kinds('event').some(e => e.text === t && /^\d\d:\d\d$/.test(e.time)),
        t,
      );
  });
  // folders: right-click, own colours, emoji, name, photo, reset
  await page.click('#side [data-id=money]', { button: 'right' });
  await page.fill('#fo_name', 'Piggy <i>bank</i>');
  await page.fill('#fo_icon', '🐷🐷');
  await page.click('[data-a=fown][data-id="2"]');
  await page.locator('#fo_a').fill('#112233');
  await page.locator('#fo_b').fill('#44ff88');
  if (shots) await shot('folder');
  await page.click('#fdlg .go');
  await settled(() => {
    const st = file().settings.fold.money;
    assert.deepEqual([st.name, st.icon, st.t, st.a, st.b], ['Piggy <i>bank</i>', '🐷', 2, '#112233', '#44ff88']);
  });
  await settled(async () => assert.match(await page.textContent('#side [data-id=money]'), /🐷Piggy <i>bank<\/i>/));
  await settled(async () => assert.ok(await page.locator('#side [data-id=money] .fold.t2').count()));
  await page.click('#side [data-id=health]', { button: 'right' });
  await page.click('[data-a=fpat][data-id="4"]');
  await page.click('#fdlg .go');
  await settled(() => {
    assert.equal(file().settings.pat.health, 4);
  });
  await settled(async () => assert.ok(await page.locator('#side [data-id=health] .fold.p4').count()));
  await page.click('#side [data-id=library]', { button: 'right' });
  await page.setInputFiles('#fo_photo', path.join(root, 'build', 'icon.png'));
  await page.waitForSelector('text=Your photo is on it');
  await page.click('#fdlg .go');
  await settled(() => {
    assert.equal(file().settings.fold.library.t, 'photo');
  });
  await settled(async () =>
    assert.match(
      await page.locator('#side [data-id=library] .fold').evaluate(e => getComputedStyle(e).backgroundImage),
      /photo\//,
    ),
  );
  await page.click('#side [data-id=library]', { button: 'right' });
  await page.click('[data-a=freset]');
  await settled(() => {
    assert.equal(file().settings.fold.library, undefined);
  });
  // themes and shapes, then the other languages: every page must be fully translated and must fit
  await go('setup');
  for (const k of ['round', 'square', 'heart', 'folder']) {
    await page.click(`[data-a=shape][data-id=${k}]`);
    await page.waitForFunction(k => document.documentElement.dataset.shape === k, k);
    if (shots) await shot('shape-' + k);
  }
  for (const k of ['sky', 'forest', 'graphite', 'lilac', 'sand', 'mint', 'mine']) {
    await go('setup');
    await page.click(`[data-a=look][data-id=${k}]`);
    await page.waitForFunction(
      k =>
        document.querySelector(`[data-a=look][data-id=${k}]`).ariaPressed === 'true' &&
        document.documentElement.dataset.look === 'own',
      k,
    );
    if (shots) {
      await go('today');
      await shot('theme-' + k);
    }
  }
  await go('setup');
  await page.locator('#s_mbg').fill('#fff3c4');
  await page.locator('#s_mhot').fill('#0055ff');
  await settled(() => {
    assert.equal(file().settings.mbg, '#fff3c4');
  });
  await settled(async () =>
    assert.equal(await page.evaluate(() => document.documentElement.style.colorScheme), 'light'),
  );
  if (shots) await shot('theme-mine2');
  const flags = async () =>
    page.evaluate(() => {
      const en = new Set(
          lang.T.filter(r => r[0] !== r[lang.now() === 'hu' ? 1 : 2] && /[a-z]{3}/i.test(r[0])).map(r => r[0]),
        ),
        own = new Set(
          lang.T.flatMap(r => {
            const t = r[lang.now() === 'hu' ? 1 : 2];
            return [t, ...t.split(/<[^>]+>/).map(x => x.trim())];
          }),
        ),
        out = [],
        w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) {
        const t = w.currentNode.textContent.trim();
        if (en.has(t) && !own.has(t) && !w.currentNode.parentElement.closest('script')) out.push(t);
      }
      for (const e of document.querySelectorAll('[placeholder],[aria-label],[title]'))
        for (const a of ['placeholder', 'aria-label', 'title'])
          if (en.has(e.getAttribute(a)) && !own.has(e.getAttribute(a))) out.push(a + ': ' + e.getAttribute(a));
      return out;
    });
  await page.click('[data-a=look][data-id=night]');
  await page.click('#side [data-id=money]', { button: 'right' });
  await page.fill('#fo_name', 'Malacpersely');
  await page.click('#fdlg .go');
  for (const l of ['de', 'hu']) {
    await go('setup');
    await page.click(`[data-a=lang][data-id=${l}]`);
    await page.waitForFunction(x => document.documentElement.lang === x, l);
    for (const id of [
      'today',
      'week',
      'calendar',
      'thoughts',
      'year',
      'maps',
      'vision',
      'library',
      'habits',
      'routines',
      'money',
      'health',
      'personal',
      'buys',
      'setup',
    ]) {
      await go(id);
      await settled(async () => assert.deepEqual(await flags(), [], l + ' ' + id));
      await settled(async () =>
        assert.ok(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          id + ' is too wide in ' + l,
        ),
      );
      if (shots && l === 'hu') {
        await shot('hu-' + id);
        if (['today', 'setup'].includes(id)) {
          await page.evaluate(() => scrollTo(0, 800));
          await shot('hu-' + id + '2');
          await page.evaluate(() => scrollTo(0, 0));
        }
      }
      if (shots && l === 'de' && id === 'today') await shot('de-today');
    }
    for (const k of [
      'task',
      'event',
      'bill',
      'money',
      'budget',
      'saving',
      'habit',
      'routine',
      'since',
      'map',
      'book',
      'vision',
      'goal',
      'bucket',
      'person',
      'trip',
      'journal',
      'wish',
      'post',
      'verse',
      'prayer',
    ]) {
      await page.evaluate(k => {
        const b = document.createElement('button');
        b.dataset.a = 'new';
        b.dataset.id = k;
        document.getElementById('view').append(b);
        b.click();
      }, k);
      await settled(async () => assert.deepEqual(await flags(), [], l + ' form ' + k));
      await page.click('#dlg [data-a=close]');
    }
    await page.click('#side [data-id=money]', { button: 'right' });
    await settled(async () => assert.deepEqual(await flags(), [], l + ' folder form'));
    if (shots && l === 'hu') await shot('hu-folder');
    await page.click('[data-a=fclose]');
    await settled(async () => assert.deepEqual(await page.evaluate(() => [...lang.missing]), []));
  }
  await press();
  await until(true, 'Gyors jegyzet');
  await cap.waitForFunction(() => document.getElementById('s').textContent === 'Mentés');
  if (shots) await cap.screenshot({ path: path.join(shots, 'capture-hu.png') });
  await cap.fill('#t', 'mosás 10 perc múlva');
  await cap.press('#t', 'Enter');
  await until(false, 'Gyors jegyzet');
  assert.ok(kinds('event').some(e => e.text === 'mosás' && e.time));
  await go('setup');
  await page.click('[data-a=ptray]');
  await page.waitForTimeout(150);
  // typing survives a full quit without clicking anywhere else, and so does a half-written form
  await go('week');
  await page.click('#win');
  await page.keyboard.type('Ezt épp írom');
  await settled(() => {
    assert.ok(
      kinds('week').some(w => w.win === 'Ezt épp írom'),
      'saved while typing',
    );
  });
  await page.keyboard.type(', és ezt is');
  await app.close();
  assert.ok(
    kinds('week').some(w => w.win === 'Ezt épp írom, és ezt is'),
    'saved on the way out',
  );
  [app, page] = await open();
  await go('calendar');
  await page.click('#mg');
  await page.keyboard.type('sok víz');
  await page.keyboard.press('Control+1');
  await page.waitForSelector('#dump');
  assert.ok(
    kinds('month').some(m => m.goals === 'sok víz'),
    'saved when the page changes',
  );
  await page.fill('#dump', 'félbehagyott gondolat');
  await go('week');
  await go('today');
  await settled(async () => assert.equal(await page.inputValue('#dump'), 'félbehagyott gondolat'));
  await page.fill('#capText', 'fent is');
  await page.click('[data-a=new][data-id=habit]');
  await page.fill('#f_text', 'olvasás');
  await page.waitForTimeout(450);
  await page.keyboard.press('Escape');
  await page.waitForSelector('text=Bezárva mentés nélkül');
  await page.click('#toast [data-a=undo]');
  await settled(async () => assert.equal(await page.inputValue('#f_text'), 'olvasás'));
  await page.fill('#f_text', '   ');
  await page.click('#dlg .go');
  await settled(async () =>
    assert.ok(await page.locator('#dlg').evaluate(d => d.open), 'an empty name keeps the form open'),
  );
  await page.fill('#f_text', 'olvasás este');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('lumi-form') || '{}').v?.text === 'olvasás este');
  await page.waitForTimeout(6000);
  await app.close(); // the browser part writes its notes to disk every few seconds
  [app, page] = await open();
  await settled(async () => assert.equal(await page.inputValue('#f_text'), 'olvasás este', 'the form comes back'));
  await page.click('#dlg .go');
  await settled(() => {
    assert.ok(kinds('habit').some(h => h.text === 'olvasás este'));
  });
  await settled(async () => assert.equal(await page.inputValue('#dump'), 'félbehagyott gondolat'));
  await settled(async () => assert.equal(await page.inputValue('#capText'), 'fent is'));
  await page.fill('#dump', '');
  await page.fill('#capText', '');
  // dates land where they were meant, and the message says where
  await page.fill('#quickT', '2027.03.09 10:00 szerelő');
  await page.press('#quickT', 'Enter');
  await settled(() => {
    assert.ok(kinds('event').some(e => e.text === 'szerelő' && e.day === '2027-03-09' && e.time === '10:00'));
  });
  await settled(async () => assert.match(await page.textContent('#toast'), /márc.*10:00/));
  await page.fill('#quickT', 'minden második nap 8:00 séta');
  await page.press('#quickT', 'Enter');
  await settled(() => {
    assert.ok(kinds('task').some(t => t.text === 'minden második nap 8:00 séta' && !t.day));
  });
  // undo never takes back something newer than itself
  await go('setup');
  await page.click('#side [data-id=health]', { button: 'right' });
  await page.click('#fdlg .go');
  await page.waitForSelector('#toast [data-a=undo]:visible');
  await page.click('[data-a=shape][data-id=heart]');
  await page.waitForSelector('#toast [data-a=undo]', { state: 'hidden' });
  await settled(() => assert.equal(file().settings.shape, 'heart'));
  await page.click('[data-a=shape][data-id=folder]');
  await settled(() => assert.equal(file().settings.shape, 'folder'));
  const before = file();
  await app.close();
  [app, page] = await open();
  await settled(async () =>
    assert.ok(
      await page.locator('#note').isHidden(),
      'nothing to repair in good data: ' + (await page.textContent('#note')),
    ),
  );
  assert.deepEqual(file(), before);
  await page.waitForSelector('text=, Sam');
  assert.equal(fs.readdirSync(path.join(data, 'backups')).length, 1);
  await app.close();
  fs.writeFileSync(path.join(data, 'planner.json'), '{"broken'); // damaged file: the backup opens and nothing is thrown away
  [app, page] = await open();
  await page.waitForSelector('text=megsérült');
  await page.waitForSelector('text=, Sam');
  assert.ok(fs.readdirSync(data).some(f => f.startsWith('planner-damaged')));
  await app.close(); // renamed app: the first start brings the old folder's data along and leaves the old folder alone
  fs.writeFileSync(path.join(data, 'planner.json'), JSON.stringify(before));
  fs.rmSync(old, { recursive: true });
  fs.cpSync(data, old, { recursive: true, filter: f => !/lockfile|Cache|Network|Storage/.test(f) });
  for (const f of ['planner.json', 'prefs.json', 'photos', 'backups'])
    fs.rmSync(path.join(data, f), { recursive: true, force: true });
  [app, page] = await open();
  await page.waitForSelector('text=, Sam');
  assert.deepEqual(file(), before);
  assert.ok(fs.existsSync(path.join(old, 'planner.json')));
  assert.equal(fs.readdirSync(path.join(data, 'photos')).length, 2);
  await app.close();
  for (const f of fs.readdirSync(data)) fs.rmSync(path.join(data, f), { recursive: true, force: true });
  fs.rmSync(path.join(old, 'planner.json')); // someone new: Hungarian from the first moment
  [app, page] = await open();
  await page.waitForSelector('text=Mai program');
  await app.close();
  fs.writeFileSync(
    path.join(data, 'planner.json'),
    JSON.stringify({
      'bill-1': { k: 'bill', text: 'Lakbér' },
      'event-1': { k: 'event', text: 'Hibás', day: 'x', time: 5 },
      'task-1': null,
      'day-2026-12-26': { k: 'day', h: 3 },
      settings: { k: 'settings', off: 5 },
    }),
  ); // a hand-edited file
  [app, page] = await open();
  await page.waitForSelector('text=hibás bejegyzést kijavítottam');
  await page.waitForSelector('text=Lakbér');
  for (const id of ['week', 'calendar', 'thoughts', 'year', 'money', 'habits', 'setup', 'today']) {
    await go(id);
    await settled(async () => assert.equal(await page.locator('text=nem sikerült megjeleníteni').count(), 0, id));
  }
  assert.ok(fs.readdirSync(data).some(f => f.startsWith('planner-original')));
  await app.close();
  [app, page] = await open();
  await settled(async () => assert.ok(await page.locator('#note').isHidden(), 'repaired once, quiet afterwards'));
  assert.deepEqual(errors, []);
  console.log('smoke test passed');
} catch (e) {
  console.error(e);
  if (shots) await page.screenshot({ path: path.join(shots, 'fail.png') }).catch(() => {});
  process.exitCode = 1;
} finally {
  await finish(app);
}
