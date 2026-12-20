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
    assert.equal(admin.flagships.find((row) => row.productId === 'mit-say-gion').hasBan4, true);
    assert.equal(admin.flagships.find((row) => row.productId === 'sau-rieng-say-thang-hoa-yummy').hasBan4, true);
    const adminPage = await (await fetch(base + '/admin')).text();
    assert.match(adminPage, /\/static\/js\/landing-admin\.js\?v=59/);
    assert.match(adminPage, /\/static\/js\/admin\.js\?v=59/);
    assert.equal((await fetch(base + '/static/js/landing-admin.js?v=59')).status, 200);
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
    assert.match(adminJs, /★ Bản 4 \(mới\)/);
    assert.match(adminJs, /★ Bản mới/);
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
    // Măng cụt đang khuyến mãi đặc biệt 210.000đ (giá gốc 269.000đ): bản chữ cũ vẫn hiện giá gạch + nhãn giảm.
    assert.match(pinnedNew, /<b>210\.000đ<\/b><s>269\.000đ<\/s><span class="kmbadge land__promo">Khuyến mãi đặc biệt · Giảm 59\.000đ<\/span>/);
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

test('mỗi món chủ lực một bài chữ, và chủ shop sửa được chữ mới', async () => {
  const { voiceDocument, SHIP_ANSWER } = await import('./landing-copy.js');
  const { essayIds } = await import('./landing-essays.js');
  const { FLAGSHIP_IDS } = await import('./landing.js');
  for (const id of FLAGSHIP_IDS) assert.ok(essayIds().includes(id), id);
  const seen = new Set();
  const zip = /zip|kéo khóa|kéo kín|kẹp kín|gấp kín|đóng lại/i;
  for (const id of essayIds()) {
    for (const tone of ['anvat', 'tet', 'qua']) {
      const doc = voiceDocument({ id, weight: '100g', brand: 'GoodGood', form: 'tui' }, tone);
      const text = [doc.intro, ...doc.sections.map((section) => `${section.h} ${section.body}`), ...doc.faqs.map((item) => `${item.q} ${item.a}`)].join(' ');
      const words = text.split(/\s+/).filter(Boolean).length;
      assert.ok(words >= 400 && words <= 700, `${id} ${tone} ${words}`);
      assert.equal(doc.sections.map((section) => section.h).join('|'), 'Hương vị|Từ trái chín đến túi sấy|Thành phần|Hạn dùng & bảo quản|Thưởng thức ngon hơn|Dành cho ai');
      assert.equal(doc.faqs.at(-1).a, SHIP_ANSWER);
      assert.ok(doc.meta.length >= 40 && doc.meta.length <= 160, `${id} ${doc.meta.length}`);
      assert.doesNotMatch(text, /Ri6|thần thánh|số 1/);
      assert.doesNotMatch(text, zip);
      assert.match(text, /ăn ngay/i);
      assert.match(text, /ba ngày/);
    }
    const body = voiceDocument({ id, weight: '100g', brand: 'GoodGood' }, 'anvat').sections.map((section) => section.body).join('\n');
    assert.equal(seen.has(body), false, id);
    seen.add(body);
  }
  const mit = JSON.stringify(voiceDocument({ id: 'mit-say-gion', weight: '300g' }, 'anvat'));
  assert.match(mit, /Mít Thái sấy giòn/);
  assert.doesNotMatch(mit, /Mít sấy Thái giòn|mít sấy Thái/);
  assert.doesNotMatch(mit, /95% xoài/);
  const mango = JSON.stringify(voiceDocument({ id: 'xoai-say-deo', weight: '200g' }, 'anvat'));
  assert.match(mango, /Đừng lẫn với túi Cheers\+/);
  const monthong = voiceDocument({ id: 'vz-ym-mt', weight: '~100g', maker: 'viza' }, 'anvat');
  assert.match(monthong.intro, /tạm tính/);
  assert.match(JSON.stringify(monthong), /không có dòng “100% sầu riêng”/);
  const ripe = JSON.stringify(voiceDocument({ id: 'xoai-chin-cay', weight: '250g', maker: 'viza' }, 'anvat'));
  assert.match(ripe, /95% xoài/);
  const airy = JSON.stringify(voiceDocument({ id: 'xoai-say-thang-hoa', weight: '100g', maker: 'viza' }, 'anvat'));
  assert.match(airy, /không có 95% xoài, không có 323 kcal/);
  const generic = voiceDocument({ name: 'Me sấy', cat: 'deo', maker: 'viza', form: 'tui' }, 'anvat');
  const genericText = generic.sections.map((section) => section.body).join(' ');
  assert.doesNotMatch(genericText, zip);
  assert.match(genericText, /ba ngày/);
  const other = voiceDocument({ name: 'Me nhà khác', cat: 'deo', maker: 'khac', storage: 'kéo zip sau khi mở', form: 'tui' }, 'anvat');
  assert.match(other.sections.map((section) => section.body).join(' '), /kéo zip/);

  const { getShopCatalog } = await import('./catalog.js');
  const { isComboProduct } = await import('./promo.js');
  const { landingCopyFor } = await import('./landing.js');
  const shop = getShopCatalog();
  const bannedCombo = /Thập cẩm · nhiều vị|làm từ Thập cẩm/;
  for (const product of shop.products) {
    if (product.hidden) continue;
    if (!isComboProduct(product) && !product.mixed && product.cat !== 'set') continue;
    const doc = landingCopyFor(product, 'anvat');
    const text = [doc.intro, ...doc.sections.map((section) => `${section.h} ${section.body}`)].join(' ');
    assert.doesNotMatch(text, bannedCombo, product.id);
  }
  const pair = landingCopyFor(shop.products.find((item) => item.id === 'vz-gg-cb-xc'), 'anvat');
  const pairText = pair.sections.map((section) => section.body).join(' ');
  assert.match(pairText, /xoài/i);
  assert.match(pairText, /cóc/i);
  assert.match(pairText, /hai túi|một túi xoài/i);
  assert.doesNotMatch(pairText, bannedCombo);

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
    const made = await fetch(base + '/api/admin/landings', {
      method: 'POST',
      headers,
      body: JSON.stringify({ productId: 'thom-say-deo', sku: 'MQ-DTH-080-GG', tone: 'anvat' }),
    });
    const created = await made.json();
    assert.equal(made.status, 201, JSON.stringify(created));
    const stored = created.page.description;
    const voice = await (await fetch(base + `/api/admin/landings/${created.page.id}/voice`, { headers })).json();
    assert.equal(voice.saved, null);
    assert.match(voice.base.intro, /Thơm/);
    const locked = await fetch(base + `/api/admin/landings/${created.page.id}/voice`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    assert.equal(locked.status, 401);
    const foreign = await fetch(base + `/api/admin/landings/${created.page.id}/voice`, {
      method: 'POST',
      headers: { ...headers, origin: 'https://evil.example' },
      body: JSON.stringify(voice.base),
    });
    assert.equal(foreign.status, 403);
    const dirty = await fetch(base + `/api/admin/landings/${created.page.id}/voice`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        ...voice.base,
        intro: '<b>Mộc Quả viết tay</b> dòng thơm',
        meta: voice.base.meta,
      }),
    });
    const saved = await dirty.json();
    assert.equal(dirty.status, 200, JSON.stringify(saved));
    assert.equal(saved.saved.intro, 'Mộc Quả viết tay dòng thơm');
    assert.equal(saved.saved.faqs.at(-1).a, SHIP_ANSWER);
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
    const pub = await (await fetch(base + created.page.path)).text();
    assert.doesNotMatch(pub, /Mộc Quả viết tay/);
    const peek = await (await fetch(base + created.page.path + '?xem=v2', { headers: { cookie } })).text();
    assert.match(peek, /<p>Mộc Quả viết tay dòng thơm<\/p>/);
    const row = (await (await fetch(base + '/api/admin/landings', { headers })).json()).pages.find((item) => item.id === created.page.id);
    assert.equal(row.description, stored);
    const banned = await fetch(base + `/api/admin/landings/${created.page.id}/voice`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ ...voice.base, intro: 'có Ri6 trong chữ' }),
    });
    assert.equal(banned.status, 400);
    await fetch(base + `/api/admin/landings/${created.page.id}/voice`, { method: 'DELETE', headers });
    const again = await (await fetch(base + created.page.path + '?xem=v2', { headers: { cookie } })).text();
    assert.doesNotMatch(again, /Mộc Quả viết tay/);
    assert.match(again, /Thơm chín cắt khoanh/);
    await fetch(base + '/api/admin/landings/' + created.page.id, { method: 'DELETE', headers });
    await fetch(base + '/api/admin/landings/enabled', { method: 'POST', headers, body: JSON.stringify({ enabled: false }) });
  } finally {
    server.close();
  }
});

