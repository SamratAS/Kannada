// Date-only arithmetic in the India time zone. No device-local date parsing.
const KannadaPlan = (() => {
  const firstDay = 60,
    lastDay = 365,
    start = '2027-01-01',
    hour = 8,
    minute = 0;
  const zone = 'Asia/Kolkata',
    oneDay = 86400000,
    at = Date.parse(start + 'T00:00:00Z');
  const iso = (t) => new Date(t).toISOString().slice(0, 10);
  function india(time = new Date()) {
    return new Date(+time + 330 * 60000).toISOString();
  }
  function dateFor(day) {
    return iso(at + (day - firstDay) * oneDay);
  }
  function dayFor(date) {
    return firstDay + Math.round((Date.parse(date + 'T00:00:00Z') - at) / oneDay);
  }
  function atTime(day) {
    return Date.parse(dateFor(day) + 'T08:00:00+05:30');
  }
  function dayNow(time) {
    return dayFor(india(time).slice(0, 10));
  }
  function current(time) {
    return Math.min(lastDay, Math.max(firstDay, dayNow(time)));
  }
  function dayDue(time = new Date()) {
    const day = dayNow(time);
    if (day < firstDay || day > lastDay || +time < atTime(day)) return null;
    return day;
  }
  function queue(time = new Date()) {
    const out = [];
    for (let n = current(time); n <= lastDay && atTime(n) <= +time + oneDay * 14; n++) {
      if (atTime(n) >= +time + 600000) out.push(n);
    }
    return out;
  }
  function pretty(day, full = false) {
    const opts = { timeZone: 'UTC', year: 'numeric', month: full ? 'long' : 'short', day: 'numeric' };
    if (full) opts.weekday = 'long';
    return new Intl.DateTimeFormat('en-GB', opts).format(new Date(dateFor(day) + 'T12:00:00Z'));
  }
  function caption(row, day, whatsapp = false) {
    const [kind, word, trans, meaning, example, read, translation] = row;
    const label = 'Kannada ' + (kind === 'Command' ? 'command' : 'word') + ' of the day';
    const heading = label + ' · Day ' + day + '/365';
    const title = whatsapp ? '*' + heading + '*' : heading;
    const phrase = (whatsapp ? '*' + word + '*' : word) + ' (' + trans + ') — ' + meaning;
    const extra = example ? '\n\n' + example + '\n' + read + '\n' + translation : '';
    return (
      title +
      '\n' +
      pretty(day) +
      '\n\n' +
      phrase +
      extra +
      (whatsapp ? '' : '\n\n#LearnKannada #Kannada')
    );
  }
  function alt(row, day) {
    return (
      'Day ' +
      day +
      '. ' +
      row[1] +
      ' (' +
      row[2] +
      ') means “' +
      row[3] +
      '”.' +
      (row[4] ? ' ' + row[4] + ' ' + row[6] : '')
    );
  }
  return {
    firstDay,
    lastDay,
    start,
    hour,
    minute,
    zone,
    oneDay,
    india,
    dateFor,
    dayFor,
    atTime,
    dayNow,
    current,
    dayDue,
    queue,
    pretty,
    caption,
    alt,
  };
})();
if (typeof module !== 'undefined') module.exports = KannadaPlan;
