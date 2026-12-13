// Bản 4: một khuôn trang bán. Mỗi món một bài. Giá và phí giao gắn lúc render, không ghi số ở đây.
import { shopContact } from './contact.js';
import { mark, PROMPTS } from './landing-ban3.js';

const BAN4 = {
  'vz-gg-cb-xc'(facts) {
    const parts = Array.isArray(facts?.parts) ? facts.parts : [];
    const bags = parts.length
      ? parts.map((part) => `Một túi ${part.name}${part.weight ? `, ${part.weight}` : ''}.`)
      : [
        'Một túi Xoài sấy dẻo muối ớt GoodGood, 100g.',
        'Một túi Cóc sấy dẻo muối ớt GoodGood, 100g · túi đỏ.',
      ];
    const grams = parts.reduce((sum, part) => sum + gramOf(part.weight), 0);
    const total = grams > 0 ? `${grams}g` : '200g';
    const address = shopContact.address;
    return {
      meta: 'Combo xoài muối ớt và cóc muối ớt GoodGood, hai túi 100g riêng. Mộc Quả không sang chiết.',
      hero: {
        eyebrow: 'MỘC QUẢ · ĐỒ ĂN VẶT TRÁI CÂY SẤY',
        title: 'Combo xoài muối ớt + cóc muối ớt · GoodGood (2 × 100g)',
        note: 'Tách riêng 2 túi, không trộn lẫn',
        bullets: [
          'Nguyên túi từ nhà sản xuất GoodGood. Mộc Quả không sang chiết.',
          '2 túi riêng: 100g xoài và 100g cóc, tiện ăn vặt hoặc chia sẻ.',
          `Giao từ ${address}.`,
        ],
      },
      sections: [
        {
          h: 'Vì sao combo này dễ ăn và tiện mang theo?',
          body: [
            'Hai túi đứng riêng. Hương xoài ở lại túi xoài, hương cóc ở lại túi cóc. Không ai phải ăn một bao đã trộn sẵn.',
            'Cóc chua là chính, ngọt rất ít, mặn cay nhẹ, miếng vẫn sần sật. Xoài là sấy dẻo muối ớt. Trang túi xoài 100g không chép thêm độ ngọt hay độ cay, nên Mộc Quả không bịa tỉ lệ. Ngọt mặn một bên, chua một bên.',
            'Bao bì GoodGood nguyên. Shop không mở ra trộn, không sang chiết.',
          ].join('\n\n'),
        },
        {
          h: 'Bên trong combo gồm những gì?',
          items: bags,
          body: `Tổng khối lượng tính ${total}. Mở túi nào cũng được, túi kia để nguyên.`,
        },
        {
          h: 'Bảo quản & giao nhận',
          ship: true,
          body: [
            `Hạn dùng in trên bao bì từng túi. ${mark('lô hàng mới?')}`,
            'Túi chưa mở: để khô ráo, thoáng mát, tránh nắng.',
            'Túi đã mở thì hàn kín, không đậy miệng lại được. Ăn ngay, muộn nhất trong ba ngày. Ăn chưa hết thì cho vào hộp đậy kín.',
            mark(PROMPTS.ship),
            mark(PROMPTS.pack),
            `Nếu túi rách hoặc hở mép, chụp ảnh gửi Zalo. ${mark('quy trình đổi hoặc bù khi túi rách, hở mép')}`,
          ].join('\n\n'),
        },
      ],
      faqs: [
        {
          q: 'Combo này hợp với ai?',
          a: 'Hợp người muốn xoài muối ớt và cóc muối ớt trong một lần đặt, để ăn vặt hoặc chia hai túi. Ai chỉ ăn một vị thì nhắn Zalo hỏi túi lẻ.',
        },
        {
          q: 'Có sang chiết không?',
          a: 'Không. Mộc Quả gửi hai túi GoodGood nguyên, không sang chiết, không trộn chung.',
        },
        {
          q: 'Mở ăn không hết thì bảo quản sao?',
          a: 'Ăn ngay, muộn nhất trong ba ngày. Phần còn cho vào hộp đậy kín, để khô mát, tránh nắng. Túi chưa bóc thì để nguyên.',
        },
        {
          q: 'Đặt hàng ở đâu?',
          a: `Đặt tại Mộc Quả, ${address}. Bấm Mua ngay qua Zalo hoặc Thêm vào giỏ trên trang này.`,
        },
      ],
      close: { h: 'Đặt Combo xoài + cóc muối ớt GoodGood ({price})' },
    };
  },
};

