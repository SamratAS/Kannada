'use strict';
const $ = (id) => document.getElementById(id);
const plan = KannadaPlan,
  words = KANNADA_WORDS;
const repo = 'https://raw.githubusercontent.com/SamratAS/Kannada/kannada-delivery/kannada-run.json';
function stored(key) {
  try {
    const data = JSON.parse(localStorage.getItem(key) || '{}');
    return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  } catch {
    $('memory').hidden = false;
    return {};
  }
}
function save(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    $('memory').hidden = false;
  }
}
let historyIG = stored('kn_ig'),
  historyWA = stored('kn_daily_wa'),
  remote = stored('kn_daily_feed');
const count = words.length;
const params = new URLSearchParams(location.search);
const queryDay = Number(params.get('day'));
const wa = KannadaWhatsApp;
let waPost = null,
  waBusy = false,
  skipNative = false,
  focusShare = params.get('wa') === '1';
let day = Number.isInteger(queryDay) && queryDay >= 1 && queryDay <= count ? queryDay : plan.current();
let page = 'studio',
  story = params.get('story') === '1',
  classic = params.get('classic') === '1',
  month = plan.dateFor(day).slice(0, 7);
let zipURL = '',
  preparing = false;
let nowDay = plan.dayNow(),
  autoDay = !queryDay,
  revision = 0,
  ready = null,
  wakeUp,
  toastTimer;
const mark = (history, key, on) => {
  if (on) history[key] = new Date().toISOString();
  else delete history[key];
};
const feedPosted = (n) => remote[n] === 'published' || !!historyIG['f' + (n - 1)];
const storyPosted = (n) => !!historyIG['s' + (n - 1)];
const sent = (n) => !!historyWA['w' + (n - 1)];
const queued = (n) => !!historyWA['q' + (n - 1)];
const icon = (n) => '<svg><use href="#' + n + '"/></svg>';
const fileName = (n, s = false) => plan.dateFor(n) + '-Day-' + n + (s ? '-Story' : '');
const frame = () => new Promise((r) => requestAnimationFrame(r));
function toast(message) {
  $('toast').textContent = message;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    $('toast').hidden = true;
  }, 4500);
}
const shareCanvas = (canvas, n, s, png = false) =>
  new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) =>
        b
          ? resolve(new File([b], fileName(n, s) + (png ? '.png' : '.jpg'), { type: b.type }))
          : reject(Error('Image unavailable')),
      png ? 'image/png' : 'image/jpeg',
      0.94,
    );
  });
