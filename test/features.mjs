// The second walk: repeating things, routines, bills, backups with photos, years, zoom. Run: npm run features
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { root, data, errors, pushed, file, kinds, open, settled, finish } from './app.mjs';
const { iso, add, monday, weekday, occurs } = createRequire(import.meta.url)('../app/lib.js'),
  { unpack } = createRequire(import.meta.url)('../zip.js'),
  { check } = createRequire(import.meta.url)('../app/check.js');
const T = iso(new Date()),
  Y = add(T, -1),
  M = add(monday(T), 7),
  shots = process.env.SHOTS,
  eq = assert.deepEqual,
  ok = assert.ok;
const idOf = t => Object.entries(file()).find(([, d]) => d.text === t)?.[0],
  get = t => file()[idOf(t)];
const seed = {
  settings: { k: 'settings', name: 'Sam' },
  'habit-1': { k: 'habit', text: 'Walk', goal: 7, at0: 1, done: false },
  [`day-${T}`]: {
    k: 'day',
    day: T,
    energy: 'ok',
    mood: '',
    water: 0,
    sleep: 13.5,
    move: 0,
    h: ['habit-1', 'gone-1', 'gone-2'],
    ev: [],
    good: '',
  },
  'routine-1': {
    k: 'routine',
    text: 'Drinks',
    when: 'd',
    at0: 1,
    done: false,
    steps: [
      { t: 'Water', d: false },
      { t: 'Tea', d: false },
      { t: 'Water', d: false },
    ],
  },
  [`rt-d${T}`]: { k: 'rt', d: { 'routine-1': ['Water'] } },
  'bill-1': {
    k: 'bill',
    text: 'Rent',
    amount: 100,
    day: T,
    rep: 'm',
    type: 'bill',
    dom: +T.slice(8),
    at0: 1,
    done: false,
  },
  'bill-2': { k: 'bill', text: 'Fridge', amount: 900, day: T, rep: '', type: 'bill', at0: 2, done: false },
  'event-1': { k: 'event', text: 'Dentist', day: T, time: '23:58', prep: 0, rep: '', at0: 1, done: false },
  'task-1': { k: 'task', text: 'Yesterday thing', day: Y, min: 15, star: 0, steps: [], at0: 1, done: false },
  ...Object.fromEntries(
    Array.from({ length: 130 }, (_, i) => [
      `money-${i}`,
      { k: 'money', text: `Coffee ${i}`, amount: 1, dir: 'out', day: T, cat: '', at0: i, done: false },
    ]),
  ),
};
fs.writeFileSync(path.join(data, 'prefs.json'), '{"lang":"en"}');
fs.writeFileSync(path.join(data, 'planner.json'), JSON.stringify(seed));
const OLDPIC = '11111111-1111-4111-8111-111111111111',
  KEPT = '22222222-2222-4222-8222-222222222222',
  NEWPIC = '33333333-3333-4333-8333-333333333333',
  pics = path.join(data, 'photos');
fs.mkdirSync(pics);
fs.mkdirSync(path.join(data, 'backups'));
for (const p of [OLDPIC, KEPT, NEWPIC]) {
  fs.writeFileSync(path.join(pics, p + '.jpg'), Buffer.from([0xff, 0xd8, 0xff]));
  if (p !== NEWPIC) fs.utimesSync(path.join(pics, p + '.jpg'), new Date('2026-01-01'), new Date('2026-01-01'));
}
fs.writeFileSync(
  path.join(data, 'backups', 'planner-2026-01-02.json'),
  JSON.stringify({ 'vision-9': { k: 'vision', text: 'old', photo: KEPT } }),
);
let app, page;
const go = id => page.click(`#side [data-id="${id}"]`),
  shot = n => shots && page.screenshot({ path: path.join(shots, 'f-' + n + '.png') });
const pick = (kind, p) =>
  app.evaluate(
    ({ dialog }, [k, p]) => {
      dialog[k] = async () => ({ canceled: false, filePath: p, filePaths: [p] });
    },
    [kind, p],
  );
