const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const releaseDir = path.join(root, 'release');
const downloadDir = path.join(root, 'frontend', 'dist', 'downloads');
const installer = fs.readdirSync(releaseDir).find(name => /^Visible-Marketing-Setup-.*\.exe$/i.test(name));
if (!installer) throw new Error('Desktop installer was not created.');
fs.mkdirSync(downloadDir, { recursive: true });
fs.copyFileSync(path.join(releaseDir, installer), path.join(downloadDir, 'Visible-Marketing-Setup.exe'));
console.log(`Published desktop installer: ${path.join(downloadDir, 'Visible-Marketing-Setup.exe')}`);
