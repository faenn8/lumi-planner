const test = require('node:test'),
  assert = require('node:assert/strict'),
  { palette, contrast, THEMES } = require('../app/theme.js');
const check = (bg, hot) => {
  const { vars: v } = palette(bg, hot),
    min = (a, b, n) =>
      assert.ok(contrast(v[a], v[b]) >= n, `${bg} ${hot}: ${a} on ${b} is ${contrast(v[a], v[b]).toFixed(2)}`);
  for (const b of ['bg', 'c1', 'c2', 'blush', 'field', 'dlg']) {
    min('ink', b, 7);
    min('dim', b, 4.5);
    min('acc', b, 4.5);
  }
  min('on', 'acc', 4.5);
  min('onhot', 'hot', 4.5);
  min('inkd', 'butter', 4.5);
  min('inkd', 'pale', 4.5);
  min('inkd', 'peach', 4.5);
  for (const b of ['side', 'r1', 'r2']) assert.ok(contrast('#ffffff', v[b]) >= 4.5, `${bg} ${hot}: white on ${b}`);
};
test('the built-in themes are readable', () => {
  for (const t of THEMES) check(t[2], t[3]);
});
test('any colours someone picks stay readable', () => {
  const L = ['00', '55', 'aa', 'ff'],
    all = L.flatMap(r => L.flatMap(g => L.map(b => '#' + r + g + b)));
  for (const bg of all) for (const hot of all) check(bg, hot);
});
test('broken colours fall back', () => {
  assert.equal(palette('red;}', null).vars.hot, '#ff83b6');
});
