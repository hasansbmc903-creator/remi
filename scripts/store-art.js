// Makes the Microsoft Store poster (9:16) and box art (1:1) from the real pixel pets.
// Drawn on a canvas, so the size doesn't depend on the screen. Run: npx electron scripts/store-art.js
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');
const Pets = require('../src/renderer/pets.js');

const root = path.join(__dirname, '..');
// a still frame of each pet: eyes open, first arm pose, no animation
const still = (kind, mood) =>
  Pets.render(kind, mood)
    .replace(/<g class="ec">.*?<\/g>(?=<g|<\/g>)/s, '')
    .replace(/<g class="fb">.*?<\/g>(?=<g|<\/g>)/s, '');

const jobs = [
  { file: 'poster-1440x2160.png', w: 1440, h: 2160, pet: 960, petY: 330, title: 230, titleY: 1440, sub: 66, subY: 1550, mate: 300, mateY: 1700, mateGap: 30 },
  { file: 'boxart-2160x2160.png', w: 2160, h: 2160, pet: 940, petY: 150, title: 250, titleY: 1360, sub: 72, subY: 1480, mate: 330, mateY: 1610, mateGap: 60 },
];

const draw = `async (job, main, mates) => {
  const c = document.createElement('canvas');
  c.width = job.w; c.height = job.h;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, job.w, job.h);
  bg.addColorStop(0, '#fbf9f7'); bg.addColorStop(1, '#eef0fb');
  g.fillStyle = bg; g.fillRect(0, 0, job.w, job.h);
  const glow = (x, y, r, col) => { const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(0, 0, job.w, job.h); };
  glow(job.w * 0.85, job.h * 0.05, job.w * 0.8, 'rgba(140,120,255,0.35)');
  glow(job.w * 0.05, job.h * 0.95, job.w * 0.8, 'rgba(255,170,120,0.4)');
  const img = (svg) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', '<svg width="570" height="570" ')); });
  g.imageSmoothingEnabled = false;
  g.drawImage(await img(main), (job.w - job.pet) / 2, job.petY, job.pet, job.pet);
  g.textAlign = 'center'; g.fillStyle = '#1d1d1f';
  g.font = '700 ' + job.title + 'px "Segoe UI Variable Display", "Segoe UI", sans-serif';
  g.fillText('Remi', job.w / 2, job.titleY);
  g.fillStyle = '#6e6e73';
  g.font = '500 ' + job.sub + 'px "Segoe UI Variable Display", "Segoe UI", sans-serif';
  g.fillText('A tiny pet that reminds you', job.w / 2, job.subY);
  const total = mates.length * job.mate + (mates.length - 1) * job.mateGap;
  let x = (job.w - total) / 2;
  for (const m of mates) { g.drawImage(await img(m), x, job.mateY, job.mate, job.mate); x += job.mate + job.mateGap; }
  return c.toDataURL('image/png');
}`;

app.on('window-all-closed', () => {});
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 400, height: 300, show: false });
  await win.loadURL('data:text/html,<body></body>');
  for (const job of jobs) {
    const url = await win.webContents.executeJavaScript(
      `(${draw})(${JSON.stringify(job)}, ${JSON.stringify(still('cat', 'wave'))}, ${JSON.stringify(['bunny', 'bird', 'panda', 'cloud'].map((k) => still(k, 'happy')))})`
    );
    fs.writeFileSync(path.join(root, 'store/logos', job.file), Buffer.from(url.split(',')[1], 'base64'));
    console.log('wrote', job.file);
  }
  app.quit();
});
