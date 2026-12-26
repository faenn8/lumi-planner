// Stands in for GitHub in the tests: the answer about the newest release, and its file behind a redirect.
// The answer has the shape the real one had for v1.5.0 on 2026-12-26.
const http = require('node:http'),
  { createHash } = require('node:crypto');
const HOME = '/repos/faenn8/lumi-planner',
  WEB = '/faenn8/lumi-planner/releases/download';
async function hub(version, file) {
  const o = {
    hits: [],
    version,
    file,
    sent: null,
    edit: () => {},
    answer: null,
    half: false,
    endless: false,
    open: new Set(),
  };
  // half: the file stops half way until go() or cut(); endless: it never stops
  const release = () => {
    const name = `Lumi-Setup-${o.version}.exe`,
      r = {
        url: `https://api.github.com${HOME}/releases/497854440`,
        html_url: `https://github.com/faenn8/lumi-planner/releases/tag/v${o.version}`,
        id: 497854440,
        tag_name: 'v' + o.version,
        target_commitish: 'main',
        name: 'Lumi v' + o.version,
        draft: false,
        immutable: false,
        prerelease: false,
        created_at: '2026-12-26T00:04:43Z',
        updated_at: '2026-12-26T00:07:36Z',
        published_at: '2026-12-26T00:07:36Z',
        assets: [
          {
            url: `https://api.github.com${HOME}/releases/assets/943463944`,
            id: 943463944,
            name,
            label: '',
            content_type: 'application/x-msdownload',
            state: 'uploaded',
            size: o.file.length,
            digest: 'sha256:' + createHash('sha256').update(o.file).digest('hex'),
            download_count: 0,
            created_at: '2026-12-26T00:07:31Z',
            updated_at: '2026-12-26T00:07:35Z',
            browser_download_url: `https://github.com${WEB}/v${o.version}/${name}`,
          },
        ],
        body: 'Download the Setup file and run it.',
      };
    o.edit(r);
    return r;
  };
  const server = http.createServer((q, r) => {
    o.hits.push(q.url);
    if (q.url === HOME + '/releases/latest') {
      if (o.answer) return o.answer(q, r);
      r.setHeader('Content-Type', 'application/json; charset=utf-8');
      return r.end(JSON.stringify(release()));
    }
    if (q.url === `${WEB}/v${o.version}/Lumi-Setup-${o.version}.exe`) {
      r.writeHead(302, { Location: '/storage/1511738544' });
      return r.end();
    }
    if (q.url === '/storage/1511738544') {
      const b = o.sent || o.file;
      if (o.endless) {
        r.writeHead(200, { 'Content-Type': 'application/octet-stream' });
        const more = () => {
          while (!r.destroyed && r.write(b));
        };
        r.on('drain', more);
        return more();
      }
      r.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': b.length });
      if (!o.half) return r.end(b);
      r.write(b.subarray(0, b.length / 2));
      const waiting = { go: () => r.end(b.subarray(b.length / 2)), cut: () => q.socket.destroy() };
      o.open.add(waiting);
      q.socket.on('close', () => o.open.delete(waiting));
      return;
    }
    r.writeHead(404, { 'Content-Type': 'application/json' });
    r.end('{"message":"Not Found"}');
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  o.url = 'http://127.0.0.1:' + server.address().port;
  o.latest = o.url + HOME + '/releases/latest';
  o.files = o.url + WEB;
  o.downloads = () => o.hits.filter(u => u.startsWith('/storage')).length;
  o.go = () => o.open.forEach(w => w.go());
  o.cut = () => o.open.forEach(w => w.cut());
  o.close = () => {
    server.closeAllConnections();
    server.close();
  };
  return o;
}
module.exports = { hub };
