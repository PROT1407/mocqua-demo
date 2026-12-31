import { describe, expect, it } from 'vitest';
import { createCatalogSource } from '../../../ai-server/src/catalog.js';
import { createMessenger, findVietnamesePhone } from '../../../ai-server/src/facebook.js';
import { generateReply } from '../../../ai-server/src/gemini.js';
import { buildAssistant, OFF_TOPIC_REPLY, shapeReply, splitMessengerText, SYSTEM_PROMPT } from '../../../ai-server/src/prompt.js';
import { notifyOwner } from '../../../ai-server/src/telegram.js';
import { attachLandings, parseLandingSlugs } from '../../../ai-server/src/landings.js';

const landing = 'https://mocqua.com/m/sau-rieng-say-thang-hoa-yummy-anvat';
const payload = {
  products: [
    { id: 'own', label: 'Mộc Quả', name: 'Sầu riêng sấy', variants: [{ code: 'OWN1', weightLabel: '100g', price: 111000, shopId: 'sau-rieng-say-nha' }] },
    { id: 'yummy', label: 'Yummy', name: 'Sầu riêng sấy thăng hoa', variants: [{ code: 'Y1', weightLabel: '105g', price: 173000, shopId: 'sau-rieng-say-thang-hoa-yummy' }] },
    { id: 'cheers', label: 'Cheers+', name: 'Sầu riêng sấy thăng hoa', variants: [{ code: 'C1', weightLabel: '105g', price: 147000, shopId: 'sau-rieng-say-thang-hoa-cheers' }] },
  ],
  landings: [{ slug: 'sau-rieng-say-thang-hoa-yummy-anvat', productId: 'sau-rieng-say-thang-hoa-yummy' }],
};

function setup(answer = 'Dạ Mộc Quả nghe đây ạ.') {
  let time = 1_700_000_000_000;
  const calls = { sent: [], telegram: [], prompts: [] };
  const state = { answer };
  const loadCatalog = createCatalogSource({
    fetchImpl: async () => Response.json(payload),
    url: 'https://mocqua.com/api/danh-muc',
    origin: 'https://mocqua.com',
    bundle: false,
  });
  const make = () => createMessenger({
    settings: { verifyToken: 'v', appSecret: 's', pageToken: 'p' },
    loadCatalog,
    generate: (args) => {
      calls.prompts.push(args);
      const text = typeof state.answer === 'function' ? state.answer(args) : state.answer;
      return generateReply({ ...args, fetchImpl: async () => Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text }] } }] }) });
    },
    sendOwner: (text) => notifyOwner(text, {
      settings: { token: 'test-token', chatIds: ['owner'], enabled: true },
      fetchImpl: async (url, init) => {
        calls.telegram.push(JSON.parse(init.body));
        return Response.json({ ok: true });
      },
    }),
    fetchImpl: async (url, init) => {
      const body = JSON.parse(init.body);
      if (body.message?.text) calls.sent.push(body.message.text);
      return Response.json({});
    },
    apiKey: 'test-key',
    model: 'test-model',
    now: () => time,
    env: {},
    pace: false,
    durableBursts: true,
  });
  const bot = { messenger: make(), calls, state, loadCatalog };
  bot.say = async (...texts) => {
    for (const text of texts) {
      await bot.messenger({ object: 'page', entry: [{ messaging: [{ sender: { id: 'customer-1' }, recipient: { id: 'PAGE' }, message: { text } }] }] });
      await bot.messenger.idle();
    }
    time += 5000;
    await bot.messenger.flushDueBursts();
    await bot.messenger.idle();
  };
  bot.restart = () => {
    const saved = structuredClone(bot.messenger.exportState());
    bot.messenger = make();
    bot.messenger.importState(saved);
  };
  return bot;
}