function gramOf(weight) {
  const match = String(weight || '').match(/(\d+)\s*g/i);
  return match ? Number(match[1]) : 0;
}

export function ban4Document(facts) {
  const build = BAN4[facts?.id];
  return build ? build(facts) : null;
}

export function ban4Ids() {
  return Object.keys(BAN4);
}

export function hasBan4(productId) {
  return Object.prototype.hasOwnProperty.call(BAN4, productId);
}

export function filledFaqs(faqs) {
  return (faqs || []).filter((item) => {
    const answer = String(item?.a || '').trim();
    return item?.q && answer && !/Anh điền/.test(answer);
  });
}

function paras(text) {
  return String(text || '').split(/\n+/).map((line) => line.trim()).filter(Boolean);
}

function actions(ctx, { repeat = false } = {}) {
  const esc = ctx.esc;
  const label = ctx.oos ? 'Hết hàng' : 'Thêm vào giỏ';
  const id = repeat ? '' : ' id="land-add"';
  return `<div class="land__actions land4__actions">
    <a class="btn land__zalo" href="${esc(ctx.zalo)}" target="_blank" rel="noopener">Mua ngay qua Zalo</a>
    <button class="btn btn--ghost" type="button"${id} data-add data-sku="${esc(ctx.sku)}"${ctx.oos ? ' disabled' : ''}>${label}</button>
  </div>`;
}

export function renderBan4(doc, ctx) {
  const esc = ctx.esc;
  const hero = doc.hero || {};
  const price = `<p class="land__price"><b>${esc(ctx.priceLabel)}</b>${ctx.strikeLabel ? `<s>${esc(ctx.strikeLabel)}</s>` : ''}</p>`;
  const bullets = (hero.bullets || []).map((line) => `<li>${esc(line)}</li>`).join('');
  const blocks = (doc.sections || []).map((section) => {
    const items = (section.items || []).map((line) => `<li>${esc(line)}</li>`).join('');
    const body = paras(section.body).map((line) => `<p>${esc(line)}</p>`).join('');
    const ship = section.ship && ctx.shipText ? `<p>${esc(ctx.shipText)}</p>` : '';
    return `<section><h2>${esc(section.h)}</h2>${items ? `<ul>${items}</ul>` : ''}${body}${ship}</section>`;
  }).join('');
  const questions = (doc.faqs || []).map((item) => `<details class="land__faq"><summary>${esc(item.q)}</summary><p>${esc(item.a)}</p></details>`).join('');
  const close = String(doc.close?.h || '').replaceAll('{price}', ctx.priceLabel);
  const photo = ctx.image
    ? `<img id="land-photo" src="${esc(ctx.image)}" alt="${esc(hero.title || '')}">${ctx.thumbs || ''}`
    : '';
  return `<div class="land4__hero wrap">
    <div class="land4__photo">${photo}</div>
    <div class="land4__buy">
      <p class="land4__eyebrow">${esc(hero.eyebrow || '')}</p>
      <h1>${esc(hero.title || '')}</h1>
      ${price}
      ${ctx.priceNote || ''}
      <p class="land4__note">${esc(hero.note || '')}</p>
      <ul class="land4__bullets">${bullets}</ul>
      ${actions(ctx)}
    </div>
  </div>
  <div class="land4__story wrap">
    ${blocks}
    <section><h2>Câu hỏi thường gặp</h2>${questions}</section>
    <section class="land4__cta"><h2>${esc(close)}</h2>${actions(ctx, { repeat: true })}</section>
  </div>`;
}
