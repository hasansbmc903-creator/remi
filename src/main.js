const { app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage, powerMonitor, dialog, shell, nativeTheme } = require('electron');
const path = require('path');
const store = require('./store');
const updater = require('./updater');
const S = require('./schedule');

// Remi's windows are small and simple, so drawing them without the GPU looks the same but roughly
// halves the memory Remi uses while it waits in the tray (about 100 MB -> 50 MB private memory).
app.disableHardwareAcceleration();
// In development keep data next to the project instead of the user's AppData.
if (!app.isPackaged) app.setPath('userData', path.join(__dirname, '..', '.devdata'));

const SUPPORT_URL = 'https://www.supportkori.com/ferdushasan';

// Never crash or show an error box to users: write problems to remi.log in the data folder.
function logError(where, err) {
  try {
    const line = `[${new Date().toISOString()}] ${where}: ${(err && err.stack) || err}\n`;
    require('fs').appendFileSync(path.join(app.getPath('userData'), 'remi.log'), line);
  } catch {}
  if (!app.isPackaged) console.error(where, err);
}
process.on('uncaughtException', (e) => logError('uncaught', e));
process.on('unhandledRejection', (e) => logError('unhandledRejection', e));

// No window may open other pages or navigate away from the app's own files.
app.on('web-contents-created', (_e, wc) => {
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  wc.on('will-navigate', (ev) => ev.preventDefault());
});

// The uninstaller runs "Remi.exe --goodbye": show only the goodbye screen, without the tray or reminders.
if (process.argv.includes('--goodbye')) {
  require('./goodbye').run();
  return;
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
  return;
}
app.setAppUserModelId('com.remi.app');

const IS_MAC = process.platform === 'darwin';
// Started by Windows at login (--hidden) or by macOS as a login item: stay in the tray.
// Microsoft Store build (MSIX). The Store handles updates, and Windows starts the app at login
// through a startup task that can't pass --hidden.
const IS_STORE = !!process.windowsStore;
// Started at login (Windows --hidden, a Mac login item, or the Store's startup task): stay in the tray.
// The Store's startup task gives no sign of itself, so treat "Windows only just started" as login.
const startedHidden = () =>
  process.argv.includes('--hidden') ||
  (IS_MAC && app.getLoginItemSettings().wasOpenedAtLogin) ||
  (IS_STORE && require('os').uptime() < 180);
const R = (f) => path.join(__dirname, 'renderer', f);
const ICON = path.join(__dirname, 'assets', 'icon.png');
const debug = (...a) => {
  if (!app.isPackaged) console.log(new Date().toLocaleTimeString(), ...a);
};

let config;
let log;
let tray = null;
let dashWin = null;
let alertWin = null;
let peekWin = null;

// Runtime state, rebuilt on every start.
const rt = {
  alerts: new Map(), // waqt key -> { nextShow, snoozes, shown, dismissed }
  peeked: new Set(), // waqt keys that already got the "coming soon" peek
  extras: new Set(), // ramadan sehri/iftar peeks already shown
  doneOcc: new Set(), // interval reminder occurrences marked done
  current: null, // payload of the alert on screen
  peek: null,
  peekTimer: null,
  trayLabel: '',
};

const webPrefs = () => ({
  preload: path.join(__dirname, 'preload.js'),
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: true,
  spellcheck: false,
});

// ---------- log ----------
const getStatus = (date, id) => (log[date] || {})[id] || null;

function setStatus(date, id, status) {
  log[date] = log[date] || {};
  if (status) log[date][id] = status;
  else delete log[date][id];
  if (!Object.keys(log[date]).length) delete log[date];
  store.saveLog(log);
  refreshAll();
}

function refreshAll() {
  if (dashWin && !dashWin.isDestroyed()) dashWin.webContents.send('state-changed');
  updateTray();
}

