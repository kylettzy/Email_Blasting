import assert from 'node:assert/strict';
const base = process.env.TEST_API_URL || 'http://127.0.0.1:5173/api';
let token;
let user;
const created = [];
async function request(path, method = 'GET', body, expected = 200) {
  const response = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  assert.equal(response.status, expected, `${method} ${path}: ${await response.clone().text()}`);
  const text = await response.text();
  return text ? JSON.parse(text) : undefined;
}
try {
  await request('/contacts', 'GET', undefined, 401);
  await request('/auth/register', 'POST', { email: 'invalid', password: 'x' }, 400);
  const credentials = { email: `smoke-${Date.now()}@example.test`, password: 'Local-test-Only-928!', firstName: 'Smoke', lastName: 'Test' };
  user = await request('/auth/register', 'POST', credentials, 201);
  assert.equal(user.password, undefined, 'Password must not be serialized');
  await request('/auth/register', 'POST', credentials, 409);
  await request('/auth/login', 'POST', { email: credentials.email, password: 'incorrect' }, 401);
  token = (await request('/auth/login', 'POST', credentials, 201)).access_token;
  assert.equal((await request('/auth/profile')).email, credentials.email);
  for (const [section, body, field] of [
    ['contacts', { email: credentials.email, firstName: 'Smoke', lastName: 'Test', company: 'Example' }, 'firstName'],
    ['campaigns', { name: 'Smoke campaign', description: 'Test' }, 'name'],
    ['emails', { subject: 'Hi {{firstName}}', content: 'Hello {{firstName}}' }, 'subject'],
    ['automations', { name: 'Smoke automation', description: 'Test' }, 'name'],
  ]) {
    const item = await request(`/${section}`, 'POST', body, 201);
    created.push(`/${section}/${item.id}`);
    assert.ok((await request(`/${section}`)).some(row => row.id === item.id));
    await request(`/${section}/${item.id}`, 'PUT', { [field]: 'Updated test' });
    assert.equal((await request(`/${section}/${item.id}`))[field], 'Updated test');
    console.log(`${section}: create, list, update, persistence passed`);
  }
  console.log('Authentication, validation, serialization, and frontend API proxy passed');
} finally {
  for (const path of created.reverse()) await request(path, 'DELETE');
  if (user && token) await request(`/users/${user.id}`, 'DELETE');
  console.log('Temporary test records removed');
}

