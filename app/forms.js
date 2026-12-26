'use strict';
// The form behind every entry, and the one for folders.
/* ---------- one form for everything ---------- */
let ed = null,
  back = null; // what opened the form, to go back to it after
function openEd(kind, id, pre = {}, typed = null, on_ = '') {
  const r = { ...(S.get(id) || pre), ...typed },
    [n, F] = K[kind];
  ed = {
    kind,
    id,
    photo: r.photo || '',
    on: kind === 'event' && S.has(id) && r.rep && on_ && occurs(r, on_) ? on_ : '',
  };
  $('dlgOne').hidden = !ed.on;
  $('dlgOne').textContent = ed.on ? tr('Delete only this one ({0})', short(ed.on)) : '';
  $('dlgDel').textContent = tr(ed.on ? 'Delete all of them' : 'Delete');
  $('dlgH').textContent = tr(S.has(id) ? 'Edit: {0}' : 'New: {0}', tr(n));
  $('dlgDel').hidden = !S.has(id);
  $('dlgF').innerHTML = F.map(([k, l0, t, o]) => {
    const l = tr(l0);
    const v = r[k] ?? (k === 'min' ? 15 : k === 'goal' ? 7 : k === 'rep' && kind === 'bill' ? 'm' : ''),
      I = `id="f_${k}"`,
      req = /!$/.test(t) || t === 'text' ? 'required' : '',
      T = t.replace(/[?!]/, '');
    const w = ['text', 'area', 'lines', 'photo', 'check'].includes(T) ? 'w' : '';
    if (T === 'days') {
      const W = v && v.length ? v : r.day ? [weekday(r.day)] : [];
      return `<fieldset class="w wd" ${I} ${['w', 'b'].includes(r.rep) ? '' : 'hidden'}><legend>${l}</legend><div class="row">${[0, 1, 2, 3, 4, 5, 6].map(i => `<label class="sm"><input type="checkbox" value="${i}" ${W.includes(i) ? 'checked' : ''}> ${fmt(add('2027-01-04', i), { weekday: 'short' })}</label>`).join('')}</div></fieldset>`;
    }
    if (T === 'check') return `<label class="row w"><input type="checkbox" ${I} ${v ? 'checked' : ''}> ${l}</label>`;
    if (T === 'sel')
      return `<label class="f">${l}<select ${I}>${o.map(([a, b]) => `<option value="${a}" ${String(a) === String(v) ? 'selected' : ''}>${tr(b)}</option>`).join('')}</select></label>`;
    if (T === 'area' || T === 'lines')
      return `<label class="f w">${l}<textarea ${I} rows="5" ${req}>${esc(T === 'lines' ? (v || []).map(s => s.t).join('\n') : v)}</textarea></label>`;
    if (T === 'photo')
      return `<label class="f w">${l}<input type="file" accept="image/*" ${I}><span class="sm dim" id="phMsg">${v ? tr('A photo is saved. Choose another to replace it.') : tr('Optional. A pattern fills in without one.')}</span></label>`;
    return `<label class="f ${w}">${l}<input ${I} type="${T === 'num' ? 'number' : T}" ${T === 'num' ? 'min="0" step="any" inputmode="decimal"' : ''} ${req} value="${esc(v)}" maxlength="300"></label>`;
  }).join('');
  ed.start = JSON.stringify(typed ? null : vals());
  if (!$('dlg').open) {
    back = marked(document.activeElement);
    $('dlg').showModal();
  }
}
/* how one folder looks: changes show at once in the preview and are kept on Save */
let fe = null;
function openFold(id) {
  const s = set_();
  fe = { id, p: +pat(id).slice(1), f: { name: '', icon: '', a: '#ee6a9f', b: '#ffffff', ...s.fold[id] } };
  drawFold();
  if (!$('fdlg').open) {
    back = marked(document.activeElement);
    $('fdlg').showModal();
  }
}
function drawFold() {
  const { id, p, f } = fe,
    own = [0, 1, 2, 3].includes(f.t),
    b = id === 'banner';
  $('fdlgH').textContent = b ? tr('Today banner') : f.name || fbase(id);
  $('fprev').innerHTML = foldEl(id, f, 'p' + p);
  $('fdlgF').innerHTML =
    (b
      ? ''
      : `<label class="f">${tr('Name')}<input id="fo_name" value="${esc(f.name)}" placeholder="${esc(fbase(id))}" maxlength="30"></label><label class="f">${tr('Emoji')}<input id="fo_icon" value="${esc(f.icon)}" placeholder="${tr('Win + . opens the emoji list')}" maxlength="16"></label>`) +
    `<div class="g w"><strong>${tr('Ready-made patterns')}</strong><div class="row">${Array.from({ length: 10 }, (_, i) => `<button type="button" data-a="fpat" data-id="${i}" class="pk p${i}" aria-label="${tr('Pattern {0}', i + 1)}" aria-pressed="${f.t === undefined && p === i}"></button>`).join('')}</div></div>
  <div class="g w"><strong>${tr('My own')}</strong><div class="row">${['Plain', 'Dots', 'Stripes', 'Checks'].map((t, i) => btn('fown', i, tr(t), '', `aria-pressed="${f.t === i}"`)).join('')}</div>${own ? `<div class="ff"><label class="f">${tr('First colour')}<input type="color" id="fo_a" value="${isHex(f.a) ? f.a : '#ee6a9f'}"></label>${f.t ? `<label class="f">${tr('Second colour')}<input type="color" id="fo_b" value="${isHex(f.b) ? f.b : '#ffffff'}"></label>` : ''}</div>` : ''}</div>
  <label class="f w">${tr('Photo')}<input type="file" accept="image/*" id="fo_photo"><span class="sm dim" id="foMsg">${f.t === 'photo' ? tr('Your photo is on it. Pick a pattern to take it off.') : tr('Optional. It covers the whole folder.')}</span></label>`;
}
$('fdlg').addEventListener('input', e => {
  const k = e.target.id.slice(3);
  if (['name', 'icon', 'a', 'b'].includes(k)) {
    fe.f[k] =
      k === 'icon' ? [...new Intl.Segmenter().segment(e.target.value.trim())][0]?.segment || '' : e.target.value;
    $('fprev').innerHTML = foldEl(fe.id, fe.f, 'p' + fe.p);
  }
});
$('fdlg').addEventListener('change', async e => {
  if (e.target.id !== 'fo_photo' || !e.target.files[0]) return;
  const me = fe;
  $('foMsg').textContent = tr('Uploading…');
  try {
    const id = await api.photo(await (await shrink(e.target.files[0])).arrayBuffer());
    if (fe === me) {
      fe.f.photo = id;
      fe.f.t = 'photo';
      drawFold();
    }
  } catch {
    if (fe === me) $('foMsg').textContent = tr('This photo type can’t be read here. Try a JPEG or PNG.');
  }
});
$('fdlg').addEventListener('submit', () => {
  const { id, p, f } = fe,
    s = set_(),
    x = { ...f, name: f.name.trim() };
  if (x.t === undefined) delete x.t;
  put([['settings', { ...s, k: 'settings', pat: { ...s.pat, [id]: p }, fold: { ...s.fold, [id]: x } }]], tr('Saved'));
});
for (const i of ['dlg', 'fdlg'])
  $(i).addEventListener('close', () => {
    if (i === 'dlg' && ed) {
      clearTimeout(ed.t);
      ls.del('lumi-form');
      const v = vals(),
        { kind, id } = ed;
      if (!ed.kept && JSON.stringify(v) !== ed.start) {
        undo = () => openEd(kind, id, {}, v);
        toast(tr('Closed without saving'), true);
      }
    }
    $(i + 'F').innerHTML = '';
    $(i + 'H').textContent = '';
    $('fprev').innerHTML = '';
    if (i === 'fdlg') fe = null;
    if (back && document.activeElement === document.body) refocus(back);
    back = null;
  });