// ---------- scheduler ----------
function tick() {
  if (!config) return;
  const now = new Date();
  const valid = new Set();

  for (const off of [-1, 0]) {
    const day = S.addDays(S.startOfDay(now), off);
    for (const inst of S.instancesFor(day, config)) {
      valid.add(inst.key);
      if (!inst.enabled) continue;
      const status = getStatus(inst.date, inst.id);

      if (now >= inst.end) {
        // Only call it missed if the app was running and actually reminded during the waqt.
        if (!status && rt.alerts.has(inst.key)) {
          debug('missed', inst.key);
          setStatus(inst.date, inst.id, 'missed');
        }
        if (rt.current && rt.current.key === inst.key) closeAlert();
        rt.alerts.delete(inst.key);
        continue;
      }

      if (now < inst.start) {
        const pre = config.preReminderMin;
        if (pre > 0 && inst.start - now <= pre * 60000 && !rt.peeked.has(inst.key)) {
          rt.peeked.add(inst.key);
          showPeek({ type: 'pre', prayer: inst.id, jummah: inst.jummah, minutes: Math.ceil((inst.start - now) / 60000) });
        }
        continue;
      }

      if (status === 'prayed') {
        rt.alerts.delete(inst.key);
        if (rt.current && rt.current.key === inst.key && !rt.current.done) closeAlert();
        continue;
      }
      if (status === 'missed') continue;

      let a = rt.alerts.get(inst.key);
      if (!a) {
        a = { nextShow: now, snoozes: 0, shown: 0, dismissed: false };
        rt.alerts.set(inst.key, a);
      }
      if (a.dismissed || rt.current) continue;
      if (now >= a.nextShow) showPrayerAlert(inst, a, now);
    }
  }

  // Custom reminders (never strict: they can always be closed).
  const paused = config.pauseUntil > Date.now();
  for (const off of [-1, 0]) {
    const day = S.addDays(S.startOfDay(now), off);
    for (const r of S.customFor(day, config)) {
      valid.add(r.key);
      if (now >= r.end) {
        if (rt.current && rt.current.key === r.key && !rt.current.done) closeAlert();
        rt.alerts.delete(r.key);
        continue;
      }
      if (now < r.start) continue;
      const isDone = r.interval ? rt.doneOcc.has(r.key) : getStatus(r.date, `c:${r.cid}`) === 'done';
      if (isDone) {
        rt.alerts.delete(r.key);
        if (rt.current && rt.current.key === r.key && !rt.current.done) closeAlert();
        continue;
      }
      if (paused) continue;
      if (r.r.style === 'banner') {
        if (!rt.peeked.has(r.key)) {
          rt.peeked.add(r.key);
          showPeek({ type: 'custom', key: r.key, date: r.date, cid: r.cid, title: r.title, icon: r.r.icon, interval: r.interval, everyMin: r.r.everyMin }, 20000);
        }
        continue;
      }
      let a = rt.alerts.get(r.key);
      if (!a) {
        a = { nextShow: now, snoozes: 0, shown: 0, dismissed: false };
        rt.alerts.set(r.key, a);
      }
      if (a.dismissed || rt.current || now < a.nextShow) continue;
      a.shown++;
      debug('custom alert', r.key, 'shown', a.shown);
      openAlert({
        kind: 'custom',
        key: r.key,
        date: r.date,
        cid: r.cid,
        title: r.title,
        icon: r.r.icon,
        interval: r.interval,
        everyMin: r.r.everyMin,
        timerSec: r.r.timerSec,
        startTime: r.start.getTime(),
        shown: a.shown,
        snoozes: a.snoozes,
        lateMin: Math.floor((now - r.start) / 60000),
        strict: false,
        maxSnooze: 0,
        snoozeMin: config.snoozeMin,
        pet: config.pet,
        petName: config.petName,
      });
    }
  }

  for (const k of rt.peeked) if (!valid.has(k)) rt.peeked.delete(k);
  for (const k of rt.alerts.keys()) if (!valid.has(k)) rt.alerts.delete(k);
  for (const k of rt.doneOcc) if (!valid.has(k)) rt.doneOcc.delete(k);

  // Ramadan: sehri / iftar peeks.
  if (config.ramadan.enabled) {
    const today = S.startOfDay(now);
    const dk = S.dateKey(today);
    const r = config.ramadan;
    const items = [
      ['sehri', new Date(S.at(today, r.sehri) - r.sehriBeforeMin * 60000), r.sehriBeforeMin],
      ['iftar', S.at(today, r.iftar), 0],
    ];
    for (const [type, t, minutes] of items) {
      const key = `${dk}:${type}`;
      if (now >= t && now - t < 20 * 60000 && !rt.extras.has(key)) {
        rt.extras.add(key);
        showPeek({ type, minutes }, 30000);
      }
    }
  }

  updateTray();
}

