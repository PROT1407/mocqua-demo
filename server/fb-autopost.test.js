import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mocqua-fb-'));
process.env.DB_PATH = path.join(dir, 'shop.sqlite');
process.env.MEDIA_DIR = path.join(dir, 'media');

const lib = await import('../scripts/fb-autopost-lib.mjs');

test('chủ đề xoay vòng đủ 5 loại theo ngày', () => {
  const seen = new Set();
  for (let i = 0; i < 5; i++) {
    const d = new Date(Date.UTC(2026, 11, 30 + i)).toISOString().slice(0, 10);
    seen.add(lib.themeForDate(d));
  }
  assert.equal(seen.size, 5);
  assert.equal(lib.themeForDate('2026-12-30'), lib.themeForDate('2027-01-04'));
});

test('ngày tính theo giờ Việt Nam', () => {
  assert.equal(lib.vnDate(new Date('2026-12-30T18:00:00Z')), '2026-12-31');
  assert.equal(lib.vnDate(new Date('2026-12-30T04:30:00Z')), '2026-12-30');
});

const combo = {
  id: 'combo-thu',
  name: 'Combo thử',
  cat: 'deo',
  catName: 'Trái cây sấy dẻo',
  comboOf: ['a', 'b'],
  defaultSku: 'C1',
  cardImg: '/assets/products/vz/combo.webp?v=1',
  short: 'Hai túi.',
  variants: [{ sku: 'C1', w: '2 × 200g', label: '2 × 200g', price: 150000, compareAt: 167000, promo: { label: 'Giá khuyến mãi · Giảm 17.000đ' } }],
};
const single = {
  id: 'xoai-thu',
  name: 'Xoài thử',
  cat: 'deo',
  catName: 'Trái cây sấy dẻo',
  comboOf: [],
  defaultSku: 'S1',
  cardImg: '/assets/products/xoai.jpg?v=1',
  short: 'Dẻo mềm.',
  variants: [{ sku: 'S1', w: '200g', price: 89000 }, { sku: 'S2', w: '500g', price: 149000 }],
};

test('giá và nhãn khuyến mãi lấy đúng từ danh mục', () => {
  const f = lib.productFacts(combo);
  assert.equal(f.priceText, '150.000đ');
  assert.equal(f.compareText, '167.000đ');
  assert.equal(f.promoLabel, 'Giá khuyến mãi');
  assert.equal(f.url, 'https://mocqua.com/san-pham/combo-thu');
  assert.equal(f.image.url, 'https://mocqua.com/assets/products/vz/combo.webp?v=1');
  assert.equal(f.image.convert, true);
  assert.equal(lib.productFacts(single).image.convert, false);
});

