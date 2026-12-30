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
  const good = 'Quà Tết đây ạ\nGiá khuyến mãi 150.000đ, giá gốc 167.000đ\nXem tại ' + f.url + '\n#mocqua #traicaysay';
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

const slotsLib = await import('../scripts/fb-autopost-slots.mjs');

test('ba khung giờ theo giờ Việt Nam và có thể chọn tay', () => {
  const at = (vn) => new Date('2026-12-31T' + vn + ':00+07:00');
  for (const [time, slot] of [['00:00', 'morning'], ['08:30', 'morning'], ['09:59', 'morning'], ['10:00', 'noon'], ['11:30', 'noon'], ['15:59', 'noon'], ['16:00', 'evening'], ['20:00', 'evening'], ['23:59', 'evening']]) {
    assert.equal(slotsLib.resolveSlot({ now: at(time) }), slot, time);
  }
  for (const slot of slotsLib.SLOTS) assert.equal(slotsLib.resolveSlot({ forced: slot, now: at('20:00') }), slot);
  assert.equal(slotsLib.resolveSlot({ forced: 'auto', now: at('11:30') }), 'noon');
  assert.throws(() => slotsLib.resolveSlot({ forced: 'night' }));
});

test('chủ đề theo khung giờ và trang bán cứ 3 ngày một lần', () => {
  const evening = new Set(), morning = new Set();
  for (let i = 0; i < 30; i++) {
    const d = day(i);
    const m = slotsLib.slotTheme(d, 'morning');
    const n = slotsLib.slotTheme(d, 'noon');
    const e = slotsLib.slotTheme(d, 'evening');
    assert.ok(['kien-thuc', 'binh-luan'].includes(m));
    assert.notEqual(m, slotsLib.slotTheme(day(i + 1), 'morning'));
    assert.equal(n, lib.dayNumber(d) % 3 === 0 ? 'landing' : 'san-pham');
    assert.ok(['qua-tet', 'tang-ai'].includes(e));
    assert.equal(new Set([m, n, e]).size, 3);
    evening.add(e);
    morning.add(m);
  }
  assert.equal(evening.size, 2);
  assert.equal(morning.size, 2);
  assert.notDeepEqual(lib.knowledgeForDate(day(0)), lib.knowledgeForDate(day(2)));
  assert.notDeepEqual(lib.askForDate(day(1)), lib.askForDate(day(3)));
});