// Time reminders get 'done' for the day; interval ones count how many times they were done.
function markCustomDone(o) {
  if (!o.interval) {
    setStatus(o.date, `c:${o.cid}`, 'done');
    return;
  }
  rt.doneOcc.add(o.key);
  log[o.date] = log[o.date] || {};
  const k = `c:${o.cid}`;
  log[o.date][k] = (typeof log[o.date][k] === 'number' ? log[o.date][k] : 0) + 1;
  store.saveLog(log);
  refreshAll();
}

function setPause(minutes) {
  config.pauseUntil = minutes > 0 ? Date.now() + minutes * 60000 : 0;
  store.saveConfig(config);
  if (minutes > 0 && rt.current && rt.current.kind === 'custom') closeAlert();
  rt.trayLabel = '';
  refreshAll();
}

function showPrayerAlert(inst, a, now) {
  a.shown++;
  const lateMin = Math.floor((now - inst.start) / 60000);
  debug('alert', inst.key, 'shown', a.shown, 'snoozes', a.snoozes);
  openAlert({
    kind: 'prayer',
    key: inst.key,
    date: inst.date,
    prayer: inst.id,
    jummah: inst.jummah,
    startTime: inst.start.getTime(),
    shown: a.shown,
    snoozes: a.snoozes,
    lateMin,
    strict: config.strict.enabled,
    maxSnooze: config.strict.maxSnooze,
    snoozeMin: config.snoozeMin,
    pet: config.pet,
    petName: config.petName,
  });
}

// ---------- alert window ----------
function openAlert(payload) {
  if (alertWin && !alertWin.isDestroyed()) {
    alertWin.npClosing = true;
    alertWin.destroy();
  }
  rt.current = payload;
  const strict = payload.strict;
  const disp = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  let bounds;
  if (strict) {
    bounds = disp.workArea;
  } else {
    const wa = disp.workArea;
    const w = 500;
    const h = 640;
    bounds = { x: Math.round(wa.x + (wa.width - w) / 2), y: Math.round(wa.y + (wa.height - h) / 2), width: w, height: h };
  }
  const win = new BrowserWindow({
    ...bounds,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    movable: !strict,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: false,
    show: false,
    title: 'Remi',
    icon: ICON,
    webPreferences: webPrefs(),
  });
  alertWin = win;
  win.npPayload = payload;
  win.npClosing = false;
  win.setAlwaysOnTop(true, 'screen-saver');
  if (IS_MAC) win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.setVisibleOnAllWorkspaces(true);
  win.on('close', (e) => {
    // Strict mode: Alt+F4 does nothing. Only "Prayed" / snooze close it.
    if (payload.strict && !win.npClosing && !app.isQuitting) e.preventDefault();
  });
  win.on('closed', () => {
    if (alertWin === win) alertWin = null;
    if (win.npClosing || rt.current !== payload) return;
    // Closed some other way (non-strict Alt+F4): treat it as a snooze.
    const a = payload.key && rt.alerts.get(payload.key);
    if (a) a.nextShow = new Date(Date.now() + config.snoozeMin * 60000);
    rt.current = null;
  });
  win.once('ready-to-show', () => {
    win.show();
    win.focus();
    maybeShot(win, 'alert');
  });
  win.loadFile(R('alert.html'));
}

function closeAlert() {
  rt.current = null;
  if (alertWin && !alertWin.isDestroyed()) {
    alertWin.npClosing = true;
    alertWin.close();
  }
}

function testAlert() {
  if (rt.current && rt.current.kind === 'prayer') return false;
  const nxt = S.upcoming(config, new Date());
  openAlert({
    kind: 'test',
    prayer: nxt ? nxt.id : 'asr',
    jummah: nxt ? nxt.jummah : false,
    startTime: nxt ? nxt.start.getTime() : null,
    shown: 1,
    snoozes: 0,
    lateMin: 0,
    strict: config.strict.enabled,
    maxSnooze: config.strict.maxSnooze,
    snoozeMin: config.snoozeMin,
    pet: config.pet,
    petName: config.petName,
  });
  return true;
}