document.addEventListener('contextmenu', e => {
  const b = e.target.closest('[data-a=go]');
  if (b && ready && FN[b.dataset.id]) {
    e.preventDefault();
    openFold(b.dataset.id);
  }
});
function vals() {
  const o = {};
  for (const [k, , t] of K[ed.kind][1]) {
    const e = $('f_' + k);
    if (!e || t === 'photo') continue;
    const T = t.replace(/[?!]/, '');
    o[k] =
      T === 'days'
        ? [...e.querySelectorAll('input:checked')].map(x => +x.value)
        : T === 'check'
          ? e.checked
            ? 1
            : 0
          : T === 'lines'
            ? e.value
                .split('\n')
                .map(s => s.trim())
                .filter(Boolean)
                .map(
                  (was => x => {
                    const i = was.findIndex(s => s.t === x);
                    return { t: x, d: i >= 0 && !!was.splice(i, 1)[0].d };
                  })([...(S.get(ed.id)?.steps || [])]),
                )
            : T === 'num'
              ? e.value === ''
                ? ''
                : +e.value
              : e.value.trim();
  }
  if (K[ed.kind][1].some(f => f[2] === 'photo')) o.photo = ed.photo;
  return o;
}
$('dlg').addEventListener('submit', e => {
  const o = vals(),
    old = S.get(ed.id);
  if (!o.text) {
    e.preventDefault();
    return $('f_text').focus();
  }
  ed.kept = true;
  if (ed.kind === 'bill') {
    o.dom = old && old.day === o.day ? old.dom || +o.day.slice(8) : +o.day.slice(8);
    if (old?.done && (o.rep || o.day !== old.day)) Object.assign(o, { done: false, doneDay: '' }); // it is due again
  }
  if (ed.kind === 'event') {
    if (ed.on && !o.rep && o.day === old.day) o.day = ed.on; // the one that was opened is the one that stays
    const W = ['w', 'b'].includes(o.rep) ? o.wd : [];
    if (W.length && !W.includes(weekday(o.day)))
      for (let i = 1; i < 7; i++)
        if (W.includes(weekday(add(o.day, i)))) {
          o.day = add(o.day, i);
          break;
        }
    o.wd = W.length > 1 ? W : [];
  }
  if (ed.kind === 'task') o.someday = !o.day && !!old?.someday;
  if (ed.kind === 'since' && o.day > today()) o.day = today();
  put(
    [[ed.id || newId(ed.kind), { k: ed.kind, at0: Date.now(), done: false, ...old, ...o }]],
    old ? null : tr('Saved'),
  );
});
async function shrink(f) {
  const b = await createImageBitmap(f),
    s = Math.min(1, 1200 / Math.max(b.width, b.height)),
    c = document.createElement('canvas');
  c.width = Math.round(b.width * s);
  c.height = Math.round(b.height * s);
  const x = c.getContext('2d');
  x.fillStyle = '#fff';
  x.fillRect(0, 0, c.width, c.height);
  x.drawImage(b, 0, 0, c.width, c.height);
  return new Promise((r, j) => c.toBlob(o => (o ? r(o) : j(Error())), 'image/jpeg', 0.85));
}
async function photo(e) {
  const f = e.target.files[0],
    me = ed,
    go = $('dlg').querySelector('.go');
  if (!f) return;
  go.disabled = true;
  $('phMsg').textContent = tr('Uploading…');
  try {
    const b = await shrink(f).catch(() => null);
    if (!b) throw { message: tr('This photo type can’t be read here. Try a JPEG or PNG.') };
    me.photo = await api.photo(await b.arrayBuffer());
    if (ed === me) $('phMsg').textContent = tr('Photo added. Press Save to keep it.');
  } catch (x) {
    if (ed === me && $('phMsg'))
      $('phMsg').textContent = x instanceof Error ? tr('That photo could not be saved. Try again.') : x.message;
  }
  go.disabled = false;
}
