// Goodbye screen, shown by the uninstaller (Remi.exe --goodbye) before anything is removed.
// The pet asks, a little sadly, whether you really want to go. The answer is the exit code:
//   2 = "Keep Remi" (the uninstaller stops), anything else = carry on uninstalling.
// Closing the window or any error also lets the uninstall go ahead, so Remi can never block it.
const { app, BrowserWindow, ipcMain, nativeTheme, screen } = require('electron');
const path = require('path');
const store = require('./store');

const KEEP = 2;
const GO_ON = 0;

function run() {
  let result = GO_ON;
  const finish = (code) => app.exit(code);

  app.whenReady().then(() => {
    let cfg;
    try {
      cfg = store.loadConfig();
    } catch {
      cfg = { pet: 'cat', petName: '', theme: 'light', sound: true };
    }
    nativeTheme.themeSource = cfg.theme === 'dark' ? 'dark' : 'light';

    ipcMain.handle('goodbye-data', () => ({ pet: cfg.pet, petName: cfg.petName, theme: cfg.theme, sound: cfg.sound !== false }));
    ipcMain.handle('goodbye-choice', (_e, choice) => {
      result = choice === 'stay' ? KEEP : GO_ON;
      // let the pet finish its little reaction first
      setTimeout(() => finish(result), choice === 'stay' ? 1900 : 1500);
      return true;
    });

    const wa = screen.getPrimaryDisplay().workArea;
    const w = 500;
    const h = 640;
    const win = new BrowserWindow({
      x: Math.round(wa.x + (wa.width - w) / 2),
      y: Math.round(wa.y + (wa.height - h) / 2),
      width: w,
      height: h,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      resizable: false,
      maximizable: false,
      minimizable: false,
      fullscreenable: false,
      alwaysOnTop: true,
      hasShadow: false,
      title: 'Uninstall Remi',
      icon: path.join(__dirname, 'assets', 'icon.png'),
      show: false,
      webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false },
    });
    win.once('ready-to-show', () => {
      win.show();
      win.focus();
    });
    win.on('closed', () => finish(result));
    win.loadFile(path.join(__dirname, 'renderer', 'goodbye.html'));

    // Dev-only: NP_SHOT_DIR saves screenshots, NP_GOODBYE_CLICK=stay|uninstall presses a button.
    if (!app.isPackaged && process.env.NP_SHOT_DIR) {
      const fs = require('fs');
      const shot = async (name) => {
        if (win.isDestroyed()) return;
        const img = await win.webContents.capturePage();
        fs.writeFileSync(path.join(process.env.NP_SHOT_DIR, `goodbye-${name}.png`), img.toPNG());
      };
      setTimeout(async () => {
        await shot('ask');
        const which = process.env.NP_GOODBYE_CLICK;
        if (!which) return;
        await win.webContents.executeJavaScript(`document.querySelector('[data-choice="${which}"]').click()`);
        setTimeout(() => shot(which), 900);
      }, 2600);
    }
  });
}

module.exports = { run, KEEP };
