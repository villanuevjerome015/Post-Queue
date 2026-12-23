import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

process.env.DATA_DIR = await mkdtemp(path.join(os.tmpdir(), 'pq-'));
const { handle } = await import('../lib/app.js');
const call = (method, action, body, cookie = '') =>
  handle({ method, action, body, headers: { 'content-type': 'application/json', cookie } });

test('login protects the data', async () => {
  assert.equal((await call('GET', 'data')).status, 401);
  assert.equal((await call('POST', 'setup', { password: 'short' })).status, 400);
  const { cookie } = await call('POST', 'setup', { password: 'made-up-password' });
  const c = cookie.split(';')[0];
  assert.equal((await call('GET', 'data')).status, 401);
  assert.equal((await call('POST', 'login', { password: 'wrong-password' })).status, 401);
  assert.equal((await call('PUT', 'data', { videos: 'x' }, c)).status, 400);
  assert.equal((await call('PUT', 'data', { videos: [{ id: 'v1', u: 1, title: 'Sample' }] }, c)).status, 200);
  assert.equal((await call('GET', 'data', null, c)).json.videos[0].title, 'Sample');
});
