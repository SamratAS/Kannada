'use strict';
const test = require('node:test'),
  assert = require('node:assert/strict');
const plan = require('../plan.js'),
  rows = require('../words.js');
const { instagram, githubStore, run, rotate } = require('../automation/publish.cjs');
const time = new Date('2027-01-01T02:30:00Z');
const fake = Buffer.concat([Buffer.from([255, 216]), Buffer.alloc(2000), Buffer.from([255, 217])]);
const live = { KANNADA_LIVE: 'true', GITHUB_EVENT_NAME: 'schedule', RENDER_DAY: '60' };
const data = { time, env: live, load: () => fake };
test('365 intact rows and 306 scheduled dates', () => {
  assert.equal(rows.length, 365);
  assert.equal(rows[59][1], 'ಶುರು ಮಾಡಿ');
  assert.equal(plan.dateFor(60), '2027-01-01');
  assert.equal(plan.dateFor(365), '2027-11-02');
  for (let day = 1; day <= 365; day++) {
    const row = rows[day - 1];
    assert.ok([4, 7].includes(row.length) && row.every((v) => v));
    for (const w of [true, false]) {
      const cap = plan.caption(row, day, w);
      assert.ok(cap.length < 1024 && !/undefined/.test(cap));
    }
    assert.equal(plan.dayDue(new Date(plan.atTime(day))), day >= 60 ? day : null);
    assert.equal(plan.dayDue(new Date(plan.atTime(day) - 1)), null);
  }
  assert.equal(plan.dayDue(new Date('2027-11-03T02:31Z')), null);
});
test('WhatsApp draft window uses exact dates, India time and 14 days', () => {
  const first = plan.queue(new Date('2026-12-30T14:00:00Z'));
  assert.equal(first.length, 13);
  assert.equal(first[0], 60);
  assert.equal(first.at(-1), 72);
  assert.equal(plan.queue(time)[0], 61);
  assert.equal(plan.queue(time).length, 14);
  assert.equal(plan.queue(new Date('2027-11-03T01:00Z')).length, 0);
});
test('paused, preview and outside window never contact a network', async () => {
  assert.match(await run({ ...data, env: { ...live, KANNADA_LIVE: 'false' } }), /Paused/);
  assert.match(await run({ ...data, env: { MODE: 'preview' } }), /Preview/);
  assert.match(await run({ ...data, time: new Date(+time - 1) }), /No lesson/);
  await assert.rejects(run({ ...data, env: { ...live, RENDER_DAY: 61 } }), /date changed/);
});
function fixtures() {
  const log = [],
    state = {};
  const store = {
    read: async () => state,
    record: async (day, s) => {
      state[day] = s;
      log.push(s);
    },
    upload: async () => {
      log.push('image');
      return 'https://example.test/60.jpg';
    },
  };
  const ig = {
    check: async () => log.push('verified'),
    alreadyPosted: async () => false,
    create: async (url, cap, alt) => {
      assert.match(cap, /ಶುರು ಮಾಡಿ/);
      assert.match(alt, /Start/);
      log.push('prepared');
      return '101';
    },
    publish: async () => log.push('sent'),
  };
  return { ...data, log, state, store, ig };
}
test('a retry after success does not send twice', async () => {
  const f = fixtures();
  await run(f);
  await run(f);
  assert.deepEqual(f.log, ['verified', 'image', 'prepared', 'check', 'sent', 'published']);
});
test('unconfirmed response blocks new attempts', async () => {
  const f = fixtures();
  f.ig.publish = async () => {
    throw Error('offline');
  };
  await assert.rejects(run(f), /offline/);
  assert.equal(f.state[60], 'check');
  await assert.rejects(run(f), /Unconfirmed/);
});
test('manual post detection, missing confirmation and CAS errors', async () => {
  const f = fixtures();
  f.ig.alreadyPosted = async () => true;
  await run(f);
  assert.deepEqual(f.log, ['verified', 'published']);
  const g = fixtures();
  g.store.record = async () => {
    throw Error('conflict');
  };
  await assert.rejects(run(g), /conflict/);
  assert.ok(!g.log.includes('sent'));
});
test('mocked Instagram verifies the account, waits for processing and publishes to the correct endpoint', async () => {
  const calls = [],
    results = [
      { user_id: '123', username: 'example' },
      { data: [] },
      { id: '444' },
      { status_code: 'IN_PROGRESS' },
      { status_code: 'FINISHED' },
      { id: '555' },
    ];
  const ig = instagram(
    { IG_USERNAME: '@Example', IG_ACCESS_TOKEN: 'fake' },
    async (url, config) => {
      calls.push([url, config]);
      assert.equal(config.headers.Authorization, 'Bearer fake');
      return Response.json(results.shift());
    },
    async () => {},
  );
  await run({ ...fixtures(), ig });
  assert.equal(calls.length, 6);
  assert.equal(calls[5][0], 'https://graph.instagram.com/v27.0/123/media_publish');
  assert.equal(JSON.parse(calls[5][1].body).creation_id, '444');
  const wrong = instagram({ IG_USERNAME: 'mismatch', IG_ACCESS_TOKEN: 'fake' }, async () =>
    Response.json({ user_id: '123', username: 'example' }),
  );
  await assert.rejects(run({ ...fixtures(), ig: wrong }), /Wrong Instagram/);
});
test('no tokens sent to the public image URL and GitHub state uses optimistic writes', async () => {
  const sha = 'a'.repeat(40),
    body = { version: 1, feed: {} };
  const api = githubStore(
    { GITHUB_REPOSITORY: 'account/repo', GH_TOKEN: 'test', GITHUB_SHA: sha },
    async (url, opt) => {
      if (url.startsWith('https://raw.')) {
        assert.equal(opt.headers, undefined);
        return new Response(fake, { headers: { 'Content-Type': 'image/jpeg' } });
      }
      if (url.includes('git/ref/')) return Response.json({ ref: 'main' });
      if (url.includes('/feed/day-'))
        return opt.method === 'GET'
          ? new Response('', { status: 404 })
          : Response.json({ commit: { sha } });
      if (opt.method === 'GET')
        return Response.json({ sha, content: Buffer.from(JSON.stringify(body)).toString('base64') });
      assert.equal(JSON.parse(opt.body).sha, sha);
      return Response.json({ content: { sha } });
    },
    async () => {},
  );
  assert.deepEqual(await api.read(), {});
  assert.match(await api.upload(60, fake), /day-060.jpg/);
  await api.record(60, 'check');
  await api.record(60, 'published');
});
test('optional renewal uses stdin and never embeds credentials in arguments', async () => {
  const env = {
    IG_SECRET_WRITER: 'test',
    IG_ACCESS_TOKEN: 'initial',
    GITHUB_REPOSITORY: 'account/repo',
  };
  let ran = false;
  await rotate(
    env,
    88,
    async () => Response.json({ access_token: 'newvalue' }),
    (bin, args, opts) => {
      assert.equal(opts.input, 'newvalue');
      assert.ok(!args.includes('newvalue'));
      ran = true;
      return { status: 0 };
    },
  );
  assert.ok(ran);
});

test('an explicit preview remains offline even on a live runner', async () => {
  const result = await run({ ...data, env: { ...live, MODE: 'preview' } });
  assert.match(result, /Preview/);
});
test('invalid images stop before we contact a service', async () => {
  await assert.rejects(run({ ...data, load: () => Buffer.from('') }), /JPEG/);
});
test('a failed container never publishes or locks the day', async () => {
  const f = fixtures();
  f.ig.create = async () => {
    throw Error('rejected');
  };
  await assert.rejects(run(f), /rejected/);
  assert.deepEqual(f.log, ['verified', 'image']);
  assert.equal(f.state[60], undefined);
});
test('browser ZIP stores Unicode text and the correct file count', async () => {
  const makeZip = require('../batch.js');
  const items = [
    ['photo.jpg', new Blob([fake])],
    ['card.txt', rows[59][1]],
  ];
  const out = Buffer.from(await (await makeZip(items)).arrayBuffer());
  assert.equal(out.toString('utf8', 0, 2), 'PK');
  assert.equal(out.readUInt16LE(out.length - 12), 2);
  assert.ok(out.includes(Buffer.from(rows[59][1])));
});
