const { app, BrowserWindow, dialog, shell } = require('electron');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const path = require('node:path');
const crypto = require('node:crypto');

let mainWindow;

function appRoot() {
  return app.isPackaged ? app.getAppPath() : path.resolve(__dirname, '..');
}

function findAvailablePort(candidates = [3001, 3011, 3021, 3031]) {
  return new Promise((resolve, reject) => {
    const tryNext = index => {
      if (index >= candidates.length) return reject(new Error('No local port is available for Visible Marketing.'));
      const probe = net.createServer();
      probe.once('error', () => tryNext(index + 1));
      probe.once('listening', () => probe.close(() => resolve(candidates[index])));
      probe.listen(candidates[index], '127.0.0.1');
    };
    tryNext(0);
  });
}

function configureRuntime(port) {
  const root = appRoot();
  const dataDir = app.getPath('userData');
  fs.mkdirSync(dataDir, { recursive: true });
  const envPath = path.join(dataDir, '.env');
  const dotenv = require(path.join(root, 'backend/node_modules/dotenv'));
  if (fs.existsSync(envPath)) Object.assign(process.env, dotenv.parse(fs.readFileSync(envPath)));
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.includes('change-this')) {
    process.env.JWT_SECRET = crypto.randomBytes(48).toString('hex');
    fs.appendFileSync(envPath, `\nJWT_SECRET=${process.env.JWT_SECRET}\n`);
  }
  process.env.PORT = String(port);
  process.env.HOST = '127.0.0.1';
  process.env.DATABASE_PATH = path.join(dataDir, 'visible-marketing.db');
  process.env.GMAIL_REDIRECT_URI = `http://127.0.0.1:${port}/app/mail`;
  process.chdir(path.join(root, 'backend'));
  require(path.join(root, 'backend/dist/main.js'));
}

function waitForServer(port, attempts = 80) {
  return new Promise((resolve, reject) => {
    const check = () => {
      const request = http.get(`http://127.0.0.1:${port}`, response => {
        response.resume();
        resolve();
      });
      request.on('error', () => {
        if (attempts-- <= 0) reject(new Error('The local application server did not start.'));
        else setTimeout(check, 250);
      });
      request.setTimeout(1000, () => request.destroy());
    };
    check();
  });
}

async function createWindow() {
  const port = await findAvailablePort();
  configureRuntime(port);
  await waitForServer(port);
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1024,
    minHeight: 700,
    backgroundColor: '#f8fafc',
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
  await mainWindow.loadURL(`http://127.0.0.1:${port}`);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => {
    if (mainWindow) { if (mainWindow.isMinimized()) mainWindow.restore(); mainWindow.focus(); }
  });
  app.whenReady().then(createWindow).catch(error => {
    dialog.showErrorBox('Visible Marketing could not start', error.message);
    app.quit();
  });
  app.on('window-all-closed', () => app.quit());
}