test('chỉ đăng một bài mỗi khung giờ, bài cũ ngày 30/12 tính là bài trưa', () => {
  const legacy = { date: '2026-12-30', theme: 'landing', fbPostId: '1441431622387090_122120959737557522' };
  const state = { posts: [legacy] };
  assert.equal(slotsLib.postedInSlot(state, '2026-12-30', 'noon'), true);
  assert.equal(slotsLib.postedInSlot(state, '2026-12-30', 'morning'), false);
  assert.equal(slotsLib.postedInSlot(state, '2026-12-30', 'evening'), false);
  state.posts.push({ date: '2026-12-30', slot: 'morning', theme: 'kien-thuc' });
  state.posts.push({ date: '2026-12-30', slot: 'evening', theme: 'qua-tet' });
  for (const slot of slotsLib.SLOTS) {
    assert.equal(slotsLib.postedInSlot(state, '2026-12-30', slot), true);
    assert.equal(slotsLib.postedInSlot(state, '2026-12-31', slot), false);
  }
  assert.equal(slotsLib.themeUsedToday(state, '2026-12-30', 'landing'), true);
  assert.equal(slotsLib.themeUsedToday(state, '2026-12-31', 'landing'), false);
  assert.deepEqual(lib.recentOpeners({ posts: [legacy] }), ['mộc quả mời nhà']);
  const runner = fs.readFileSync(new URL('../scripts/fb-autopost.mjs', import.meta.url), 'utf8');
  assert.match(runner, /postedInSlot\(state, today, slot\)/);
  assert.match(runner, /themeUsedToday\(state, today, theme\)/);
  assert.match(runner, /state\.posts\.push\(\{ date: today, slot, theme, opener: openerOf\(caption\)/);
});

test('workflow chạy 08:30, 11:30 và 20:00 giờ VN', () => {
  const wf = fs.readFileSync(new URL('../.github/workflows/fb-autopost.yml', import.meta.url), 'utf8');
  const crons = [...wf.matchAll(/- cron: '([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(crons, ['45 0 * * *', '30 1 * * *', '45 3 * * *', '30 4 * * *', '15 12 * * *', '0 13 * * *']);
  assert.match(wf, /slot:\n(?:.*\n){0,10}?\s+- morning\n\s+- noon\n\s+- evening/);
  assert.match(wf, /FB_SLOT:/);
});

test('Gemini đổi câu mở đầu nếu trùng 4 từ đầu của 5 bài gần nhất', async () => {
  const f = lib.productFacts(single);
  const dup = '🥭 Mộc Quả, mời anh chị thưởng thức Xoài thử.\nGiá hiện tại là 89.000đ.\nAnh chị xem thêm tại ' + f.url;
  const good = 'Giờ nghỉ giữa buổi có thêm chút Xoài thử cũng vui.\nGiá hiện tại là 89.000đ.\nAnh chị xem thêm tại ' + f.url;
  const state = { posts: [
    { opener: 'câu mở đầu cũ' },
    { opener: 'một hai ba bốn' },
    { opener: 'năm sáu bảy tám' },
    { opener: 'thêm một câu nữa' },
    { opener: 'trên bàn trà hôm' },
    { opener: 'mộc quả mời anh' },
  ] };
  const recent = lib.recentOpeners(state);
  assert.equal(recent.length, 5);
  assert.ok(!recent.includes('câu mở đầu cũ'));
  assert.equal(lib.repeatedOpener(dup, recent), true);

  for (const outputs of [[dup, good], [dup, dup]]) {
    const prompts = [];
    const fetchImpl = async (_url, opts) => {
      prompts.push(JSON.parse(opts.body).contents[0].parts[0].text);
      const text = outputs[prompts.length - 1];
      return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }) };
    };
    const result = await lib.writeWithGemini({ apiKey: 'test', model: 'test', theme: 'san-pham', facts: f, dateStr: day(1), fetchImpl, recent, random: () => 0.5 });
    assert.equal(prompts.length, 2);
    assert.ok(prompts[0].includes(lib.OPENER_STYLES[3]));
    assert.ok(prompts[1].includes(lib.OPENER_STYLES[4]));
    if (outputs[1] === good) assert.ok(result.caption.startsWith('Giờ nghỉ'), result.reason);
    else {
      assert.equal(result.caption, '');
      assert.match(result.reason, /trùng 4 từ mở đầu/);
    }
  }

  const comboFacts = lib.productFacts(combo);
  const base = lib.templateCaption('qua-tet', comboFacts, day(1));
  const changed = lib.variedTemplateCaption('qua-tet', comboFacts, day(1), [lib.openerOf(base)]);
  assert.equal(lib.repeatedOpener(changed, [lib.openerOf(base)]), false);
  assert.equal(lib.validateCaption(changed, 'qua-tet', comboFacts, day(1)), '');
  for (const theme of ['qua-tet', 'tang-ai']) {
    const missing = 'Chiều nay nghĩ đến quà cho người thân.\nĐây là Combo thử.\nAnh chị xem thêm tại ' + comboFacts.url + '\n#mocqua';
    assert.match(lib.validateCaption(missing, theme, comboFacts, day(1)), /thiếu giá bán/);
  }
});

test('lịch tự động xác định khung giờ theo cron dù chạy trễ', () => {
  const late = new Date('2026-12-31T21:15:00+07:00');
  assert.equal(slotsLib.resolveSlot({ scheduled: '30 1 * * *', now: late }), 'morning');
  assert.equal(slotsLib.resolveSlot({ scheduled: '30 4 * * *', now: late }), 'noon');
  assert.equal(slotsLib.resolveSlot({ scheduled: '0 13 * * *', now: new Date('2026-12-31T08:00:00+07:00') }), 'evening');
  assert.equal(slotsLib.resolveSlot({ forced: 'auto', scheduled: '', now: late }), 'evening');
  assert.equal(slotsLib.resolveSlot({ forced: 'noon', now: late }), 'noon');
  assert.throws(() => slotsLib.resolveSlot({ scheduled: '1 2 * * *', now: late }));
  const wf = fs.readFileSync(new URL('../.github/workflows/fb-autopost.yml', import.meta.url), 'utf8');
  assert.match(wf, /FB_SCHEDULE: .*github\.event\.schedule/);
  const runner = fs.readFileSync(new URL('../scripts/fb-autopost.mjs', import.meta.url), 'utf8');
  assert.match(runner, /FB_SCHEDULE/);
});

test('caption đúng buổi trong ngày, bài sáng không chào bán', async () => {
  const f = lib.productFacts(single);
  const check = (t, slot) => lib.slotCaptionProblem(t, slot, f);
  for (const phrase of ['Chiều nay', 'Buổi chiều', 'Tối nay', 'Sau bữa trưa']) assert.match(check(phrase + ' nhâm nhi chút đồ ăn vặt.', 'morning'), /không khớp/);
  for (const phrase of ['Sáng nay', 'Trưa nay', 'Chiều nay']) assert.match(check(phrase + ' cả nhà quây quần.', 'evening'), /không khớp/);
  for (const phrase of ['Sáng nay', 'Tối nay', 'Buổi chiều']) assert.match(check(phrase + ' nghỉ một chút.', 'noon'), /không khớp/);
  assert.equal(check('Sáng nay anh chị thích món gì?', 'morning'), '');
  assert.equal(check('Giờ nghỉ trưa có chút đồ ăn vặt cũng vui.', 'noon'), '');
  assert.equal(check('Tối nay cả nhà quây quần, có món sáng tạo và cách chọn tối ưu.', 'evening'), '');
  assert.match(check('Anh chị đặt ngay Xoài thử nhé.', 'morning'), /không nên bán hàng/);

  const good = 'Sáng nay anh chị chọn món dẻo hay món giòn?\nĐôi khi chỉ cần một miếng Xoài thử là đổi vị được rồi.\nNếu muốn xem thêm, anh chị có thể ghé ' + f.url;
  const bads = [
    good.replace('Sáng nay', 'Chiều nay'),
    'Sáng nay anh chị chọn món dẻo hay món giòn?\nMỗi người có một sở thích ăn vặt riêng.\nAnh chị mua ngay với giá 89.000đ tại ' + f.url,
  ];
  for (const [slot, outputs] of [
    ['morning', [bads[0], good]],
    ['morning', [bads[0], bads[0]]],
    ['morning', [bads[1], bads[1]]],
  ]) {
    const prompts = [];
    const fetchImpl = async (_url, opts) => {
      prompts.push(JSON.parse(opts.body).contents[0].parts[0].text);
      const text = outputs[prompts.length - 1];
      return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }) };
    };
    const result = await lib.writeWithGemini({ apiKey: 'test', model: 'test', theme: 'kien-thuc', facts: f, dateStr: day(0), fetchImpl, slot });
    assert.equal(prompts.length, 2);
    assert.match(prompts[0], /buổi sáng/);
    assert.match(prompts[0], /Không bán hàng/);
    if (outputs[1] === good) assert.ok(result.caption.startsWith('Sáng nay'), result.reason);
    else assert.equal(result.caption, '');
  }
  assert.match(lib.geminiPrompt('san-pham', f, day(1), { slot: 'noon' }), /buổi trưa/);
  assert.match(lib.geminiPrompt('qua-tet', f, day(1), { slot: 'evening' }), /buổi tối/);

  for (let i = 0; i < 8; i++) {
    const d = day(i);
    const theme = slotsLib.slotTheme(d, 'morning');
    const c = lib.variedTemplateCaption(theme, f, d, [], 'morning');
    assert.equal(lib.slotCaptionProblem(c, 'morning', f), '', c);
    assert.ok(c.includes(f.url));
    if (theme === 'binh-luan') assert.ok(c.includes(lib.askForDate(d).q), c);
  }
});

