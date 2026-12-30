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


const landingLib = await import('../scripts/fb-autopost-landing.mjs');
const day = (i) => new Date(Date.UTC(2026, 11, 30 + i)).toISOString().slice(0, 10);
const landingBundle = {
  enabled: true,
  copyVoice: 'off',
  copies: { 'xoai-thu': { v4: 'BÍ MẬT XEM TRƯỚC' } },
  pages: [
    { id: 'a', slug: 'xoai-tet', productId: 'xoai-thu', sku: 'S2', status: 'published', description: 'BÍ MẬT XEM TRƯỚC', updatedAt: '2026-12-19T00:00:00Z' },
    { id: 'b', slug: 'xoai-nhap', productId: 'xoai-thu', sku: 'S1', status: 'draft' },
    { id: 'c', slug: 'combo-tet', productId: 'combo-thu', sku: 'C1', status: 'published' },
    { id: 'd', slug: 'gia-lech', productId: 'xoai-thu', sku: 'S1', status: 'published', priceOverride: 10000 },
  ],
};

test('trang bán cứ 3 ngày một lần, các ngày khác đủ 5 chủ đề', () => {
  const themes = Array.from({ length: 30 }, (_, i) => landingLib.dailyTheme(day(i)));
  assert.equal(themes.filter((t) => t === 'landing').length, 10);
  for (let i = 0; i < 27; i++) if (themes[i] === 'landing') assert.equal(themes[i + 3], 'landing');
  assert.deepEqual(new Set(themes.filter((t) => t !== 'landing')), new Set(lib.THEMES));
});

test('chỉ chọn trang bán công khai, đúng quy cách, không lặp trong 14 ngày', () => {
  const data = { landings: landingBundle, products: [single, combo] };
  const list = landingLib.landingCandidates(data, { posts: [] }, day(0));
  assert.deepEqual(list.map((x) => x.landingSlug).sort(), ['combo-tet', 'xoai-tet']);
  const x = list.find((i) => i.landingSlug === 'xoai-tet');
  assert.equal(x.sku, 'S2');
  assert.equal(x.priceText, '149.000đ');
  assert.equal(x.url, 'https://mocqua.com/m/xoai-tet');
  assert.ok(!JSON.stringify(list).includes('BÍ MẬT XEM TRƯỚC'));
  const state = { posts: [{ date: day(0), productId: x.id, landingSlug: x.landingSlug, landingId: x.landingId }] };
  assert.deepEqual(landingLib.landingCandidates(data, state, day(13)).map((i) => i.landingSlug), ['combo-tet']);
  assert.equal(landingLib.landingCandidates(data, state, day(14)).length, 2);
  assert.deepEqual(landingLib.landingCandidates({ ...data, landings: { ...landingBundle, enabled: false } }, { posts: [] }, day(0)), []);
});

test('bỏ trang bán không trả 200 và lấy ảnh chia sẻ công khai', async () => {
  const data = { landings: landingBundle, products: [single, combo] };
  const list = landingLib.landingCandidates(data, { posts: [] }, day(0));
  const first = list[0], second = list[1];
  const fetchImpl = async (url, opts = {}) => {
    assert.equal(opts.method || 'GET', 'GET');
    if (url === first.url) return new Response('missing', { status: 404 });
    if (url === second.url) return new Response('<meta property="og:description" content="Mô tả &amp; vị công khai"><meta content="https://mocqua.com/m/' + second.landingSlug + '/share.jpg?v=1" property="og:image"><p class="land__price"><b>' + second.priceText + '</b></p>', { status: 200 });
    return new Response('img', { status: 200, headers: { 'content-type': 'image/webp' } });
  };
  const picked = await landingLib.pickLiveLanding(list, { fetchImpl, log: () => {} });
  assert.equal(picked.facts.landingSlug, second.landingSlug);
  assert.equal(picked.facts.short, 'Mô tả & vị công khai');
  assert.equal(picked.facts.image.url, 'https://mocqua.com/m/' + second.landingSlug + '/share.jpg?v=1');
  assert.equal(picked.facts.image.convert, true);
});

