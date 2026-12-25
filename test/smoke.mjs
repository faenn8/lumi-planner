// Opens the real app with an empty, temporary data folder and clicks through it. Run: npm run smoke
import { _electron } from 'playwright-core';
import fs from 'node:fs'; import http from 'node:http'; import os from 'node:os'; import path from 'node:path'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), data = fs.mkdtempSync(path.join(os.tmpdir(), 'lumi-')), shots = process.env.SHOTS;
const pushed = [], ntfy = http.createServer((q, r) => { let b = ''; q.on('data', c => b += c).on('end', () => { pushed.push({ m: q.method, u: q.url, ...(b ? JSON.parse(b) : {}) }); r.end('{}'); }); }); await new Promise(r => ntfy.listen(0, '127.0.0.1', r)); // stands in for ntfy.sh
const open = async () => { const a = await _electron.launch({ ...(process.env.EXE ? { executablePath: process.env.EXE, args: [] } : { args: [root] }), env: { ...process.env, LUMI_DATA: data, LUMI_OLD: old, LUMI_NTFY: `http://127.0.0.1:${ntfy.address().port}` } }), p = await a.firstWindow(); p.setDefaultTimeout(8000); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text())); await p.waitForSelector('#main:not([inert])'); return [a, p]; };
const old = fs.mkdtempSync(path.join(os.tmpdir(), 'lumi-old-')); // stands in for the folder of the version called Pinknight
const errors = [], file = () => JSON.parse(fs.readFileSync(path.join(data, 'planner.json'), 'utf8')), kinds = k => Object.values(file()).filter(d => d.k === k);
let [app, page] = await open();
const go = id => page.click(`#side [data-id="${id}"]`), shot = async n => { if (shots) { await page.evaluate(() => document.getElementById('toast').hidden = true); await page.screenshot({ path: path.join(shots, n + '.png') }); } };
const form = async o => { for (const k in o) { const f = page.locator('#f_' + k); if ((await f.evaluate(e => e.tagName)) === 'SELECT') await f.selectOption(o[k]); else await f.fill(o[k]); } await page.click('#dlg .go'); };
try {
  await page.fill('#dump', 'dentist tomorrow 4pm\nedzés minden hétfő 18:30\nwalk every day 11:55pm\nbuy flowers\nBook the flights <b>x</b>'); await page.click('[data-a=sortIt]'); await page.waitForTimeout(150);
  assert.equal(kinds('event').length, 3); assert.equal(kinds('task').length, 2);
  await page.fill('#capText', 'Reply to Anna'); await page.click('[data-a=capToday]');
  await page.fill('#capText', 'Renew passport'); await page.click('[data-a=capToday]');
  await page.click('.focus [data-a=edit]'); await form({ steps: 'Open laptop\nFind the email' }); await page.waitForSelector('text=First tiny step: Open laptop');
  await page.click('[data-a=step]'); await page.waitForSelector('text=First tiny step: Find the email');
  await page.fill('#quickT', 'lunch with Sam 1pm'); await page.press('#quickT', 'Enter'); await page.waitForSelector('text=lunch with Sam');
  for (let i = 0; i < 3; i++) await page.click('[data-a=wat][data-id="1"]'); await page.click('[data-a=slp][data-id="0.5"]'); await page.click('[data-a=mov][data-id="10"]'); await page.click('[data-a=mood][data-id^=Good]');
  await page.click('[data-a=evt]');
  await page.waitForTimeout(100); let d = kinds('day')[0]; assert.deepEqual([d.water, +d.sleep, d.move, d.mood, d.ev.length], [3, 7, 10, 'Good', 1]);
  for (const h of ['Move for 10 minutes', 'Phone down by 10']) { await page.click('[data-a=new][data-id=habit]'); await form({ text: h }); } await page.click('[data-a=hab]');
  await go('habits'); await page.click('[data-a=new][data-id^=since]'); await form({ text: 'scrolling in bed', day: '2026-12-01' }); await page.click('[data-a=slip]'); await page.waitForTimeout(100); assert.ok(kinds('since')[0].best >= 20);
  await go('library'); await page.click('[data-a=new]'); await form({ text: 'Atomic Habits', status: 'reading', at: '40', pages: '320' });
  await go('money'); await page.click('[data-a=sub][data-id=b]'); await page.click('header [data-a=new]'); await form({ text: 'Rent', amount: '150000', day: '2027-01-31', rep: 'm' }); await page.click('[data-a=paid]'); await page.waitForTimeout(100); assert.equal(kinds('bill')[0].day, '2027-02-28');
  await go('year'); await page.locator('#w_Money').fill('2'); await page.locator('#w_Family').fill('8'); await page.waitForSelector('text=Lowest right now: Money'); assert.equal(await page.locator('.px button').count(), 365); await shot('year');
  await go('maps'); await page.click('[data-a=new]'); await form({ text: 'My 2027 focus' }); await page.click('[data-a=map]');
  for (const t of ['Health', 'Work', 'Travel', 'Home', 'Friends']) { await page.fill('#branchT', t); await page.press('#branchT', 'Enter'); } assert.equal(await page.locator('.bub:not(.c)').count(), 5);
  await page.click('.bub:has-text("Travel")'); await page.fill('#branchT', 'Vienna by train'); await page.press('#branchT', 'Enter'); await page.click('[data-a=node][data-id=r]'); await page.waitForSelector('text=1 inside'); await shot('maps');
  await page.click('.bub:has-text("Travel")'); await page.click('[data-a=nodeDel]'); await page.click('#toast [data-a=undo]'); await page.waitForTimeout(100); assert.equal(kinds('map')[0].nodes.length, 6);
  await go('vision'); await page.click('header [data-a=new]'); await page.setInputFiles('#f_photo', path.join(root, 'build', 'icon.png')); await page.waitForSelector('text=Photo added'); await form({ text: 'A calm year' }); await page.waitForFunction(() => document.querySelector('.pol img')?.naturalWidth > 0);
  for (const id of ['week', 'calendar', 'thoughts', 'routines', 'health', 'personal', 'buys', 'setup']) { await go(id); assert.ok(await page.locator('#view h1').first().isVisible(), id); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), id + ' is too wide'); }
  await page.fill('#s_name', 'Sam'); await page.press('#s_name', 'Tab'); await go('today'); await page.waitForSelector('text=, Sam'); await shot('today');
  if (shots) { await page.evaluate(() => scrollTo(0, 760)); await page.waitForTimeout(100); await shot('today-lower'); await page.evaluate(() => scrollTo(0, 0)); }
  assert.equal(await page.locator('#view b').count(), 0, 'typed HTML must stay text');
  await go('setup'); await page.click('[data-a=look][data-id=pink]'); await go('today'); assert.equal(await page.evaluate(() => document.documentElement.dataset.look), 'pink'); await shot('today-pink');
  await go('setup'); await page.click('[data-a=look][data-id=night]');
  // the shortcut's window: opens while a dialog is up, saves, then hides; Esc hides it too
  await go('today'); await page.click('[data-a=new][data-id=habit]');
  const press = () => app.evaluate(({ Menu }, x) => process.emit('lumi-test-capture'), 0);
  const opened = app.waitForEvent('window'); await press(); const cap = await opened; await cap.waitForSelector('#t');
  const visible = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().some(w => w.getTitle() === 'Catch a thought' && w.isVisible())), until = async v => { for (let i = 0; i < 40 && (await visible()) !== v; i++) await new Promise(r => setTimeout(r, 100)); assert.equal(await visible(), v); };
  await until(true); await cap.waitForTimeout(200); if (shots) await cap.screenshot({ path: path.join(shots, 'capture.png') });
  await cap.fill('#t', 'call the bank <i>x</i>'); await cap.press('#t', 'Enter'); await until(false);
  assert.ok(kinds('task').some(t => t.text === 'call the bank <i>x</i>' && !t.day)); await page.click('#dlg [data-a=close]');
  await press(); await until(true); await cap.press('#t', 'Escape'); await until(false);
  await go('setup');
  // reminders on the phone: nothing leaves before it is switched on, and switching off takes everything back
  assert.equal(pushed.length, 0); await page.click('[data-a=phone]'); await page.waitForSelector('#topic'); await page.waitForTimeout(500);
  const code = await page.textContent('#topic'), planned = pushed.filter(x => x.delay); assert.match(code, /^lumi-/); assert.ok(planned.length >= 2); assert.ok(planned.every(x => x.topic === code)); assert.ok(planned.some(x => x.title === 'dentist'));
  await page.click('[data-a=phoneTest]'); await page.waitForSelector('text=It should reach your phone'); assert.ok(pushed.some(x => x.title === 'Hello from Lumi'));
  if (shots) { await page.locator('#topic').scrollIntoViewIfNeeded(); await shot('phone'); }
  const soon = new Date(Date.now() + 2 * 6e4), hm = [soon.getHours(), soon.getMinutes()].map(x => String(x).padStart(2, '0')).join(':');
  await go('today'); await page.fill('#quickT', 'last minute thing ' + hm); await page.press('#quickT', 'Enter'); await page.waitForTimeout(1500);
  const late = pushed.filter(x => x.title === 'last minute thing'); assert.equal(late.length, 1); assert.equal(late[0].delay, undefined); await go('setup');
  const n = pushed.length; await page.click('[data-a=phone]'); await page.waitForTimeout(500); assert.equal(pushed.slice(n).filter(x => x.m === 'DELETE').length, planned.length);
  await page.click('[data-a=ptray]'); await page.waitForTimeout(150);
  const before = file(); await app.close();
  [app, page] = await open(); assert.deepEqual(file(), before); await page.waitForSelector('text=, Sam'); assert.equal(fs.readdirSync(path.join(data, 'backups')).length, 1);
  await app.close(); fs.writeFileSync(path.join(data, 'planner.json'), '{"broken'); // damaged file: the backup opens and nothing is thrown away
  [app, page] = await open(); await page.waitForSelector('text=was damaged'); await page.waitForSelector('text=, Sam'); assert.ok(fs.readdirSync(data).some(f => f.startsWith('planner-damaged')));
  await app.close(); // renamed app: the first start brings the old folder's data along and leaves the old folder alone
  fs.writeFileSync(path.join(data, 'planner.json'), JSON.stringify(before)); fs.rmSync(old, { recursive: true }); fs.cpSync(data, old, { recursive: true, filter: f => !/lockfile|Cache|Network|Storage/.test(f) }); for (const f of ['planner.json', 'prefs.json', 'photos', 'backups']) fs.rmSync(path.join(data, f), { recursive: true, force: true });
  [app, page] = await open(); await page.waitForSelector('text=, Sam'); assert.deepEqual(file(), before); assert.ok(fs.existsSync(path.join(old, 'planner.json'))); assert.equal(fs.readdirSync(path.join(data, 'photos')).length, 1);
  assert.deepEqual(errors, []); console.log('smoke test passed');
} catch (e) { console.error(e); if (shots) await page.screenshot({ path: path.join(shots, 'fail.png') }).catch(() => {}); process.exitCode = 1; } finally { ntfy.close(); await app.evaluate(({ app }) => app.exit()).catch(() => {}); await new Promise(r => setTimeout(r, 1500)); try { for (const f of [data, old]) fs.rmSync(f, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { console.warn('Temporary folder left behind: ' + data); } }