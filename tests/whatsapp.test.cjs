'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const wa = require('../whatsapp.js');
const words = require('../words.js');
const plan = require('../plan.js');
const text = plan.caption(words[59], 60, true);
const jpeg = new File(['card'], '2027-01-01-Day-60.jpg', { type: 'image/jpeg' });
const png = new File(['card'], '2027-01-01-Day-60.png', { type: 'image/png' });
class Item {
  constructor(values) {
    this.values = values;
  }
}
const never = () => {
  throw new Error('Unexpected operation');
};
const helpers = (nav) => ({ nav, ClipboardItem: Item, save: never, openDraft: never });
test('the same tap hands one photo and its exact WhatsApp text to the phone', async () => {
  let shared;
  const nav = {
    canShare: () => true,
    share: (payload) => {
      shared = payload;
    },
  };
  const post = await wa.prepare(nav, Item, jpeg, text, never);
  const completed = wa.share(post, helpers(nav));
  assert.deepEqual(shared, { files: [jpeg], text });
  assert.match(shared.text, /Day 60\/365.*ಶುರು ಮಾಡಿ.*Start now\./s);
  assert.doesNotMatch(shared.text, /#LearnKannada/);
  assert.equal(await completed, 'native');
});
test('try the full payload on a browser with share and no canShare', async () => {
  let value;
  const nav = {
    share: (data) => {
      value = data;
    },
  };
  await wa.share(await wa.prepare(nav, Item, jpeg, text, never), helpers(nav));
  assert.deepEqual(value, { files: [jpeg], text });
});
test('an image-only capability never silently drops the text', async () => {
  const nav = { share: never, canShare: (payload) => !payload.text };
  const post = await wa.prepare(nav, undefined, jpeg, text, async () => png);
  assert.equal(post.mode, 'attach');
});
test('text-only browsers must not treat a text plus files check as proof of file support', async () => {
  const nav = { share: never, canShare: (payload) => Boolean(payload.text) };
  const post = await wa.prepare(nav, undefined, jpeg, text, async () => png);
  assert.equal(post.mode, 'attach');
});
test('if the JPEG plus text is rejected but PNG works, keep the caption', async () => {
  let value;
  const nav = {
    share: (payload) => {
      value = payload;
    },
    canShare: (payload) => !payload.text || payload.files[0].type === 'image/png',
  };
  await wa.share(await wa.prepare(nav, Item, jpeg, text, async () => png), helpers(nav));
  assert.deepEqual(value, { files: [png], text });
});
test('cancelling or blocking sharing does not open any draft or download', async () => {
  for (const name of ['AbortError', 'NotAllowedError']) {
    const nav = {
      share: async () => {
        throw new DOMException('stopped', name);
      },
      canShare: () => true,
    };
    const post = await wa.prepare(nav, Item, jpeg, text, never);
    await assert.rejects(wa.share(post, helpers(nav)), { name });
    const next = await wa.prepare(nav, Item, jpeg, text, never, true);
    assert.equal(next.mode, 'attach');
  }
});
test('a browser without file sharing copies the PNG before opening the correct WhatsApp draft', async () => {
  const calls = [];
  const nav = { clipboard: { write: async (items) => calls.push(items[0].values['image/png']) } };
  const post = await wa.prepare(nav, Item, jpeg, text, async () => png);
  const result = await wa.share(post, { ...helpers(nav), openDraft: (href) => calls.push(href) });
  assert.equal(result, 'paste');
  assert.deepEqual(calls, [png, wa.draft(text)]);
  assert.equal(new URL(calls[1]).searchParams.get('text'), text);
});
test('clipboard denial does not launch a bare text draft', async () => {
  const nav = {
    clipboard: {
      write: async () => {
        throw new Error('blocked');
      },
    },
  };
  const post = await wa.prepare(nav, Item, jpeg, text, async () => png);
  assert.equal(await wa.share(post, helpers(nav)), 'copy-denied');
});
test('when neither method works, download the matching JPEG and open the text draft in order', async () => {
  const calls = [];
  const nav = { canShare: never, share: never };
  const post = await wa.prepare(nav, undefined, jpeg, text, never);
  const result = await wa.share(post, {
    nav,
    save: (file, name) => calls.push([file, name]),
    openDraft: (href) => calls.push(href),
  });
  assert.equal(result, 'attach');
  assert.deepEqual(calls, [[jpeg, jpeg.name], wa.draft(text)]);
});
test('reopen the selected day, format and theme without leaking unrelated URL parameters', () => {
  const target = wa.cardLink('https://samratas.github.io/Kannada/?private=123#calendar', 62, true, true);
  assert.equal(target, 'https://samratas.github.io/Kannada/?day=62&wa=1&story=1&classic=1');
  const intent = wa.chromeLink(target);
  assert.ok(
    intent.startsWith('intent://samratas.github.io/Kannada/?day=62&wa=1&story=1&classic=1#Intent;'),
  );
  assert.ok(
    intent.includes('package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(target)),
  );
  assert.equal(wa.cardLink(target, 61, false, false), 'https://samratas.github.io/Kannada/?day=61&wa=1');
});
test('WhatsApp caption round trips for all 365 cards', () => {
  words.forEach((row, i) => {
    const caption = plan.caption(row, i + 1, true);
    const url = new URL(wa.draft(caption));
    assert.equal(url.origin, 'https://wa.me');
    assert.equal(url.searchParams.get('text'), caption);
    assert.ok(caption.includes('Day ' + (i + 1) + '/365') && caption.includes(row[1]));
  });
});