// ---------- peek window (small reminder in the corner) ----------
function showPeek(payload, ms = 15000) {
  rt.peek = { ...payload, pet: config.pet, petName: config.petName, duration: ms, sound: config.sound !== false, theme: config.theme };
  if (peekWin && !peekWin.isDestroyed()) peekWin.destroy();
  const wa = screen.getPrimaryDisplay().workArea;
  const w = 400;
  const h = 130;
  const win = new BrowserWindow({
    x: wa.x + wa.width - w - 8,
    y: wa.y + wa.height - h,
    width: w,
    height: h,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    focusable: false,
    hasShadow: false,
    show: false,
    webPreferences: webPrefs(),
  });
  peekWin = win;
  win.setAlwaysOnTop(true, 'screen-saver');
  if (IS_MAC) win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.on('closed', () => {
    if (peekWin === win) peekWin = null;
  });
  win.once('ready-to-show', () => {
    win.showInactive();
    maybeShot(win, 'peek');
  });
  win.loadFile(R('peek.html'));
  clearTimeout(rt.peekTimer);
  rt.peekTimer = setTimeout(closePeek, ms + 3000);
  debug('peek', payload.type, payload.prayer || '');
}

function closePeek() {
  clearTimeout(rt.peekTimer);
  if (peekWin && !peekWin.isDestroyed()) peekWin.close();
  peekWin = null;
}

// Dev helper: NP_SHOT_DIR=... saves a screenshot of each popup for checking the design.
function maybeShot(win, name) {
  const dir = process.env.NP_SHOT_DIR;
  if (!dir || app.isPackaged) return;
  setTimeout(async () => {
    if (win.isDestroyed()) return;
    if (name === 'dashboard' && process.env.NP_SHOT_EVAL) {
      await win.webContents.executeJavaScript(process.env.NP_SHOT_EVAL);
      await new Promise((r) => setTimeout(r, 1400));
      const shot = await win.webContents.capturePage();
      require('fs').writeFileSync(path.join(dir, 'dash-eval.png'), shot.toPNG());
    }
    if (name === 'dashboard' && process.env.NP_SHOT_TABS) {
      for (const tab of process.env.NP_SHOT_TABS.split(',')) {
        await win.webContents.executeJavaScript(`document.querySelector('[data-tab="${tab}"]').click()`);
        await new Promise((r) => setTimeout(r, 1400));
        const shot = await win.webContents.capturePage();
        require('fs').writeFileSync(path.join(dir, `dash-${tab}.png`), shot.toPNG());
      }
    }
    const img = await win.webContents.capturePage();
    const tag = process.env.NP_SHOT_TAG || Date.now();
    require('fs').writeFileSync(path.join(dir, `${name}-${tag}.png`), img.toPNG());
    // NP_AUTOCLICK=snooze,prayed clicks one button per alert, in order.
    if (name === 'alert' && process.env.NP_AUTOCLICK) {
      const seq = process.env.NP_AUTOCLICK.split(',');
      rt.autoIdx = rt.autoIdx || 0;
      const which = seq[rt.autoIdx++];
      const sel = { snooze: '.btn-snooze', prayed: '.btn-primary', dismiss: '.btn-ghost' }[which];
      if (sel) {
        debug('autoclick', which);
        await win.webContents.executeJavaScript(`document.querySelector('${sel}').click()`);
        await new Promise((r) => setTimeout(r, 1200));
        if (!win.isDestroyed()) {
          const after = await win.webContents.capturePage();
          require('fs').writeFileSync(path.join(dir, `${name}-${tag}-${rt.autoIdx}-after.png`), after.toPNG());
        }
      }
      return;
    }
    if (process.env.NP_SHOT_CLOSE && !win.isDestroyed()) {
      win.npClosing = true;
      if (win === alertWin) rt.current = null;
      win.destroy();
    }
  }, Number(process.env.NP_SHOT_DELAY || 2500));
}

// ---------- theme ----------
function themeColors() {
  const dark = config && config.theme === 'dark';
  return { bg: dark ? '#0e0e11' : '#F4F4F7', sym: dark ? '#f5f5f7' : '#3a3a3c' };
}

