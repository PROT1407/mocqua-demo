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
    assert.equal(admin.copyVoice, 'off');
    assert.equal(admin.shareMode, 'copy');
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
    assert.match(created.page.description, /1\. Ăn vô vị gì/);
    assert.match(created.page.description, /Thích thì nhắn Zalo/);
    assert.equal(created.page.voice || '', '');
    assert.equal(created.page.status, 'draft');
    const hidden = await fetch(base + created.page.path);
    assert.equal(hidden.status, 404);
    const preview = await (await fetch(base + created.page.path, { headers: { cookie } })).text();
    assert.match(preview, /noindex/);
    assert.match(preview, /Bản riêng tư — khách chưa thấy/);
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
    assert.equal((await fetch(base + created.page.path + '/share.jpg')).status, 404);

    await fetch(base + '/api/admin/landings/enabled', {
      method: 'POST',
      headers,
      body: JSON.stringify({ enabled: true }),
    });
    const robotsOff = await (await fetch(base + '/robots.txt')).text();
    assert.match(robotsOff, /User-agent: facebookexternalhit/);
    assert.match(robotsOff, /Allow: \/m\//);
    assert.match(robotsOff, /User-agent: \*\nDisallow: \//);
    const bot = { headers: { 'user-agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)' } };
    const botPage = await fetch(base + created.page.path, bot);
    assert.equal(botPage.status, 200);
    assert.equal(botPage.headers.get('location'), null);
    const botImg = await fetch(base + created.page.path + '/share.jpg', bot);
    assert.equal(botImg.status, 200);
    assert.match(botImg.headers.get('content-type') || '', /image\/jpeg/);
    const stillOld = await (await fetch(base + created.page.path)).text();
    assert.match(stillOld, /Thích thì nhắn Zalo/);
    assert.doesNotMatch(stillOld, /<h2>Hương vị<\/h2>/);
    assert.doesNotMatch(stillOld, /Ưu đãi &amp; phí giao/);
    await fetch(base + '/api/admin/landings/voice', {
      method: 'POST',
      headers,
      body: JSON.stringify({ voice: 'public' }),
    });
    process.env.SEO_INDEXING = 'on';
    const live = await (await fetch(base + created.page.path)).text();
    assert.match(live, /index, follow/);
    assert.match(live, /property="og:image"[^>]*\/share\.jpg\?v=/);
    assert.match(live, /property="og:image:secure_url"/);
    assert.match(live, /property="og:image:type" content="image\/jpeg"/);
    assert.match(live, /property="og:image:width" content="1200"/);
    assert.match(live, /property="og:image:height" content="630"/);
    assert.match(live, /property="og:image:alt"/);
    assert.match(live, /name="twitter:image"[^>]*\/share\.jpg\?v=/);
    const jpg = await fetch(base + created.page.path + '/share.jpg?v=test');
    assert.equal(jpg.headers.get('content-type'), 'image/jpeg');
    const bytes = Buffer.from(await jpg.arrayBuffer());
    assert.equal(bytes[0], 0xff);
    assert.equal(bytes[1], 0xd8);
    const meta = await (await import('sharp')).default(bytes).metadata();
    assert.equal(meta.width, 1200);
    assert.equal(meta.height, 630);
    const listed = await (await fetch(base + '/api/admin/landings', { headers })).json();
    const shareRow = listed.pages.find((item) => item.id === created.page.id);
    const ig = shareRow.links.find((item) => item.source === 'instagram');
    assert.match(ig.url, /utm_source=instagram&v=/);
    assert.equal(ig.hint.includes('bio'), true);
    assert.ok(shareRow.links.some((item) => item.source === 'qr' && item.url.includes('utm_source=qr&v=')));
    const qr = await fetch(base + '/api/admin/landings/' + created.page.id + '/qr.png', { headers });
    assert.equal(qr.headers.get('content-type'), 'image/png');
    const png = Buffer.from(await qr.arrayBuffer());
    assert.equal(png.readUInt32BE(0), 0x89504e47);
    assert.match(live, /product:price:amount/);
    assert.match(live, new RegExp(String(yummy.price)));
    assert.match(live, /Thêm vào giỏ/);
    assert.equal((live.match(/<h1/g) || []).length, 1);
    assert.match(live, /<h2>Hương vị<\/h2>/);
    assert.match(live, /<h2>Câu hỏi thường gặp<\/h2>/);
    assert.match(live, /Phí giao 30\.000đ cho đơn từ 199k\. Đơn từ 300\.000đ được miễn phí giao\./);
    assert.match(live, /"@type":"Product"/);
    assert.match(live, /"@type":"FAQPage"/);
    assert.match(live, /"@type":"BreadcrumbList"/);
    assert.match(live, /"name":"Mộc Quả"/);
    const metaDesc = live.match(/<meta name="description" content="([^"]+)"/);
    assert.ok(metaDesc && metaDesc[1].length >= 40 && metaDesc[1].length <= 160, metaDesc && metaDesc[1]);
    assert.doesNotMatch(live, /Ri6|thần thánh|số 1|1\. Ăn vô|Thích thì nhắn Zalo/);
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

    await fetch(base + '/api/admin/landings/voice', {
      method: 'POST',
      headers,
      body: JSON.stringify({ voice: 'off' }),
    });
    const removed = await fetch(base + '/api/admin/landings/' + created.page.id, { method: 'DELETE', headers });
    const gone = await removed.json();
    assert.equal(removed.status, 200, JSON.stringify(gone));
    assert.equal(gone.durable, false);
    const left = await (await fetch(base + '/api/admin/landings', { headers })).json();
    assert.equal(left.pages.some((item) => item.id === created.page.id), false);
    assert.equal((await fetch(base + created.page.path)).status, 404);

    const copy = fallbackCopy({ name: 'Sầu riêng sấy thăng hoa Yummy', fruit: 'sầu riêng', taste: 'béo ngọt', storage: 'kéo zip', cat: 'thanghoa', form: 'tui' });
    assert.match(copy, /1\. Ăn vô vị gì/);
    assert.match(copy, /Thích thì nhắn Zalo/);
    assert.doesNotMatch(copy, /Ri6/);
    const { fallbackCopyV2 } = await import('./landing-copy.js');
    const next = fallbackCopyV2({ name: 'Mít thái sấy giòn Fresh & Healthy', fruit: 'Mít', cat: 'gion', weight: '100g', form: 'tui' }, 'anvat');
    assert.match(next, /mít sấy Thái/);
    assert.match(next, /Hương vị/);
    assert.match(next, /Phí giao 30\.000đ cho đơn từ 199k\. Đơn từ 300\.000đ được miễn phí giao\./);
    assert.doesNotMatch(next, /Ri6|1\. Ăn vô|Thích thì nhắn Zalo/);
    const words = next.split(/\s+/).filter(Boolean).length;
    assert.ok(words >= 400 && words <= 700, String(words));
    assert.equal(landingReply('ngắn'), '');
    const longEnough = `${['Hương vị', 'Từ trái chín đến túi sấy', 'Thành phần', 'Hạn dùng & bảo quản', 'Thưởng thức ngon hơn', 'Dành cho ai'].join('\n')}\n${'ấm '.repeat(220)}Phí giao 30.000đ cho đơn từ 199k. Đơn từ 300.000đ được miễn phí giao.`;
    assert.ok(landingReply(longEnough).includes('Hương vị'));
    assert.equal(landingReply(`${longEnough} Ri6`), '');
    const adminJs = fs.readFileSync(new URL('../web/js/landing-admin.js', import.meta.url), 'utf8');
    assert.match(adminJs, /Nháp · chưa đăng/);
    assert.match(adminJs, /Đã đăng/);
    assert.match(adminJs, /Gỡ đăng/);
    assert.match(adminJs, /Bấm Đăng trước khi chép link/);
    assert.match(adminJs, /Kiểu nút chia sẻ/);
    assert.match(adminJs, /Chép link \(mặc định\)/);
    assert.match(adminJs, /Đã chép link \$\{label\}/);
    assert.doesNotMatch(adminJs, /Chuyển riêng tư|Riêng tư · chỉ anh xem/);
    assert.match(adminJs, /facebook\.com\/sharer\/sharer\.php/);
    assert.match(adminJs, /fb-messenger:\/\/share\?link=/);
    assert.match(adminJs, /Đã chép link, mở Zalo và dán vào tin nhắn hoặc Nhật ký/);
    assert.match(adminJs, /Đã chép link Instagram\. Mở Instagram, dán vào tiểu sử hoặc sticker link trong Story\./);
    assert.match(adminJs, /execCommand\('copy'\)/);
    assert.match(adminJs, /setSelectionRange/);
    assert.match(adminJs, /aria-live/);
    assert.doesNotMatch(adminJs, /window\.prompt/);
  } finally {
    delete process.env.SEO_INDEXING;
    server.close();
  }
});

