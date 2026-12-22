// Renders the trailer frame by frame. Each frame sets the timeline to an exact time, so motion is
// smooth no matter how long a capture takes.
//   npx electron store/trailer/render.js frames          -> all frames into store/trailer/frames
//   npx electron store/trailer/render.js stills 1,3.5    -> chosen moments into store/trailer/stills
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const FPS = 30;
const LENGTH = 20;
const mode = process.argv.find((a) => a === 'frames' || a === 'stills') || 'stills';
const times = (process.argv[process.argv.indexOf('stills') + 1] || '1,4,5.4,6.2,8.8,10.5,12.2,13.6,15.4,16.4,18.9,19.8').split(',').map(Number);
const out = path.join(__dirname, mode);

app.on('window-all-closed', () => {});
app.whenReady().then(async () => {
  fs.mkdirSync(out, { recursive: true });
  const win = new BrowserWindow({ width: 1920, height: 1080, show: false, frame: false, useContentSize: true, webPreferences: { offscreen: true } });
  win.setContentSize(1920, 1080);
  await win.loadFile(path.join(__dirname, 'trailer.html'));
  await win.webContents.executeJavaScript('document.fonts.ready.then(() => true)');
  await new Promise((r) => setTimeout(r, 800));
  const list = mode === 'frames' ? Array.from({ length: FPS * LENGTH }, (_, i) => i / FPS) : times;
  for (let i = 0; i < list.length; i++) {
    await win.webContents.executeJavaScript(`render(${list[i]})`);
    // NO_CAPTION=1 hides the headline (the Store's hero art must not show the app's name or text)
    if (process.env.NO_CAPTION) await win.webContents.executeJavaScript("document.getElementById('cap').style.visibility = 'hidden'");
    await new Promise((r) => setTimeout(r, mode === 'frames' ? 30 : 120));
    const img = await win.webContents.capturePage();
    const name = mode === 'frames' ? `f${String(i).padStart(4, '0')}.png` : `t${list[i]}.png`;
    fs.writeFileSync(path.join(out, name), img.toPNG());
    if (mode === 'frames' && i % 60 === 0) console.log('frame', i, '/', list.length);
  }
  console.log('done', list.length);
  app.quit();
});
