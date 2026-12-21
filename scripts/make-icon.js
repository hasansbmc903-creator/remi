// Renders the app icon (pixel cat on a rounded tile) to src/assets/icon.png and tray.png.
// Run: npm run icon
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');
const Pets = require('../src/renderer/pets.js');

const assets = path.join(__dirname, '..', 'src', 'assets');

function html(size, tile) {
  const svg = Pets.render('cat', 'normal');
  const bg = tile
    ? `<div style="position:absolute;inset:${size * 0.06}px;border-radius:${size * 0.225}px;background:linear-gradient(180deg,#fff4e6,#ffd9b3);box-shadow:inset 0 0 0 ${size * 0.004}px rgba(0,0,0,.08)"></div>`
    : '';
  const pad = tile ? size * 0.13 : 0;
  return `<!doctype html><html><body style="margin:0;width:${size}px;height:${size}px;background:transparent;overflow:hidden">
    ${bg}<div style="position:absolute;inset:${pad}px">${svg}</div></body></html>`;
}

async function render(size, tile, out) {
  const win = new BrowserWindow({
    width: size,
    height: size,
    show: false,
    frame: false,
    transparent: true,
    useContentSize: true,
    webPreferences: { offscreen: true },
  });
  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html(size, tile)));
  await new Promise((r) => setTimeout(r, 600));
  let img = await win.webContents.capturePage();
  img = img.resize({ width: size, height: size, quality: 'best' });
  fs.writeFileSync(path.join(assets, out), img.toPNG());
  win.destroy();
  console.log('wrote', out, img.getSize());
}

app.on('window-all-closed', () => {});
app.whenReady().then(async () => {
  fs.mkdirSync(assets, { recursive: true });
  await render(512, true, 'icon.png');
  await render(64, false, 'tray.png');
  app.quit();
});