test('chữ mới: khách thấy chữ cũ khi Tắt và Thử nghiệm, chữ mới khi Công khai', async () => {
  const { createApp } = await import('./index.js');
  const app = createApp();
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const login = await fetch(base + '/api/admin/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password: 'landing-test-pass' }),
    });
    const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
    const headers = { cookie, 'content-type': 'application/json' };
    const admin = await (await fetch(base + '/api/admin/landings', { headers })).json();
    const fruit = admin.flagships.find((row) => row.productId === 'mang-cut-say-thang-hoa-goodgood');
    const form = fruit.forms.find((item) => item.sku === 'MQ-THMC-100-GG');
    const made = await fetch(base + '/api/admin/landings', {
      method: 'POST',
      headers,
      body: JSON.stringify({ productId: form.productId, sku: form.sku, tone: 'anvat' }),
    });
    const created = await made.json();
    assert.equal(made.status, 201, JSON.stringify(created));
    const stored = created.page.description;
    assert.match(stored, /Thích thì nhắn Zalo/);
    await fetch(base + `/api/admin/landings/${created.page.id}/publish`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ published: true }),
    });
    await fetch(base + '/api/admin/landings/enabled', {
      method: 'POST',
      headers,
      body: JSON.stringify({ enabled: true }),
    });
    const path = created.page.path;

    const off = await (await fetch(base + path)).text();
    assert.match(off, /Thích thì nhắn Zalo/);
    assert.doesNotMatch(off, /<h2>Hương vị<\/h2>|Bản xem thử/);
    const sneak = await (await fetch(base + path + '?xem=v2')).text();
    assert.match(sneak, /Thích thì nhắn Zalo/);
    assert.doesNotMatch(sneak, /<h2>Hương vị<\/h2>|Bản xem thử/);

    await fetch(base + '/api/admin/landings/voice', {
      method: 'POST',
      headers,
      body: JSON.stringify({ voice: 'trial' }),
    });
    const trialPublic = await (await fetch(base + path)).text();
    assert.match(trialPublic, /Thích thì nhắn Zalo/);
    assert.doesNotMatch(trialPublic, /<h2>Hương vị<\/h2>|Bản xem thử/);
    const trialOwner = await (await fetch(base + path, { headers: { cookie } })).text();
    assert.match(trialOwner, /<h2>Hương vị<\/h2>/);
    assert.match(trialOwner, /Bản xem thử — khách chưa thấy/);
    assert.match(trialOwner, /100% Natural/);
    assert.match(trialOwner, /Hạn dùng in trên bao bì, Mộc Quả luôn gửi lô mới/);
    assert.doesNotMatch(trialOwner, /Ri6|Thích thì nhắn Zalo/);
    const trialMeta = trialOwner.match(/<meta name="description" content="([^"]+)"/);
    assert.match(trialMeta[1], /Ăn vô vị/);
    const ownerPreview = await (await fetch(base + path + '?xem=v2', { headers: { cookie } })).text();
    assert.match(ownerPreview, /<h2>Hương vị<\/h2>/);
    assert.match(ownerPreview, /Bản xem thử — khách chưa thấy/);

    await fetch(base + '/api/admin/landings/voice', {
      method: 'POST',
      headers,
      body: JSON.stringify({ voice: 'public' }),
    });
    const open = await (await fetch(base + path)).text();
    assert.match(open, /<h2>Hương vị<\/h2>/);
    assert.match(open, /Anh\/chị muốn nếm thử/);
    assert.doesNotMatch(open, /Bản xem thử|Thích thì nhắn Zalo|Ri6/);
    assert.equal((open.match(/<h1/g) || []).length, 1);
    assert.match(open, /<link rel="canonical"/);
    assert.match(open, /"@type":"Product"/);
    assert.match(open, /"priceCurrency":"VND"/);
    assert.match(open, new RegExp(String(form.price)));
    const openMeta = open.match(/<meta name="description" content="([^"]+)"/);
    assert.ok(openMeta[1].length >= 80 && openMeta[1].length <= 160, openMeta[1]);

    await fetch(base + `/api/admin/landings/${created.page.id}`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ voice: 'v1' }),
    });
    const pinnedOld = await (await fetch(base + path)).text();
    assert.match(pinnedOld, /Thích thì nhắn Zalo/);
    assert.doesNotMatch(pinnedOld, /<h2>Hương vị<\/h2>/);
    const pinnedPeek = await (await fetch(base + path + '?xem=v2', { headers: { cookie } })).text();
    assert.match(pinnedPeek, /<h2>Hương vị<\/h2>/);
    assert.match(pinnedPeek, /Bản xem thử — khách chưa thấy/);

    await fetch(base + '/api/admin/landings/voice', {
      method: 'POST',
      headers,
      body: JSON.stringify({ voice: 'off' }),
    });
    await fetch(base + `/api/admin/landings/${created.page.id}`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ voice: 'v2' }),
    });
    const pinnedNew = await (await fetch(base + path)).text();
    assert.match(pinnedNew, /<h2>Hương vị<\/h2>/);
    assert.doesNotMatch(pinnedNew, /Bản xem thử/);
    assert.match(pinnedNew, /<h2>Ưu đãi &amp; phí giao<\/h2>/);
    assert.match(pinnedNew, /Phí giao 30\.000đ cho đơn từ 199k\. Đơn từ 300\.000đ được miễn phí giao\./);
    const gap = (300000 - form.price).toLocaleString('vi-VN');
    assert.match(pinnedNew, new RegExp(`Thêm ${gap.replace(/\./g, '\\.')}đ nữa là được miễn phí giao`));
    assert.match(pinnedNew, /tiết kiệm [\d.]+đ so với mua từng túi/);
    assert.match(pinnedNew, /Đơn từ 300\.000đ giảm 3%/);
    assert.doesNotMatch(pinnedNew, /<s>/);
    const other = await fetch(base + '/api/admin/landings', {
      method: 'POST',
      headers,
      body: JSON.stringify({ productId: 'sau-rieng-say-thang-hoa-yummy', sku: 'MQ-THSR-105-YM', tone: 'anvat' }),
    });
    const otherPage = await other.json();
    await fetch(base + `/api/admin/landings/${otherPage.page.id}/publish`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ published: true }),
    });
    const otherHtml = await (await fetch(base + otherPage.page.path)).text();
    assert.match(otherHtml, /Thích thì nhắn Zalo/);
    assert.doesNotMatch(otherHtml, /<h2>Hương vị<\/h2>|Ưu đãi &amp; phí giao/);
    await fetch(base + '/api/admin/landings/' + otherPage.page.id, { method: 'DELETE', headers });

    const after = await (await fetch(base + '/api/admin/landings', { headers })).json();
    const row = after.pages.find((item) => item.id === created.page.id);
    assert.equal(row.description, stored);
    await fetch(base + '/api/admin/landings/' + created.page.id, { method: 'DELETE', headers });
    await fetch(base + '/api/admin/landings/enabled', {
      method: 'POST',
      headers,
      body: JSON.stringify({ enabled: false }),
    });
    await fetch(base + '/api/admin/landings/voice', {
      method: 'POST',
      headers,
      body: JSON.stringify({ voice: 'off' }),
    });
  } finally {
    server.close();
  }
});