test('nhận diện Viza Food qua thương hiệu, tên hoặc mã sản phẩm', () => {
  assert.equal(lib.isVizaFood({ id: 'a', name: 'Thơm dứa', maker: 'viza', brandKey: 'goodgood' }), true);
  assert.equal(lib.isVizaFood({ id: 'a', name: 'Xoài', brandName: 'Cheers+' }), true);
  for (const name of ['Xoài Good Good', 'Xoài GoodGood', 'Xoài Cheers+', 'Xoài Yummy', 'Mít Fresh & Healthy', 'Sầu riêng KITA', 'Golden Durian', 'Royal Durian', 'Yummy Durian', 'Xoài Viza Food']) {
    assert.equal(lib.isVizaFood({ id: 'a', name }), true, name);
  }
  for (const sku of ['VZ-MIX-CB2-200', 'MQ-GSR-100-GG', 'MQ-THSR-105-YM', 'MQ-DXM-100-FHR']) {
    assert.equal(lib.isVizaFood({ id: 'a', name: 'Xoài', variants: [{ sku }] }), true, sku);
  }
  assert.equal(lib.isVizaFood({ id: 'a', name: 'Xoài Mộc Quả', maker: 'mocqua', own: true, variants: [{ sku: 'MQ-DXO-100' }] }), false);
  assert.equal(lib.isVizaFood({ id: 'a', name: 'Ô mai', variants: [{ sku: 'MQZ-OMMO-500' }] }), false);
});

