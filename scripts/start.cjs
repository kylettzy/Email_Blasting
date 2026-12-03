const path = require('node:path');
const fs = require('node:fs');
const net = require('node:net');
for (const dependency of ['@nestjs/core', 'sqlite3']) {
  try { require.resolve(dependency, { paths: [path.resolve(__dirname, '../backend')] }); }
  catch { console.error('Backend dependencies are missing. Stop running app servers, then run npm run setup and npm run build from the project root.'); process.exit(1); }
}
const distMain = fs.existsSync(path.resolve(__dirname, '../backend/dist/main.js'))
  ? path.resolve(__dirname, '../backend/dist/main.js')
  : fs.existsSync(path.resolve(__dirname, '../backend/dist/src/main.js'))
    ? path.resolve(__dirname, '../backend/dist/src/main.js')
    : null;
if (!distMain) {
  console.error('The backend has not been built. Run npm run build first.'); process.exit(1);
}
require(path.resolve(__dirname, '../backend/node_modules/dotenv')).config({
  path: path.resolve(__dirname, '../backend/.env'),
});

const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3001);
const probe = net.createServer();
probe.unref();
probe.once('error', error => {
  if (error.code === 'EADDRINUSE') {
    console.log(`Visible Marketing is already running at http://${host}:${port}`);
    process.exit(0);
  }
  throw error;
});
probe.once('listening', () => probe.close(async () => {
  process.chdir(path.resolve(__dirname, '../backend'));
  const { createApp } = require(distMain);
  const app = await createApp();
  await app.listen(port, host);
  console.log(`Visible Marketing is running at http://${host}:${port}`);
}));
probe.listen(port, host);
