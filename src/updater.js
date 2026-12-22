// Auto-update through electron-updater. The installed app checks the release feed set in
// package.json "build.publish", downloads a new version quietly and installs it on the next quit.
const { app } = require('electron');
const fs = require('fs');
const path = require('path');

const CHECK_EVERY = 6 * 60 * 60 * 1000;

const state = { enabled: false, status: 'idle', version: null, percent: 0, checkedAt: 0 };
let updater = null;
let onChange = () => {};
let logError = () => {};

function set(patch) {
  Object.assign(state, patch);
  onChange(state);
}

function init(opts) {
  onChange = opts.onChange || onChange;
  logError = opts.logError || logError;
  // app-update.yml is written into resources/ only when a publish feed is configured.
  const feed = path.join(process.resourcesPath || '', 'app-update.yml');
  // Dev-only: NP_UPDATE_TEST=<path to a dev-app-update.yml> tests checking and downloading.
  const devFeed = !app.isPackaged && process.env.NP_UPDATE_TEST;
  // The Microsoft Store updates its own copy of Remi.
  if (process.windowsStore) return;
  if (!devFeed && (!app.isPackaged || !fs.existsSync(feed))) return;
  try {
    updater = require('electron-updater').autoUpdater;
  } catch (e) {
    logError('updater-load', e);
    return;
  }
  state.enabled = true;
  updater.autoDownload = true;
  updater.autoInstallOnAppQuit = true;
  updater.logger = null;
  if (devFeed) {
    updater.forceDevUpdateConfig = true;
    updater.updateConfigPath = devFeed;
    updater.autoInstallOnAppQuit = false;
  }

  updater.on('checking-for-update', () => set({ status: 'checking' }));
  updater.on('update-not-available', () => set({ status: 'latest', checkedAt: Date.now() }));
  updater.on('update-available', (info) => set({ status: 'downloading', version: info.version, percent: 0 }));
  updater.on('download-progress', (p) => {
    const pct = Math.round(p.percent || 0);
    // tell the dashboard only every 10%, so it is not redrawn many times a second
    if (Math.floor(pct / 10) !== Math.floor(state.percent / 10)) set({ status: 'downloading', percent: pct });
    else state.percent = pct;
  });
  updater.on('update-downloaded', (info) => {
    const first = state.status !== 'ready';
    set({ status: 'ready', version: info.version, percent: 100, checkedAt: Date.now() });
    if (first && opts.onReady) opts.onReady(info.version);
  });
  updater.on('error', (e) => {
    logError('updater', e);
    // A failed check is quiet: no internet is normal. Keep a ready update if one exists.
    if (state.status !== 'ready') set({ status: 'error', checkedAt: Date.now() });
  });

  setTimeout(check, devFeed ? 2000 : 20 * 1000);
  setInterval(check, CHECK_EVERY);
}

function check() {
  if (!updater || state.status === 'ready' || state.status === 'downloading') return state;
  updater.checkForUpdates().catch((e) => logError('updater-check', e));
  return state;
}

function install() {
  if (!updater || state.status !== 'ready') return false;
  app.isQuitting = true;
  // silent install into the same folder, then start Remi again
  setImmediate(() => updater.quitAndInstall(true, true));
  return true;
}

module.exports = { init, check, install, state };
