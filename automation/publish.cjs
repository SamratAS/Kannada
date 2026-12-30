'use strict';
// Run only in GitHub Actions. No credentials or contact data in the web page.
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const plan = require('../plan.js');
const rows = require('../words.js');
const branch = 'kannada-delivery';
const origin = 'https://graph.instagram.com';
const api = origin + '/v27.0';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function validateImage(bytes) {
  if (
    !bytes ||
    bytes.length > 8 * 1024 * 1024 ||
    bytes.length < 1000 ||
    bytes[0] !== 255 ||
    bytes[1] !== 216 ||
    bytes.at(-2) !== 255 ||
    bytes.at(-1) !== 217
  )
    throw new Error('Expected a complete JPEG under 8 MB.');
}
async function request(fetchFn, url, options = {}, allow404 = false) {
  let res;
  try {
    res = await fetchFn(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(30000) });
  } catch {
    throw new Error('Connection failed or timed out. Check delivery before retrying.');
  }
  if (allow404 && res.status === 404) return null;
  if (!res.ok) {
    let code = '';
    try {
      const body = await res.json();
      if (Number.isInteger(body?.error?.code)) code = ' · Meta error ' + body.error.code;
    } catch {}
    throw new Error('Request to ' + new URL(url).hostname + ' returned HTTP ' + res.status + code + '.');
  }
  try {
    return await res.json();
  } catch {
    throw new Error('Response was missing or unreadable. Check delivery.');
  }
}

function githubStore(env, fetchFn = fetch, sleep = wait) {
  const repo = env.GITHUB_REPOSITORY;
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo) || !env.GH_TOKEN)
    throw new Error('GitHub repository or Actions token missing.');
  const base = 'https://api.github.com/repos/' + repo;
  const headers = {
    'X-GitHub-Api-Version': '2026-03-10',
    Accept: 'application/vnd.github+json',
    Authorization: 'Bearer ' + env.GH_TOKEN,
    'Content-Type': 'application/json',
  };
  const gh = (path, method = 'GET', body, optional = false) =>
    request(fetchFn, base + path, { headers, method, body: body && JSON.stringify(body) }, optional);
  let state, sha;
  const path = '/contents/kannada-run.json';
  async function read() {
    const ref = await gh('/git/ref/heads/' + branch, 'GET', null, true);
    if (!ref) {
      if (!/^[a-f0-9]{40}$/.test(env.GITHUB_SHA)) throw new Error('Missing base commit.');
      await gh('/git/refs', 'POST', { ref: 'refs/heads/' + branch, sha: env.GITHUB_SHA });
    }
    const record = await gh(path + '?ref=' + branch, 'GET', null, true);
    sha = record?.sha;
    state = record
      ? JSON.parse(Buffer.from(record.content, 'base64').toString('utf8'))
      : { version: 1, feed: {} };
    if (
      state.version !== 1 ||
      !state.feed ||
      Array.isArray(state.feed) ||
      typeof state.feed !== 'object'
    )
      throw new Error('Unexpected delivery record. Inspect before publishing.');
    return state.feed;
  }
  async function record(day, status) {
    // Compare-and-set by blob SHA. On conflict, abort instead of overwriting another run.
    state.feed[day] = status;
    state.updated = new Date().toISOString();
    const put = await gh(path, 'PUT', {
      message: 'Day ' + day + ' • ' + status,
      branch,
      sha,
      content: Buffer.from(JSON.stringify(state, null, 2) + '\n').toString('base64'),
    });
    sha = put.content?.sha;
    if (!sha) throw new Error('Could not confirm the delivery record.');
  }
  async function upload(day, bytes) {
    const name = 'feed/day-' + String(day).padStart(3, '0') + '.jpg';
    const prev = await gh('/contents/' + name + '?ref=' + branch, 'GET', null, true);
    const result = await gh('/contents/' + name, 'PUT', {
      branch,
      sha: prev?.sha,
      message: 'Prepare Kannada Day ' + day,
      content: bytes.toString('base64'),
    });
    const commit = result.commit?.sha;
    if (!/^[a-f0-9]{40}$/.test(commit)) throw new Error('Failed to verify the card commit.');
    const url = 'https://raw.githubusercontent.com/' + repo + '/' + commit + '/' + name;
    // Meta must be able to retrieve exactly this JPEG without cookies or credentials.
    for (let i = 0; i < 5; i++) {
      if (i) await sleep(i * 3500);
      try {
        const res = await fetchFn(url, { redirect: 'error', signal: AbortSignal.timeout(14000) });
        if (
          res.ok &&
          /^image\/jpeg\b/i.test(res.headers.get('content-type') || '') &&
          Buffer.from(await res.arrayBuffer()).equals(bytes)
        )
          return url;
      } catch {}
    }
    throw new Error('The public JPEG could not be verified. Check repository visibility.');
  }
  return { read, record, upload };
}