test('caption mẫu có giá thật, link và hashtag', () => {
  const f = lib.productFacts(combo);
  const c = lib.templateCaption('qua-tet', f, '2027-01-02');
  assert.match(c, /Giá khuyến mãi: 150\.000đ/);
  assert.match(c, /167\.000đ/);
  assert.ok(c.includes(f.url));
  assert.match(c, /#mocqua #traicaysay/);
  assert.equal(lib.validateCaption(c, 'qua-tet', f, '2027-01-02'), '');
});

test('loại caption Gemini có giá lạ, thiếu link hoặc gọi nhầm hũ', () => {
  const f = lib.productFacts(combo);
  const good = 'Quà Tết đây ạ\nGiá khuyến mãi 150.000đ\nXem tại ' + f.url + '\n#mocqua #traicaysay';
  assert.equal(lib.validateCaption(good, 'qua-tet', f, '2027-01-02'), '');
  assert.match(lib.validateCaption(good.replace('150.000đ', '140.000đ'), 'qua-tet', f, '2027-01-02'), /giá lạ/);
  assert.match(lib.validateCaption(good.replace(f.url, ''), 'qua-tet', f, '2027-01-02'), /link/);
  assert.match(lib.validateCaption(good.replace('Quà Tết', 'Hũ quà Tết'), 'qua-tet', f, '2027-01-02'), /hũ/);
});

test('không chọn lại món đã đăng trong 10 ngày, bỏ món hết hàng', () => {
  const oos = { ...single, id: 'het', oos: true };
  const other = { ...combo, id: 'combo-khac' };
  const state = { posts: [{ date: '2026-12-28', productId: 'combo-thu' }] };
  const pick = lib.chooseProduct('qua-tet', [combo, other, single, oos], state, '2027-01-02');
  assert.equal(pick.id, 'combo-khac');
  const old = { posts: [{ date: '2026-12-01', productId: 'combo-thu' }] };
  assert.ok(['combo-thu', 'combo-khac'].includes(lib.chooseProduct('qua-tet', [combo, other], old, '2027-01-02').id));
  assert.equal(lib.chooseProduct('san-pham', [single, oos], { posts: [] }, '2027-01-03').id, 'xoai-thu');
});

test('danh mục thật: chọn được món cho cả 5 chủ đề', async () => {
  const { getShopCatalog } = await import('../server/catalog.js');
  const products = getShopCatalog().products;
  for (const theme of lib.THEMES) {
    const p = lib.chooseProduct(theme, products, { posts: [] }, '2026-12-30');
    assert.ok(p, theme);
    const f = lib.productFacts(p);
    assert.ok(f.price > 0, theme);
    assert.ok(f.image?.url.startsWith('https://mocqua.com/'), theme);
    if (theme === 'qua-tet') assert.equal(f.combo, true);
  }
});


test('hashtag do code tạo từ tên sản phẩm, bỏ dấu tiếng Việt', () => {
  assert.equal(lib.hashtagsFor({ name: 'Xoài sấy thăng hoa' }), '#mocqua #traicaysay #xoaisaythanghoa');
  assert.equal(lib.hashtagsFor({ name: 'Đu đủ sấy dẻo · GoodGood' }), '#mocqua #traicaysay #dudusaydeogoodgood');
  const c = lib.templateCaption('san-pham', lib.productFacts(single), '2027-01-03');
  assert.equal(c.split('\n').at(-1), '#mocqua #traicaysay #xoaithu');
});

test('prompt cấm khẳng định ngoài dữ liệu, lời khách bịa và hashtag', () => {
  const prompt = lib.geminiPrompt('san-pham', lib.productFacts(single), '2027-01-03');
  for (const phrase of ['nhà làm', 'tự làm', 'handmade', 'organic', 'không đường', 'không chất bảo quản', 'xuất xứ', 'chứng nhận', 'hạn sử dụng', 'khách hỏi']) {
    assert.ok(prompt.includes(phrase), phrase);
  }
  assert.match(prompt, /Không viết hashtag/);
});

test('Gemini: xoá hashtag tự viết; cụm bị cấm thì bị loại', async () => {
  const f = lib.productFacts(single);
  const mock = (text) => async () => ({ ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }) });
  const run = (text) => lib.writeWithGemini({ apiKey: 'test', model: 'test', theme: 'san-pham', facts: f, dateStr: '2027-01-03', fetchImpl: mock(text) });
  const base = 'Xoài thử mềm dẻo nha #xoaysay #anol\nGiá 89.000đ\nMời bạn xem tại ' + f.url + '\n#mocqua #traicaysay #sai';
  const ok = await run(base);
  assert.equal(ok.reason, '');
  assert.equal(ok.caption, 'Xoài thử mềm dẻo nha\nGiá 89.000đ\nMời bạn xem tại ' + f.url + '\n#mocqua #traicaysay #xoaithu');
  for (const phrase of ['nhà làm', 'tự làm', 'handmade', 'organic', 'không đường', 'không chất bảo quản', 'xuất xứ Đà Lạt', 'có chứng nhận', 'hạn sử dụng 12 tháng', 'khách hỏi', 'khách hay hỏi', 'khách hàng thường nhắn', 'khách nào cũng khen']) {
    const bad = await run('Xoài thử ' + phrase + '\nGiá 89.000đ\nMời bạn xem tại ' + f.url);
    assert.equal(bad.caption, '', phrase);
    assert.match(bad.reason, /cụm không có trong dữ liệu/, phrase);
  }
  const allowed = { ...f, short: 'Xoài không đường.' };
  assert.equal(lib.bannedClaim('Xoài không đường', allowed), '');
});