test('bản 3: chỗ điền không ra trang khách, combo không gọi thập cẩm', async () => {
  const { ban3Document, ban3Ids, applyPlaceholders, PROMPTS } = await import('./landing-ban3.js');
  const { voiceDocument, fallbackCopy } = await import('./landing-copy.js');
  const { FLAGSHIP_IDS } = await import('./landing.js');
  const { getShopCatalog } = await import('./catalog.js');
  assert.deepEqual(ban3Ids(), [...FLAGSHIP_IDS.slice(0, 4), 'coc-say-deo-muoi-ot-goodgood', ...FLAGSHIP_IDS.slice(4)]);
  const shop = getShopCatalog();
  const zip = /zip|kéo khóa|kéo kín|kẹp kín|gấp kín|đóng lại/i;
  const banned = /Thập cẩm · nhiều vị|làm từ Thập cẩm|\bRi6\b|thần thánh|số 1/i;
  const words = (text) => String(text).split(/\s+/).filter(Boolean).length;
  const docWords = (doc) => words([doc.intro, doc.lead, ...doc.sections.map((section) => `${section.h} ${section.body}`), ...doc.faqs.map((item) => `${item.q} ${item.a}`)].join(' '));
  for (const id of ban3Ids()) {
    const product = shop.products.find((item) => item.id === id);
    const facts = {
      id,
      name: product.name,
      weight: product.variants[0].w,
      taste: product.short,
      short: product.short,
      fruit: product.fruitName,
      brand: product.brandName,
      maker: product.maker,
      form: product.mixed || product.comboOf?.length ? 'combo' : 'tui',
    };
    for (const tone of ['anvat', 'tet', 'qua']) {
      const doc = ban3Document(facts, tone);
      const pub = applyPlaceholders(doc, {}, { showMarks: false });
      const own = applyPlaceholders(doc, {}, { showMarks: true });
      const raw = JSON.stringify(doc);
      assert.ok(doc.meta.length >= 40 && doc.meta.length <= 160, `${id} ${doc.meta.length}`);
      assert.ok(docWords(doc) > words(fallbackCopy(facts)), `${id} ngắn hơn chữ cũ`);
      assert.ok(docWords(doc) < docWords(voiceDocument(facts, tone)), `${id} ${tone} dài hơn bản cuốn`);
      assert.doesNotMatch(raw, banned, id);
      assert.doesNotMatch(raw, zip, id);
      assert.match(raw, /ăn ngay/i);
      assert.match(raw, /ba ngày/);
      assert.doesNotMatch(JSON.stringify(pub), /Anh điền/);
      assert.match(JSON.stringify(own), /Anh điền/);
    }
  }
  const mix = ban3Document({
    id: 'combo-khong-co-bai',
    name: 'Combo thử',
    form: 'combo',
    fruit: 'Thập cẩm · nhiều vị',
    maker: 'viza',
    parts: [
      { name: 'Xoài sấy dẻo muối ớt', weight: '100g', qty: 1 },
      { name: 'Mít thái sấy giòn', fruit: 'Mít thái', weight: '300g', qty: 1 },
    ],
  });
  const mixText = JSON.stringify(applyPlaceholders(mix, {}, { showMarks: false }));
  assert.doesNotMatch(mixText, banned);
  assert.match(mixText, /Một túi Xoài sấy dẻo muối ớt/);
  assert.match(mixText, /mít sấy Thái/);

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
    const made = await fetch(base + '/api/admin/landings', {
      method: 'POST',
      headers,
      body: JSON.stringify({ productId: 'sau-rieng-say-thang-hoa-yummy', sku: 'MQ-THSR-105-YM', tone: 'anvat' }),
    });
    const created = await made.json();
    assert.equal(made.status, 201, JSON.stringify(created));
    assert.equal(created.page.edition, 'cuon');
    const id = created.page.id;
    const path = created.page.path;
    await fetch(base + `/api/admin/landings/${id}`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ edition: 'v3' }),
    });
    await fetch(base + `/api/admin/landings/${id}/publish`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ published: true }),
    });
    await fetch(base + '/api/admin/landings/enabled', {
      method: 'POST',
      headers,
      body: JSON.stringify({ enabled: true }),
    });
    const hidden = await (await fetch(base + path)).text();
    assert.match(hidden, /Thích thì nhắn Zalo/);
    assert.doesNotMatch(hidden, /Anh điền|land__lead/);
    const draftPeek = await (await fetch(base + path + '?xem=v2', { headers: { cookie } })).text();
    assert.match(draftPeek, /Anh điền: thời gian giao nội thành và đi tỉnh/);
    assert.match(draftPeek, /Bản xem thử — khách chưa thấy/);
    assert.match(draftPeek, /Mùi còn, nhưng dịu hơn trái vừa bổ/);

    await fetch(base + '/api/admin/landings/voice', {
      method: 'POST',
      headers,
      body: JSON.stringify({ voice: 'public' }),
    });
    const open = await (await fetch(base + path)).text();
    const leadAt = open.indexOf('land__lead');
    const addAt = open.indexOf('id="land-add"');
    const proseAt = open.indexOf('land__prose');
    const lateAt = open.indexOf('land__offer--late');
    assert.ok(leadAt > 0 && leadAt < addAt && addAt < proseAt && proseAt < lateAt);
    assert.match(open, /Mùi còn, nhưng dịu hơn trái vừa bổ/);
    assert.match(open, /<h2>Hương vị<\/h2>/);
    assert.doesNotMatch(open, /Anh điền|Ưu đãi &amp; phí giao|giảm 3%|zip|kéo khóa|Thập cẩm/);
    const ownerOpen = await (await fetch(base + path, { headers: { cookie } })).text();
    assert.doesNotMatch(ownerOpen, /Anh điền/);

    const voice = await (await fetch(base + `/api/admin/landings/${id}/voice`, { headers })).json();
    assert.ok(voice.placeholders.some((item) => item.key === PROMPTS.ship));
    const filled = await fetch(base + `/api/admin/landings/${id}/fills`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ fills: { [PROMPTS.ship]: 'Nội thành thường một ngày, tỉnh thì lâu hơn một chút.' } }),
    });
    assert.equal(filled.status, 200);
    const afterFill = await (await fetch(base + path)).text();
    assert.match(afterFill, /Nội thành thường một ngày/);
    assert.doesNotMatch(afterFill, /Anh điền/);
    const previewLeft = await (await fetch(base + path + '?xem=v2', { headers: { cookie } })).text();
    assert.match(previewLeft, /Nội thành thường một ngày/);
    assert.match(previewLeft, /Anh điền: cách gói chống sốc/);

    await fetch(base + `/api/admin/landings/${id}/voice`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        ...voice.base,
        intro: 'Câu sửa chữ thắng bản ba',
      }),
    });
    const overridden = await (await fetch(base + path)).text();
    assert.match(overridden, /Câu sửa chữ thắng bản ba/);
    assert.doesNotMatch(overridden, /Mùi còn, nhưng dịu hơn trái vừa bổ|Anh điền/);

    await fetch(base + `/api/admin/landings/${id}`, { method: 'DELETE', headers });
    await fetch(base + '/api/admin/landings/voice', {
      method: 'POST',
      headers,
      body: JSON.stringify({ voice: 'off' }),
    });
    await fetch(base + '/api/admin/landings/enabled', {
      method: 'POST',
      headers,
      body: JSON.stringify({ enabled: false }),
    });
  } finally {
    server.close();
  }
});

