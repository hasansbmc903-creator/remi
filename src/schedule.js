// Pure time helpers: when each waqt starts/ends, validation, streaks and pet mood.
const PRAYERS = ['fajr', 'duha', 'zuhr', 'asr', 'maghrib', 'isha'];

const NAMES = { fajr: 'Fajr', duha: 'Duha', zuhr: 'Zuhr', jummah: 'Jummah', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha', sunrise: 'Sunrise' };

const pad = (n) => String(n).padStart(2, '0');
const dateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const startOfDay = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};
const addDays = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
const parseKey = (k) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};

function hmToMin(s) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s || '');
  if (!m) return null;
  const h = +m[1];
  const mi = +m[2];
  if (h > 23 || mi > 59) return null;
  return h * 60 + mi;
}

function at(day, hm) {
  const x = startOfDay(day);
  x.setMinutes(hmToMin(hm) || 0);
  return x;
}

// Every waqt of `day`: it starts at its time and lasts until the next one begins
// (Fajr until sunrise, Isha until the next day's Fajr).
function instancesFor(day, c) {
  const p = c.prayers;
  const date = dateKey(day);
  const next = addDays(day, 1);
  const jum = day.getDay() === 5 && c.jummah.enabled;
  const zuhrStart = jum ? c.jummah.time : p.zuhr.time;
  const raw = [
    ['fajr', p.fajr.time, c.sunrise, p.fajr.enabled, day],
    ['duha', p.duha.time, zuhrStart, p.duha.enabled, day],
    ['zuhr', jum ? c.jummah.time : p.zuhr.time, p.asr.time, jum || p.zuhr.enabled, day],
    ['asr', p.asr.time, p.maghrib.time, p.asr.enabled, day],
    ['maghrib', p.maghrib.time, p.isha.time, p.maghrib.enabled, day],
    ['isha', p.isha.time, p.fajr.time, p.isha.enabled, next],
  ];
  return raw.map(([id, s, e, enabled, endDay]) => {
    const start = at(day, s);
    let end = at(endDay, e);
    if (end <= start) end = new Date(start.getTime() + 90 * 60000);
    return { id, date, key: `${date}:${id}`, start, end, enabled: enabled && c.prayersOn !== false, jummah: id === 'zuhr' && jum };
  });
}

// Custom reminder occurrences on `day`.
// 'time' reminders fire once and nag for up to 3 hours; 'interval' ones fire every N minutes
// between `from` and `to`, each lasting until the next one.
function customFor(day, c) {
  const date = dateKey(day);
  const out = [];
  for (const r of c.custom || []) {
    if (!r.enabled || !r.days.includes(day.getDay())) continue;
    if (r.kind === 'interval') {
      const a = hmToMin(r.from);
      const b = hmToMin(r.to);
      const step = r.everyMin;
      if (a == null || b == null || !(step >= 5)) continue;
      const last = b >= a ? b : b + 1440;
      for (let m = a; m <= last; m += step) {
        const start = startOfDay(day);
        start.setMinutes(m);
        const tag = pad(Math.floor(m / 60) % 24) + pad(m % 60);
        out.push({ r, cid: r.id, title: r.title, date, key: `${date}:c:${r.id}:${tag}`, start, end: new Date(start.getTime() + step * 60000), interval: true });
      }
    } else if (hmToMin(r.time) != null) {
      const start = at(day, r.time);
      out.push({ r, cid: r.id, title: r.title, date, key: `${date}:c:${r.id}`, start, end: new Date(start.getTime() + 3 * 3600000), interval: false });
    }
  }
  return out;
}

function upcomingCustom(c, now) {
  const out = [];
  for (const off of [0, 1]) for (const r of customFor(addDays(startOfDay(now), off), c)) if (r.start > now) out.push(r);
  out.sort((a, b) => a.start - b.start);
  return out[0] || null;
}

function upcoming(c, now) {
  const out = [];
  for (const off of [0, 1]) {
    for (const i of instancesFor(addDays(startOfDay(now), off), c)) if (i.enabled && i.start > now) out.push(i);
  }
  out.sort((a, b) => a.start - b.start);
  return out[0] || null;
}

function activeNow(c, now) {
  for (const off of [-1, 0]) {
    for (const i of instancesFor(addDays(startOfDay(now), off), c)) {
      if (i.enabled && now >= i.start && now < i.end) return i;
    }
  }
  return null;
}