test('đăng trang bán mỗi ngày đến khi hết trang Viza Food, sau đó 3 ngày một lần', async () => {
  const vz = { ...single, id: 'vz', name: 'Xoài Viza', maker: 'viza' };
  const vz2 = { ...single, id: 'vz2', name: 'Mít Viza', brandName: 'GoodGood' };
  const own = { ...single, id: 'own', name: 'Xoài nhà', maker: 'mocqua', own: true };
  const page = (id, productId, status = 'published') => ({ id, slug: id, productId, sku: 'S1', status });
  const data = { products: [own, vz, vz2], landings: { enabled: true, pages: [
    page('own-page', 'own'), page('vz-page', 'vz'), page('vz2-page', 'vz2'), page('draft-page', 'vz', 'draft'),
  ] } };
  const start = Array.from({ length: 6 }, (_, i) => day(i + 1)).find((d) => lib.dayNumber(d) % 3 === 1);
  const next = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
  const state = { posts: [] };
  for (const expected of ['vz-page', 'vz2-page']) {
    const d = next(start, state.posts.length);
    assert.equal(landingLib.hasPendingVizaLandings(data, state, d), true);
    const c = landingLib.landingCandidates(data, state, d);
    assert.equal(c[0].landingSlug, expected);
    assert.equal(c.at(-1).landingSlug, 'own-page');
    state.posts.push({ date: d, theme: 'landing', slot: 'noon', productId: c[0].id, landingId: c[0].landingId, landingSlug: c[0].landingSlug });
  }
  const done = next(start, 2);
  assert.equal(landingLib.hasPendingVizaLandings(data, state, done), false);
  assert.deepEqual(landingLib.landingCandidates(data, state, done).map((c) => c.landingSlug), ['own-page']);
  assert.deepEqual(landingLib.landingCandidates(data, state, next(start, 13)).map((c) => c.landingSlug), ['own-page']);
  assert.equal(landingLib.landingCandidates(data, state, next(start, 14))[0].landingSlug, 'vz-page');
  assert.equal(landingLib.hasPendingVizaLandings(data, state, next(start, 14)), false);
  assert.equal(slotsLib.slotTheme(done, 'noon'), 'landing'); // epochDay % 3 === 0
  assert.equal(slotsLib.slotTheme(next(start, 3), 'noon'), 'san-pham');

  const old = [...state.posts, ...Array.from({ length: 120 }, () => ({ date: done, theme: 'san-pham', productId: 'own' }))];
  const retained = landingLib.retainPostHistory(old);
  assert.equal(retained.length, 122);
  assert.equal(landingLib.hasPendingVizaLandings(data, { posts: retained }, next(start, 60)), false);
});

test('sản phẩm trưa và quà tối ưu tiên Viza Food nhưng không lặp trong 10 ngày', () => {
  const vzSingle = { ...single, id: 'vz-single', name: 'Xoài nhà phân phối', maker: 'viza' };
  const vzCombo = { ...combo, id: 'vz-combo', name: 'Combo nhà phân phối', maker: 'viza', variants: [{ sku: 'S1', w: '200g', price: 100000 }] };
  const pairs = [['san-pham', vzSingle, { ...single, featured: 0 }], ['qua-tet', vzCombo, combo], ['tang-ai', vzCombo, combo]];
  for (const [theme, viza, own] of pairs) {
    assert.equal(lib.chooseProduct(theme, [own, viza], { posts: [] }, day(10)).id, viza.id, theme);
    const recent = { posts: [{ date: day(1), productId: viza.id }] };
    assert.equal(lib.chooseProduct(theme, [own, viza], recent, day(10)).id, own.id, theme);
    assert.equal(lib.chooseProduct(theme, [own, viza], recent, day(11)).id, viza.id, theme);
    const both = { posts: [{ date: day(9), productId: viza.id }, { date: day(9), productId: own.id }] };
    assert.equal(lib.chooseProduct(theme, [own, viza], both, day(10)), null, theme);
  }
});
