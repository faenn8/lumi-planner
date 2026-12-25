/* Themes. Every colour is worked out from a background and an accent, so any pair someone picks stays readable. */
(function (root) {
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const hex = a =>
    '#' +
    a
      .map(x =>
        Math.round(Math.min(255, Math.max(0, x)))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('');
  const isHex = h => /^#[0-9a-f]{6}$/i.test(h || '');
  const mix = (a, b, n) => {
    const x = rgb(a),
      y = rgb(b);
    return hex(x.map((v, i) => v + (y[i] - v) * n));
  };
  const lum = h =>
    rgb(h)
      .map(v => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const contrast = (a, b) => {
    const x = lum(a),
      y = lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  // moves a colour towards white or black until it can be read on all the given backgrounds
  const until = (c, to, need, ...on) => {
    for (let n = 0; n <= 1; n += 0.04) {
      const x = mix(c, to, n);
      if (on.every(b => contrast(x, b) >= need)) return x;
    }
    return to;
  };
  const W = '#ffffff',
    K = '#000000';

  /* id, name, background, accent, second accent. The first two keep their hand-picked colours in style.css. */
  const THEMES = [
    ['night', 'Pink at night', '#160611', '#ff83b6'],
    ['pink', 'Bright pink', '#ffe4ed', '#8c1045'],
    ['sky', 'Midnight blue', '#0a1122', '#6fa8ff', '#ffd98a'],
    ['forest', 'Forest', '#0b1711', '#62cf98', '#f3d98b'],
    ['graphite', 'Graphite', '#141416', '#b9bccb', '#f0d9a0'],
    ['lilac', 'Lavender', '#efe9ff', '#7450cf', '#ffe08a'],
    ['sand', 'Sand', '#f7eee0', '#b9602c', '#f6d878'],
    ['mint', 'Mint', '#e1f5ef', '#13857a', '#ffe08a'],
  ];

  function palette(bg, hot, butter = '#ffdf7e') {
    if (!isHex(bg)) bg = '#160611';
    if (!isHex(hot)) hot = '#ff83b6';
    const dark = lum(bg) < 0.3,
      far = dark ? W : K;
    bg = until(bg, dark ? K : W, 15, far);
    const p = { bg, hot };
    p.c1 = dark ? mix(bg, hot, 0.13) : mix(W, bg, 0.12);
    p.c2 = dark ? mix(bg, hot, 0.06) : p.c1;
    let n = dark ? 0.24 : 0.16;
    while (n > 0 && contrast(mix(bg, hot, n), far) < 9) n -= 0.02;
    p.blush = mix(bg, hot, Math.max(0, n));
    p.field = dark ? mix(bg, hot, 0.03) : W;
    p.dlg = dark ? mix(bg, hot, 0.1) : p.c1;
    const all = [bg, p.c1, p.c2, p.blush, p.field, p.dlg];
    p.ink = until(mix(far, hot, 0.3), far, 9, ...all);
    p.dim = until(mix(p.ink, bg, 0.4), far, 4.6, ...all);
    p.acc = until(hot, far, 4.6, ...all);
    p.tx = p.acc;
    p.on = contrast(p.acc, K) > contrast(p.acc, W) ? until(mix(p.acc, K, 0.84), K, 4.6, p.acc) : W;
    p.edge = dark ? mix(bg, hot, 0.26) : p.c1;
    p.line = mix(p.c1, hot, 0.28);
    const deep = until(hot, K, 7, W);
    Object.assign(p, {
      side: dark ? mix(bg, hot, 0.05) : deep,
      deep,
      r1: until(hot, K, 6, W),
      r2: mix(deep, K, 0.3),
      rasp: p.acc,
      shelf: mix(p.c1, hot, 0.16),
      glow: mix(p.dlg, hot, 0.22),
    });
    p.onhot = contrast(hot, K) > contrast(hot, W) ? until(mix(hot, K, 0.86), K, 4.6, hot) : W;
    Object.assign(p, {
      butter,
      inkd: mix(deep, K, 0.5),
      mid: mix(hot, K, 0.12),
      dk: mix(hot, K, 0.3),
      soft: mix(hot, W, 0.42),
      pale: mix(hot, W, 0.72),
      peach: mix(butter, W, 0.45),
      coral: mix(hot, butter, 0.5),
      m1: hot,
      m2: mix(hot, K, 0.32),
      m3: mix(hot, K, 0.6),
    });
    return { dark, vars: p };
  }
  const theme = s => {
    const t = THEMES.find(t => t[0] === s.look);
    return s.look === 'mine'
      ? palette(s.mbg, s.mhot)
      : t && t[0] !== 'night' && t[0] !== 'pink'
        ? palette(t[2], t[3], t[4])
        : null;
  };
  /* Paints a page and says what colours the window frame needs. */
  function apply(el, s) {
    const t = theme(s),
      light = s.look === 'pink';
    el.removeAttribute('style');
    el.dataset.look = t ? 'own' : light ? 'pink' : 'night';
    if (!t) return light ? { bg: '#ffe4ed', ink: '#43091f' } : { bg: '#160611', ink: '#ffeaf2' };
    el.style.colorScheme = t.dark ? 'dark' : 'light';
    for (const k in t.vars) el.style.setProperty('--' + k, t.vars[k]);
    return { bg: t.vars.bg, ink: t.vars.ink };
  }
  const out = { THEMES, palette, theme, apply, contrast, isHex };
  if (typeof module !== 'undefined') module.exports = out;
  else root.themes = out;
})(typeof window === 'undefined' ? globalThis : window);