test('caption trang bán: giá, nhãn khuyến mãi và link đúng', () => {
  const promoCombo = { ...combo, variants: [{ ...combo.variants[0], promo: { ...combo.variants[0].promo, special: true } }] };
  const f = landingLib.landingCandidates({ landings: landingBundle, products: [promoCombo] }, { posts: [] }, day(0))[0];
  const c = lib.templateCaption('landing', f, day(0));
  assert.match(c, /Giá khuyến mãi: 150\.000đ/);
  assert.match(c, /167\.000đ/);
  assert.ok(c.includes('https://mocqua.com/m/combo-tet'));
  assert.equal(c.split('\n').at(-1), '#mocqua #traicaysay #combothu');
  assert.equal(lib.validateCaption(c, 'landing', f, day(0)), '');
  assert.match(lib.validateCaption(c.replace('Giá khuyến mãi', 'Khuyến mãi đặc biệt'), 'landing', f, day(0)), /nhãn khuyến mãi/);
  assert.match(lib.validateCaption(c.replace('✨', 'Nhà làm'), 'landing', f, day(0)), /cụm không có trong dữ liệu/);
  assert.match(lib.validateCaption(c.replace('150.000đ', '100.000đ'), 'landing', f, day(0)), /giá|thiếu/);
});


test('loại câu mở đầu lạ, xuống dòng giữa câu, ghép danh mục và lặp tên', () => {
  const f = lib.productFacts(single);
  const check = (lines) => lib.qualityProblem(lines.join('\n'), f);
  assert.match(check(['Mạ mời nhà mình ăn thử nhé.', 'Túi nhỏ tiện mang theo.', f.url]), /Mạ/);
  assert.match(check(['Mộc Quả mời anh chị thử món này với', 'vị ngọt dịu.', f.url]), /xuống dòng/);
  assert.equal(check(['Mộc Quả mời anh chị ăn thử nhé 🥭', 'món này ngọt dịu.', f.url]), '');
  assert.match(check(['Trái cây sấy dẻo Xoài thử ngọt dịu.', 'Giá 89.000đ.', f.url]), /danh mục/);
  assert.match(check(['Mộc Quả mời anh chị thử Xoài thử.', 'Xoài thử giá 89.000đ.', f.url]), /lặp tên/);
  assert.equal(lib.cleanDescriptionPrefix('Trái cây sấy dẻo Xoài thử ngọt dịu.', f), 'Xoài thử ngọt dịu.');
  const prompt = lib.geminiPrompt('landing', f, day(0));
  assert.ok(!prompt.includes('"loai"'));
  assert.match(prompt, /anh chị/);
});

test('Gemini lỗi thì thử lại đúng một lần rồi mới bỏ để dùng mẫu', async () => {
  const f = lib.productFacts(single);
  const good = 'Mộc Quả mời anh chị thử Xoài thử.\nTúi 200g có giá 89.000đ.\nAnh chị ghé ' + f.url + ' nhé.';
  const bad = 'Mạ mời anh chị thử nhé.\nTúi 200g có giá 89.000đ.\nAnh chị ghé ' + f.url + ' nhé.';
  for (const outputs of [[bad, good], [bad, bad, good]]) {
    let calls = 0;
    const fetchImpl = async () => ({ ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: outputs[calls++] }] } }] }) });
    const result = await lib.writeWithGemini({ apiKey: 'test', model: 'test', theme: 'san-pham', facts: f, dateStr: day(0), fetchImpl });
    assert.equal(calls, 2);
    if (outputs.length === 2) assert.ok(result.caption.startsWith('Mộc Quả mời'));
    else {
      assert.equal(result.caption, '');
      assert.match(result.reason, /thử lại 1 lần/);
    }
  }
});
