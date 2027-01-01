import { describe, expect, it } from 'vitest';
import { createCatalogSource } from '../../../ai-server/src/catalog.js';
import { createMessenger } from '../../../ai-server/src/facebook.js';
import { OFF_TOPIC_REPLY } from '../../../ai-server/src/prompt.js';

const base = {
  shipping: { shipFee: 30000, freeShip: 300000 },
  landings: [{ slug: 'xoai-cheers-qua', productId: 'xoai-cheers' }],
  combos: [{ sku: 'CB3X', parts: ['XC200', 'XC200', 'XC200'] }],
  products: [
    { id: 'xoai-cheers', label: 'Cheers+', name: 'Xoài sấy dẻo', cat: 'deo', shopId: 'xoai-cheers', variants: [
      { code: 'XC200', weightG: 200, weightLabel: '200g', price: 89000, shopId: 'xoai-cheers' },
    ] },
    { id: 'cb-x3', label: 'Cheers+', name: 'Combo 3 túi xoài sấy dẻo Cheers+ 200g', cat: 'combo', shopId: 'cb-x3', variants: [
      { code: 'CB3X', weightG: 600, weightLabel: '3 × 200g', price: 240000, shopId: 'cb-x3' },
    ] },
    { id: 'mc', label: 'Mộc Quả', name: 'Hạt mắc ca nứt vỏ', cat: 'hat', shopId: 'mc', variants: [
      { code: 'MC500', weightG: 500, weightLabel: '500g', price: 149000, shopId: 'mc' },
    ] },
  ],
};

const tet = { id: 'tet-duong-2027', name: 'Tết Dương lịch', label: 'Giá khuyến mãi năm mới', pct: 15, start: '2026-12-27', end: '2027-01-02', endsAt: '2027-01-02T16:59:59.000Z', scope: 'all' };

function setup({ holiday = null, answer = 'Dạ xoài sấy dẻo Cheers+ 200g giá 89.000đ ạ.', payload = base } = {}) {
  let time = 1_798_000_000_000;
  const calls = { sent: [] };
  const state = { holiday, answer };
  const loadCatalog = createCatalogSource({
    fetchImpl: async () => Response.json({ ...payload, holiday: state.holiday }),
    url: 'https://mocqua.com/api/danh-muc',
    origin: 'https://mocqua.com',
    bundle: false,
    ttlMs: 1,
  });
  const make = () => createMessenger({
    settings: { verifyToken: 'v', appSecret: 's', pageToken: 'p' },
    loadCatalog,
    generate: async () => (typeof state.answer === 'function' ? state.answer() : state.answer),
    sendOwner: async () => ({ sent: 1 }),
    fetchImpl: async (url, init) => {
      const body = JSON.parse(init.body);
      if (body.message?.text) calls.sent.push({ to: body.recipient.id, text: body.message.text });
      return Response.json({});
    },
    apiKey: 'test-key',
    model: 'test-model',
    now: () => time,
    env: {},
    pace: false,
    durableBursts: true,
  });
  const bot = { messenger: make(), calls, state };
  bot.say = async (text, psid = 'khach-1') => {
    await bot.messenger({ object: 'page', entry: [{ messaging: [{ sender: { id: psid }, recipient: { id: 'PAGE' }, message: { text } }] }] });
    await bot.messenger.idle();
    time += 5000;
    await bot.messenger.flushDueBursts();
    await bot.messenger.idle();
    return calls.sent.filter((m) => m.to === psid).map((m) => m.text);
  };
  bot.restart = () => {
    const saved = structuredClone(bot.messenger.exportState());
    bot.messenger = make();
    bot.messenger.importState(saved);
  };
  return bot;
}