try {
  [app, page] = await open();
  await settled(async () => assert.ok(await page.locator('#note').isHidden(), await page.textContent('#note')));
  // photos: only the old one that no backup needs is gone
  await settled(() => eq(fs.readdirSync(pics).sort(), [KEPT + '.jpg', NEWPIC + '.jpg']));
  // habits that no longer exist are not counted; fixed times stay on a low day
  await settled(async () => assert.match(await page.textContent('.strip .is'), /1\/1/));
  await page.click('[data-a=energy][data-id=low]');
  await page.waitForSelector('text=Low day plan');
  await settled(async () => ok(await page.locator('.tl >> text=Dentist').isVisible()));
  await shot('low');
  await page.click('[data-a=energy][data-id=ok]');
  // ticked on yesterday's page: it counts for yesterday
  await page.click('[data-a=wk][data-id="-1"]');
  await page.click('[data-a=tick][data-id=task-1]');
  await settled(() => eq(file()['task-1'].doneDay, Y));
  await go('today');
  // sorting: no line is lost, several days are one event, unclear times are left alone
  await page.fill(
    '#dump',
    Array.from({ length: 75 }, (_, i) => 'line ' + (i + 1)).join('\n') +
      '\nTraining minden hétfő szerda péntek 18:00\nfilm 2:15 hosszú',
  );
  await page.click('[data-a=sortIt]');
  await settled(() => {
    eq(kinds('task').filter(t => /^line \d+$/.test(t.text)).length, 75);
    const e = kinds('event').filter(x => x.text === 'Training');
    eq(e.length, 1);
    eq([e[0].wd, e[0].rep], [[0, 2, 4], 'w']);
    ok(get('film 2:15 hosszú').k === 'task');
  });
  // one of them can be taken out, from the day it is on
  await go('week');
  await page.click('header [data-a=wk][data-id="7"]');
  await page.click(`[data-a=edit][data-id="${idOf('Training')}|${add(M, 2)}"]`);
  await settled(async () => ok(await page.locator('#f_wd').isVisible()));
  await settled(async () => eq(await page.locator('#f_wd input:checked').count(), 3));
  await shot('days');
  await page.click('#dlgOne');
  await settled(() => eq(get('Training').ex, [add(M, 2)]));
  await settled(async () => eq(await page.locator('#view >> text=Training').count(), 2));
  await page.click('#toast [data-a=undo]');
  await settled(() => ok(!get('Training').ex?.length));
  await settled(async () => eq(await page.locator('#view >> text=Training').count(), 3));
  // choosing days in the form: the start moves to the first chosen day
  await go('calendar');
  await page.click('header [data-a=new]');
  await page.fill('#f_text', 'Yoga');
  await page.fill('#f_day', M);
  await settled(async () => ok(await page.locator('#f_wd').isHidden()));
  await page.selectOption('#f_rep', 'w');
  await settled(async () => eq(await page.locator('#f_wd input:checked').evaluateAll(L => L.map(x => x.value)), ['0']));
  await page.check('#f_wd input[value="3"]');
  await page.uncheck('#f_wd input[value="0"]');
  await page.check('#f_wd input[value="5"]');
  await page.click('#dlg .go');
  await settled(() => {
    const y = get('Yoga');
    eq([y.day, y.wd], [add(M, 3), [3, 5]]);
  });
  // a monthly bill shows up next month too
  await page.click('header [data-a=mo][data-id="1"]');
  await page.waitForSelector('.cal em.b >> text=Rent');
  // the same step twice in a routine: two ticks, and the old tick is still there
  await go('routines');
  const box = i => page.locator(`[data-a=rstep][data-id="routine-1|${i}"]`);
  await settled(async () => eq([await box(0).isChecked(), await box(2).isChecked()], [true, false]));
  await box(2).click();
  await settled(() => eq(file()[`rt-d${T}`].d['routine-1'].length, 2));
  await box(0).click();
  await settled(async () => eq([await box(0).isChecked(), await box(2).isChecked()], [false, true]));
  // long sleep is shown as it is
  await go('health');
  await settled(async () => eq(await page.inputValue('#slp'), '13.5'));
  // a paid one-off bill stays visible; the money list goes on after a hundred
  await go('money');
  await page.click('[data-a=sub][data-id=b]');
  await page.click('[data-a=paid][data-id=bill-2]');
  await page.waitForSelector('text=Already paid');
  await settled(async () => ok(await page.locator('.card:has(h2:text("Already paid")) >> text=Fridge').isVisible()));
  await shot('paid');
  await page.click('[data-a=sub][data-id=x]');
  await settled(async () => eq(await page.locator('#view li').count(), 100));
  await page.click('[data-a=moneyMore]');
  await page.waitForFunction(() => document.querySelectorAll('#view li').length === 131);
  // any year, leap years included
  await go('year');
  await page.click('[data-a=yv][data-id="1"]');
  await page.waitForSelector('h1 >> text=2028');
  await settled(async () => eq(await page.locator('.px button').count(), 366));
  await shot('year');
  // zoom: keys, and it is still there after a restart; the capture window has its own size
  const factor = () =>
    app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.getZoomFactor());
  await page.keyboard.press('Control++');
  await page.keyboard.press('Control++');
  await settled(async () => eq(Math.round((await factor()) * 10), 12));
  // a new code: everything waiting is taken back from the old one and sent to the new one
  await go('setup');
  await page.click('[data-a=phone]');
  await page.waitForSelector('#topic');
  const first = await page.textContent('#topic');
  await settled(() => ok(pushed.some(x => x.topic === first && x.delay)));
  await page.click('[data-a=phoneNew]');
  await page.click('#ask button[value=""]');
  await settled(async () => eq(await page.textContent('#topic'), first));
  await page.click('[data-a=phoneNew]');
  await shot('ask');
  await page.click('#askY');
  await page.waitForFunction(c => document.getElementById('topic').textContent !== c, first);
  const second = await page.textContent('#topic');
  const waiting = new Set(pushed.filter(x => x.topic === first && x.delay).map(x => x.sequence_id));
  await settled(() => {
    eq(
      new Set(pushed.filter(x => x.m === 'DELETE' && x.u.startsWith('/' + first + '/')).map(x => x.u.split('/').pop())),
      waiting,
    );
    ok(pushed.some(x => x.topic === second && x.delay));
  });
  await page.click('[data-a=phone]');
  // the backup is one file with the photos in it, and opening it asks first
  await go('vision');
  await page.click('header [data-a=new]');
  await page.setInputFiles('#f_photo', path.join(root, 'build', 'icon.png'));
  await page.waitForSelector('text=Photo added');
  await page.fill('#f_text', 'Sea');
  await page.click('#dlg .go');
  await settled(() => ok(get('Sea')?.photo));
  const pic = get('Sea').photo,
    zip = path.join(data, 'b.zip');
  await go('setup');
  await pick('showSaveDialog', zip);
  await page.click('[data-a=expo]');
  await page.waitForSelector('text=Backup saved');
  eq([...unpack(fs.readFileSync(zip)).keys()], ['planner.json', `photos/${pic}.jpg`]);
  const full = file();
  await page.fill('#capText', 'written after the backup');
  await page.press('#capText', 'Enter');
  await settled(() => ok(get('written after the backup')));
  fs.rmSync(path.join(pics, pic + '.jpg'));
  await pick('showOpenDialog', zip);
  await page.click('[data-a=impo]');
  await page.waitForSelector('#ask[open]');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#ask', { state: 'hidden' });
  ok(get('written after the backup'));
  ok(!fs.existsSync(path.join(pics, pic + '.jpg')));
  await page.click('[data-a=impo]');
  await page.click('#askY');
  await settled(() => eq(file(), check(full).data));
  ok(fs.existsSync(path.join(pics, pic + '.jpg')));
  const kept = fs.readdirSync(path.join(data, 'backups')).find(f => f.startsWith('planner-before-restore'));
  ok(fs.readFileSync(path.join(data, 'backups', kept), 'utf8').includes('written after the backup'));
  fs.writeFileSync(path.join(data, 'old.json'), JSON.stringify(seed));
  await pick('showOpenDialog', path.join(data, 'old.json'));
  await page.click('[data-a=impo]');
  await page.click('#askY');
  await settled(() => ok(!get('Sea') && get('Rent'))); // the older kind of backup
  fs.writeFileSync(path.join(data, 'bad.zip'), fs.readFileSync(zip).subarray(0, 300));
  await pick('showOpenDialog', path.join(data, 'bad.zip'));
  await page.click('[data-a=impo]');
  await page.waitForSelector('text=not a Lumi backup');
  // the timer rings after a restart, before anything is clicked
  await go('today');
  await page.evaluate(() =>
    localStorage.setItem('pinknight-timer', JSON.stringify({ end: Date.now() + 20000, run: true })),
  );
  await page.waitForTimeout(6000);
  await app.close(); // see smoke.mjs about the six seconds
  [app, page] = await open();
  await page.evaluate(() => {
    window.rang = '';
    const s = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...a) {
      window.rang = this.context.state;
      return s.apply(this, a);
    };
  });
  // a computer without speakers, like the one that builds the releases, cannot play it; there it only has to try
  const speakers = await page.evaluate(async () =>
    (await navigator.mediaDevices.enumerateDevices()).some(d => d.kind === 'audiooutput'),
  );
  await page.waitForFunction(s => (s ? window.rang === 'running' : window.rang !== ''), speakers);
  await settled(async () => eq(Math.round((await factor()) * 10), 12));
  eq(speakers ? errors : errors.filter(e => !/audio/i.test(e)), []);
  console.log('features passed, speakers: ' + speakers);
} catch (e) {
  console.error(e);
  await page?.screenshot({ path: path.join(shots || root, shots ? 'fail2.png' : 'docs/fail.png') }).catch(() => {});
  process.exitCode = 1;
} finally {
  await finish(app);
}
