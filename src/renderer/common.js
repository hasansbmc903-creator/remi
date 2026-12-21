// Shared helpers for all pages: prayer names, time formatting, icons.
// The interface is in English with Latin digits. Only the pet's own lines are in Bangla, so the Bangla
// helpers (toBn, bnName, gname, fmtDurBn) are kept for those.
(function () {
  const BN = '০১২৩৪৫৬৭৮৯';
  const toBn = (s) => String(s).replace(/\d/g, (d) => BN[d]);
  const EN = { fajr: 'Fajr', duha: 'Duha', zuhr: 'Zuhr', jummah: 'Jummah', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha', sunrise: 'Sunrise' };
  const NAMES = { fajr: 'ফজর', duha: 'চাশত', zuhr: 'যোহর', jummah: 'জুম্মা', asr: 'আসর', maghrib: 'মাগরিব', isha: 'এশা' };
  const GEN = { fajr: 'ফজরের', duha: 'চাশতের', zuhr: 'যোহরের', jummah: 'জুম্মার', asr: 'আসরের', maghrib: 'মাগরিবের', isha: 'এশার' };
  const ORDER = ['fajr', 'duha', 'zuhr', 'asr', 'maghrib', 'isha'];

  // Line icons (24x24), drawn in the style of system symbols.
  const ICONS = {
    fajr: '<path d="M3.5 18.5h17"/><path d="M7.5 18.5a4.5 4.5 0 0 1 9 0"/><path d="M12 4.5v6"/><path d="M9.3 7.2 12 4.5l2.7 2.7"/>',
    sunrise: '<path d="M3.5 18.5h17"/><path d="M7.5 18.5a4.5 4.5 0 0 1 9 0"/><path d="M12 6v3M5.6 11.2l1.6 1.2M18.4 11.2l-1.6 1.2"/>',
    duha: '<path d="M3.5 19.5h17"/><circle cx="12" cy="12.5" r="3.3"/><path d="M12 4.5v1.8M5.6 7.1l1.3 1.3M18.4 7.1l-1.3 1.3M3.8 13.5h1.8M18.4 13.5h1.8"/>',
    zuhr: '<circle cx="12" cy="12" r="3.6"/><path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6 18 18M6 18l1.4-1.4M16.6 7.4 18 6"/>',
    asr: '<circle cx="9" cy="9.5" r="3"/><path d="M9 3.5v1.3M3 9.5h1.3M4.8 5.3l.9.9M13.2 5.3l-.9.9"/><path d="M9.5 19.5h7.5a3.2 3.2 0 0 0 .2-6.4 4.3 4.3 0 0 0-8.1 1.3 2.6 2.6 0 0 0 .4 5.1z"/>',
    maghrib: '<path d="M3.5 18.5h17"/><path d="M7.5 18.5a4.5 4.5 0 0 1 9 0"/><path d="M12 10.5v-6"/><path d="M9.3 7.8 12 10.5l2.7-2.7"/>',
    isha: '<path d="M19.5 14.6A7.8 7.8 0 0 1 9.4 4.5a7.8 7.8 0 1 0 10.1 10.1z"/>',
    jummah: '<path d="M4 20h16M5.5 20v-6.5h13V20M7.5 13.5a4.5 4.5 0 0 1 9 0M12 5.5V9M10 20v-3a2 2 0 0 1 4 0v3"/>',
    home: '<path d="M4 11 12 4.5l8 6.5"/><path d="M6.5 9.5V19.5h4V15h3v4.5h4V9.5"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    paw: '<g fill="currentColor" stroke="none"><ellipse cx="6.3" cy="10.8" rx="1.9" ry="2.4"/><ellipse cx="9.9" cy="6.6" rx="1.9" ry="2.4"/><ellipse cx="14.1" cy="6.6" rx="1.9" ry="2.4"/><ellipse cx="17.7" cy="10.8" rx="1.9" ry="2.4"/><path d="M12 11.8c-3 0-5.6 3.6-5.6 5.7 0 1.7 1.3 2.6 2.7 2.6 1.3 0 1.9-.7 2.9-.7s1.6.7 2.9.7c1.4 0 2.7-.9 2.7-2.6 0-2.1-2.6-5.7-5.6-5.7z"/></g>',
    sliders: '<path d="M4 7h9.5M18.5 7H20M4 17h1.5M10.5 17H20"/><circle cx="16" cy="7" r="2.3"/><circle cx="8" cy="17" r="2.3"/>',
    chart: '<path d="M5 19.5V12M10 19.5V5.5M15 19.5v-9M20 19.5V8"/>',
    bolt: '<path d="M13 3.5 5.5 13.5h6l-1 7 7.5-10h-6z"/>',
    repeat: '<path d="M4.5 11V9.5A3 3 0 0 1 7.5 6.5h11M15.5 3.5l3 3-3 3M19.5 13v1.5a3 3 0 0 1-3 3h-11M8.5 20.5l-3-3 3-3"/>',
    bell: '<path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.5H5z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    plus: '<path d="M12 5.5v13M5.5 12h13"/>',
    speaker: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6"/><path d="M18 6.5a7.5 7.5 0 0 1 0 11"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    power: '<path d="M12 3.5V11"/><path d="M7 6.5a7 7 0 1 0 10 0"/>',
    moon: '<path d="M19.5 14.6A7.8 7.8 0 0 1 9.4 4.5a7.8 7.8 0 1 0 10.1 10.1z"/>',
    flame: '<path d="M12 21c-3.6 0-6-2.4-6-5.6 0-3.4 2.6-5 3.6-8.4 2.3 1.4 3.2 3.3 3.2 4.8 1-.6 1.6-1.6 1.8-2.8 2 1.6 3.4 3.8 3.4 6.4 0 3.2-2.4 5.6-6 5.6z"/>',
    star: '<path d="m12 4 2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    xmark: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
    play: '<path d="M8 5.5v13l10-6.5z"/>',
    drop: '<path d="M12 3.5c3 3.7 6 7.1 6 10.5a6 6 0 0 1-12 0c0-3.4 3-6.8 6-10.5z"/><path d="M9.2 14.5a2.8 2.8 0 0 0 2.3 2.6"/>',
    walk: '<circle cx="13.5" cy="4.6" r="1.8"/><path d="M10.5 20.5l1.8-5.6 2.7 2.4v3.2M8.6 12.6l1.8-4.2 3.2 1.1 2.4 3M10.4 8.4 7.4 10.8M12.3 14.9l1-4.9"/>',
    pill: '<rect x="3.2" y="8.6" width="17.6" height="6.8" rx="3.4" transform="rotate(-38 12 12)"/><path d="M9.6 9.1l4.8 5.8"/>',
    book: '<path d="M4.5 5.5a2 2 0 0 1 2-2h13v14.5h-13a2 2 0 0 0-2 2z"/><path d="M4.5 20V5.5M8.5 7.5h7"/>',
    cup: '<path d="M5 9h11v4.5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10.5h1.4a2.4 2.4 0 0 1 0 4.8H16M8.5 3.5v2.5M11.5 3.5v2.5"/>',
    heart: '<path d="M12 19.5s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.2a4.2 4.2 0 0 1 7.5 2.3c0 5.4-7.5 10-7.5 10z"/>',
    external: '<path d="M14 4.5h5.5V10M19.5 4.5 11 13M17 13.5v4a2 2 0 0 1-2 2H6.5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h4"/>',
    folder: '<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
    shield: '<path d="M12 3.5 5 6.2v5.3c0 4.4 3 7.6 7 9 4-1.4 7-4.6 7-9V6.2z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.2"/>',
  };
  // Reminder icons and their colours.
  const REM = { bell: '#5e5ce6', drop: '#0a84ff', eye: '#30b0c7', walk: '#34c759', pill: '#ff375f', book: '#ff9f0a', cup: '#a2845e', heart: '#ff2d55', moon: '#5856d6' };
  const remTile = (ic, cls = '') => `<span class="tile ${cls}" style="background:${REM[ic] || REM.bell}">${icon(REM[ic] ? ic : 'bell')}</span>`;
  const icon = (name, cls = '') =>
    `<svg class="i ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
  const TINT = { fajr: '#ff7a59', duha: '#30b0c7', sunrise: '#ffb300', zuhr: '#ffb800', jummah: '#34c759', asr: '#ff9500', maghrib: '#ff2d55', isha: '#5856d6' };

  function fmtHM(h, m) {
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  }
  function fmtTime(x) {
    if (typeof x === 'string') {
      const [h, m] = x.split(':').map(Number);
      return fmtHM(h, m);
    }
    const d = new Date(x);
    return fmtHM(d.getHours(), d.getMinutes());
  }
  function fmtDur(ms) {
    const mins = Math.max(0, Math.ceil(ms / 60000));
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h && m) return `${h} hr ${m} min`;
    if (h) return `${h} hr`;
    return `${m} min`;
  }
  function fmtDurBn(ms) {
    const mins = Math.max(0, Math.ceil(ms / 60000));
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h && m) return `${toBn(h)} ঘণ্টা ${toBn(m)} মিনিট`;
    if (h) return `${toBn(h)} ঘণ্টা`;
    return `${toBn(m)} মিনিট`;
  }
  const key = (id, jummah) => (jummah ? 'jummah' : id);
  const pname = (id, jummah) => EN[key(id, jummah)];
  const bnName = (id, jummah) => NAMES[key(id, jummah)];
  const gname = (id, jummah) => GEN[key(id, jummah)];
  const tile = (id, jummah) => {
    const k = key(id, jummah);
    return `<span class="tile" style="background:${TINT[k]}">${icon(k)}</span>`;
  };
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  window.NP = { toBn, EN, NAMES, GEN, ORDER, TINT, REM, remTile, icon, tile, fmtTime, fmtDur, fmtDurBn, pname, bnName, gname, pick, esc };
})();
