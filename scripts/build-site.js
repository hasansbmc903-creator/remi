// Copies the app's own pet engine, sounds and Bangla font into the website, so the site shows the
// exact same pets as the app. Run: npm run site
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const copy = (from, to) => fs.copyFileSync(path.join(root, from), path.join(root, to));
fs.mkdirSync(path.join(root, 'website', 'vendor'), { recursive: true });
fs.mkdirSync(path.join(root, 'website', 'fonts'), { recursive: true });
copy('src/renderer/pets.js', 'website/vendor/pets.js');
copy('src/renderer/pets.css', 'website/vendor/pets.css');
copy('src/renderer/sfx.js', 'website/vendor/sfx.js');
copy('src/assets/fonts/anek-bangla-bengali-wght-normal.woff2', 'website/fonts/anek-bangla-bengali.woff2');
copy('src/assets/fonts/OFL-anek-bangla.txt', 'website/fonts/OFL-anek-bangla.txt');
console.log('website vendor files updated');
