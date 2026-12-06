'use strict';
const os = require('os');
const path = require('path');
const fs = require('fs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tb-canon-'));
process.env.DB_PATH = path.join(tmp, 'test.db');
process.env.UPLOAD_DIR = path.join(tmp, 'uploads');
process.env.SESSION_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../server');

let server; let port;
before(async () => { await new Promise((r) => { server = app.listen(0, r); }); port = server.address().port; });
after(() => { delete process.env.CANONICAL_HOST; delete process.env.CANONICAL_REDIRECT_HOSTS; server.close(); });
const req = (p, host, method = 'GET') => new Promise((resolve, reject) => {
  const r = http.request({ hostname: '127.0.0.1', port, path: p, method, headers: { host } }, (res) => { res.resume(); res.on('end', () => resolve(res)); });
  r.on('error', reject); r.end();
});

test('CANONICAL_HOST trống: không chuyển hướng', async () => {
  delete process.env.CANONICAL_HOST;
  assert.equal((await req('/vi/', 'duhoctbg.com')).statusCode, 200);
});

test('tên miền cũ và www chuyển 301 sang tên miền chính, giữ đường dẫn và query', async () => {
  process.env.CANONICAL_HOST = 'tbgvietnam.com';
  for (const h of ['duhoctbg.com', 'www.duhoctbg.com', 'WWW.DuHocTBG.com:443', 'www.tbgvietnam.com']) {
    const r = await req('/vi/tin-tuc?page=2&q=a%20b', h);
    assert.equal(r.statusCode, 301, h);
    assert.equal(r.headers.location, 'https://tbgvietnam.com/vi/tin-tuc?page=2&q=a%20b', h);
  }
  assert.equal((await req('/catalogue/vi.pdf', 'duhoctbg.com')).headers.location, 'https://tbgvietnam.com/catalogue/vi.pdf');
  assert.equal((await req('/lp/du-hoc/dang-ky', 'duhoctbg.com', 'POST')).statusCode, 308);
});

test('tên miền chính, localhost, /healthz và host lạ không bị chuyển', async () => {
  process.env.CANONICAL_HOST = 'tbgvietnam.com';
  assert.equal((await req('/vi/', 'tbgvietnam.com')).statusCode, 200);
  assert.equal((await req('/vi/', '127.0.0.1')).statusCode, 200);
  assert.ok(!String((await req('/healthz', 'duhoctbg.com')).headers.location || '').includes('tbgvietnam.com'));
  assert.equal((await req('/', 'ky-su.tbgvietnam.com')).statusCode, 200);
  process.env.CANONICAL_REDIRECT_HOSTS = 'cu.example.com';
  assert.equal((await req('/vi/', 'duhoctbg.com')).statusCode, 200);
  assert.equal((await req('/vi/', 'cu.example.com')).statusCode, 301);
});

test('tên miền mới: canonical, sitemap và robots theo SITE_URL', async () => {
  delete process.env.CANONICAL_HOST; delete process.env.CANONICAL_REDIRECT_HOSTS;
  process.env.SITE_URL = 'https://tbgvietnam.com';
  const get = (p) => new Promise((res) => http.get({ hostname: '127.0.0.1', port, path: p, headers: { host: 'tbgvietnam.com' } }, (r) => { let b = ''; r.on('data', (c) => (b += c)); r.on('end', () => res(b)); }));
  assert.ok((await get('/robots.txt')).includes('Sitemap: https://tbgvietnam.com/sitemap.xml'));
  const sm = await get('/sitemap.xml');
  assert.ok(sm.includes('https://tbgvietnam.com/') && !sm.includes('duhoctbg.com'));
  const home = await get('/vi/');
  assert.ok(home.includes('https://tbgvietnam.com/vi/') && !home.includes('duhoctbg.com'));
  delete process.env.SITE_URL;
});
