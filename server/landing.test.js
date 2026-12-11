import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mocqua-landing-'));
process.env.DB_PATH = path.join(dir, 'shop.sqlite');
process.env.ADMIN_PASSWORD = 'landing-test-pass';
process.env.LANDING_AI = '0';
delete process.env.CATALOG_GITHUB_TOKEN;
delete process.env.SEO_INDEXING;

test('trang bán: tắt mặc định, tạo Yummy, đăng, giỏ và đơn', async () => {
  const { createApp } = await import('./index.js');
  const { getShopCatalog } = await import('./catalog.js');
  const { fallbackCopy } = await import('./landing-copy.js');
  const { landingReply } = await import('../ai-server/src/landing-copy.js');
  const app = createApp();
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  const shop = getShopCatalog();
  try {
    const home = await (await fetch(base + '/')).text();
    assert.match(home, /Nổi bật/);
    const closed = await fetch(base + '/m/sau-rieng-say-thang-hoa-yummy-tet');
    assert.equal(closed.status, 404);
    const map = await (await fetch(base + '/sitemap.xml')).text();
    assert.doesNotMatch(map, /\/m\//);

    const login = await fetch(base + '/api/admin/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password: 'landing-test-pass' }),
    });
    const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
    const headers = { cookie, 'content-type': 'application/json' };
    const admin = await (await fetch(base + '/api/admin/landings', { headers })).json();
    assert.equal(admin.enabled, false);
    assert.equal(admin.flagships[0].productId, 'sau-rieng-say-thang-hoa-yummy');
    assert.equal(admin.flagships[1].productId, 'sau-rieng-say-thang-hoa-cheers');
    assert.match(admin.flagships.find((row) => row.productId === 'mit-say-gion').name, /mít thái sấy giòn/i);
    assert.equal(JSON.stringify(admin).includes('Ri6'), false);
    const yummy = admin.flagships[0].forms.find((form) => form.sku === 'MQ-THSR-105-YM');
    assert.ok(yummy.price > 0);
    assert.equal(yummy.kind, 'tui');

    const made = await fetch(base + '/api/admin/landings', {
      method: 'POST',
      headers,
      body: JSON.stringify({ productId: yummy.productId, sku: yummy.sku, tone: 'tet' }),
    });
    const created = await made.json();
    assert.equal(made.status, 201, JSON.stringify(created));
    assert.equal(created.copySource, 'catalog');
    assert.equal(created.page.slug, 'sau-rieng-say-thang-hoa-yummy-tet');
    assert.match(created.page.description, /1\. Ăn vô/);
    assert.match(created.page.description, /2\. Làm từ/);
    assert.match(created.page.description, /3\. Cách bảo quản/);
    assert.equal(created.page.status, 'draft');
    const hidden = await fetch(base + created.page.path);
    assert.equal(hidden.status, 404);
    const preview = await (await fetch(base + created.page.path, { headers: { cookie } })).text();
    assert.match(preview, /noindex/);
    assert.match(preview, /data-sku="MQ-THSR-105-YM"/);
    assert.match(preview, /land--tet/);
    assert.match(preview, /Mua ngay qua Zalo/);
    assert.doesNotMatch(preview, /land__reviews/);
    assert.match(preview, /Phí giao 30\.000đ cho đơn từ 199k/);

    const bad = await fetch(base + `/api/admin/landings/${created.page.id}`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ slug: 'admin' }),
    });
    assert.equal(bad.status, 400);

    await fetch(base + `/api/admin/landings/${created.page.id}/publish`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ published: true }),
    });
    assert.equal((await fetch(base + created.page.path)).status, 404);

    await fetch(base + '/api/admin/landings/enabled', {
      method: 'POST',
      headers,
      body: JSON.stringify({ enabled: true }),
    });
    process.env.SEO_INDEXING = 'on';
    const live = await (await fetch(base + created.page.path)).text();
    assert.match(live, /index, follow/);
    assert.match(live, /og:image/);
    assert.match(live, /product:price:amount/);
    assert.match(live, new RegExp(String(yummy.price)));
    assert.match(live, /Thêm vào giỏ/);
    assert.doesNotMatch(live, /Ri6|thần thánh|số 1/);
    const danh = await fetch(base + '/danh-muc');
    assert.equal(danh.status, 200);
    const site = await (await fetch(base + '/sitemap.xml')).text();
    assert.match(site, /\/m\/sau-rieng-say-thang-hoa-yummy-tet/);

    const orderRes = await fetch(base + '/api/orders', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: `mq_land=${created.page.slug}|facebook` },
      body: JSON.stringify({
        items: [{ sku: 'MQ-THSR-105-YM', qty: 1 }],
        name: 'Lê An',
        phone: '0909111222',
        province: shop.provinces[0],
        ward: 'Phường 1',
        address: '12 đường Sấy',
        pay: 'vietqr',
      }),
    });
    const order = await orderRes.json();
    assert.equal(orderRes.status, 201, JSON.stringify(order));
    const orders = await (await fetch(base + '/api/admin/orders', { headers })).json();
    assert.match(orders.orders[0].note, /trang:sau-rieng-say-thang-hoa-yummy-tet utm:facebook/);
    const after = await (await fetch(base + '/api/admin/landings', { headers })).json();
    const row = after.pages.find((item) => item.id === created.page.id);
    assert.equal(row.orders, 1);
    assert.equal(row.revenue, order.total);

    const removed = await fetch(base + '/api/admin/landings/' + created.page.id, { method: 'DELETE', headers });
    const gone = await removed.json();
    assert.equal(removed.status, 200, JSON.stringify(gone));
    assert.equal(gone.durable, false);
    const left = await (await fetch(base + '/api/admin/landings', { headers })).json();
    assert.equal(left.pages.some((item) => item.id === created.page.id), false);
    assert.equal((await fetch(base + created.page.path)).status, 404);

    const copy = fallbackCopy({ name: 'Sầu riêng sấy thăng hoa Yummy', fruit: 'sầu riêng', taste: 'béo ngọt', storage: 'kéo zip' });
    assert.match(copy, /1\. Ăn vô/);
    assert.equal(landingReply('ngắn'), '');
    assert.equal(landingReply('1. a\n2. b\n3. c\nSố 1 thần thánh'), '');
  } finally {
    delete process.env.SEO_INDEXING;
    server.close();
  }
});
