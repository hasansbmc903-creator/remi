// Run: npm test
const test = require('node:test');
const assert = require('node:assert');
const S = require('../src/schedule');

const base = () => ({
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
  ramadan: { enabled: false, sehri: '04:45', iftar: '17:15' },
  prayersOn: true,
  custom: [],
});
const MON = new Date(2026, 11, 21); // Monday
const FRI = new Date(2026, 11, 25); // Friday
const hhmm = (d) => d.toTimeString().slice(0, 5);

test('default times are valid', () => {
  assert.deepStrictEqual(S.validate(base()), []);
});

test('times out of order are rejected', () => {
  const c = base();
  c.prayers.asr.time = '12:00';
  assert.ok(S.validate(c).length > 0);
});

test('each waqt lasts until the next one; fajr ends at sunrise; isha ends at next fajr', () => {
  const inst = S.instancesFor(MON, base());
  const by = Object.fromEntries(inst.map((i) => [i.id, i]));
  assert.strictEqual(hhmm(by.fajr.end), '06:35');
  assert.strictEqual(hhmm(by.duha.end), '13:15');
  assert.strictEqual(hhmm(by.zuhr.end), '15:45');
  assert.strictEqual(by.isha.end.getDate(), 22);
  assert.strictEqual(hhmm(by.isha.end), '05:15');
});

test('friday uses jummah time instead of zuhr', () => {
  const z = S.instancesFor(FRI, base()).find((i) => i.id === 'zuhr');
  assert.strictEqual(z.jummah, true);
  assert.strictEqual(hhmm(z.start), '13:30');
});

test('turning prayers off disables every waqt', () => {
  const c = base();
  c.prayersOn = false;
  assert.ok(S.instancesFor(MON, c).every((i) => !i.enabled));
});

test('activeNow and upcoming', () => {
  const c = base();
  assert.strictEqual(S.activeNow(c, new Date(2026, 11, 21, 14, 0)).id, 'zuhr');
  assert.strictEqual(S.upcoming(c, new Date(2026, 11, 21, 14, 0)).id, 'asr');
  assert.strictEqual(S.activeNow(c, new Date(2026, 11, 22, 1, 0)).id, 'isha'); // after midnight
});

test('interval reminders fire every N minutes inside their window', () => {
  const c = base();
  c.custom = [{ id: 'w', title: 'water', kind: 'interval', everyMin: 60, from: '09:00', to: '23:00', days: [1], enabled: true }];
  const occ = S.customFor(MON, c);
  assert.strictEqual(occ.length, 15);
  assert.strictEqual(hhmm(occ[0].start), '09:00');
  assert.strictEqual(hhmm(occ[14].start), '23:00');
  assert.strictEqual(occ[0].end - occ[0].start, 60 * 60000);
});

test('interval window may cross midnight', () => {
  const c = base();
  c.custom = [{ id: 'e', title: 'eye', kind: 'interval', everyMin: 30, from: '23:00', to: '01:00', days: [1], enabled: true }];
  assert.strictEqual(S.customFor(MON, c).length, 5);
});

test('reminders only on chosen days and when enabled', () => {
  const c = base();
  c.custom = [
    { id: 'a', title: 'a', kind: 'time', time: '10:00', days: [5], enabled: true },
    { id: 'b', title: 'b', kind: 'time', time: '10:00', days: [1], enabled: false },
  ];
  assert.strictEqual(S.customFor(MON, c).length, 0);
  assert.strictEqual(S.customFor(FRI, c).length, 1);
});

test('streak counts full days only', () => {
  const c = base();
  const all = { fajr: 'prayed', duha: 'prayed', zuhr: 'prayed', asr: 'prayed', maghrib: 'prayed', isha: 'prayed' };
  const log = { '2026-12-19': all, '2026-12-20': all, '2026-12-21': { ...all, isha: 'missed' } };
  const st = S.stats(log, c, new Date(2026, 11, 21, 22, 0));
  assert.strictEqual(st.streak, 2);
  assert.strictEqual(st.best, 2);
  assert.strictEqual(st.mood, 'sad');
});

test('custom reminder counts in the log do not break stats', () => {
  const log = { '2026-12-21': { 'c:w': 3, 'c:m': 'done', fajr: 'prayed' } };
  const st = S.stats(log, base(), new Date(2026, 11, 21, 12, 0));
  assert.strictEqual(st.prayed30, 1);
});
