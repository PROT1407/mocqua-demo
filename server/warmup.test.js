import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mocqua-warmup-'));
process.env.DB_PATH = path.join(dir, 'shop.sqlite');
process.env.ADMIN_PASSWORD = 'test-pass';
process.env.ADMIN_SECRET = 'test-secret';
for (const key of ['CATALOG_GITHUB_TOKEN', 'AI_SERVER_HEALTH_URL', 'AI_SERVER_URL', 'LANDING_AI', 'GOOGLE_SHEETS_WEBHOOK_URL', 'GOOGLE_SHEETS_SECRET']) delete process.env[key];

const WORKER = 'https://mocqua-messenger.huydaigia1407.workers.dev';

test('công tắc đánh thức AI mặc định tắt, chỉ admin đổi được', async () => {
  const { createApp } = await import('./index.js');
  const { getSettings } = await import('./db.js');
  const { collectSnapshot, persistEdits, hydrateEdits } = await import('./durable.js');
  const server = createApp().listen(0);
  const base = 'http://127.0.0.1:' + server.address().port;
  try {
    const fb = getSettings().fbAutoPost === true;
    assert.equal((await fetch(base + '/api/admin/ai-warmup')).status, 401);
    const denied = await fetch(base + '/api/admin/ai-warmup', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ enabled: true }) });
    assert.equal(denied.status, 401);

    const login = await fetch(base + '/api/admin/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: 'test-pass' }) });
    const cookie = login.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
    const headers = { cookie, 'content-type': 'application/json' };
    const state = async () => (await fetch(base + '/api/admin/ai-warmup', { headers })).json();
    assert.deepEqual(await state(), { enabled: false, url: WORKER + '/health' });

    const checkHome = async (on) => {
      const res = await fetch(base + '/');
      const html = await res.text();
      const csp = res.headers.get('content-security-policy');
      assert.doesNotMatch(html, /onrender\.com/);
      assert.doesNotMatch(csp, /onrender\.com/);
      if (on) {
        assert.ok(html.includes('name="mq-ai-health" content="' + WORKER + '/health" data-enabled="true"'));
        assert.ok(csp.includes("connect-src 'self' " + WORKER));
      } else {
        assert.ok(html.includes('name="mq-ai-health" content="" data-enabled="false"'));
        assert.ok(csp.includes("connect-src 'self';"));
      }
    };
    await checkHome(false);
    const admin = await (await fetch(base + '/admin')).text();
    assert.match(admin, /id="ai-warmup"/);

    const set = (enabled) => fetch(base + '/api/admin/ai-warmup', { method: 'PATCH', headers, body: JSON.stringify({ enabled }) });
    assert.equal((await set('yes')).status, 400);
    assert.equal((await set(true)).status, 200);
    await checkHome(true);
    assert.equal(collectSnapshot().aiWarmup, true);

    process.env.CATALOG_GITHUB_TOKEN = 'test-token';
    let saved;
    const mock = async (url, options = {}) => {
      const u = new URL(url);
      if (u.pathname.includes('/git/ref')) return Response.json({ ref: 'ok' });
      if (u.pathname.endsWith('/contents/store.json')) {
        if (options.method === 'PUT') {
          saved = JSON.parse(Buffer.from(JSON.parse(options.body).content, 'base64').toString());
          return Response.json({});
        }
        if (!saved) return new Response('', { status: 404 });
        return Response.json({ sha: 'abc', content: Buffer.from(JSON.stringify(saved)).toString('base64') });
      }
      return new Response('', { status: 404 });
    };
    try {
      assert.equal((await persistEdits({ fetchImpl: mock })).durable, true);
      assert.equal((await set(false)).status, 200);
      await checkHome(false);
      assert.equal((await hydrateEdits({ fetchImpl: mock })).durable, true);
      assert.equal((await state()).enabled, true);
      delete saved.aiWarmup;
      assert.equal((await hydrateEdits({ fetchImpl: mock })).durable, true);
      assert.equal((await state()).enabled, false);
    } finally {
      delete process.env.CATALOG_GITHUB_TOKEN;
    }
    assert.equal(getSettings().fbAutoPost === true, fb);
  } finally {
    server.close();
  }
});

test('trình duyệt chỉ ping khi máy chủ cho phép', () => {
  const source = fs.readFileSync(new URL('../web/js/pwa.js', import.meta.url), 'utf8').replace(/^export /gm, '');
  const run = (meta) => {
    const calls = [];
    const storage = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
    const context = {
      URL, console,
      document: {
        body: { classList: { contains: () => false } },
        querySelector: (q) => q.includes('mq-ai-health') ? meta : null,
        querySelectorAll: () => [],
      },
      window: { addEventListener() {}, matchMedia: () => ({ matches: false }) },
      navigator: {},
      localStorage: storage(), sessionStorage: storage(),
      fetch: (url) => { calls.push(url); return Promise.resolve({}); },
    };
    vm.runInNewContext(source, context);
    return calls;
  };
  assert.deepEqual(run(null), []);
  assert.deepEqual(run({ content: '', dataset: { enabled: 'false' } }), []);
  assert.deepEqual(run({ content: 'https://ai-server-u9ob.onrender.com/health', dataset: {} }), []);
  assert.deepEqual(run({ content: WORKER + '/health', dataset: { enabled: 'false' } }), []);
  assert.deepEqual(run({ content: WORKER + '/health', dataset: { enabled: 'true' } }), [WORKER + '/health']);
  assert.deepEqual(run({ content: 'https://ai.example.com/health', dataset: { enabled: 'true' } }), ['https://ai.example.com/health']);
});

test('landing-copy gọi Worker và giữ địa chỉ ghi đè', async () => {
  const { writeLandingCopy, aiServerOrigin } = await import('./landing-copy.js');
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    return Response.json({ text: 'Bài viết thử' });
  };
  const result = await writeLandingCopy({ name: 'Mít sấy' }, 'anvat', { fetchImpl, env: {} });
  assert.deepEqual(result, { text: 'Bài viết thử', source: 'ai' });
  assert.equal(calls[0].url, WORKER + '/api/landing-copy');
  assert.equal(calls[0].options.method, 'POST');
  assert.equal(aiServerOrigin({ AI_SERVER_URL: 'https://custom.example.com/abc' }), 'https://custom.example.com');
  assert.equal(aiServerOrigin({ AI_SERVER_HEALTH_URL: 'https://health.example.com/health' }), 'https://health.example.com');
  assert.equal(aiServerOrigin({ AI_SERVER_HEALTH_URL: 'off' }), '');
});
