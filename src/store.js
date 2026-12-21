// Saves settings (config.json) and the prayer log (log.json) in the app's data folder.
const fs = require('fs');
const path = require('path');
const { app } = require('electron');

const DEFAULT_CONFIG = {
  version: 1,
  prayers: {
    fajr: { time: '05:15', enabled: true },
    duha: { time: '09:00', enabled: true },
    zuhr: { time: '13:15', enabled: true },
    asr: { time: '15:45', enabled: true },
    maghrib: { time: '17:15', enabled: true },
    isha: { time: '18:45', enabled: true },
  },
  sunrise: '06:35',
  jummah: { enabled: true, time: '13:30' },
  preReminderMin: 10,
  snoozeMin: 5,
  strict: { enabled: false, maxSnooze: 3 },
  pet: 'cat',
  petName: 'Mishu',
  autostart: true,
  sound: true,
  theme: 'light',
  ramadan: { enabled: false, sehri: '04:45', iftar: '17:15', sehriBeforeMin: 30 },
  onboarded: false,
  prayersOn: true,
  custom: [],
  pauseUntil: 0,
};

function isObj(v) {
  return v && typeof v === 'object' && !Array.isArray(v);
}

// Deep-merges `val` onto a copy of `base`, keeping only keys `base` knows about.
function merge(base, val) {
  if (!isObj(base)) return val === undefined ? base : val;
  const out = {};
  for (const k of Object.keys(base)) {
    if (isObj(base[k])) out[k] = merge(base[k], isObj(val) ? val[k] : undefined);
    else out[k] = isObj(val) && val[k] !== undefined && typeof val[k] === typeof base[k] ? val[k] : base[k];
  }
  return out;
}

const ICONS = ['bell', 'drop', 'eye', 'walk', 'pill', 'book', 'cup', 'heart', 'moon'];

function clampInt(v, lo, hi, def) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return def;
  return Math.min(hi, Math.max(lo, n));
}

function sanitize(c) {
  c.preReminderMin = clampInt(c.preReminderMin, 0, 60, 10);
  c.snoozeMin = clampInt(c.snoozeMin, 1, 60, 5);
  c.strict.maxSnooze = clampInt(c.strict.maxSnooze, 0, 20, 3);
  c.ramadan.sehriBeforeMin = clampInt(c.ramadan.sehriBeforeMin, 0, 180, 30);
  c.petName = String(c.petName || '').slice(0, 24);
  // pets used to have Bangla default names; move untouched defaults to the new English ones
  const OLD_NAMES = { 'মিশু': 'Mishu', 'তুলতুল': 'Tultul', 'টুনটুনি': 'Tuntuni', 'পুচ্চু': 'Pucchu', 'মেঘলা': 'Meghla' };
  if (OLD_NAMES[c.petName]) c.petName = OLD_NAMES[c.petName];
  c.pauseUntil = Number(c.pauseUntil) || 0;
  c.theme = c.theme === 'dark' ? 'dark' : 'light';
  c.custom = (Array.isArray(c.custom) ? c.custom : [])
    .filter((r) => r && typeof r === 'object')
    .slice(0, 50)
    .map((r) => {
      const hm = (v, d) => (/^\d{1,2}:\d{2}$/.test(v) ? v : d);
      return {
        id: String(r.id || Math.random().toString(36).slice(2, 10)).replace(/[^a-z0-9]/gi, '').slice(0, 16) || 'r',
        title: String(r.title || '').trim().slice(0, 60),
        icon: ICONS.includes(r.icon) ? r.icon : 'bell',
        kind: r.kind === 'interval' ? 'interval' : 'time',
        time: hm(r.time, '09:00'),
        everyMin: clampInt(r.everyMin, 5, 720, 60),
        from: hm(r.from, '09:00'),
        to: hm(r.to, '23:00'),
        days: [...new Set((Array.isArray(r.days) ? r.days : []).map(Number).filter((n) => n >= 0 && n <= 6))],
        style: r.style === 'banner' ? 'banner' : 'popup',
        timerSec: clampInt(r.timerSec, 0, 3600, 0),
        enabled: r.enabled !== false,
      };
    })
    .filter((r) => r.title);
  return c;
}

const file = (name) => path.join(app.getPath('userData'), name);

function readJson(name, fallback) {
  let raw;
  try {
    raw = fs.readFileSync(file(name), 'utf8');
  } catch {
    return fallback; // not created yet
  }
  try {
    return JSON.parse(raw);
  } catch {
    // Damaged file: keep a copy instead of silently losing the user's data.
    try {
      fs.copyFileSync(file(name), file(`${name}.broken-${Date.now()}`));
    } catch {}
    return fallback;
  }
}

function writeJson(name, data) {
  const f = file(name);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = f + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, f);
}

module.exports = {
  DEFAULT_CONFIG,
  merge,
  sanitize,
  loadConfig: () => sanitize(merge(DEFAULT_CONFIG, readJson('config.json', {}))),
  saveConfig: (c) => writeJson('config.json', c),
  loadLog: () => {
    const l = readJson('log.json', {});
    return isObj(l) ? l : {};
  },
  saveLog: (l) => writeJson('log.json', l),
};
