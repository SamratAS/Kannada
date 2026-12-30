'use strict';

const KannadaWhatsApp = (() => {
  // A text-only browser can return true for {files, text} by ignoring files.
  function accepts(nav, file, text) {
    if (typeof nav.share !== 'function') return false;
    try {
      return (
        typeof nav.canShare !== 'function' ||
        (nav.canShare({ files: [file] }) && nav.canShare({ files: [file], text }))
      );
    } catch {
      return false;
    }
  }

  function canCopy(nav, ClipboardItem) {
    try {
      return (
        typeof nav.clipboard?.write === 'function' &&
        typeof ClipboardItem === 'function' &&
        (!ClipboardItem.supports || ClipboardItem.supports('image/png'))
      );
    } catch {
      return false;
    }
  }

  // Prepare all asynchronous work before the tap. Never substitute a text-only
  // share or an image-only share when the device rejects the combination.
  async function prepare(nav, ClipboardItem, jpeg, text, makePNG, skipNative = false) {
    if (!skipNative && accepts(nav, jpeg, text)) return { mode: 'native', file: jpeg, text };
    const clipboard = canCopy(nav, ClipboardItem);
    if (clipboard || (!skipNative && typeof nav.share === 'function')) {
      let png;
      try {
        png = await makePNG();
      } catch {
        // The JPEG remains available even if PNG encoding failed.
      }
      if (png && !skipNative && accepts(nav, png, text)) return { mode: 'native', file: png, text };
      if (png && clipboard) return { mode: 'paste', file: jpeg, png, text };
    }
    return { mode: 'attach', file: jpeg, text };
  }

  const draft = (text) => 'https://wa.me/?text=' + encodeURIComponent(text);

  async function share(post, { nav, ClipboardItem, save, openDraft }) {
    const { mode, file, text } = post;
    if (mode === 'native') {
      // Calling share synchronously preserves the browser's user activation.
      await nav.share({ files: [file], text });
      return 'native';
    }
    if (mode === 'paste') {
      try {
        await nav.clipboard.write([new ClipboardItem({ 'image/png': post.png })]);
      } catch {
        return 'copy-denied';
      }
    } else {
      save(file, file.name);
    }
    // A WhatsApp link can prefill text only. Make the image available first.
    openDraft(draft(text));
    return mode;
  }

  function cardLink(href, day, story, classic) {
    const url = new URL(href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('day', day);
    url.searchParams.set('wa', '1');
    if (story) url.searchParams.set('story', '1');
    if (classic) url.searchParams.set('classic', '1');
    return url.href;
  }

  function chromeLink(link) {
    const url = new URL(link);
    if (url.protocol !== 'https:') return link;
    return (
      'intent://' +
      url.host +
      url.pathname +
      url.search +
      '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' +
      encodeURIComponent(link) +
      ';end'
    );
  }

  return { prepare, share, draft, cardLink, chromeLink };
})();
if (typeof module !== 'undefined') module.exports = KannadaWhatsApp;