function saveFile(blob, name) {
  const url = URL.createObjectURL(blob),
    a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
function create(n, small = false) {
  const canvas = document.createElement('canvas');
  drawKannadaCard(canvas, words[n - 1], n, plan.pretty(n));
  if (!small) return canvas;
  const thumb = document.createElement('canvas');
  thumb.width = 132;
  thumb.height = 165;
  thumb.className = 'mini';
  thumb.getContext('2d').drawImage(canvas, 0, 0, 132, 165);
  canvas.width = canvas.height = 1;
  return thumb;
}
function shortDate(n) {
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(plan.dateFor(n) + 'T12:00Z'));
}
function updateTracking() {
  $('igMark').checked = story ? storyPosted(day) : feedPosted(day);
  $('igMark').disabled = !story && remote[day] === 'published';
  $('igTrack').textContent = story ? 'Story posted' : 'Feed posted';
  $('waMark').checked = sent(day);
  $('tracked').textContent =
    [$('igMark').checked, $('waMark').checked].filter(Boolean).length + ' of 2 posted';
  $('igTitle').textContent = story ? 'Instagram Story' : 'Instagram feed';
  const status = $('igMode');
  status.removeAttribute('aria-disabled');
  status.setAttribute('href', '#schedule');
  if (story || classic || day < plan.firstDay) {
    status.textContent = 'Share manually';
    status.removeAttribute('href');
    status.setAttribute('aria-disabled', 'true');
  } else if (remote[day] === 'published') status.textContent = 'Published by schedule';
  else if (remote[day] === 'check') status.textContent = 'Check Instagram';
  else if (Object.keys(remote).length) status.textContent = 'View schedule';
  else status.textContent = 'Set up automation';
  $('waQueue').textContent = queued(day) && !sent(day) ? 'Marked as queued' : 'Schedule in WhatsApp';
  $('checkFeed').hidden = story || remote[day] !== 'check';
}
function draw() {
  const n = day,
    row = words[n - 1],
    s = story,
    seq = ++revision;
  const canvas = $('card');
  ready = waPost = null;
  $('waHint').textContent = 'Preparing the image and caption…';
  $('waOptions').hidden = $('waOpen').hidden = $('waLink').hidden = true;
  $('classic').checked = classic;
  const controls = [$('igShare'), $('waShare'), $('downloadButton')];
  controls.forEach((b) => (b.disabled = true));
  $('prev').disabled = n === 1;
  $('nextDay').disabled = n === count;
  $('dayNum').textContent = 'Day ' + n;
  $('ondate').textContent = shortDate(n);
  $('jump').setAttribute('aria-label', 'Day ' + n + ' of 365. Choose a day');
  $('feedButton').setAttribute('aria-pressed', String(!s));
  $('storyButton').setAttribute('aria-pressed', String(s));
  $('resolution').textContent = s ? '1080 × 1920 px' : '1080 × 1350 px';
  canvas.setAttribute('aria-label', plan.alt(row, n));
  canvas.classList.toggle('story', s);
  drawKannadaCard(canvas, row, n, plan.pretty(n), s, classic);
  const cap = $('cap'),
    txt = plan.caption(row, n);
  cap.textContent = '';
  const pieces = txt.split(row[1] + ' (');
  const strong = document.createElement('strong');
  strong.textContent = row[1];
  const tags = document.createElement('span');
  tags.className = 'tags';
  tags.textContent = '#LearnKannada #Kannada';
  cap.append(
    pieces[0],
    strong,
    txt.slice(pieces[0].length + row[1].length, -tags.textContent.length),
    tags,
  );
  updateTracking();
  shareCanvas(canvas, n, s)
    .then(async (file) => {
      if (seq !== revision) return;
      ready = file;
      $('downloadButton').disabled = $('igShare').disabled = false;
      const post = await wa.prepare(
        navigator,
        window.ClipboardItem,
        file,
        plan.caption(row, n, true),
        () => shareCanvas(canvas, n, s, true),
        skipNative,
      );
      if (seq !== revision) return;
      waPost = post;
      showShareOptions();
      $('waShare').disabled = waBusy;
      if (focusShare && page === 'studio') {
        focusShare = false;
        $('waShare').scrollIntoView({ block: 'center' });
        $('waShare').focus({ preventScroll: true });
      }
    })
    .catch(() => {
      if (seq === revision) toast('Could not export this image. Enlarge the card and save it directly.');
    });
}
function selectDay(n, follow = false) {
  if (!Number.isInteger(n) || n < 1 || n > count) return;
  day = n;
  autoDay = follow;
  month = plan.dateFor(day).slice(0, 7);
  const url = new URL(location.href);
  if (!follow) url.searchParams.set('day', n);
  else url.searchParams.delete('day');
  url.hash = 'studio';
  history.replaceState(null, '', url);
  const was = page;
  showPage();
  if (was !== 'studio') window.scrollTo(0, 0);
}
function showShareOptions(message = '') {
  const { mode, text } = waPost;
  const android = /Android/i.test(navigator.userAgent);
  const link = wa.cardLink(location.href, day, story, classic);
  $('waOptions').hidden = mode === 'native';
  $('waChrome').hidden = !android || mode === 'native';
  $('waChrome').href = wa.chromeLink(link);
  $('waLink').value = link;
  $('waAttach').hidden = mode !== 'paste';
  $('waOpen').href = wa.draft(text);
  $('waHint').textContent =
    message ||
    (mode === 'native'
      ? 'Choose WhatsApp, then a chat or group. Check the picture and caption before sending.'
      : (mode === 'paste'
          ? 'Share copies the picture and opens WhatsApp with the caption. Paste the picture in your chat.'
          : 'Share downloads the picture and opens WhatsApp with the caption. Attach the picture from Downloads.') +
        (android
          ? ' For both together, open this card in Chrome.'
          : ' For both together, open the card link in your phone’s browser.'));
}