function applyTheme() {
  nativeTheme.themeSource = config.theme;
  if (dashWin && !dashWin.isDestroyed()) {
    const t = themeColors();
    dashWin.setBackgroundColor(t.bg);
    if (!IS_MAC) dashWin.setTitleBarOverlay({ color: '#00000000', symbolColor: t.sym, height: 40 });
  }
}

// ---------- dashboard ----------
function openDashboard(tab) {
  if (dashWin && !dashWin.isDestroyed()) {
    if (dashWin.isMinimized()) dashWin.restore();
    dashWin.show();
    dashWin.focus();
    if (tab) dashWin.webContents.send('open-tab', tab);
    return;
  }
  // Fixed size: no resizing, maximizing or full screen. Only minimize and close.
  // On small screens it shrinks to fit once, then stays that size.
  const wa = screen.getPrimaryDisplay().workArea;
  dashWin = new BrowserWindow({
    width: Math.min(1060, wa.width - 40),
    height: Math.min(740, wa.height - 20),
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    title: 'Remi',
    icon: ICON,
    backgroundColor: themeColors().bg,
    // Windows: our own title bar with the system buttons drawn on top. Mac: the usual traffic lights.
    ...(IS_MAC
      ? { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 18, y: 16 } }
      : { titleBarStyle: 'hidden', titleBarOverlay: { color: '#00000000', symbolColor: themeColors().sym, height: 40 } }),
    autoHideMenuBar: true,
    show: false,
    webPreferences: webPrefs(),
  });
  dashWin.setMenu(null);
  dashWin.once('ready-to-show', () => {
    dashWin.show();
    maybeShot(dashWin, 'dashboard');
  });
  dashWin.on('closed', () => {
    dashWin = null;
  });
  dashWin.loadFile(R('index.html'), { query: tab ? { tab } : {} });
}

// ---------- tray ----------
function trayStatus() {
  const now = new Date();
  const act = S.activeNow(config, now);
  const lines = [];
  if (act && getStatus(act.date, act.id) !== 'prayed') lines.push(`Now: ${S.prayerName(act)}`);
  const nxt = S.upcoming(config, now);
  if (nxt) lines.push(`Next prayer: ${S.prayerName(nxt)} · ${S.fmtClock(nxt.start)}`);
  const nc = S.upcomingCustom(config, now);
  if (nc) lines.push(`Next reminder: ${nc.title} · ${S.fmtClock(nc.start)}`);
  return lines.length ? lines : ['No reminders are on'];
}

function updateTray() {
  if (!tray || !config) return;
  const lines = trayStatus();
  const upd = updater.state.status === 'ready' ? updater.state.version : null;
  const label = lines.join('|') + (config.pauseUntil > Date.now() ? `|p${config.pauseUntil}` : '') + (upd ? `|u${upd}` : '');
  if (label === rt.trayLabel) return;
  rt.trayLabel = label;
  tray.setToolTip(['Remi', ...lines].join('\n'));
  tray.setContextMenu(
    Menu.buildFromTemplate([
      ...lines.map((l) => ({ label: l, enabled: false })),
      { type: 'separator' },
      { label: 'Open Remi', click: () => openDashboard() },
      { label: 'Test reminder', click: () => testAlert() },
      {
        label: config.pauseUntil > Date.now() ? `Paused until ${S.fmtClock(new Date(config.pauseUntil))}` : 'Pause reminders',
        submenu: [
          { label: '30 minutes', click: () => setPause(30) },
          { label: '1 hour', click: () => setPause(60) },
          { label: '2 hours', click: () => setPause(120) },
          { type: 'separator' },
          { label: 'Resume', enabled: config.pauseUntil > Date.now(), click: () => setPause(0) },
        ],
      },
      { type: 'separator' },
      ...(upd ? [{ label: `Update to version ${upd}`, click: () => updater.install() }] : []),
      { label: 'Quit Remi', click: quitApp },
    ])
  );
}

async function quitApp() {
  if (config.strict.enabled) {
    const r = await dialog.showMessageBox({
      type: 'question',
      buttons: ['Keep running', 'Quit'],
      defaultId: 0,
      cancelId: 0,
      title: 'Remi',
      message: 'Quit Remi?',
      detail: "You won't get any reminders while Remi is closed.",
      icon: nativeImage.createFromPath(ICON),
    });
    if (r.response !== 1) return;
  }
  app.isQuitting = true;
  app.quit();
}

