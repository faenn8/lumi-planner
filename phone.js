// Reminders on a phone, through the ntfy app. They are handed to ntfy up to three days ahead,
// so they arrive even when this computer is off. Off until the user turns it on.
const { randomInt, createHash } = require('node:crypto');
const MAX_AHEAD = 71 * 36e5; // ntfy accepts at most 3 days
const newTopic = () =>
  'lumi-' +
  [0, 1, 2]
    .map(() => Array.from({ length: 4 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[randomInt(31)]).join(''))
    .join('-'); // the topic works like a password
const hash = s => createHash('sha256').update(s).digest('hex').slice(0, 24);

function create({ base, load, save, fetch, now = Date.now }) {
  let sent = load(),
    next = null,
    running = null; // sent: what ntfy is holding, by id
  if (!sent || typeof sent !== 'object' || Array.isArray(sent)) sent = {};
  const refused = new Map(); // what ntfy said no to, and when it may be tried again
  const call = async (url, o) => {
    const r = await fetch(url, { ...o, signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw Object.assign(new Error('ntfy answered ' + r.status), { status: r.status });
  };
  const post = (topic, m) =>
    call(base + '/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic, tags: ['crescent_moon'], ...m }),
    });
  async function pass({ topic, hide, list, tr = s => s }) {
    const want = new Map();
    let trouble = '';
    // A refusal is about that one message, so the rest still go out. No connection or "too many" (429) is about all of them, so stop there.
    const attempt = async (tag, job, done) => {
      if (refused.get(tag) > now()) {
        trouble ||= 'refused earlier';
        return;
      }
      try {
        await job();
      } catch (e) {
        trouble ||= String(e.message || e);
        if (!e.status || e.status === 429) throw e;
        if (e.status !== 404 || !tag.startsWith('-')) {
          refused.set(tag, now() + 18e5);
          return;
        }
      }
      refused.delete(tag);
      done();
      save(sent);
    };
    for (const r of list)
      if (r.at - now() < MAX_AHEAD)
        want.set(hash(topic + r.key), {
          at: r.at,
          title: hide ? 'Lumi' : r.title,
          message: hide ? tr('You have something coming up.') : r.body,
        });
    for (const id of Object.keys(sent)) {
      if (sent[id].at <= now()) {
        if (sent[id].at < now() - 864e5) {
          delete sent[id];
          save(sent);
        }
      } // delivered: remember it for a day so it is not sent twice
      else if (!want.has(id))
        await attempt(
          '-' + id,
          () => call(`${base}/${sent[id].topic}/${id}`, { method: 'DELETE' }),
          () => {
            delete sent[id];
          },
        );
    }
    for (const [id, m] of [...want].sort((a, b) => a[1].at - b[1].at)) {
      const sig = hash(JSON.stringify(m)),
        wait = m.at - now();
      if (sent[id]?.sig === sig || (wait <= 0 && (sent[id] || wait < -864e5))) continue; // a late one goes out now, but only once
      await attempt(
        id + sig,
        () =>
          post(topic, {
            title: m.title,
            message: m.message,
            sequence_id: id,
            ...(wait > 12000 ? { delay: String(Math.floor(m.at / 1000)) } : {}),
          }),
        () => {
          sent[id] = { at: m.at, sig, topic };
        },
      );
    }
    return trouble;
  }
  return {
    // one pass at a time; whatever failed is tried again on the next call
    sync(job) {
      next = job;
      return (running ||= (async () => {
        try {
          let t = '';
          while (next) {
            const j = next;
            next = null;
            t = await pass(j);
          }
          return t;
        } catch (e) {
          next = null;
          return String(e.message || e);
        } finally {
          running = null;
        }
      })());
    },
    async test(topic, tr = s => s) {
      try {
        await post(topic, { title: tr('Hello from Lumi'), message: tr('Your phone is connected.') });
        return '';
      } catch (e) {
        return String(e.message || e);
      }
    },
  };
}
module.exports = { create, newTopic };
