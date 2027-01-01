import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mocqua-holiday-'));
process.env.DB_PATH = path.join(dir, 'shop.sqlite');
process.env.MEDIA_DIR = path.join(dir, 'media');
process.env.ADMIN_PASSWORD = 'holiday-test-pass';
process.env.ADMIN_SECRET = 'holiday-test-secret';
delete process.env.CATALOG_GITHUB_TOKEN;

const H = await import('./holiday.js');
const { saveSettings } = await import('./db.js');
const at = (s) => new Date(s + '+07:00');
const setHoliday = (obj) => saveSettings({ holidayPromo: obj });

test('lịch dịp lễ 2027, Tết theo bảng ngày', () => {
  const list = H.occurrencesForYear(2027);
  const by = Object.fromEntries(list.map((o) => [o.id, o]));
  assert.equal(list.length, 7);
  assert.equal(by['tet-2027'].firstDay, '2027-02-06');
  assert.equal(by['tet-2027'].lastDay, '2027-02-09');
  assert.equal(by['tet-2027'].defaultStart, '2027-02-01');
  assert.equal(by['phu-nu-8-3-2027'].mainDay, '2027-03-08');
  assert.equal(by['30-4-2027'].firstDay, '2027-04-30');
  assert.equal(by['30-4-2027'].lastDay, '2027-05-01');
  assert.equal(by['quoc-khanh-2027'].mainDay, '2027-09-02');
  assert.equal(by['phu-nu-20-10-2027'].mainDay, '2027-10-20');
  assert.equal(by['giang-sinh-2027'].firstDay, '2027-12-24');
  assert.equal(by['giang-sinh-2027'].lastDay, '2027-12-25');
  assert.equal(by['tet-duong-2027'].firstDay, '2027-12-31');
  assert.equal(by['tet-duong-2027'].lastDay, '2028-01-02');
  const prev = H.occurrencesForYear(2026).find((o) => o.id === 'tet-duong-2026');
  assert.equal(prev.mainDay, '2027-01-01');
  assert.equal(prev.lastDay, '2027-01-02');
  assert.equal(by['tet-2027'].label, 'Giá khuyến mãi Tết');
  for (const o of list) assert.ok(o.defaultPct >= 15 && o.defaultPct <= 30);
});

test('tính giá dịp lễ: làm tròn xuống nghìn, giữ giá gốc, không giảm chồng', () => {
  // Không khuyến mãi: 15% trên giá cửa hàng 169.000 = 143.650 -> 143.000, gạch 169.000.
  assert.deepEqual(H.holidayPrice({ price: 169000, compareAt: null, promo: null }, 15), { price: 143000, compareAt: 169000 });
  // Đang khuyến mãi 169.000 (gốc 199.000): 15% trên gốc = 169.150 -> 169.000, không thấp hơn giá hiện tại nên giữ nguyên.
  assert.equal(H.holidayPrice({ price: 169000, compareAt: 199000 }, 15), null);
  // Đang khuyến mãi nhẹ: 20% trên gốc 200.000 = 160.000 < 190.000 -> 160.000, gạch vẫn 200.000.
  assert.deepEqual(H.holidayPrice({ price: 190000, compareAt: 200000 }, 20), { price: 160000, compareAt: 200000 });
  // Đang giảm sâu hơn mức dịp lễ: giữ giá khuyến mãi hiện tại.
  assert.equal(H.holidayPrice({ price: 120000, compareAt: 200000 }, 30), null);
  assert.equal(H.holidayPrice({ price: null }, 15), null);
});

test('công tắc mặc định tắt, chỉ áp dụng trong khung ngày, tự tắt sau khi hết', () => {
  setHoliday({});
  const during = at('2027-02-06T10:00:00');
  assert.equal(H.liveOccasion(during), null);
  assert.equal(H.publicHoliday(during), null);
  setHoliday({ 'tet-2027': { enabled: true, pct: 20 } });
  assert.equal(H.liveOccasion(at('2027-01-31T23:00:00')), null);
  const live = H.liveOccasion(during);
  assert.equal(live.id, 'tet-2027');
  assert.equal(live.pct, 20);
  assert.equal(H.liveOccasion(at('2027-02-09T23:59:00')).id, 'tet-2027');
  assert.equal(H.liveOccasion(at('2027-02-10T00:01:00')), null);
  const admin = H.upcomingOccurrences(at('2027-02-10T08:00:00')).find((o) => o.id === 'tet-2027');
  assert.equal(admin, undefined);
  setHoliday({ 'tet-duong-2026': { enabled: true } });
  assert.equal(H.publicHoliday(at('2027-01-01T12:00:00')).id, 'tet-duong-2026');
  setHoliday({ 'tet-duong-2026': { enabled: false } });
  assert.equal(H.publicHoliday(at('2027-01-01T12:00:00')), null);
  assert.throws(() => H.normalizeHolidayPatch('tet-2027', { pct: 35 }));
  assert.throws(() => H.normalizeHolidayPatch('tet-2027', { pct: 10 }));
});