function applyAutostart() {
  // Store build: the startup task is switched on or off in Windows Settings, not by the app.
  if (!app.isPackaged || IS_STORE) return;
  if (IS_MAC) app.setLoginItemSettings({ openAtLogin: !!config.autostart, openAsHidden: true });
  else app.setLoginItemSettings({ openAtLogin: !!config.autostart, path: process.execPath, args: ['--hidden'] });
}

// ---------- IPC ----------
function buildState() {
  const now = new Date();
  const today = S.startOfDay(now);
  const ser = (i) =>
    i && {
      id: i.id,
      date: i.date,
      start: i.start.getTime(),
      end: i.end.getTime(),
      enabled: i.enabled,
      jummah: i.jummah,
      status: getStatus(i.date, i.id),
    };
  return {
    config,
    now: now.getTime(),
    today: S.dateKey(today),
    instances: S.instancesFor(today, config).map(ser),
    customToday: (config.custom || [])
      .filter((r) => r.enabled && r.days.includes(today.getDay()))
      .map((r) => {
        const occ = S.customFor(today, { custom: [r] });
        const nextOcc = occ.find((o) => o.start > now);
        const v = getStatus(S.dateKey(today), `c:${r.id}`);
        return {
          id: r.id,
          title: r.title,
          icon: r.icon,
          kind: r.kind,
          everyMin: r.everyMin,
          date: S.dateKey(today),
          start: occ[0] ? occ[0].start.getTime() : null,
          next: nextOcc ? nextOcc.start.getTime() : null,
          done: v === 'done',
          count: typeof v === 'number' ? v : 0,
          total: occ.length,
        };
      }),
    pauseUntil: config.pauseUntil > Date.now() ? config.pauseUntil : 0,
    next: ser(S.upcoming(config, now)),
    active: ser(S.activeNow(config, now)),
    stats: S.stats(log, config, now),
    isPackaged: app.isPackaged,
    isStore: IS_STORE,
    version: app.getVersion(),
    update: { enabled: updater.state.enabled, status: updater.state.status, version: updater.state.version, percent: updater.state.percent },
  };
}

function setupIpc() {
  ipcMain.handle('get-state', () => buildState());

  ipcMain.handle('save-config', (_e, next) => {
    const merged = store.sanitize(store.merge(config, next));
    const errors = S.validate(merged);
    if (errors.length) return { ok: false, errors };
    const autoChanged = merged.autostart !== config.autostart;
    const themeChanged = merged.theme !== config.theme;
    config = merged;
    if (themeChanged) applyTheme();
    store.saveConfig(config);
    if (autoChanged) applyAutostart();
    rt.trayLabel = '';
    tick();
    refreshAll();
    return { ok: true, state: buildState() };
  });

  ipcMain.handle('set-status', (_e, date, id, status) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    if (/^c:[a-z0-9]+$/i.test(id)) setStatus(date, id, status === 'done' ? 'done' : null);
    else if (S.PRAYERS.includes(id)) setStatus(date, id, ['prayed', 'missed'].includes(status) ? status : null);
    else return false;
    tick();
    return true;
  });

  ipcMain.handle('alert-data', () => rt.current && { ...rt.current, sound: config.sound !== false, theme: config.theme });

  ipcMain.handle('alert-action', (_e, action) => {
    const cur = rt.current;
    if (!cur) return { ok: false };
    if (cur.kind !== 'prayer' && cur.kind !== 'custom') {
      closeAlert();
      return { ok: true };
    }
    const a = rt.alerts.get(cur.key);
    if (action === 'done' && cur.kind === 'custom') {
      cur.done = true;
      markCustomDone(cur);
      rt.alerts.delete(cur.key);
      setTimeout(() => {
        if (rt.current === cur) closeAlert();
      }, 3000);
      return { ok: true };
    }
    if (action === 'prayed' && cur.kind === 'prayer') {
      cur.done = true;
      setStatus(cur.date, cur.prayer, 'prayed');
      rt.alerts.delete(cur.key);
      setTimeout(() => {
        if (rt.current === cur) closeAlert();
      }, 3000);
      return { ok: true };
    }
    if (action === 'snooze' && a) {
      if (cur.strict && cur.maxSnooze > 0 && a.snoozes >= cur.maxSnooze) return { ok: false };
      a.snoozes++;
      a.nextShow = new Date(Date.now() + config.snoozeMin * 60000);
      closeAlert();
      return { ok: true };
    }
    if (action === 'emergency' && a) {
      // Esc held for 3 seconds: let the user go, but come back after the snooze time.
      a.nextShow = new Date(Date.now() + config.snoozeMin * 60000);
      logError('info', `emergency escape ${cur.key}`);
      closeAlert();
      return { ok: true };
    }
    if (action === 'dismiss' && !cur.strict && a) {
      a.dismissed = true;
      closeAlert();
      return { ok: true };
    }
    return { ok: false };
  });

  ipcMain.handle('test-alert', () => testAlert());
  ipcMain.handle('test-peek', () => {
    const nxt = S.upcoming(config, new Date());
    showPeek({ type: 'pre', prayer: nxt ? nxt.id : 'asr', jummah: nxt ? nxt.jummah : false, minutes: config.preReminderMin || 10 });
    return true;
  });
  ipcMain.handle('open-support', () => shell.openExternal(SUPPORT_URL));
  ipcMain.handle('open-data-folder', () => shell.openPath(app.getPath('userData')));
  ipcMain.handle('peek-data', () => rt.peek);
  ipcMain.handle('peek-action', (_e, action) => {
    const p = rt.peek;
    if (p && p.type === 'custom' && action === 'done') markCustomDone(p);
    if (p && p.type === 'update' && action === 'install') updater.install();
    return true;
  });
  ipcMain.handle('update-check', () => {
    updater.check();
    return buildState();
  });
  ipcMain.handle('update-install', () => updater.install());
  ipcMain.handle('pause-custom', (_e, minutes) => {
    setPause(Number(minutes) || 0);
    return buildState();
  });
  ipcMain.handle('peek-close', () => closePeek());
}