function instagram(env, fetchFn = fetch, sleep = wait) {
  const username = (env.IG_USERNAME || '').trim().replace(/^@/, '').toLowerCase();
  const token = (env.IG_ACCESS_TOKEN || '').trim();
  if (!token || !username) throw new Error('Add IG_ACCESS_TOKEN and IG_USERNAME to Actions secrets.');
  const headers = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
  const get = (path) => request(fetchFn, api + path, { headers });
  const post = (path, values) =>
    request(fetchFn, api + path, { method: 'POST', headers, body: JSON.stringify(values) });
  let id;
  async function check() {
    const who = await get('/me?fields=user_id,username');
    id = String(who.user_id || '');
    if (!/^\d+$/.test(id) || (who.username || '').toLowerCase() !== username)
      throw new Error('Wrong Instagram identity. Verify the account and token.');
  }
  async function alreadyPosted(day) {
    const recent = await get('/' + id + '/media?fields=caption,timestamp&limit=25');
    if (!Array.isArray(recent.data)) throw new Error('Cannot verify recent posts.');
    return recent.data.some(
      (x) =>
        Number.isFinite(Date.parse(x.timestamp)) &&
        plan.dayNow(new Date(x.timestamp)) === day &&
        (x.caption || '').includes('Day ' + day + '/365'),
    );
  }
  async function create(url, caption, altText) {
    const data = await post('/' + id + '/media', { image_url: url, caption, alt_text: altText });
    if (!/^\d+$/.test(String(data.id || ''))) throw new Error('Missing Instagram container.');
    for (let i = 0; i < 5; i++) {
      if (i) await sleep(60000);
      const state = await get('/' + data.id + '?fields=status_code');
      if (state.status_code === 'FINISHED') return data.id;
      if (state.status_code !== 'IN_PROGRESS')
        throw new Error('Instagram could not prepare this image. Inspect the account.');
    }
    throw new Error('Container not ready. No publish request made.');
  }
  async function publish(container) {
    const result = await post('/' + id + '/media_publish', { creation_id: container });
    if (!/^\d+$/.test(String(result.id || '')))
      throw new Error('Instagram did not confirm publication.');
  }
  return { check, alreadyPosted, create, publish };
}

async function run({
  env = process.env,
  time = new Date(),
  load = () => fs.readFileSync('post.jpg'),
  store,
  ig,
} = {}) {
  const mode = env.MODE || (env.GITHUB_EVENT_NAME === 'schedule' ? 'publish' : 'preview');
  if (!['check', 'publish', 'preview'].includes(mode))
    throw new Error('Choose preview, check or publish.');
  if (mode === 'preview') {
    validateImage(load());
    return 'Preview only. No network or account access.';
  }
  if (mode === 'check') {
    await (ig || instagram(env)).check();
    return 'Instagram identity verified. No post sent.';
  }
  if (env.KANNADA_LIVE !== 'true') return 'Paused. Live publishing is disabled.';
  const day = plan.dayDue(time);
  if (day === null) return 'No lesson due. Outside the posting window.';
  if (Number(env.RENDER_DAY) !== day)
    throw new Error('The date changed during rendering. Run again for the correct day.');
  const bytes = load();
  validateImage(bytes);
  store ||= githubStore(env);
  const feed = await store.read();
  if (feed[day] === 'published') return 'Day ' + day + ' already published. Skipping.';
  if (feed[day])
    throw new Error(
      'Unconfirmed prior attempt for Day ' + day + '. Check the feed and reconcile the record first.',
    );
  ig ||= instagram(env);
  await ig.check();
  if (await ig.alreadyPosted(day)) {
    await store.record(day, 'published');
    return 'Day ' + day + ' found on the feed. No repeat post.';
  }
  const url = await store.upload(day, bytes);
  const row = rows[day - 1];
  const container = await ig.create(url, plan.caption(row, day), plan.alt(row, day));
  // Persist BEFORE sending. A lost reply must not cause an automatic second post.
  await store.record(day, 'check');
  await ig.publish(container);
  await store.record(day, 'published');
  return 'Instagram confirmed Day ' + day + '.';
}
async function rotate(env, day, fetchFn = fetch, runCommand = spawnSync) {
  if (!day || (day - plan.firstDay) % 28 !== 0 || day === plan.firstDay) return;
  if (!env.IG_SECRET_WRITER) {
    console.log(
      '::warning::Check the long-lived Instagram token expiry and renew it in Actions secrets.',
    );
    return;
  }
  const query = new URLSearchParams({
    grant_type: 'ig_refresh_token',
    access_token: env.IG_ACCESS_TOKEN,
  });
  const value = await request(fetchFn, origin + '/refresh_access_token?' + query);
  if (!value?.access_token || !env.GITHUB_REPOSITORY) throw new Error('Token refresh response invalid.');
  const p = runCommand('gh', ['secret', 'set', 'IG_ACCESS_TOKEN', '--repo', env.GITHUB_REPOSITORY], {
    input: value.access_token,
    stdio: ['pipe', 'ignore', 'ignore'],
    timeout: 25000,
    env: { PATH: env.PATH, HOME: env.HOME, GH_TOKEN: env.IG_SECRET_WRITER },
  });
  if (p.status !== 0) throw new Error('Unable to store the renewed token. Renew it in Actions secrets.');
}
if (require.main === module) {
  const task = process.argv[2] === 'renew' ? rotate(process.env, Number(process.env.RENDER_DAY)) : run();
  task
    .then((message) => {
      if (message) console.log(message);
    })
    .catch((err) => {
      console.error(err.message);
      process.exitCode = 1;
    });
}
module.exports = { instagram, run, rotate, githubStore, validateImage };