async function shareWhatsApp(attach = false) {
  if (!waPost || waBusy) return;
  const post = waPost,
    seq = revision,
    n = day;
  waBusy = true;
  $('waShare').disabled = $('waAttach').disabled = true;
  try {
    const result = await wa.share(attach ? { ...post, mode: 'attach' } : post, {
      nav: navigator,
      ClipboardItem: window.ClipboardItem,
      save: saveFile,
      openDraft(url) {
        if (seq !== revision || page !== 'studio') return;
        // Leave a regular link available if the browser blocks opening a new tab.
        $('waOpen').href = url;
        $('waOpen').hidden = false;
        $('waOpen').click();
      },
    });
    if (seq !== revision) return;
    if (result === 'native') {
      toast('Check WhatsApp before marking Day ' + n + ' as sent.');
    } else if (result === 'copy-denied') {
      waPost = { ...post, mode: 'attach' };
      showShareOptions(
        'This browser blocked copying the picture. Tap Share again to download it and open WhatsApp with the caption. Attach it from Downloads.',
      );
    } else {
      showShareOptions(
        result === 'paste'
          ? 'Picture copied. Choose a WhatsApp chat and paste the picture. Check the caption before sending.'
          : 'Choose your chat and attach ' +
              post.file.name +
              ' from Downloads. Check the caption before sending.',
      );
    }
  } catch (error) {
    if (seq !== revision) return;
    if (error.name === 'AbortError') {
      toast('Share cancelled. Tracking is unchanged.');
    } else if (post.mode === 'native') {
      // A blocked share sheet consumes the tap. Never start a download on cancellation.
      skipNative = true;
      draw();
      toast('Sharing was blocked here. Use the options under WhatsApp.');
    } else {
      $('waHint').textContent = 'Try the card link in your phone’s browser to share both together.';
    }
  } finally {
    waBusy = false;
    $('waShare').disabled = !waPost;
    $('waAttach').disabled = false;
  }
}

