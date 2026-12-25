// The small window behind the global shortcut. The planner page does the saving, so there is one place that writes data.
const t = document.getElementById('t'), m = document.getElementById('m'), hint = m.textContent;
let busy = false;
planner.onCapture(look => { document.documentElement.dataset.look = look; m.textContent = hint; t.focus(); t.select(); });
document.getElementById('q').addEventListener('submit', async e => {
  e.preventDefault(); const v = t.value.trim(); if (!v || busy) return t.focus();
  busy = true;
  try { await planner.thought(v); t.value = ''; m.textContent = 'Saved. You can forget it now.'; setTimeout(() => planner.closeCapture(), 700); }
  catch { m.textContent = 'That didn’t save. Your text is still here, try again.'; }
  busy = false;
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') planner.closeCapture(); });