test('giá trên web, danh mục, giỏ; admin không bao giờ thấy giá dịp lễ', async () => {
  const { createApp } = await import('./index.js');
  const server = createApp().listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  try {
    const snap = async () => {
      const shop = await (await fetch(base + '/api/danh-muc')).json();
      return shop;
    };
    setHoliday({});
    const { getShopCatalog, lookupSku, adminProducts } = await import('./catalog.js');
    const before = getShopCatalog(at('2027-02-06T10:00:00')).products.flatMap((p) => p.variants.map((v) => [v.sku, v.price, v.compareAt ?? null]));
    const dmBefore = await snap();
    assert.equal(dmBefore.holiday, null);

    setHoliday({ 'tet-2027': { enabled: true, pct: 20 } });
    // Thời gian thật là 01/01/2027: Tết chưa tới nên giá công khai không đổi.
    const dmNow = await snap();
    assert.equal(dmNow.holiday, null);

    // Giả lập trong dịp bằng cách gọi hàm trực tiếp với thời điểm trong dịp.
    const inTet = at('2027-02-06T10:00:00');
    const after = getShopCatalog(inTet).products.flatMap((p) => p.variants.map((v) => [v.sku, v.price, v.compareAt ?? null, v.promo?.label || '']));
    let changed = 0;
    for (let i = 0; i < before.length; i++) {
      const [sku, p0, c0] = before[i];
      const [, p1, c1, label] = after[i];
      if (p1 !== p0) {
        changed++;
        assert.ok(p1 < p0, sku);
        assert.equal(p1 % 1000, 0, sku);
        assert.ok(c1 > p1, sku);
        if (c0 > p0) assert.equal(c1, c0, 'giá gốc giữ nguyên ' + sku);
        else assert.equal(c1, p0, sku);
        assert.equal(label, 'Giá khuyến mãi Tết', sku);
      }
    }
    assert.ok(changed > 10, 'có sản phẩm được giảm');
    const pub = H.publicHoliday(inTet);
    assert.equal(pub.name, 'Tết Nguyên Đán');
    assert.equal(pub.pct, 20);
    assert.equal(pub.scope, 'all');

    // Phạm vi tùy chọn: chỉ sản phẩm được chọn giảm, các khối lượng khác của sản phẩm ngoài phạm vi giữ nguyên.
    const target = getShopCatalog(inTet).products.find((p) => p.variants.length >= 1 && after.find((r) => r[0] === p.variants[0].sku)[1] !== before.find((r) => r[0] === p.variants[0].sku)[1]);
    setHoliday({ 'tet-2027': { enabled: true, pct: 20, scope: 'custom', products: [target.id] } });
    const custom = getShopCatalog(inTet).products.flatMap((p) => p.variants.map((v) => [v.sku, v.price, p.id]));
    for (let i = 0; i < before.length; i++) {
      if (custom[i][2] !== target.id) assert.equal(custom[i][1], before[i][1], 'ngoài phạm vi ' + custom[i][0]);
    }
    assert.deepEqual(H.publicHoliday(inTet).products, [target.id]);

    // Admin: bật dịp đang diễn ra hôm nay? Dùng xem thử để ép giá dịp lễ trong ngữ cảnh.
    setHoliday({});
    const login = await fetch(base + '/api/admin/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: 'holiday-test-pass' }) });
    assert.equal(login.status, 200);
    const cookie = login.headers.get('set-cookie').split(';')[0];
    const view = await (await fetch(base + '/api/admin/holiday-promo', { headers: { cookie } })).json();
    assert.ok(view.occasions.length >= 5);
    assert.ok(view.occasions.every((o) => o.enabled === false));
    assert.equal(view.products[0].viza, true);
    const adminBefore = await (await fetch(base + '/api/admin/products', { headers: { cookie } })).json();
    const catBefore = await (await fetch(base + '/api/danh-muc', { headers: { cookie } })).json();

    // Xem thử: chủ shop thấy giá dịp lễ, khách thì không.
    const id = view.occasions[0].id;
    const peek = await fetch(base + '/cua-hang?xem=le-' + id, { headers: { cookie } });
    const peekHtml = await peek.text();
    const setCookie = (peek.headers.get('set-cookie') || '').split(';')[0];
    assert.match(peekHtml, /Xem thử giá/);
    assert.match(peekHtml, /Giá khuyến mãi/);
    const anon = await (await fetch(base + '/cua-hang?xem=le-' + id)).text();
    assert.doesNotMatch(anon, /Xem thử giá/);
    const quoteBody = JSON.stringify({ items: [{ sku: before.find((r) => r[1] > 0)[0], qty: 1 }] });
    const qOwner = await (await fetch(base + '/api/quote', { method: 'POST', headers: { 'content-type': 'application/json', cookie: cookie + '; ' + setCookie }, body: quoteBody })).json();
    const qPublic = await (await fetch(base + '/api/quote', { method: 'POST', headers: { 'content-type': 'application/json', cookie: setCookie }, body: quoteBody })).json();
    assert.ok(qOwner.items[0].price <= qPublic.items[0].price);

    // Admin vẫn thấy giá cửa hàng / giá gốc.
    const adminAfter = await (await fetch(base + '/api/admin/products', { headers: { cookie } })).json();
    assert.deepEqual(adminAfter, adminBefore);
    const catAfter = await (await fetch(base + '/api/danh-muc', { headers: { cookie } })).json();
    assert.deepEqual(catAfter.products, catBefore.products);
    const plain = await (await fetch(base + '/cua-hang')).text();
    assert.doesNotMatch(plain, /Xem thử giá/);
    void lookupSku; void adminProducts;

    // Lưu cài đặt dịp lễ không đụng giá.
    const patch = await fetch(base + '/api/admin/holiday-promo/' + id, { method: 'PATCH', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify({ pct: 25 }) });
    assert.equal(patch.status, 200);
    const adminAfter2 = await (await fetch(base + '/api/admin/products', { headers: { cookie } })).json();
    assert.deepEqual(adminAfter2, adminBefore);
    const bad = await fetch(base + '/api/admin/holiday-promo/' + id, { method: 'PATCH', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify({ pct: 40 }) });
    assert.equal(bad.status, 400);
    const noauth = await fetch(base + '/api/admin/holiday-promo');
    assert.equal(noauth.status, 401);
  } finally {
    server.close();
  }
});

test('nhắc Telegram và lịch bài chúc dịp lễ', async () => {
  const F = await import('../scripts/fb-autopost-holiday.mjs');
  // Tết bắt đầu 01/02: nhắc từ 27/01 đến 31/01, một lần.
  assert.deepEqual(F.remindersDue('2027-01-26').map((c) => c.id), []);
  assert.deepEqual(F.remindersDue('2027-01-27').map((c) => c.id), ['tet-2027']);
  assert.deepEqual(F.remindersDue('2027-01-31').map((c) => c.id), ['tet-2027']);
  assert.deepEqual(F.remindersDue('2027-02-01').map((c) => c.id), []);
  assert.deepEqual(F.remindersDue('2027-01-28', {}, { holidayReminders: { 'tet-2027': 'x' } }), []);
  assert.match(F.reminderText(F.remindersDue('2027-01-27')[0], '2027-01-27'), /^Sắp tới Tết Nguyên Đán .*chương trình giảm 20% đã chuẩn bị, vào admin bật/);
  assert.equal(F.greetingDue('2027-02-06').id, 'tet-2027');
  assert.equal(F.greetingDue('2027-03-08').id, 'phu-nu-8-3-2027');
  assert.equal(F.greetingDue('2027-01-01').id, 'tet-duong-2026');
  assert.equal(F.greetingDue('2027-01-02'), null);
  const cap = F.greetingCaption(F.greetingDue('2027-02-06'));
  assert.match(cap, /#MộcQuả/);
  assert.doesNotMatch(cap, /https?:\/\/\S*\/(san-pham|m)\//);
  assert.doesNotMatch(cap, /giảm \d+%/, 'tắt thì không nhắc khuyến mãi');
  const jpg = await F.renderGreetingCard(F.greetingDue('2027-02-06'));
  assert.ok(jpg.length > 10000);
  const sharp = (await import('sharp')).default;
  const meta = await sharp(jpg).metadata();
  assert.equal(meta.width, 1200);
});
