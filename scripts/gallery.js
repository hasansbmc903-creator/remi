// Dev helper: renders every pet in every mood into one PNG. Run: npx electron scripts/gallery.js <out.png>
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');
const Pets = require('../src/renderer/pets.js');

const css = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'pets.css'), 'utf8');
const cells = Pets.LIST.map(
  (p) =>
    `<div class="row"><b>${p.id}</b>${Pets.MOODS.map((m) => `<div class="c">${Pets.render(p.id, m)}<span>${m}</span></div>`).join('')}</div>`
).join('');
const html = `<!doctype html><html><head><style>${css}
body{margin:0;background:#fff6ee;font:14px Segoe UI} .row{display:flex;align-items:center;gap:6px;padding:4px 10px}
.row b{width:60px}.c{width:150px;text-align:center}.c svg{width:150px;height:150px}.pet *{animation-play-state:paused!important}</style></head>
<body>${cells}</body></html>`;

app.on('window-all-closed', () => {});
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1140, height: 5 * 178, show: false, webPreferences: { offscreen: true } });
  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  await new Promise((r) => setTimeout(r, 800));
  const img = await win.webContents.capturePage();
  fs.writeFileSync(process.argv[2] || 'gallery.png', img.toPNG());
  app.quit();
});
