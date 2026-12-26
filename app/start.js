'use strict';
// Reads the saved data and opens the planner. Has to come last.
/* ---------- start ---------- */
(async () => {
  const v = location.hash.slice(1);
  if (PAGES.includes(v)) tab = v;
  try {
    const r = await api.load();
    const c = checker.check(r.data);
    for (const [k, d] of Object.entries(c.data)) S.set(k, d);
    pref = await api.prefs();
    api.onUpdate(showNews);
    news = await api.update();
    speak();
    ready = true;
    $('main').inert = false;
    const bad = mended(c);
    say([r.note, bad && bad + ' ' + tr('The original is in the data folder.')].filter(Boolean).join(' '));
    if (bad) {
      await api.keepOriginal();
      save();
    }
  } catch {
    return say(tr('Your planner could not be opened. Close the app and start it again; nothing was changed.'));
  }
  if (timer.run && Date.now() - timer.end > 3e5) {
    timer = { left: 900, run: false };
    saveT();
  } // it ran out while the app was closed
  $('capText').value = DR.capText;
  render(true);
  if (pref.updated) toast(tr('Updated. You now have version {0}.', pref.version));
  remind();
  phoneSync();
  const f = ls.get('lumi-form');
  if (f && K[f.kind] && (!f.id || S.has(f.id))) openEd(f.kind, f.id, {}, f.v);
  else ls.del('lumi-form');
  api.onThought(async (id, text) => {
    const p = read(text, today()),
      L = p.rel
        ? made(p)
        : [[newId('task'), { k: 'task', text, day: '', min: 15, star: 0, steps: [], done: false, at0: Date.now() }]];
    put(L, p.rel ? tr('Added for {0}', when(p.day, p.time)) : tr('Saved to Thoughts'));
    while (saving) await new Promise(r => setTimeout(r, 20));
    const good = !failed;
    if (!good) {
      put(L.map(([i]) => [i, null])); // the small window still has it, and trying again would make two
      if (!undo) $('toast').hidden = true;
    }
    api.thoughtSaved(id, good);
  });
  api.ready();
})();