describe('Bot Messenger: trả lời đủ, ưu tiên Viza Food, xin số điện thoại', () => {
  it('giữ nguyên câu trả lời và gửi link trần', async () => {
    const answer = 'Dạ sầu riêng sấy nhà em có nhiều loại và mức giá khác nhau tùy thuộc vào thương hiệu và khối lượng nha anh/chị.\n'
      + 'Ví dụ như sầu riêng sấy thăng hoa Yummy 105g có giá 169.000đ (https://mocqua.com/san-pham/sau-rieng-say-thang-hoa-yummy), hoặc sầu riêng sấy thăng hoa Cheers+ 105g chia sẵn 3 gói nhỏ có giá 149.000đ [Cheers+](https://mocqua.com/san-pham/sau-rieng-say-thang-hoa-cheers).\n'
      + 'Anh/chị xem thêm cửa hàng nhé.\nEm có thể tư vấn thêm cho anh/chị ạ.';
    const out = shapeReply(answer);
    expect(out).toContain('https://mocqua.com/san-pham/sau-rieng-say-thang-hoa-yummy');
    expect(out).toContain('https://mocqua.com/san-pham/sau-rieng-say-thang-hoa-cheers');
    expect(out).toContain('Em có thể tư vấn thêm cho anh/chị ạ.');
    expect(out).not.toMatch(/\(https?:|\]\(https?:/);
    expect(out).toContain('169.000đ');
  });

  it('chia tin dài theo dòng hoặc câu, không cắt giữa link', async () => {
    const lines = Array.from({ length: 30 }, (_, i) => 'Dòng ' + (i + 1) + ': Mộc Quả gửi anh/chị giá và thông tin sản phẩm ' + landing);
    const bot = setup(lines.join('\n'));
    await bot.say('sầu riêng sấy giá bao nhiêu');
    expect(bot.calls.sent.length).toBeGreaterThan(1);
    for (const part of bot.calls.sent) {
      expect(part.length).toBeLessThanOrEqual(2000);
      for (const url of part.match(/https?:\/\/\S+/g) || []) expect(url).toBe(landing);
    }
    expect(bot.calls.sent.join('\n')).toContain(lines.join('\n'));

    const paragraph = Array.from({ length: 40 }, (_, i) => 'Câu thứ ' + (i + 1) + ' xem tại ' + landing + ' nhé.').join(' ');
    const parts = splitMessengerText(paragraph);
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.join(' ')).toBe(paragraph);
    for (const part of parts) {
      expect(part.length).toBeLessThanOrEqual(2000);
      for (const url of part.match(/https?:\/\/\S+/g) || []) expect(url).toBe(landing);
    }
  });

  it('Gemini trả về bị đứt thì gọi lại, không gửi phần đứt', async () => {
    let n = 0;
    const reply = await generateReply({
      apiKey: 'k', model: 'm', system: 's', contents: [],
      fetchImpl: async () => {
        n += 1;
        return Response.json({ candidates: [n === 1
          ? { finishReason: 'MAX_TOKENS', content: { parts: [{ text: 'Xem https://mocqua.' }] } }
          : { finishReason: 'STOP', content: { parts: [{ text: 'Xem ' + landing }] } }] });
      },
    });
    expect(n).toBe(2);
    expect(reply).toBe('Xem ' + landing);
  });

  it('ưu tiên Viza Food, lấy giá live và dẫn landing đang đăng', async () => {
    const bot = setup('Dạ Yummy 105g giá 173.000đ: https://mocqua.com/san-pham/sau-rieng-say-thang-hoa-yummy\nCheers+ 105g giá 147.000đ: https://mocqua.com/san-pham/sau-rieng-say-thang-hoa-cheers');
    await bot.say('Sầu riêng sấy giá bao nhiêu');
    const system = bot.calls.prompts[0].system;
    const related = system.split('Sản phẩm liên quan:\n')[1].split('\n\n')[0].split('\n');
    expect(related[0]).toContain('Yummy');
    expect(related[0]).toContain('173000');
    expect(related[0]).toContain('landing: ' + landing);
    expect(related[related.length - 1]).toContain('Mộc Quả |');
    const priority = system.split('Sản phẩm liên quan:\n')[0];
    expect(priority).toContain('Món Viza Food khớp câu hỏi');
    expect(priority).toContain('147000');
    expect(bot.calls.sent[0]).toContain(landing);
    expect(bot.calls.sent[0]).toContain('https://mocqua.com/san-pham/sau-rieng-say-thang-hoa-cheers');

    const catalog = await bot.loadCatalog();
    const plain = catalog.items.map(({ landingUrl, ...item }) => item);
    const slugs = parseLandingSlugs('<urlset><url><loc>' + landing + '</loc></url></urlset>');
    expect(attachLandings(plain, slugs).find((item) => item.id === 'yummy').landingUrl).toBe(landing);
  });

  it('nhận diện số điện thoại Việt Nam', () => {
    expect(findVietnamesePhone('0912 345 678')).toBe('0912345678');
    expect(findVietnamesePhone('sđt: 0987.654.321')).toBe('0987654321');
    expect(findVietnamesePhone('+84 912-345-678')).toBe('0912345678');
    expect(findVietnamesePhone('(+84)912345678')).toBe('0912345678');
    expect(findVietnamesePhone('Giá 169.000đ, ship 30000đ')).toBe('');
    expect(findVietnamesePhone('mã 1234567890123')).toBe('');
  });

  it('khách gửi số thì báo Telegram và không hỏi lại số', async () => {
    const ask = 'Dạ sầu riêng còn hàng ạ. Anh/chị để lại số điện thoại để shop gọi lại tư vấn nhé.';
    const bot = setup(ask);
    await bot.say('Sầu riêng sấy giá bao nhiêu', 'loại Yummy còn không');
    await bot.say('vị thế nào');
    expect(bot.calls.prompts.at(-1).contents[0].parts[0].text).toContain('lượt này không hỏi số nữa');
    expect(bot.calls.sent.at(-1)).toBe('Dạ sầu riêng còn hàng ạ.');

    await bot.say('Mình là Lan, 0912 345 678');
    expect(bot.calls.telegram.length).toBe(1);
    const alert = bot.calls.telegram[0];
    expect(alert.chat_id).toBe('owner');
    expect(alert.text).toContain('PSID: customer-1');
    expect(alert.text).toContain('0912345678');
    expect(alert.text).toContain('Tên: Lan');
    expect(alert.text).toContain('Sầu riêng sấy giá bao nhiêu');
    expect(bot.calls.sent.at(-1)).toContain('đã nhận số điện thoại');

    bot.restart();
    await bot.say('Còn xoài không');
    expect(bot.calls.prompts.at(-1).contents[0].parts[0].text).toContain('Khách đã để lại số điện thoại rồi');
    expect(bot.calls.sent.at(-1)).not.toContain('để lại số điện thoại');
    await bot.say('0912345678');
    expect(bot.calls.telegram.length).toBe(1);
  });

  it('gom các tin đặt hàng liên tiếp và giữ cảnh báo đơn hàng', async () => {
    const bot = setup();
    await bot.say('Tên: Lan\nĐiện thoại: 0919997283\nĐịa chỉ: 12 Lê Lợi, quận 1\nSầu riêng sấy thăng hoa');
    expect(bot.calls.telegram.length).toBe(1);
    expect(bot.calls.telegram[0].text).toContain('ĐƠN FACEBOOK');
    expect(bot.calls.telegram[0].text).toContain('0919997283');

    const batch = setup();
    await batch.say('Tên: Mai', '0987654321', 'Địa chỉ: 12 Lê Lợi, quận 1\nSầu riêng sấy thăng hoa');
    expect(batch.calls.telegram.length).toBe(1);
    expect(batch.calls.telegram[0].text).toContain('ĐƠN FACEBOOK');
    expect(batch.calls.telegram[0].text).toContain('Mai');
    expect(batch.calls.telegram[0].text).toContain('0987654321');

    const lead = setup();
    await lead.say('Sầu riêng giá bao nhiêu', '0912345678');
    expect(lead.calls.telegram.length).toBe(1);
    expect(lead.calls.telegram[0].text).toContain('KHÁCH FACEBOOK ĐỂ LẠI SỐ ĐIỆN THOẠI');
    expect(lead.calls.telegram[0].text).toContain('Sầu riêng giá bao nhiêu');
  });

  it('câu hỏi ngoài lề chỉ nhận một câu đưa về cửa hàng', async () => {
    const bot = setup(({ contents }) => contents[0].parts[0].text.split('<<<').at(-1).includes('bài tập') ? '[NGOAI_LE] đáp án là 42' : 'Dạ Mộc Quả chào anh/chị ạ.');
    await bot.say('Làm giúp tôi bài tập toán này');
    expect(bot.calls.sent).toEqual([OFF_TOPIC_REPLY]);
    expect(bot.calls.prompts[0].system).toContain('[NGOAI_LE]');
    expect(SYSTEM_PROMPT).toContain('không trả lời nội dung đó');
    await bot.say('xin chào');
    expect(bot.calls.sent.at(-1)).toContain('chào anh/chị');
  });
});