test('bản 4: chỉ combo xoài cóc, chỗ điền không ra trang khách', async () => {
  const fs = await import('node:fs');
  const { ban4Document, ban4Ids, filledFaqs, renderBan4 } = await import('./landing-ban4.js');
  const { shopContact } = await import('./contact.js');
  const { vnd } = await import('./format.js');
  const { getSettings } = await import('./db.js');
  const { getShopCatalog } = await import('./catalog.js');
  assert.deepEqual(ban4Ids(), ['vz-gg-cb-xc', 'sau-rieng-say-goodgood', 'mit-say-gion', 'mang-cut-say-thang-hoa-goodgood', 'xoai-say-deo-muoi-ot', 'coc-say-deo-muoi-ot-goodgood', 'sau-rieng-say-thang-hoa-yummy', 'sau-rieng-say-thang-hoa-cheers', 'xoai-say-deo', 'thom-say-deo', 'vz-mix-cb-xmi', 'vz-mix-cb-ymmc', 'vz-mix-cb3-thang-hoa', 'vz-mix-cb-ch-mit']);
  const src = fs.readFileSync(new URL('./landing-ban4.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /95000|95\.000|110000|110\.000|30\.000|300\.000|173000|271000|Thập cẩm|luôn gửi lô mới|luôn xuất lô mới|zip|kéo khóa|Ri6/);
  const shell = renderBan4({
    hero: { eyebrow: 'LÔNG MÀY', title: 'Tiêu đề thử', note: 'Ghi chú thử', bullets: ['Viên một'] },
    sections: [{ h: 'Mục thử', body: 'Đoạn thử.', ship: true }],
    faqs: [{ q: 'Hỏi thử?', a: 'Đáp thử.' }],
    close: { h: 'Đặt thử ({price})' },
  }, {
    esc: (value) => String(value),
    priceLabel: '1.000đ',
    strikeLabel: '',
    priceNote: '',
    zalo: 'https://zalo.me/1',
    sku: 'SKU',
    oos: false,
    shipText: 'Phí giao thử.',
    image: '',
    thumbs: '',
  });
  assert.ok(shell.indexOf('LÔNG MÀY') < shell.indexOf('Tiêu đề thử'));
  assert.ok(shell.indexOf('Tiêu đề thử') < shell.indexOf('1.000đ'));
  assert.ok(shell.indexOf('Mục thử') < shell.indexOf('Phí giao thử.'));
  assert.ok(shell.indexOf('Phí giao thử.') < shell.indexOf('Đặt thử (1.000đ)'));
  assert.deepEqual(filledFaqs([
    { q: 'Hỏi thử?', a: 'Đáp thử.' },
    { q: 'Bỏ?', a: '(Anh điền: còn trống)' },
  ]).map((item) => item.q), ['Hỏi thử?']);
  const doc = ban4Document({ id: 'vz-gg-cb-xc' });
  assert.match(doc.hero.title, /Combo xoài muối ớt \+ cóc muối ớt/);
  assert.doesNotMatch(JSON.stringify(doc), /Thập cẩm|zip|kéo khóa|luôn gửi lô mới/);

  const { createApp } = await import('./index.js');
  const app = createApp();
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  const shop = getShopCatalog();
  const product = shop.products.find((item) => item.id === 'vz-gg-cb-xc');
  const price = vnd(product.variants.find((item) => item.sku === 'VZ-GG-CB2XC-200').price);
  const settings = getSettings();
  try {
    const login = await fetch(base + '/api/admin/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password: 'landing-test-pass' }),
    });
    const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
    const headers = { cookie, 'content-type': 'application/json' };
    const made = await fetch(base + '/api/admin/landings', {
      method: 'POST',
      headers,
      body: JSON.stringify({ productId: 'vz-gg-cb-xc', sku: 'VZ-GG-CB2XC-200', tone: 'anvat' }),
    });
    const created = await made.json();
    assert.equal(made.status, 201, JSON.stringify(created));
    assert.ok(created.page.editions.includes('v4'));
    assert.equal(created.page.edition, 'cuon');
    const other = await fetch(base + '/api/admin/landings', {
      method: 'POST',
      headers,
      body: JSON.stringify({ productId: 'sau-rieng-say-thang-hoa-yummy', sku: 'MQ-THSR-105-YM', tone: 'anvat' }),
    });
    const yummy = await other.json();
    assert.equal(yummy.page.editions.includes('v4'), true);
    await fetch(base + `/api/admin/landings/${yummy.page.id}`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ edition: 'v4' }),
    });
    const yummyRow = (await (await fetch(base + '/api/admin/landings', { headers })).json()).pages.find((item) => item.id === yummy.page.id);
    assert.equal(yummyRow.edition, 'v4');

    const id = created.page.id;
    const path = created.page.path;
    await fetch(base + `/api/admin/landings/${id}`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ edition: 'v4' }),
    });
    await fetch(base + `/api/admin/landings/${id}/publish`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ published: true }),
    });
    await fetch(base + '/api/admin/landings/enabled', {
      method: 'POST',
      headers,
      body: JSON.stringify({ enabled: true }),
    });
    const hidden = await (await fetch(base + path)).text();
    assert.match(hidden, /Thích thì nhắn Zalo/);
    assert.doesNotMatch(hidden, /Vì sao combo này|Anh điền/);

    const preview = await (await fetch(base + path + '?xem=v2', { headers: { cookie } })).text();
    const h1 = preview.indexOf('<h1>Combo xoài muối ớt + cóc muối ớt · GoodGood (2 × 100g)</h1>');
    const why = preview.indexOf('Vì sao combo này dễ ăn và tiện mang theo?');
    const inside = preview.indexOf('Bên trong combo gồm những gì?');
    const care = preview.indexOf('Bảo quản &amp; giao nhận');
    const faq = preview.indexOf('Câu hỏi thường gặp');
    const close = preview.indexOf(`Đặt Combo xoài + cóc muối ớt GoodGood (${price})`);
    assert.ok(preview.indexOf('MỘC QUẢ · ĐỒ ĂN VẶT TRÁI CÂY SẤY') < h1);
    assert.ok(h1 < preview.indexOf('Tách riêng 2 túi, không trộn lẫn'));
    assert.ok(preview.indexOf('id="land-add"') < why);
    assert.ok(why < inside && inside < care && care < faq && faq < close);
    assert.match(preview, new RegExp(price.replace(/\./g, '\\.')));
    assert.match(preview, /200g/);
    assert.match(preview, /túi đỏ/);
    assert.match(preview, /xoài/i);
    assert.match(preview, /cóc/i);
    assert.match(preview, new RegExp(shopContact.address.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(preview, new RegExp(vnd(settings.shipFee).replace(/\./g, '\\.')));
    assert.match(preview, new RegExp(`Đơn từ ${vnd(settings.freeShip).replace(/\./g, '\\.')} được miễn phí giao`));
    assert.match(preview, /Anh điền: lô hàng mới\?/);
    assert.match(preview, /ăn ngay/i);
    assert.match(preview, /ba ngày/);
    assert.match(preview, /Bản xem thử — khách chưa thấy/);
    const main = preview.slice(preview.indexOf('<main'), preview.indexOf('</main>'));
    assert.doesNotMatch(main, /<s>|Thập cẩm|zip|kéo khóa|luôn gửi lô mới|luôn xuất lô mới|Ri6/);
    const ld = preview.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert.match(ld[1], /FAQPage/);
    assert.match(ld[1], /Có sang chiết không/);
    assert.match(ld[1], /Mở ăn không hết thì bảo quản sao/);
    assert.match(ld[1], /Đặt hàng ở đâu/);
    assert.doesNotMatch(ld[1], /Anh điền/);

    await fetch(base + '/api/admin/landings/voice', {
      method: 'POST',
      headers,
      body: JSON.stringify({ voice: 'public' }),
    });
    const open = await (await fetch(base + path)).text();
    assert.match(open, /Vì sao combo này dễ ăn và tiện mang theo/);
    assert.doesNotMatch(open, /Thập cẩm|Anh điền|zip|kéo khóa/);
    await fetch(base + '/api/admin/landings/voice', {
      method: 'POST',
      headers,
      body: JSON.stringify({ voice: 'off' }),
    });

    const voice = await (await fetch(base + `/api/admin/landings/${id}/voice`, { headers })).json();
    assert.ok(voice.placeholders.some((item) => item.key === 'lô hàng mới?'));
    await fetch(base + `/api/admin/landings/${id}/voice`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ ...voice.base, intro: 'Câu sửa chữ thắng bản bốn' }),
    });
    const overridden = await (await fetch(base + path + '?xem=v2', { headers: { cookie } })).text();
    assert.match(overridden, /Câu sửa chữ thắng bản bốn/);
    assert.doesNotMatch(overridden, /Combo xoài muối ớt \+ cóc muối ớt · GoodGood \(2 × 100g\)/);

    await fetch(base + `/api/admin/landings/${id}`, { method: 'DELETE', headers });
    await fetch(base + `/api/admin/landings/${yummy.page.id}`, { method: 'DELETE', headers });
    await fetch(base + '/api/admin/landings/voice', { method: 'POST', headers, body: JSON.stringify({ voice: 'off' }) });
    await fetch(base + '/api/admin/landings/enabled', { method: 'POST', headers, body: JSON.stringify({ enabled: false }) });
  } finally {
    server.close();
  }
});

