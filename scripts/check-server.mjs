import assert from 'node:assert/strict';
const base = process.env.APP_URL || 'http://127.0.0.1:3001';
for (const path of ['/', '/login', '/app/ai']) {
  const response = await fetch(base + path);
  assert.equal(response.status, 200, path);
  assert.match(await response.text(), /id="root"/);
}
const page = await (await fetch(base)).text();
const asset = page.match(/src="([^"]+\.js)"/)[1];
assert.equal((await fetch(base + asset)).status, 200);
assert.equal((await fetch(base + '/api/ai/status')).status, 401);
assert.equal((await fetch(base + '/api/not-a-route')).status, 404);
console.log('Production root, deep links, assets, and protected API routing passed. No external emails or AI calls made.');