function validate(c) {
  const errs = [];
  const seq = [
    ['fajr', c.prayers.fajr.time],
    ['sunrise', c.sunrise],
    ['duha', c.prayers.duha.time],
    ['zuhr', c.prayers.zuhr.time],
    ['asr', c.prayers.asr.time],
    ['maghrib', c.prayers.maghrib.time],
    ['isha', c.prayers.isha.time],
  ];
  for (const [k, v] of seq) if (hmToMin(v) == null) errs.push(`${NAMES[k]} time is not valid`);
  if (!errs.length) {
    for (let i = 1; i < seq.length; i++) {
      if (hmToMin(seq[i][1]) <= hmToMin(seq[i - 1][1])) {
        errs.push(`${NAMES[seq[i][0]]} must come after ${NAMES[seq[i - 1][0]]}`);
      }
    }
  }
  if (c.jummah.enabled) {
    const j = hmToMin(c.jummah.time);
    if (j == null) errs.push('Jummah time is not valid');
    else if (!errs.length && (j <= hmToMin(c.prayers.duha.time) || j >= hmToMin(c.prayers.asr.time))) {
      errs.push('Jummah must be between Duha and Asr');
    }
  }
  if (c.ramadan.enabled && (hmToMin(c.ramadan.sehri) == null || hmToMin(c.ramadan.iftar) == null)) {
    errs.push('Sehri / Iftar time is not valid');
  }
  return errs;
}

function enabledIds(c) {
  if (c.prayersOn === false) return [];
  return PRAYERS.filter((id) => c.prayers[id].enabled || (id === 'zuhr' && c.jummah.enabled));
}

function stats(log, c, now) {
  const ids = enabledIds(c);
  const complete = (k) => {
    const d = log[k] || {};
    return ids.length > 0 && ids.every((id) => d[id] === 'prayed');
  };
  const today = startOfDay(now);
  let streak = 0;
  for (let d = addDays(today, -1); complete(dateKey(d)); d = addDays(d, -1)) streak++;
  if (complete(dateKey(today))) streak++;

  let best = 0;
  let run = 0;
  let prev = null;
  for (const k of Object.keys(log).sort()) {
    if (complete(k)) {
      run = prev && dateKey(addDays(prev, 1)) === k ? run + 1 : 1;
      prev = parseKey(k);
      best = Math.max(best, run);
    } else {
      run = 0;
      prev = null;
    }
  }
  best = Math.max(best, streak);

  const last30 = [];
  let prayed30 = 0;
  let missed30 = 0;
  for (let i = 29; i >= 0; i--) {
    const k = dateKey(addDays(today, -i));
    const s = log[k] || {};
    for (const id of PRAYERS) {
      if (s[id] === 'prayed') prayed30++;
      if (s[id] === 'missed') missed30++;
    }
    last30.push({ date: k, s });
  }

  const todayLog = log[dateKey(today)] || {};
  const todayDone = ids.filter((id) => todayLog[id] === 'prayed').length;

  return { streak, best, last30, prayed30, missed30, todayDone, todayTotal: ids.length, mood: mood(log, c, now) };
}

function mood(log, c, now) {
  const todayK = dateKey(now);
  const todayLog = log[todayK] || {};
  const insts = instancesFor(startOfDay(now), c).filter((i) => i.enabled);
  if (insts.some((i) => todayLog[i.id] === 'missed')) return 'sad';
  const h = now.getHours();
  if (h >= 23 || h < 4) return 'sleepy';
  const started = insts.filter((i) => i.start <= now);
  if (started.length && started.every((i) => todayLog[i.id] === 'prayed')) return 'happy';
  const act = activeNow(c, now);
  if (act && (log[act.date] || {})[act.id] !== 'prayed') return 'wave';
  return 'normal';
}

// Clock text for the tray menu, e.g. "1:15 PM".
function fmtClock(d) {
  const h = d.getHours();
  const m = d.getMinutes();
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`;
}
const prayerName = (i) => (i.jummah ? NAMES.jummah : NAMES[i.id]);

module.exports = {
  PRAYERS,
  NAMES,
  dateKey,
  startOfDay,
  addDays,
  hmToMin,
  at,
  instancesFor,
  customFor,
  upcomingCustom,
  upcoming,
  activeNow,
  validate,
  stats,
  mood,
  fmtClock,
  prayerName,
};