function instagramHelp(file, text) {
  $('shareTitle').textContent = story ? 'Share to Instagram Story' : 'Share to Instagram';
  $('shareNote').textContent =
    'Save the image, then choose it in Instagram.' +
    (story ? '' : ' Copy and paste the caption in your feed post.');
  $('saveShare').onclick = () => saveFile(file, file.name);
  $('copyShare').innerHTML = icon('copy') + 'Copy caption';
  $('copyShare').onclick = () => copyCaption(text, $('copyShare'));
  $('selectCopy').hidden = true;
  $('fallback').showModal();
}
async function shareInstagram() {
  if (!ready) return;
  const n = day,
    file = ready,
    text = plan.caption(words[n - 1], n),
    payload = { files: [file] };
  try {
    if (!navigator.share || (navigator.canShare && !navigator.canShare(payload))) {
      instagramHelp(file, text);
      return;
    }
    await navigator.share(payload);
    toast('After you confirm in Instagram, tick the matching box for Day ' + n + '.');
  } catch (e) {
    if (e.name === 'AbortError') toast('Share cancelled. Tracking is unchanged.');
    else instagramHelp(file, text);
  }
}
async function copyCaption(text, btn) {
  try {
    await navigator.clipboard.writeText(text);
    if (btn) {
      const old = btn.innerHTML;
      btn.innerHTML = icon('check') + 'Copied';
      setTimeout(() => {
        btn.innerHTML = old;
      }, 1600);
    } else toast('Caption copied.');
  } catch {
    if ($('fallback').open) {
      $('selectCopy').hidden = false;
      $('selectCopy').value = text;
      $('selectCopy').select();
    } else {
      const range = document.createRange();
      range.selectNodeContents($('cap'));
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      toast('Caption selected. Use Copy on your device.');
    }
  }
}
function calendar() {
  $('month').textContent = new Intl.DateTimeFormat('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(month + '-01T00:00Z'));
  $('prevMonth').disabled = month <= plan.dateFor(1).slice(0, 7);
  $('nextMonth').disabled = month >= plan.dateFor(count).slice(0, 7);
  const every = words.map((_, i) => i + 1);
  $('total').textContent =
    every.filter(feedPosted).length +
    ' feed posts · ' +
    every.filter(storyPosted).length +
    ' stories · ' +
    every.filter(sent).length +
    ' WhatsApp sends';
  const days = $('days');
  days.replaceChildren();
  const first = new Date(month + '-01T00:00Z'),
    max = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  for (let j = 0; j < (first.getUTCDay() + 6) % 7; j++) days.append(document.createElement('span'));
  for (let j = 1; j <= max; j++) {
    const n = plan.dayFor(month + '-' + String(j).padStart(2, '0'));
    const b = document.createElement('button');
    b.textContent = j;
    if (n < 1 || n > count) {
      b.disabled = true;
      days.appendChild(b);
      continue;
    }
    b.innerHTML += '<small>Day ' + n + '</small>';
    const indicators = document.createElement('div');
    indicators.className = 'dots';
    const labels = [plan.pretty(n), 'Day ' + n, words[n - 1][1], words[n - 1][3]];
    for (const [show, cls, label] of [
      [feedPosted(n), 'postdot', 'Feed posted'],
      [storyPosted(n), 'storydot', 'Story posted'],
      [sent(n), 'sentdot', 'WhatsApp sent'],
      [queued(n) && !sent(n), 'queuedot', 'WhatsApp queued'],
    ]) {
      if (show) {
        const i = document.createElement('i');
        i.className = cls;
        indicators.appendChild(i);
        labels.push(label);
      }
    }
    b.title = labels.join(' · ');
    b.setAttribute('aria-label', b.title);
    if (n === day) b.setAttribute('aria-current', 'date');
    b.append(indicators);
    b.onclick = () => selectDay(n);
    days.append(b);
  }
}
function changeMonth(step) {
  const d = new Date(month + '-01T00:00Z');
  d.setUTCMonth(d.getUTCMonth() + step);
  month = d.toISOString().slice(0, 7);
  calendar();
}
function sampleCard(n, parent) {
  const open = document.createElement('button');
  open.className = 'queueCard';
  open.onclick = () => {
    story = false;
    classic = false;
    $('classic').checked = false;
    selectDay(n);
  };
  const info = document.createElement('div'),
    b = document.createElement('b'),
    s = document.createElement('span');
  b.textContent = words[n - 1][1] + ' · ' + words[n - 1][3];
  s.textContent = 'Day ' + n + ' · ' + plan.pretty(n);
  info.append(b, s);
  open.append(create(n, true), info);
  parent.append(open);
}
function setup() {
  const hasRecords = Object.entries(remote)
    .filter(([, state]) => state === 'published')
    .map(([n]) => Number(n));
  $('connection').textContent = hasRecords.length ? 'History found' : 'No runs recorded';
  if (hasRecords.length)
    $('liveReport').textContent =
      'Last recorded Instagram post was Day ' +
      Math.max(...hasRecords) +
      '. Check the Actions tab for current run status.';
  $('sample').replaceChildren();
  sampleCard(plan.current(), $('sample'));
}
async function sync(silent = false) {
  if (!silent) $('sync').disabled = true;
  try {
    const response = await fetch(repo, {
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(8000),
    });
    if (response.status === 404) {
      if (!silent) toast('No publishing history yet. Check the setup steps and your first run.');
      return;
    }
    if (!response.ok) throw Error();
    const record = await response.json();
    if (record.version !== 1 || !record.feed) throw Error();
    remote = {};
    for (let i = plan.firstDay; i <= count; i++)
      if (['published', 'check'].includes(record.feed[i])) remote[i] = record.feed[i];
    save('kn_daily_feed', remote);
    updateTracking();
    if (page === 'calendar') calendar();
    if (page === 'schedule') setup();
    if (!silent) toast('Publishing history refreshed.');
  } catch {
    if (!silent) toast('Could not read GitHub history. Check Actions and try again.');
  } finally {
    $('sync').disabled = false;
  }
}
function discardZIP() {
  if (zipURL) URL.revokeObjectURL(zipURL);
  zipURL = '';
  $('batchReady').hidden = true;
  $('batchReady').removeAttribute('href');
  $('batch').hidden = false;
}
function queue() {
  if (preparing) return;
  discardZIP();
  const list = plan.queue(),
    target = $('queueRows');
  target.replaceChildren();
  const active = () => list.filter((n) => !queued(n) && !sent(n));
  function update() {
    const len = active().length;
    $('batchLabel').textContent = len
      ? 'Prepare ' + len + ' card' + (len === 1 ? '' : 's') + ' (ZIP)'
      : 'No cards pending';
    $('queuedCount').textContent = list.length
      ? list.length - len + ' of ' + list.length + ' planned'
      : 'No dates within 14 days';
    $('batch').disabled = !len;
  }
  for (const n of list) {
    const row = document.createElement('div');
    row.className = 'queueRow';
    sampleCard(n, row);
    const label = document.createElement('label'),
      tick = document.createElement('input');
    tick.type = 'checkbox';
    tick.checked = queued(n) || sent(n);
    tick.disabled = sent(n);
    tick.onchange = () => {
      discardZIP();
      mark(historyWA, 'q' + (n - 1), tick.checked);
      save('kn_daily_wa', historyWA);
      update();
    };
    label.append(tick, sent(n) ? 'Sent' : 'Queued');
    const draft = document.createElement('a');
    draft.className = 'outline';
    draft.href = wa.draft(plan.caption(words[n - 1], n, true));
    draft.target = '_blank';
    draft.rel = 'noopener';
    draft.textContent = 'Text draft';
    const dl = document.createElement('button');
    dl.className = 'outline';
    dl.innerHTML = icon('download') + 'Image';
    dl.setAttribute('aria-label', 'Download image for Day ' + n);
    dl.onclick = async () => {
      try {
        const file = await shareCanvas(create(n), n, false);
        saveFile(file, file.name);
      } catch {
        toast('Image unavailable. Open the card to retry.');
      }
    };
    row.append(dl, draft, label);
    target.appendChild(row);
  }
  target.hidden = list.length === 0;
  $('batch').onclick = async () => {
    const dates = active(),
      files = [];
    preparing = true;
    $('batch').disabled = true;
    target.querySelectorAll('input').forEach((t) => (t.disabled = true));
    try {
      for (const n of dates) {
        $('batchLabel').textContent = 'Preparing ' + (1 + files.length / 2) + ' of ' + dates.length;
        const img = create(n);
        const file = await shareCanvas(img, n, false);
        img.width = img.height = 1;
        files.push(
          [file.name, file],
          [fileName(n) + '.txt', plan.caption(words[n - 1], n, true) + '\n'],
        );
        await frame();
      }
      const zip = await zipCards(files);
      const download = $('batchReady');
      zipURL = URL.createObjectURL(zip);
      download.href = zipURL;
      download.download = 'Kannada_Days_' + dates[0] + '-' + dates.at(-1) + '.zip';
      download.textContent = 'Save ZIP (' + (zip.size / 1048576).toFixed(1) + ' MB)';
      download.hidden = false;
      $('batch').hidden = true;
      if (page === 'whatsapp') download.focus({ preventScroll: true });
    } catch {
      toast('Could not prepare the batch. Use the individual Image buttons.');
    } finally {
      preparing = false;
      target.querySelectorAll('input').forEach((t, i) => (t.disabled = sent(list[i])));
      update();
    }
  };
  update();
}
function showPage() {
  page = location.hash.slice(1);
  if (!['studio', 'calendar', 'schedule', 'whatsapp'].includes(page)) page = 'studio';
  const tab = page === 'whatsapp' ? 'schedule' : page;
  for (const t of ['studio', 'calendar', 'schedule']) $('view-' + t).hidden = tab !== t;
  for (const a of document.querySelectorAll('nav a')) {
    if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  document.title =
    'Kannada Daily · ' +
    (page === 'studio'
      ? 'Day ' + day
      : page === 'calendar'
        ? 'Calendar'
        : page === 'schedule'
          ? 'Instagram schedule'
          : 'WhatsApp queue');
  if (page === 'studio') draw();
  else if (page === 'calendar') {
    month = plan.dateFor(day).slice(0, 7);
    calendar();
  } else {
    const wa = page === 'whatsapp';
    $('igTab').toggleAttribute('aria-current', !wa);
    $('waTab').toggleAttribute('aria-current', wa);
    $('setup').hidden = wa;
    $('queue').hidden = !wa;
    if (wa) queue();
    else setup();
  }
}
function choose() {
  $('which').value = day;
  $('chooser').showModal();
  $('which').focus();
  $('which').select();
}
$('jump').onclick = $('findDay').onclick = choose;
$('chooseForm').onsubmit = (e) => {
  e.preventDefault();
  $('chooser').close();
  selectDay(Number($('which').value));
};
document
  .querySelectorAll('.closeDialog')
  .forEach((b) => (b.onclick = () => b.closest('dialog').close()));
document.querySelectorAll('dialog').forEach((d) =>
  d.addEventListener('click', (e) => {
    if (
      e.target === d &&
      (e.clientX < d.getBoundingClientRect().left ||
        e.clientX > d.getBoundingClientRect().right ||
        e.clientY < d.getBoundingClientRect().top ||
        e.clientY > d.getBoundingClientRect().bottom)
    )
      d.close();
  }),
);
$('expand').onclick = () => {
  $('fullCard').src = $('card').toDataURL('image/png');
  $('full').showModal();
};
$('fullCard').onclick = () => $('full').close();
$('prev').onclick = () => selectDay(day - 1);
$('nextDay').onclick = () => selectDay(day + 1);
$('prevMonth').onclick = () => changeMonth(-1);
$('nextMonth').onclick = () => changeMonth(1);
$('nextUnposted').onclick = () => {
  for (let n = plan.firstDay; n <= count; n++) {
    if (!feedPosted(n) && remote[n] !== 'check') {
      story = false;
      selectDay(n);
      return;
    }
  }
  toast('No pending feed cards.');
};
$('due').onclick = () => selectDay(plan.current(), true);
$('igMark').onchange = () => {
  mark(historyIG, (story ? 's' : 'f') + (day - 1), $('igMark').checked);
  save('kn_ig', historyIG);
  updateTracking();
  toast('Only your manual tracking changed. The automatic schedule is separate.');
};
$('waMark').onchange = () => {
  mark(historyWA, 'w' + (day - 1), $('waMark').checked);
  save('kn_daily_wa', historyWA);
  updateTracking();
};
$('feedButton').onclick = () => {
  story = false;
  draw();
};
$('storyButton').onclick = () => {
  story = true;
  draw();
};
$('classic').onchange = () => {
  classic = $('classic').checked;
  draw();
};
$('copyCaption').onclick = () => copyCaption(plan.caption(words[day - 1], day), $('copyCaption'));
$('downloadButton').onclick = () => {
  if (ready) saveFile(ready, ready.name);
};
$('igShare').onclick = shareInstagram;
$('waShare').onclick = () => shareWhatsApp();
$('waAttach').onclick = () => shareWhatsApp(true);
$('waCopyLink').onclick = async () => {
  const field = $('waLink');
  try {
    await navigator.clipboard.writeText(field.value);
    toast('Card link copied. Open it in your phone’s browser and tap Share.');
  } catch {
    field.hidden = false;
    field.select();
    toast('Copy this link and open it in your phone’s browser.');
  }
};
$('sync').onclick = () => sync(false);
window.addEventListener('hashchange', () => {
  showPage();
  window.scrollTo(0, 0);
});
function checkDate() {
  if (nowDay !== plan.dayNow()) {
    nowDay = plan.dayNow();
    if (autoDay) day = plan.current();
    showPage();
    sync(true);
  } else if (page === 'whatsapp' && !zipURL && !preparing) queue();
}
window.addEventListener('storage', () => {
  historyIG = stored('kn_ig');
  historyWA = stored('kn_daily_wa');
  remote = stored('kn_daily_feed');
  showPage();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) checkDate();
});
async function init() {
  $('igShare').disabled = $('waShare').disabled = $('downloadButton').disabled = true;
  if (document.fonts)
    await Promise.allSettled(
      [
        '400 47px "DM Sans"',
        '700 70px "DM Sans"',
        '400 55px "Noto Sans Kannada"',
        '700 155px "Noto Sans Kannada"',
      ].map((v) => document.fonts.load(v)),
    );
  showPage();
  if (Object.keys(remote).length || plan.dayNow() >= plan.firstDay) sync(true);
  wakeUp = setInterval(() => {
    if (!document.hidden && nowDay !== plan.dayNow()) checkDate();
  }, 60000);
}
init().catch(() =>
  toast('Unable to start the studio. Check that the website files are together and reload.'),
);