describe('Bot Messenger: chào khách dịp lễ', () => {
  it('không có dịp lễ thì trả lời như cũ', async () => {
    const bot = setup({ holiday: null });
    const out = await bot.say('xoài sấy giá bao nhiêu');
    expect(out[0].startsWith('Dạ xoài')).toBe(true);
    expect(out.join('\n')).not.toContain('kính chúc');
  });

  it('có dịp lễ: câu đầu mở đầu bằng lời chúc và mức giảm, ngày từ web', async () => {
    const bot = setup({ holiday: tet });
    const out = await bot.say('xoài sấy giá bao nhiêu');
    const first = out[0].split('\n')[0];
    expect(first).toContain('năm mới');
    expect(first).toContain('giảm 15%');
    expect(first).toContain('02/01/2027');
    expect(first).toContain('https://mocqua.com/m/xoai-cheers-qua');
  });

  it('mỗi khách chỉ được chào một lần mỗi dịp, kể cả sau khi khởi động lại', async () => {
    const bot = setup({ holiday: tet });
    await bot.say('xoài sấy giá bao nhiêu');
    bot.restart();
    const again = await bot.say('còn mắc ca không');
    expect(again.filter((t) => t.includes('kính chúc')).length).toBe(1);
    const other = await bot.say('xoài sấy giá bao nhiêu', 'khach-2');
    expect(other[0]).toContain('kính chúc');
    bot.state.holiday = { ...tet, id: 'tet-2027', name: 'Tết Nguyên Đán', pct: 20, end: '2027-02-09' };
    await new Promise((r) => setTimeout(r, 5));
    const tetNext = await bot.say('xoài ngon không');
    const greeted = tetNext.filter((t) => t.includes('kính chúc'));
    expect(greeted.length).toBe(2);
    expect(greeted[1]).toContain('thịnh vượng');
    expect(greeted[1]).toContain('giảm 20%');
  });

  it('không tự bịa mức giảm khi web không gửi phần trăm', async () => {
    const bot = setup({ holiday: { ...tet, pct: null } });
    const out = await bot.say('xin chào');
    expect(out[0]).toContain('kính chúc');
    expect(out[0]).not.toMatch(/giảm \d+%/);
  });
});

describe('Bot Messenger: luôn nêu combo tiết kiệm', () => {
  it('khách hỏi món có combo rẻ hơn thì câu trả lời có combo, mức tiết kiệm và link', async () => {
    const bot = setup();
    const out = await bot.say('xoài sấy dẻo cheers 200g giá bao nhiêu');
    const all = out.join('\n');
    expect(all).toContain('Gợi ý tiết kiệm: Combo 3 túi xoài sấy dẻo Cheers+ 200g');
    expect(all).toContain('giá 240.000đ');
    expect(all).toContain('tiết kiệm 27.000đ');
    expect(all).toContain('https://mocqua.com/m/xoai-cheers-qua');
  });

  it('không lặp lại nếu câu trả lời đã có combo', async () => {
    const bot = setup({ answer: 'Dạ anh/chị có thể lấy Combo 3 túi xoài sấy dẻo Cheers+ 200g cho lợi hơn ạ.' });
    const out = await bot.say('xoài sấy dẻo cheers 200g');
    expect(out.join('\n')).not.toContain('Gợi ý tiết kiệm');
  });

  it('món không có combo thì không thêm', async () => {
    const bot = setup({ answer: 'Dạ mắc ca 500g giá 149.000đ ạ.' });
    const out = await bot.say('hạt mắc ca nứt vỏ giá bao nhiêu');
    expect(out.join('\n')).not.toContain('Gợi ý tiết kiệm');
  });

  it('combo không rẻ hơn mua lẻ thì không nêu', async () => {
    const payload = structuredClone(base);
    payload.products[1].variants[0].price = 270000;
    const bot = setup({ payload });
    const out = await bot.say('xoài sấy dẻo cheers 200g');
    expect(out.join('\n')).not.toContain('Gợi ý tiết kiệm');
  });

  it('câu từ chối ngoài lề không bị thêm combo', async () => {
    const bot = setup({ answer: '[NGOAI_LE]' });
    const out = await bot.say('xoài sấy dẻo hôm nay thời tiết thế nào');
    expect(out.join('\n')).toContain(OFF_TOPIC_REPLY);
    expect(out.join('\n')).not.toContain('Gợi ý tiết kiệm');
  });
});