// ---------- app lifecycle ----------
app.on('second-instance', () => openDashboard());
// Mac: clicking the Dock icon opens the dashboard again.
app.on('activate', () => {
  if (config) openDashboard();
});
app.on('before-quit', () => {
  app.isQuitting = true;
});
app.on('window-all-closed', () => {
  // Keep running in the tray.
});

app.whenReady().then(() => {
  // Mac needs an app and Edit menu, or copy/paste and Cmd+Q stop working in text fields.
  Menu.setApplicationMenu(IS_MAC ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }]) : null);
  config = store.loadConfig();
  nativeTheme.themeSource = config.theme;
  log = store.loadLog();
  setupIpc();
  updater.init({
    logError,
    onChange: () => refreshAll(),
    onReady: (version) => showPeek({ type: 'update', version }, 20000),
  });

  let trayImg = nativeImage.createFromPath(path.join(__dirname, 'assets', 'tray.png'));
  if (trayImg.isEmpty()) trayImg = nativeImage.createFromPath(ICON).resize({ width: 32, height: 32 });
  if (IS_MAC) trayImg = trayImg.resize({ width: 18, height: 18 }); // menu bar size
  tray = new Tray(trayImg);
  tray.on('click', () => openDashboard());
  updateTray();
  applyAutostart();

  const t0 = !app.isPackaged;
  tick();
  setInterval(() => {
    try {
      tick();
    } catch (e) {
      logError('tick', e);
    }
  }, 5000);
  powerMonitor.on('resume', tick);
  powerMonitor.on('unlock-screen', tick);

  if ((!startedHidden() || !config.onboarded) && !(t0 && process.env.NP_NO_DASH)) openDashboard(config.onboarded ? undefined : 'times');

  // Dev-only hooks for checking the popups.
  const t = !app.isPackaged && process.env.NP_TEST;
  if (t && t.includes('alert')) setTimeout(() => (process.env.NP_ALERT_JSON ? openAlert(JSON.parse(process.env.NP_ALERT_JSON)) : testAlert()), 1500);
  if (t && t.includes('peek')) setTimeout(() => showPeek(process.env.NP_PEEK_JSON ? JSON.parse(process.env.NP_PEEK_JSON) : { type: 'pre', prayer: 'asr', minutes: 10 }), 1500);
  if (t && process.env.NP_QUIT_AFTER) setTimeout(() => app.exit(0), Number(process.env.NP_QUIT_AFTER));
});
