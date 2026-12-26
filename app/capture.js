// The small window behind the global shortcut. The planner page does the saving, so there is one place that writes data.
const t = document.getElementById('t'),
  m = document.getElementById('m'),
  { tr } = lang;
let busy = false,
  closing;
const how = () => (m.textContent = tr('Enter saves it to Thoughts. Esc closes.'));
planner.onCapture((look, l) => {
  clearTimeout(closing); // opened again right after saving: that closing was for the last time
  closing = 0;
  lang.set(l);
  document.documentElement.lang = lang.now();
  themes.apply(document.documentElement, look);
  t.placeholder = tr('What’s on your mind?');
  t.setAttribute('aria-label', tr('Catch a thought'));
  document.getElementById('s').textContent = tr('Save');
  how();
  t.focus();
  t.select();
});
document.getElementById('q').addEventListener('submit', async e => {
  e.preventDefault();
  const v = t.value.trim();
  if (!v || busy) return t.focus();
  busy = true;
  try {
    await planner.thought(v);
    t.value = '';
    m.textContent = tr('Saved. You can forget it now.');
    closing = setTimeout(() => planner.closeCapture(), 700);
  } catch {
    m.textContent = tr('That didn’t save. Your text is still here, try again.');
  }
  busy = false;
});
// already typing the next one: the window stays
t.addEventListener('input', () => {
  if (!closing) return;
  clearTimeout(closing);
  closing = 0;
  how();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') planner.closeCapture();
});