test('bản 4 sầu riêng GoodGood: giá và combo lấy từ danh mục', async () => {
  const { createApp } = await import('./index.js');
  const { getShopCatalog } = await import('./catalog.js');
  const { comboDeals } = await import('./deals.js');
  const { getSettings } = await import('./db.js');
  const { vnd } = await import('./format.js');
  const app = createApp();
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  const shop = getShopCatalog();
  const product = shop.products.find((item) => item.id === 'sau-rieng-say-goodgood');
  const price = product.variants.find((item) => item.sku === 'MQ-GSR-100-GG').price;
  const settings = getSettings();
  const deals = comboDeals(shop).filter((deal) => deal.id === 'vz-mix-cb-msr' || deal.id === 'vz-mix-cb3-hat-sr');
  try {
    const login = await fetch(base + '/api/admin/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password: 'landing-test-pass' }),
    });
    const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
    const headers = { cookie, 'content-type': 'application/json' };
    const made = await fetch(base + '/api/admin/landings', {
      method: 'POST',
      headers,
      body: JSON.stringify({ productId: 'sau-rieng-say-goodgood', sku: 'MQ-GSR-100-GG', tone: 'anvat' }),
    });
    const created = await made.json();
    assert.equal(made.status, 201, JSON.stringify(created));
    assert.ok(created.page.editions.includes('v4'));
    assert.equal(created.page.edition, 'cuon');
    const id = created.page.id;
    const path = created.page.path;
    await fetch(base + `/api/admin/landings/${id}`, { method: 'POST', headers, body: JSON.stringify({ edition: 'v4' }) });
    await fetch(base + `/api/admin/landings/${id}/publish`, { method: 'POST', headers, body: JSON.stringify({ published: true }) });
    await fetch(base + '/api/admin/landings/enabled', { method: 'POST', headers, body: JSON.stringify({ enabled: true }) });
    const hidden = await (await fetch(base + path)).text();
    assert.doesNotMatch(hidden, /Sầu Riêng Sấy Giòn GoodGood 100g \| Béo Thơm/);
    const preview = await (await fetch(base + path + '?xem=v2', { headers: { cookie } })).text();
    assert.match(preview, /<title>Sầu Riêng Sấy Giòn GoodGood 100g \| Béo Thơm, Tiện Lợi - Mộc Quả<\/title>/);
    assert.match(preview, /Sầu riêng sấy giòn GoodGood – Túi 100g \(Viza Food\)/);
    assert.match(preview, new RegExp(vnd(price).replace(/\./g, '\\.')));
    assert.match(preview, /túi 100g \| Giao nhanh từ TP\.HCM/);
    assert.match(preview, /Ưu đãi &amp; Chính sách giao hàng/);
    assert.match(preview, /Hương vị &amp; Trải nghiệm/);
    assert.match(preview, /Phù hợp với ai &amp; Cách thưởng thức/);
    assert.match(preview, /Thành phần, Hạn dùng &amp; Bảo quản/);
    assert.match(preview, new RegExp(vnd(settings.shipFee).replace(/\./g, '\\.')));
    assert.match(preview, new RegExp(vnd(settings.freeShip).replace(/\./g, '\\.')));
    const gap = vnd(settings.freeShip - price);
    if (price < settings.freeShip) assert.match(preview, new RegExp(`Thêm ${gap.replace(/\./g, '\\.')} nữa là được miễn phí giao`));
    assert.match(preview, /giảm 3%/);
    assert.match(preview, /giảm 7%/);
    assert.match(preview, /giảm 12%/);
    assert.equal(deals.length, 2);
    for (const deal of deals) {
      assert.match(preview, new RegExp(deal.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      assert.match(preview, new RegExp(`tiết kiệm ${vnd(deal.save).replace(/\./g, '\\.')}`));
      assert.match(preview, new RegExp(deal.href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    }
    assert.match(preview, /0919 997 283/);
    assert.match(preview, /376\/15 Nguyễn Đình Chiểu/);
    assert.match(preview, /FAQPage/);
    assert.match(preview, /sấy giòn hay sấy thăng hoa/);
    assert.doesNotMatch(preview.slice(preview.indexOf('<main'), preview.indexOf('</main>')), /zip|kéo khóa|Thập cẩm|Ri6|Danh mục không chép|Đừng lấy/);
    await fetch(base + `/api/admin/landings/${id}`, { method: 'DELETE', headers });
    await fetch(base + '/api/admin/landings/enabled', { method: 'POST', headers, body: JSON.stringify({ enabled: false }) });
  } finally {
    server.close();
  }
});

test('bản 4 mít sấy Thái: giá, freeship và bốn combo lấy từ danh mục', async () => {
  const { createApp } = await import('./index.js');
  const { getShopCatalog } = await import('./catalog.js');
  const { comboDeals } = await import('./deals.js');
  const { getSettings } = await import('./db.js');
  const { vnd } = await import('./format.js');
  const app = createApp();
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  const shop = getShopCatalog();
  const product = shop.products.find((item) => item.id === 'mit-say-gion');
  const variant = product.variants.find((item) => item.sku === 'MQ-GMI-300-FH');
  const settings = getSettings();
  const ids = ['vz-mix-cb4-kita-fh', 'vz-mix-cb3-an-vat', 'vz-mix-cb-ch-mit', 'vz-mix-cb-xmi'];
  const deals = comboDeals(shop).filter((deal) => ids.includes(deal.id));
  try {
    const login = await fetch(base + '/api/admin/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password: 'landing-test-pass' }),
    });
    const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
    const headers = { cookie, 'content-type': 'application/json' };
    const made = await fetch(base + '/api/admin/landings', {
      method: 'POST',
      headers,
      body: JSON.stringify({ productId: 'mit-say-gion', sku: variant.sku, tone: 'anvat' }),
    });
    const created = await made.json();
    assert.equal(made.status, 201, JSON.stringify(created));
    assert.ok(created.page.editions.includes('v4'));
    assert.equal(created.page.edition, 'cuon');
    const id = created.page.id;
    const path = created.page.path;
    await fetch(base + `/api/admin/landings/${id}`, { method: 'POST', headers, body: JSON.stringify({ edition: 'v4' }) });
    await fetch(base + `/api/admin/landings/${id}/publish`, { method: 'POST', headers, body: JSON.stringify({ published: true }) });
    await fetch(base + '/api/admin/landings/enabled', { method: 'POST', headers, body: JSON.stringify({ enabled: true }) });
    const hidden = await (await fetch(base + path)).text();
    assert.doesNotMatch(hidden, /Mít Thái Sấy Giòn Fresh/);
    const preview = await (await fetch(base + path + '?xem=v2', { headers: { cookie } })).text();
    assert.match(preview, /<title>Mít Thái Sấy Giòn Fresh &amp; Healthy 300g \| Thơm Ngọt, Giòn Rụm - Mộc Quả<\/title>/);
    assert.match(preview, /Mít Thái sấy giòn Fresh &amp; Healthy – Túi 300g \(Viza Food\)/);
    assert.doesNotMatch(preview.slice(preview.indexOf('<main'), preview.indexOf('</main>')), /Mít sấy Thái giòn|mít sấy Thái/);
    assert.match(preview, new RegExp(vnd(variant.price).replace(/\./g, '\\.')));
    assert.match(preview, /túi 300g \| Giao nhanh từ TP\.HCM/);
    const remain = settings.freeShip - variant.price;
    if (remain > 0) assert.match(preview, new RegExp(`Mua thêm ${vnd(remain).replace(/\./g, '\\.')} để đạt mức freeship ${vnd(settings.freeShip).replace(/\./g, '\\.')}`));
    assert.match(preview, /Ưu đãi &amp; Chính sách giao hàng/);
    assert.match(preview, /Gợi ý ghép combo tiết kiệm/);
    assert.match(preview, /Hương vị &amp; Trải nghiệm/);
    assert.match(preview, /Quy cách &amp; Nguồn gốc/);
    assert.match(preview, /Thành phần, Hạn dùng &amp; Bảo quản/);
    assert.match(preview, /Jackfruit Chips/);
    assert.match(preview, /giảm 3%/);
    assert.match(preview, /giảm 12%/);
    assert.equal(deals.length, 4);
    for (const deal of deals) {
      assert.match(preview, new RegExp(deal.name.replace(/&/g, '&amp;').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      assert.match(preview, new RegExp(`tiết kiệm ${vnd(deal.save).replace(/\./g, '\\.')}`));
      assert.match(preview, new RegExp(deal.href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    }
    assert.match(preview, /0919 997 283/);
    assert.match(preview, /376\/15 Nguyễn Đình Chiểu/);
    assert.match(preview, /FAQPage/);
    assert.match(preview, /bao bì vàng cũ/);
    assert.doesNotMatch(preview.slice(preview.indexOf('<main'), preview.indexOf('</main>')), /zip|kéo khóa|Thập cẩm|Ri6|Danh mục ghi|Shop không hẹn|Mộc Quả không ghi vườn/);
    await fetch(base + `/api/admin/landings/${id}`, { method: 'DELETE', headers });
    await fetch(base + '/api/admin/landings/enabled', { method: 'POST', headers, body: JSON.stringify({ enabled: false }) });
  } finally {
    server.close();
  }
});

test('combo Yummy măng cụt: chữ sạch, link túi lẻ và phí giao động', async () => {
  const { createApp } = await import('./index.js');
  const { getShopCatalog } = await import('./catalog.js');
  const { getSettings } = await import('./db.js');
  const { vnd } = await import('./format.js');
  const { shopContact } = await import('./contact.js');
  const app = createApp();
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  const shop = getShopCatalog();
  const combo = shop.products.find((item) => item.id === 'vz-mix-cb-ymmc');
  const yummy = shop.products.find((item) => item.id === 'sau-rieng-say-thang-hoa-yummy');
  const settings = getSettings();
  try {
    assert.ok(yummy.variants.some((item) => item.sku === 'MQ-THSR-105-YM' && item.w === '105g'));
    const login = await fetch(base + '/api/admin/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password: 'landing-test-pass' }),
    });
    const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
    const headers = { cookie, 'content-type': 'application/json' };
    const made = await fetch(base + '/api/admin/landings', {
      method: 'POST',
      headers,
      body: JSON.stringify({ productId: combo.id, sku: combo.variants[0].sku, tone: 'anvat' }),
    });
    const created = await made.json();
    assert.equal(made.status, 201, JSON.stringify(created));
    const id = created.page.id;
    const path = created.page.path;
    await fetch(base + `/api/admin/landings/${id}/publish`, { method: 'POST', headers, body: JSON.stringify({ published: true }) });
    await fetch(base + '/api/admin/landings/enabled', { method: 'POST', headers, body: JSON.stringify({ enabled: true }) });
    const preview = await (await fetch(base + path + '?xem=v2', { headers: { cookie } })).text();
    const main = preview.slice(preview.indexOf('<main'), preview.indexOf('</main>'));
    assert.match(main, /hai túi nguyên bản đóng gói riêng/);
    assert.match(main, /100% Natural, No Additives, Cholesterol Free, 100% Fresh Fruit và Halal/);
    assert.match(main, /Hai túi có trộn chung hay đóng gói riêng\?/);
    assert.match(main, /Hạn dùng của hai túi có giống nhau không\?/);
    assert.match(main, /Phí giao hàng tính thế nào\?/);
    assert.match(main, new RegExp(`Đơn từ ${vnd(settings.giftMin).replace(/\./g, '\\.')} phí ship ${vnd(settings.shipFee).replace(/\./g, '\\.')}`));
    assert.match(main, new RegExp(`Đơn từ ${vnd(settings.freeShip).replace(/\./g, '\\.')} được miễn phí giao hàng`));
    assert.match(main, /<a href="\/san-pham\/sau-rieng-say-thang-hoa-yummy">Thử túi lẻ Sầu riêng sấy thăng hoa Yummy<\/a>/);
    assert.match(main, new RegExp(`zalo\\.me/${shopContact.phones[0].tel}`));
    assert.doesNotMatch(main, /\[\[|không bịa 100%|không chép thành phần|Danh mục Yummy không/);
    assert.doesNotMatch(main, /<a href="\/san-pham\/sau-rieng-say-thang-hoa-yummy">[^<]*<\/a>[^<]*\[\[/);
    await fetch(base + `/api/admin/landings/${id}`, { method: 'DELETE', headers });
    await fetch(base + '/api/admin/landings/enabled', { method: 'POST', headers, body: JSON.stringify({ enabled: false }) });
  } finally {
    server.close();
  }
});

test('bản 4 măng cụt GoodGood: giá, freeship và ba combo lấy từ danh mục', async () => {
  const { createApp } = await import('./index.js');
  const { getShopCatalog } = await import('./catalog.js');
  const { comboDeals } = await import('./deals.js');
  const { getSettings } = await import('./db.js');
  const { vnd } = await import('./format.js');
  const app = createApp();
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  const shop = getShopCatalog();
  const product = shop.products.find((item) => item.id === 'mang-cut-say-thang-hoa-goodgood');
  const variant = product.variants.find((item) => item.sku === 'MQ-THMC-100-GG');
  const settings = getSettings();
  const ids = ['vz-mix-cb3-thang-hoa', 'vz-mix-cb-ymmcmo', 'combo-xoai-mangcut-saurieng'];
  const deals = ids.map((id) => {
    const hits = comboDeals(shop).filter((deal) => deal.id === id && deal.slots.some((slot) => slot.accept.has(variant.sku)));
    return hits.find((deal) => deal.isDefault) || hits[0];
  });
  try {
    // Combo 3 vị xoài + măng cụt + sầu riêng F&H không còn rẻ hơn mua lẻ khi măng cụt giảm còn 210.000đ, nên không còn là gợi ý tiết kiệm.
    // Combo 3 túi Yummy + muối ớt + măng cụt cũng không còn rẻ hơn mua lẻ khi sầu riêng Yummy giảm còn 169.000đ.
    assert.equal(deals.filter(Boolean).length, 1);
    assert.equal(deals[0].id, 'vz-mix-cb3-thang-hoa');
    assert.equal(deals[1], undefined);
    assert.equal(deals[2], undefined);
    const login = await fetch(base + '/api/admin/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password: 'landing-test-pass' }),
    });
    const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
    const headers = { cookie, 'content-type': 'application/json' };
    const admin = await (await fetch(base + '/api/admin/landings', { headers })).json();
    assert.equal(admin.flagships.find((row) => row.productId === product.id)?.hasBan4 ?? true, true);
    const made = await fetch(base + '/api/admin/landings', {
      method: 'POST',
      headers,
      body: JSON.stringify({ productId: product.id, sku: variant.sku, tone: 'anvat' }),
    });
    const created = await made.json();
    assert.equal(made.status, 201, JSON.stringify(created));
    assert.ok(created.page.editions.includes('v4'));
    const id = created.page.id;
    const path = created.page.path;
    await fetch(base + `/api/admin/landings/${id}`, { method: 'POST', headers, body: JSON.stringify({ edition: 'v4' }) });
    await fetch(base + `/api/admin/landings/${id}/publish`, { method: 'POST', headers, body: JSON.stringify({ published: true }) });
    await fetch(base + '/api/admin/landings/enabled', { method: 'POST', headers, body: JSON.stringify({ enabled: true }) });
    const hidden = await (await fetch(base + path)).text();
    assert.doesNotMatch(hidden, /Măng Cụt Sấy Thăng Hoa GoodGood 100g/);
    const preview = await (await fetch(base + path + '?xem=v2', { headers: { cookie } })).text();
    assert.match(preview, /<title>Măng Cụt Sấy Thăng Hoa GoodGood 100g \| Giòn Xốp, Chua Thanh - Mộc Quả<\/title>/);
    assert.match(preview, /Măng cụt sấy thăng hoa GoodGood – Túi 100g/);
    assert.match(preview, new RegExp(vnd(variant.price).replace(/\./g, '\\.')));
    const remain = settings.freeShip - variant.price;
    if (remain > 0) assert.match(preview, new RegExp(`Chỉ cần thêm ${vnd(remain).replace(/\./g, '\\.')} nữa là đạt đơn ${vnd(settings.freeShip).replace(/\./g, '\\.')}`));
    assert.match(preview, /Ưu đãi &amp; Chính sách giao hàng/);
    assert.match(preview, /Gợi ý ghép combo/);
    assert.match(preview, /Hương vị &amp; Trải nghiệm/);
    assert.match(preview, /Từ trái chín đến túi sấy/);
    assert.match(preview, /Thành phần &amp; Thông tin nhãn/);
    assert.match(preview, /Hạn dùng &amp; Bảo quản/);
    assert.match(preview, /Phù hợp với ai &amp; Cách thưởng thức/);
    assert.match(preview, /Halal/);
    assert.match(preview, /giảm 3%/);
    assert.match(preview, /giảm 12%/);
    for (const deal of deals.filter(Boolean)) {
      assert.match(preview, new RegExp(deal.name.replace(/&/g, '&amp;').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      assert.match(preview, new RegExp(`tiết kiệm ${vnd(deal.save).replace(/\./g, '\\.')}`));
      assert.match(preview, new RegExp(deal.href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    }
    assert.equal((preview.match(/Combo 3 vị: xoài sấy dẻo/g) || []).length, 0);
    assert.match(preview, /Phí giao hàng tính thế nào\?/);
    assert.match(preview, new RegExp(`Đơn từ ${vnd(settings.giftMin).replace(/\./g, '\\.')} phí ship ${vnd(settings.shipFee).replace(/\./g, '\\.')}`));
    assert.match(preview, /0919 997 283/);
    assert.match(preview, /376\/15 Nguyễn Đình Chiểu/);
    assert.match(preview, /FAQPage/);
    assert.doesNotMatch(preview.slice(preview.indexOf('<main'), preview.indexOf('</main>')), /zip|kéo khóa|Thập cẩm|Ri6|Danh mục tả|không ví với kẹo|danh mục đã chép/);
    await fetch(base + `/api/admin/landings/${id}`, { method: 'DELETE', headers });
    await fetch(base + '/api/admin/landings/enabled', { method: 'POST', headers, body: JSON.stringify({ enabled: false }) });
  } finally {
    server.close();
  }
});

test('bản 4 xoài muối ớt Fresh & Healthy: giá, freeship và combo 100g lấy từ danh mục', async () => {
  const { createApp } = await import('./index.js');
  const { getShopCatalog } = await import('./catalog.js');
  const { comboDeals } = await import('./deals.js');
  const { getSettings } = await import('./db.js');
  const { vnd } = await import('./format.js');
  const app = createApp();
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  const shop = getShopCatalog();
  const product = shop.products.find((item) => item.id === 'xoai-say-deo-muoi-ot');
  const variant = product.variants.find((item) => item.sku === 'MQ-DXM-100-FHR');
  const other = product.variants.find((item) => item.sku === 'MQ-DXM-200-FHR');
  const settings = getSettings();
  const deals = comboDeals(shop).filter((deal) => deal.id === 'vz-mix-cb4-kita-fh' && deal.slots.some((slot) => slot.accept.has(variant.sku)));
  const deal = deals.find((item) => item.isDefault) || deals[0];
  try {
    assert.ok(deal);
    assert.equal(deal.slots.some((slot) => slot.accept.has(other.sku)), false);
    const login = await fetch(base + '/api/admin/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password: 'landing-test-pass' }),
    });
    const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
    const headers = { cookie, 'content-type': 'application/json' };
    const admin = await (await fetch(base + '/api/admin/landings', { headers })).json();
    assert.equal(admin.flagships.find((row) => row.productId === product.id)?.hasBan4 ?? true, true);
    const made = await fetch(base + '/api/admin/landings', {
      method: 'POST',
      headers,
      body: JSON.stringify({ productId: product.id, sku: variant.sku, tone: 'anvat' }),
    });
    const created = await made.json();
    assert.equal(made.status, 201, JSON.stringify(created));
    assert.ok(created.page.editions.includes('v4'));
    const id = created.page.id;
    const path = created.page.path;
    await fetch(base + `/api/admin/landings/${id}`, { method: 'POST', headers, body: JSON.stringify({ edition: 'v4' }) });
    await fetch(base + `/api/admin/landings/${id}/publish`, { method: 'POST', headers, body: JSON.stringify({ published: true }) });
    await fetch(base + '/api/admin/landings/enabled', { method: 'POST', headers, body: JSON.stringify({ enabled: true }) });
    const hidden = await (await fetch(base + path)).text();
    assert.doesNotMatch(hidden, /Xoài Sấy Dẻo Muối Ớt Fresh/);
    const preview = await (await fetch(base + path + '?xem=v2', { headers: { cookie } })).text();
    assert.match(preview, /<title>Xoài Sấy Dẻo Muối Ớt Fresh &amp; Healthy 100g \| Chua Ngọt Cay Nhẹ - Mộc Quả<\/title>/);
    assert.match(preview, /Xoài sấy dẻo muối ớt Fresh &amp; Healthy – Túi 100g/);
    assert.match(preview, new RegExp(vnd(variant.price).replace(/\./g, '\\.')));
    assert.match(preview, /túi 100g \| Giao nhanh từ TP\.HCM/);
    const remain = settings.freeShip - variant.price;
    if (remain > 0) assert.match(preview, new RegExp(`Mua thêm ${vnd(remain).replace(/\./g, '\\.')} \\(hoặc ghép combo\\) để đạt mốc miễn phí giao hàng ${vnd(settings.freeShip).replace(/\./g, '\\.')}`));
    assert.match(preview, /Ưu đãi &amp; Chính sách giao hàng/);
    assert.match(preview, /Gợi ý ghép combo/);
    assert.match(preview, /Hương vị &amp; Trải nghiệm/);
    assert.match(preview, /Từ trái chín đến túi sấy/);
    assert.match(preview, /Thành phần &amp; Thông tin nhãn/);
    assert.match(preview, /Hạn dùng &amp; Bảo quản/);
    assert.match(preview, /Hợp với ai &amp; Cách thưởng thức/);
    assert.match(preview, /giảm 3%/);
    assert.match(preview, /giảm 12%/);
    assert.match(preview, new RegExp(deal.name.replace(/&/g, '&amp;').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(preview, new RegExp(`tiết kiệm ${vnd(deal.save).replace(/\./g, '\\.')}`));
    assert.match(preview, new RegExp(deal.href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(preview, /Độ cay có gắt không\?/);
    assert.match(preview, /Khác gì xoài sấy dẻo thường\?/);
    assert.match(preview, /Phí giao hàng tính thế nào\?/);
    assert.match(preview, /0919 997 283/);
    assert.match(preview, /376\/15 Nguyễn Đình Chiểu/);
    assert.match(preview, /FAQPage/);
    assert.doesNotMatch(preview.slice(preview.indexOf('<main'), preview.indexOf('</main>')), /zip|kéo khóa|Thập cẩm|Ri6|Shop không bịa|Không có tên vườn|thang độ cay|Danh mục không chấm/);
    await fetch(base + `/api/admin/landings/${id}`, { method: 'DELETE', headers });

    const made200 = await fetch(base + '/api/admin/landings', {
      method: 'POST',
      headers,
      body: JSON.stringify({ productId: product.id, sku: other.sku, tone: 'anvat' }),
    });
    const created200 = await made200.json();
    assert.equal(made200.status, 201, JSON.stringify(created200));
    await fetch(base + `/api/admin/landings/${created200.page.id}`, { method: 'POST', headers, body: JSON.stringify({ edition: 'v4' }) });
    const preview200 = await (await fetch(base + created200.page.path + '?xem=v2', { headers: { cookie } })).text();
    assert.match(preview200, /Túi 200g/);
    assert.match(preview200, new RegExp(vnd(other.price).replace(/\./g, '\\.')));
    assert.doesNotMatch(preview200.slice(preview200.indexOf('<main'), preview200.indexOf('</main>')), /Combo 4 túi: sầu riêng KITA/);
    await fetch(base + `/api/admin/landings/${created200.page.id}`, { method: 'DELETE', headers });
    await fetch(base + '/api/admin/landings/enabled', { method: 'POST', headers, body: JSON.stringify({ enabled: false }) });
  } finally {
    server.close();
  }
});

test('bản 4 cóc muối ớt GoodGood: giá, freeship và combo lấy từ danh mục', async () => {
  const { createApp } = await import('./index.js');
  const { getShopCatalog } = await import('./catalog.js');
  const { comboDeals } = await import('./deals.js');
  const { getSettings } = await import('./db.js');
  const { vnd } = await import('./format.js');
  const app = createApp();
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  const shop = getShopCatalog();
  const product = shop.products.find((item) => item.id === 'coc-say-deo-muoi-ot-goodgood');
  const red = product.variants.find((item) => item.sku === 'VZ-GG-COC-100');
  const green = product.variants.find((item) => item.sku === 'MQ-DCM-080-GG');
  const settings = getSettings();
  const deals = comboDeals(shop).filter((deal) => deal.id === 'vz-gg-cb-xc' && deal.slots.some((slot) => slot.accept.has(red.sku)));
  const deal = deals.find((item) => item.isDefault) || deals[0];
  try {
    assert.ok(deal);
    assert.equal(deal.slots.some((slot) => slot.accept.has(green.sku)), false);
    const login = await fetch(base + '/api/admin/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password: 'landing-test-pass' }),
    });
    const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
    const headers = { cookie, 'content-type': 'application/json' };
    const made = await fetch(base + '/api/admin/landings', {
      method: 'POST',
      headers,
      body: JSON.stringify({ productId: product.id, sku: red.sku, tone: 'anvat' }),
    });
    const created = await made.json();
    assert.equal(made.status, 201, JSON.stringify(created));
    assert.ok(created.page.editions.includes('v4'));
    const id = created.page.id;
    const path = created.page.path;
    await fetch(base + `/api/admin/landings/${id}`, { method: 'POST', headers, body: JSON.stringify({ edition: 'v4' }) });
    await fetch(base + `/api/admin/landings/${id}/publish`, { method: 'POST', headers, body: JSON.stringify({ published: true }) });
    await fetch(base + '/api/admin/landings/enabled', { method: 'POST', headers, body: JSON.stringify({ enabled: true }) });
    const hidden = await (await fetch(base + path)).text();
    assert.doesNotMatch(hidden, /Cóc Sấy Dẻo Muối Ớt GoodGood 100g/);
    const preview = await (await fetch(base + path + '?xem=v2', { headers: { cookie } })).text();
    assert.match(preview, /<title>Cóc Sấy Dẻo Muối Ớt GoodGood 100g \| Chua Thanh, Giòn Sần - Mộc Quả<\/title>/);
    assert.match(preview, /Cóc sấy dẻo muối ớt GoodGood – Túi 100g/);
    assert.match(preview, new RegExp(vnd(red.price).replace(/\./g, '\\.')));
    assert.match(preview, /túi đỏ 100g \| Giao từ TP\.HCM/);
    const remain = settings.freeShip - red.price;
    if (remain > 0) assert.match(preview, new RegExp(`Mua thêm ${vnd(remain).replace(/\./g, '\\.')} để đạt đơn ${vnd(settings.freeShip).replace(/\./g, '\\.')} miễn phí giao hàng`));
    assert.match(preview, /Ưu đãi &amp; phí giao/);
    assert.match(preview, /Hương vị &amp; trải nghiệm/);
    assert.match(preview, /Quy cách &amp; thành phần/);
    assert.match(preview, /Bảo quản/);
    assert.match(preview, /Hợp với ai/);
    assert.match(preview, /giảm 3%/);
    assert.match(preview, /giảm 12%/);
    assert.match(preview, new RegExp(deal.name.replace(/&/g, '&amp;').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(preview, new RegExp(`tiết kiệm ${vnd(deal.save).replace(/\./g, '\\.')}`));
    assert.match(preview, new RegExp(deal.href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(preview, /Túi xanh 80g và túi đỏ 100g có khác vị không\?/);
    assert.match(preview, /Bao bì có ghi Halal không\?/);
    assert.match(preview, /Phí giao thế nào\?/);
    assert.match(preview, /0919 997 283/);
    assert.match(preview, /376\/15 Nguyễn Đình Chiểu/);
    assert.match(preview, /FAQPage/);
    assert.doesNotMatch(preview.slice(preview.indexOf('<main'), preview.indexOf('</main>')), /zip|kéo khóa|Thập cẩm|Ri6|Danh mục tả đúng vậy|Không đo độ cay|Không có vườn|Đừng lấy bảng me|Không có số tháng|Shop không bịa/);
    await fetch(base + `/api/admin/landings/${id}`, { method: 'DELETE', headers });

    const made80 = await fetch(base + '/api/admin/landings', {
      method: 'POST',
      headers,
      body: JSON.stringify({ productId: product.id, sku: green.sku, tone: 'anvat' }),
    });
    const created80 = await made80.json();
    assert.equal(made80.status, 201, JSON.stringify(created80));
    await fetch(base + `/api/admin/landings/${created80.page.id}`, { method: 'POST', headers, body: JSON.stringify({ edition: 'v4' }) });
    const preview80 = await (await fetch(base + created80.page.path + '?xem=v2', { headers: { cookie } })).text();
    assert.match(preview80, /Túi 80g/);
    assert.match(preview80, /túi xanh 80g/);
    assert.match(preview80, new RegExp(vnd(green.price).replace(/\./g, '\\.')));
    assert.doesNotMatch(preview80.slice(preview80.indexOf('<main'), preview80.indexOf('</main>')), /Combo xoài muối ớt \+ cóc muối ớt/);
    await fetch(base + `/api/admin/landings/${created80.page.id}`, { method: 'DELETE', headers });
    await fetch(base + '/api/admin/landings/enabled', { method: 'POST', headers, body: JSON.stringify({ enabled: false }) });
  } finally {
    server.close();
  }
});

test('bản 4 sầu riêng Yummy: giá, freeship và combo lấy từ danh mục', async () => {
  const { createApp } = await import('./index.js');
  const { getShopCatalog } = await import('./catalog.js');
  const { comboDeals } = await import('./deals.js');
  const { getSettings } = await import('./db.js');
  const { vnd } = await import('./format.js');
  const app = createApp();
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  const shop = getShopCatalog();
  const product = shop.products.find((item) => item.id === 'sau-rieng-say-thang-hoa-yummy');
  const variant = product.variants.find((item) => item.sku === 'MQ-THSR-105-YM');
  const settings = getSettings();
  const ids = ['vz-mix-cb-ymo', 'vz-mix-cb-ymmc', 'vz-mix-cb-ymmcmo', 'vz-mix-cb3-thang-hoa', 'vz-ym-cb-sr'];
  const deals = ids.map((id) => {
    const hits = comboDeals(shop).filter((deal) => deal.id === id && deal.slots.some((slot) => slot.accept.has(variant.sku)));
    return hits.find((deal) => deal.isDefault) || hits[0];
  });
  try {
    // Sầu riêng Yummy lẻ đang khuyến mãi 169.000đ: combo Yummy + muối ớt, combo 3 túi Yummy + muối ớt + măng cụt và combo đôi Yummy không còn rẻ hơn mua lẻ.
    assert.equal(deals.filter(Boolean).length, 2);
    assert.deepEqual(deals.map((d) => d?.id), [undefined, 'vz-mix-cb-ymmc', undefined, 'vz-mix-cb3-thang-hoa', undefined]);
    const login = await fetch(base + '/api/admin/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password: 'landing-test-pass' }),
    });
    const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
    const headers = { cookie, 'content-type': 'application/json' };
    const admin = await (await fetch(base + '/api/admin/landings', { headers })).json();
    assert.equal(admin.flagships.find((row) => row.productId === product.id)?.hasBan4, true);
    const made = await fetch(base + '/api/admin/landings', {
      method: 'POST',
      headers,
      body: JSON.stringify({ productId: product.id, sku: variant.sku, tone: 'qua' }),
    });
    const created = await made.json();
    assert.equal(made.status, 201, JSON.stringify(created));
    assert.ok(created.page.editions.includes('v4'));
    const id = created.page.id;
    const path = created.page.path;
    await fetch(base + `/api/admin/landings/${id}`, { method: 'POST', headers, body: JSON.stringify({ edition: 'v4' }) });
    await fetch(base + `/api/admin/landings/${id}/publish`, { method: 'POST', headers, body: JSON.stringify({ published: true }) });
    await fetch(base + '/api/admin/landings/enabled', { method: 'POST', headers, body: JSON.stringify({ enabled: true }) });
    const hidden = await (await fetch(base + path)).text();
    assert.doesNotMatch(hidden, /Sầu Riêng Sấy Thăng Hoa Yummy 105g/);
    const preview = await (await fetch(base + path + '?xem=v2', { headers: { cookie } })).text();
    assert.match(preview, /<title>Sầu Riêng Sấy Thăng Hoa Yummy 105g \| Giòn Xốp Tan Nhẹ - Mộc Quả<\/title>/);
    assert.match(preview, /Sầu riêng sấy thăng hoa Yummy – Túi 105g/);
    assert.match(preview, new RegExp(vnd(variant.price).replace(/\./g, '\\.')));
    assert.match(preview, /túi 105g \| Giao từ TP\.HCM/);
    const remain = settings.freeShip - variant.price;
    if (remain > 0) assert.match(preview, new RegExp(`Thêm ${vnd(remain).replace(/\./g, '\\.')} \\(hoặc ghép combo\\) là đạt đơn ${vnd(settings.freeShip).replace(/\./g, '\\.')} miễn phí giao`));
    assert.match(preview, /Ưu đãi &amp; phí giao/);
    assert.match(preview, /Hương vị &amp; trải nghiệm/);
    assert.match(preview, /Quy cách &amp; thành phần/);
    assert.match(preview, /Bảo quản/);
    assert.match(preview, /Hợp với ai/);
    assert.match(preview, /giảm 3%/);
    assert.match(preview, /giảm 12%/);
    for (const deal of deals.filter(Boolean)) {
      assert.match(preview, new RegExp(deal.name.replace(/&/g, '&amp;').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      assert.match(preview, new RegExp(`tiết kiệm ${vnd(deal.save).replace(/\./g, '\\.')}`));
      assert.match(preview, new RegExp(deal.href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    }
    assert.match(preview, /Mùi có nồng như sầu riêng tươi không\?/);
    assert.match(preview, /Xem thành phần và hạn dùng ở đâu\?/);
    assert.match(preview, /Phí giao thế nào\?/);
    assert.match(preview, /0919 997 283/);
    assert.match(preview, /376\/15 Nguyễn Đình Chiểu/);
    assert.match(preview, /FAQPage/);
    assert.doesNotMatch(preview.slice(preview.indexOf('<main'), preview.indexOf('</main>')), /zip|kéo khóa|Thập cẩm|Ri6|Danh mục shop ghi|Không bịa vùng|không chép dòng thành phần|Shop không bịa/);
    await fetch(base + `/api/admin/landings/${id}`, { method: 'DELETE', headers });
    await fetch(base + '/api/admin/landings/enabled', { method: 'POST', headers, body: JSON.stringify({ enabled: false }) });
  } finally {
    server.close();
  }
});

test('bản 4 sáu trang còn lại: giá, freeship và combo lấy từ danh mục', async () => {
  const { createApp } = await import('./index.js');
  const { getShopCatalog } = await import('./catalog.js');
  const { comboDeals } = await import('./deals.js');
  const { vnd } = await import('./format.js');
  const app = createApp();
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  const shop = getShopCatalog();
  const pages = [
    { id: 'sau-rieng-say-thang-hoa-cheers', sku: 'MQ-THSR-110-CH', title: /Sầu Riêng Sấy Thăng Hoa Cheers\+ 105g/, comboIds: ['vz-mix-cb-ch-mit'] },
    { id: 'xoai-say-deo', sku: 'MQ-DXO-200-FHX', title: /Xoài Sấy Dẻo Fresh &amp; Healthy 200g/, comboIds: ['vz-mix-cb-xmi', 'combo-xoai-mangcut-saurieng', 'vz-mix-cb3-an-vat'] },
    { id: 'thom-say-deo', sku: 'MQ-DTH-080-GG', title: /Thơm Sấy Dẻo 80g/, comboIds: ['vz-mix-cb-xth', 'vz-gg-cb3-deo'] },
    { id: 'vz-mix-cb-xmi', sku: 'VZ-MIX-CB2XMI-500', title: /Combo Mít Thái Sấy Giòn/, comboIds: [] },
    { id: 'vz-mix-cb-ymmc', sku: 'VZ-MIX-CB2YMC-205', title: /Combo Sầu Riêng Yummy/, comboIds: [] },
    { id: 'vz-mix-cb3-thang-hoa', sku: 'VZ-MIX-CB3TH-315', title: /Combo Quà 3 Vị Sấy Thăng Hoa/, comboIds: [] },
    { id: 'vz-mix-cb-ch-mit', sku: 'VZ-MIX-CB2CM-305', title: /Combo Sầu Riêng Cheers\+/, comboIds: [] },
  ];
  try {
    const login = await fetch(base + '/api/admin/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password: 'landing-test-pass' }),
    });
    const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
    const headers = { cookie, 'content-type': 'application/json' };
    await fetch(base + '/api/admin/landings/enabled', { method: 'POST', headers, body: JSON.stringify({ enabled: true }) });
    for (const spec of pages) {
      const product = shop.products.find((item) => item.id === spec.id);
      const variant = product.variants.find((item) => item.sku === spec.sku);
      const made = await fetch(base + '/api/admin/landings', {
        method: 'POST',
        headers,
        body: JSON.stringify({ productId: spec.id, sku: spec.sku, tone: 'qua' }),
      });
      const created = await made.json();
      assert.equal(made.status, 201, JSON.stringify(created));
      assert.ok(created.page.editions.includes('v4'), spec.id);
      await fetch(base + `/api/admin/landings/${created.page.id}`, { method: 'POST', headers, body: JSON.stringify({ edition: 'v4' }) });
      await fetch(base + `/api/admin/landings/${created.page.id}/publish`, { method: 'POST', headers, body: JSON.stringify({ published: true }) });
      const hidden = await (await fetch(base + created.page.path)).text();
      assert.doesNotMatch(hidden, spec.title);
      const preview = await (await fetch(base + created.page.path + '?xem=v2', { headers: { cookie } })).text();
      const main = preview.slice(preview.indexOf('<main'), preview.indexOf('</main>'));
      assert.match(preview, spec.title);
      assert.match(preview, new RegExp(vnd(variant.price).replace(/\./g, '\\.')));
      assert.match(main, /Ưu đãi &amp; phí giao/);
      assert.match(main, /Hương vị &amp; trải nghiệm/);
      assert.match(main, /Quy cách &amp; thành phần/);
      assert.match(main, /Bảo quản/);
      assert.match(main, /Hợp với ai/);
      assert.match(main, /giảm 3%/);
      assert.match(main, /giảm 12%/);
      assert.match(preview, /FAQPage/);
      assert.match(preview, /0919 997 283/);
      assert.match(preview, /376\/15 Nguyễn Đình Chiểu/);
      assert.doesNotMatch(main, /zip|kéo khóa|Thập cẩm|Ri6|Danh mục không chép|Không bịa|Shop không bịa|Danh mục ghi đúng/);
      if (spec.comboIds.length) {
        for (const comboId of spec.comboIds) {
          const hits = comboDeals(shop).filter((deal) => deal.id === comboId && deal.slots.some((slot) => slot.accept.has(spec.sku)));
          const deal = hits.find((item) => item.isDefault) || hits[0];
          // Combo 3 vị xoài + măng cụt + sầu riêng F&H không còn rẻ hơn mua lẻ khi măng cụt giảm còn 210.000đ: không gợi ý nữa.
          if (comboId === 'combo-xoai-mangcut-saurieng' && !deal) {
            assert.doesNotMatch(main, /href="\/san-pham\/combo-xoai-mangcut-saurieng"/);
            continue;
          }
          assert.ok(deal, `${spec.id} ${comboId}`);
          assert.match(main, new RegExp(deal.href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
          assert.match(main, new RegExp(`tiết kiệm ${vnd(deal.save).replace(/\./g, '\\.')}`));
        }
      } else {
        const deal = comboDeals(shop).find((item) => item.id === spec.id && item.sku === spec.sku);
        assert.ok(deal?.save > 0, spec.id);
        if (['vz-mix-cb-ymmc', 'vz-mix-cb3-thang-hoa'].includes(spec.id)) assert.match(main, new RegExp(`So với mua từng túi \\(${vnd(deal.sum).replace(/\./g, '\\.')}\\), combo tiết kiệm ${vnd(deal.save).replace(/\./g, '\\.')}`));
        else assert.match(main, new RegExp(`Combo này tiết kiệm ${vnd(deal.save).replace(/\./g, '\\.')}`));
        assert.match(main, /Thử túi lẻ/);
      }
      if (spec.id === 'vz-mix-cb-ymmc') {
        assert.match(main, /<b>310\.000đ<\/b><s>440\.000đ<\/s><span class="kmbadge land__promo">Khuyến mãi đặc biệt · Giảm 130\.000đ<\/span>/);
        assert.match(main, /Khuyến mãi đặc biệt · Giảm 130\.000đ so với giá gốc 440\.000đ/);
        assert.match(main, /hai túi nguyên bản đóng gói riêng/);
        assert.match(main, /<a href="\/san-pham\/sau-rieng-say-thang-hoa-yummy">Thử túi lẻ Sầu riêng sấy thăng hoa Yummy<\/a>/);
        assert.match(main, /zalo\.me\/0919997283/);
        assert.doesNotMatch(main, /\[\[/);
      }
      if (spec.id === 'vz-mix-cb3-thang-hoa') {
        assert.match(main, /<b>420\.000đ<\/b><s>546\.000đ<\/s><span class="kmbadge land__promo">Khuyến mãi đặc biệt · Giảm 126\.000đ<\/span>/);
        assert.match(main, /Khuyến mãi đặc biệt · Giảm 126\.000đ so với giá gốc 546\.000đ/);
        assert.match(main, /ba túi nguyên bản đóng gói riêng/);
        assert.match(main, /hút ẩm nhanh/);
        for (const id of ['mang-cut-say-thang-hoa-goodgood', 'sau-rieng-say-thang-hoa-yummy', 'xoai-say-thang-hoa']) assert.match(main, new RegExp(`<a href="/san-pham/${id}">Thử túi lẻ`));
        assert.doesNotMatch(main, /\[\[/);
      }
      await fetch(base + `/api/admin/landings/${created.page.id}`, { method: 'DELETE', headers });
    }
    await fetch(base + '/api/admin/landings/enabled', { method: 'POST', headers, body: JSON.stringify({ enabled: false }) });
  } finally {
    server.close();
  }
});
