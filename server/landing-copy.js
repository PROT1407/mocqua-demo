// Mô tả trang bán. Fact lấy từ danh mục. Thiếu thì nói thật, không bịa hạn dùng hay xuất xứ.
import { aiHealthUrl, DEFAULT_AI_SERVER_URL } from './warmup.js';
import { LANDING_SYSTEM } from '../ai-server/src/landing-copy.js';
import { essayFor } from './landing-essays.js';

export { LANDING_SYSTEM };

export const SHIP_ANSWER = 'Phí giao 30.000đ cho đơn từ 199k. Đơn từ 300.000đ được miễn phí giao.';

const HEADS = ['Hương vị', 'Từ trái chín đến túi sấy', 'Thành phần', 'Hạn dùng & bảo quản', 'Thưởng thức ngon hơn', 'Dành cho ai'];

export function usesTemplate(page) {
  if (page?.copyKind === 'custom') return false;
  if (page?.copyKind === 'template') return true;
  const text = String(page?.description || '');
  if (!text.trim()) return true;
  return /1\.\s*Ăn vô|Thích thì nhắn Zalo/.test(text);
}

export function landingSections(facts, tone = 'anvat') {
  const essay = essayFor(facts, tone);
  if (essay) {
    return essay.sections.map((section) => ({
      h: section.h,
      p: String(section.body || '').split(/\n+/).map((line) => line.trim()).filter(Boolean),
    }));
  }
  return genericSections(facts, tone);
}

function genericSections(facts, tone = 'anvat') {
  const name = speakName(facts);
  const method = dryMethod(facts);
  const weight = clean(facts.weight);
  const bundle = isBundle(facts);
  const taste = bundle ? comboTaste(facts) : tasteLine(facts, method);
  const origin = originLine(facts);
  const ingredient = ingredientLine(facts);
  const keep = keepLine(facts);
  const serve = serveLine(tone, name);
  const who = whoLine(tone);
  const close = ctaLine(facts);
  const care = bundle
    ? 'Mỗi túi giữ cách sấy của chính túi đó. Không có một mẻ trộn sẵn.'
    : method === 'sấy thăng hoa'
    ? 'Sấy thăng hoa giữ miếng khô và xốp. Mở ra ăn ngay, đừng để lâu ngoài không khí kẻo miếng mềm lại.'
    : method === 'sấy dẻo'
      ? 'Sấy dẻo giữ miếng mềm. Ăn chậm, nhai kỹ, vị ngọt sẽ rõ hơn là ăn vội một lúc nhiều.'
      : method === 'sấy giòn'
        ? 'Sấy giòn thì miếng kêu nhẹ khi cắn. Mở ra ăn ngay, để lâu ngoài không khí miếng hết giòn.'
        : 'Ăn liền trong túi. Không cần chiên, không cần thêm đường.';
  return [
    { h: 'Hương vị', p: [taste, care, 'Mộc Quả không thêm lời hoa mỹ hơn những gì túi này có. Anh/chị nếm một miếng là biết có hợp miệng mình hay không.'] },
    { h: 'Từ trái chín đến túi sấy', p: bundle
      ? [comboOrigin(facts), weight ? `Quy cách cả phần: ${weight}.` : 'Khối lượng từng túi in trên bao bì.', 'Mộc Quả để từng túi riêng, không sang chiết chung một bao.']
      : [origin, weight ? `Quy cách đang bán: ${weight}.` : 'Khối lượng in trên bao bì.', 'Mộc Quả giữ nguyên túi nhà sản xuất, không sang chiết, không trộn thêm món khác vào trong.'] },
    { h: 'Thành phần', p: [bundle ? 'Thành phần ghi trên từng túi. Mộc Quả không viết một bảng gộp cho cả phần.' : ingredient, 'Muốn chắc, cứ đọc dòng thành phần trên chính túi khi nhận hàng. Mộc Quả không viết thêm chứng nhận nào nếu bao bì không ghi.'] },
    { h: 'Hạn dùng & bảo quản', p: [keep, 'Gửi đi, Mộc Quả xếp túi nằm yên trong hộp, tránh bị ép bẹp. Nhận về cứ để nơi khô, thoáng, tránh nắng chiếu thẳng.'] },
    { h: 'Thưởng thức ngon hơn', p: [serve, 'Một túi nhỏ đủ cho một lần ngồi, hoặc chia vài người. Mở ra ăn ngay, muộn nhất trong ba ngày.'] },
    { h: 'Dành cho ai', p: [who, 'Nếu chưa ăn món này bao giờ, một túi là đủ để biết. Hợp thì lấy thêm. Chưa hợp thì không sao, Mộc Quả vẫn còn vị khác để hỏi.', close] },
  ];
}

export function landingFaqs() {
  return [
    { q: 'Phí giao hàng thế nào?', a: SHIP_ANSWER },
    { q: 'Hạn dùng xem ở đâu?', a: 'Hạn dùng in trên bao bì, Mộc Quả luôn gửi lô mới.' },
  ];
}

export function voiceDocument(facts, tone = 'anvat') {
  const essay = essayFor(facts, tone);
  const doc = essay || {
    meta: genericMeta(facts, tone),
    intro: '',
    sections: genericSections(facts, tone).map((section) => ({ h: section.h, body: section.p.join('\n\n') })),
    faqs: [{ q: 'Hạn dùng xem ở đâu?', a: 'Hạn dùng in trên bao bì, Mộc Quả luôn gửi lô mới.' }],
  };
  const given = (doc.faqs || []).filter((item) => item?.q);
  const ship = given.find((item) => /phí giao/i.test(item.q));
  const faqs = given.filter((item) => !/phí giao/i.test(item.q));
  faqs.push({ q: ship?.q || 'Phí giao hàng thế nào?', a: SHIP_ANSWER });
  return { meta: doc.meta, intro: doc.intro || '', sections: doc.sections, faqs };
}

export function fallbackCopy(facts) {
  const taste = facts.taste || facts.short || 'Vị trái cây sấy, ăn liền.';
  const origin = [
    facts.fruit ? `Làm từ ${facts.fruit}` : 'Làm từ trái cây sấy',
    facts.origin || facts.brand || '',
  ].filter(Boolean).join('. ').replace(/\.\.+/g, '.');
  const storage = facts.storage || 'Đậy kín sau khi mở, để nơi khô ráo, tránh nắng.';
  const name = facts.name || 'món này';
  return [
    `1. Ăn vô vị gì\n${taste}`,
    `2. Làm từ trái gì, ở đâu\n${origin}.`,
    `3. Cách bảo quản\n${storage}`,
    `Thích thì nhắn Zalo hoặc thêm ${name} vào giỏ, Mộc Quả gói gửi.`,
  ].join('\n\n');
}

export function fallbackCopyV2(facts, tone = 'anvat') {
  const doc = voiceDocument(facts, tone);
  const body = [doc.intro, ...doc.sections.map((section) => `${section.h}\n${section.body}`)].filter(Boolean).join('\n\n');
  const faq = doc.faqs.map((item) => `${item.q}\n${item.a}`).join('\n\n');
  return `${body}\n\nCâu hỏi thường gặp\n${faq}`;
}

function genericMeta(facts, tone = 'anvat') {
  const name = speakName(facts);
  const weight = clean(facts.weight);
  const method = dryMethod(facts);
  const bit = weight ? `${name} ${weight}` : name;
  const feel = method === 'sấy thăng hoa'
    ? 'giòn xốp, chua ngọt thanh'
    : method === 'sấy dẻo'
      ? 'dẻo mềm, ngọt đậm'
      : method === 'sấy giòn'
        ? 'giòn rụm, thơm trái chín'
        : 'ăn liền, vị trái cây sấy';
  const toneBit = tone === 'tet' ? 'Hợp mâm trà ngày Tết.' : tone === 'qua' ? 'Gọn để bỏ vào hộp quà.' : 'Vừa nhâm nhi trà chiều.';
  return clipWords(`${bit}, ${feel}. ${toneBit} Mộc Quả gói cẩn thận, giao từ TP.HCM.`, 155);
}

export function landingMeta(facts, tone = 'anvat') {
  const essay = essayFor(facts, tone);
  if (essay?.meta) return clipWords(essay.meta, 160);
  return genericMeta(facts, tone);
}

export function aiServerOrigin(env = process.env) {
  const raw = String(env.AI_SERVER_URL || '').trim();
  if (raw) {
    try {
      const url = new URL(raw);
      if (url.protocol === 'https:' || url.protocol === 'http:') return url.origin;
    } catch { /* dùng địa chỉ đánh thức */ }
  }
  if (!String(env.AI_SERVER_HEALTH_URL || '').trim()) return DEFAULT_AI_SERVER_URL;
  const health = aiHealthUrl(env);
  if (!health) return '';
  try { return new URL(health).origin; } catch { return ''; }
}

export async function writeLandingCopy(facts, tone, { fetchImpl = globalThis.fetch, env = process.env } = {}) {
  const backup = fallbackCopyV2(facts, tone);
  if (env.LANDING_AI === '0') return { text: backup, source: 'catalog' };
  const origin = aiServerOrigin(env);
  if (!origin) return { text: backup, source: 'catalog' };
  try {
    const res = await fetchImpl(`${origin}/api/landing-copy`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ tone, facts }),
      signal: AbortSignal.timeout(8000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.text) return { text: backup, source: 'catalog' };
    return { text: String(data.text).trim(), source: 'ai' };
  } catch {
    return { text: backup, source: 'catalog' };
  }
}

function speakName(facts) {
  const name = clean(facts.name) || 'trái cây sấy';
  if (/mít|mit/i.test(`${name} ${facts.fruit || ''}`)) return name.replace(/mít thái/gi, 'mít sấy Thái');
  return name;
}

function dryMethod(facts) {
  const blob = `${facts.cat || ''} ${facts.name || ''} ${facts.short || ''}`;
  if (/thanghoa|thăng hoa/i.test(blob)) return 'sấy thăng hoa';
  if (/deo|sấy dẻo|dẻo/i.test(blob)) return 'sấy dẻo';
  if (/gion|sấy giòn|giòn/i.test(blob)) return 'sấy giòn';
  return 'sấy';
}

function tasteLine(facts, method) {
  const catalog = clean(facts.taste || facts.short || '');
  const honest = method === 'sấy thăng hoa'
    ? 'Múi sấy thăng hoa thường giòn xốp và tan nhẹ, mùi trái chín còn đó nhưng dịu hơn trái vừa hái.'
    : method === 'sấy dẻo'
      ? 'Miếng sấy dẻo mềm, ngọt chậm, hợp ăn từng miếng chứ không nhai vội.'
      : method === 'sấy giòn'
        ? 'Miếng sấy giòn rụm, thơm mùi trái chín, cầm không dính tay.'
        : 'Ăn liền, vị trái cây sấy, không cần chế biến thêm.';
  return catalog ? `${catalog} ${honest}` : honest;
}

function isBundle(facts) {
  return facts.form === 'combo' || facts.form === 'hop' || (Array.isArray(facts.parts) && facts.parts.length > 0) || /thập cẩm|nhiều vị/i.test(`${facts.fruit || ''} ${facts.name || ''}`);
}

function comboTaste(facts) {
  const parts = Array.isArray(facts.parts) ? facts.parts : [];
  if (!parts.length) return 'Mỗi túi một vị. Mở túi nào ăn túi đó. Không có một mùi trộn sẵn trong một bao.';
  const bits = parts.map((part) => {
    const name = /mít/i.test(`${part.fruit || ''} ${part.name || ''}`) ? part.name.replace(/mít thái/gi, 'mít sấy Thái') : part.name;
    const note = clean(part.short);
    return note ? `${name}: ${note}` : name;
  });
  return `Mở từng túi một, đừng tưởng đây là một vị trộn. ${bits.join(' ')} Ăn xen thì miệng đổi, nhưng từng túi vẫn đứng riêng.`;
}

function comboOrigin(facts) {
  const parts = Array.isArray(facts.parts) ? facts.parts : [];
  if (!parts.length) return 'Phần này là nhiều túi riêng, không trộn chung một bao.';
  const lines = parts.map((part) => {
    const name = /mít/i.test(`${part.fruit || ''} ${part.name || ''}`) ? String(part.name || '').replace(/mít thái/gi, 'mít sấy Thái') : part.name;
    const method = dryMethod({ cat: part.cat, name: part.name, short: part.short });
    const qty = part.qty > 1 ? `${part.qty} túi` : 'Một túi';
    const weight = part.weight ? ` ${part.weight}` : '';
    return `${qty} ${name}${weight}, ${method}.`;
  });
  return `Mỗi món một túi, không nhập chung. ${lines.join(' ')} Mở túi nào ăn túi đó.`;
}

function originLine(facts) {
  if (isBundle(facts)) return comboOrigin(facts);
  const spoken = /mít/i.test(`${facts.fruit || ''} ${facts.name || ''}`) ? 'mít sấy Thái' : clean(facts.fruit);
  const notes = [clean(facts.process), clean(facts.origin), clean(facts.brand) ? `Nhãn ${clean(facts.brand)}` : ''].filter(Boolean);
  const lead = spoken
    ? `Túi này làm từ ${spoken}, ${dryMethod(facts)}, đóng nguyên bao bì.`
    : `Túi nguyên, ${dryMethod(facts)}, Mộc Quả không sang chiết.`;
  const tail = notes.map((bit) => (/[.!?]$/.test(bit) ? bit : `${bit}.`)).join(' ');
  return tail ? `${lead} ${tail}` : `${lead} Mộc Quả giao đi từ TP.HCM.`;
}

function ingredientLine(facts) {
  const raw = clean(facts.ingredients);
  if (raw) return `Trên bao bì ghi: ${raw}.`;
  return 'Thành phần ghi trên bao bì. Mộc Quả bán nguyên túi, không thêm gì vào trong.';
}

function keepLine(facts) {
  const storage = clean(facts.storage);
  const expiry = clean(facts.expiry);
  const dated = expiry && !/xem trên bao bì/i.test(expiry) ? expiry : 'Hạn dùng in trên bao bì, Mộc Quả luôn gửi lô mới.';
  const catalogZip = /zip|khóa|kéo kín|kẹp kín|gấp kín/i.test(storage);
  const viza = facts.maker === 'viza';
  if (viza) {
    return `${dated} Túi hàn kín, mở ra không đậy lại được. Ăn ngay, muộn nhất trong ba ngày. Túi chưa mở để nơi khô mát, tránh nắng.`;
  }
  if (storage && !catalogZip) return `${dated} ${storage}`;
  if (storage && catalogZip) return `${dated} ${storage}`;
  return `${dated} Sau khi mở nên ăn sớm. Túi chưa mở để nơi khô mát, tránh nắng. Cách giữ miệng túi ghi trên bao bì.`;
}

function serveLine(tone, name) {
  if (tone === 'tet') {
    return `${name} để trên mâm trà ngày Tết vừa đủ: khách đến thì mở một túi, không cần bày biện nhiều. Ăn kèm trà nóng, chuyện sẽ dài hơn một chút.`;
  }
  if (tone === 'qua') {
    return `Bỏ ${name} vào hộp quà, kèm một lời chúc ngắn. Người nhận mở ra thấy túi nguyên, nhãn rõ, ăn được ngay chứ không chỉ để ngắm.`;
  }
  return `${name} hợp trà chiều, ngăn bàn của dân văn phòng, hoặc hộp quà vặt cho trẻ nhỏ. Một nhúm là đủ, không ngấy.`;
}

function whoLine(tone) {
  if (tone === 'tet') return 'Dành cho người muốn biếu một món gọn, sạch, nói được lời chúc mà không nặng túi.';
  if (tone === 'qua') return 'Dành cho người chọn quà cẩn thận, muốn món ăn được và dễ giữ.';
  return 'Dành cho người thích nhâm nhi một mình, hoặc để sẵn cho cả nhà khi đói nhẹ.';
}

function ctaLine(facts) {
  const start = facts.form === 'tui'
    ? 'Muốn chắc khẩu vị, cứ nếm một túi trước khi ghép combo. '
    : 'Nếu muốn đổi vị, cứ xem thêm túi lẻ cùng loại trước khi lấy nguyên phần. ';
  return `${start}Anh/chị muốn nếm thử, cứ thêm một túi vào giỏ — Mộc Quả gói cẩn thận gửi tận tay. Cần hỏi thêm vị hay cách biếu, nhắn Zalo cho Mộc Quả nhé.`;
}

function clipWords(text, max) {
  const cleanText = clean(text);
  if (cleanText.length <= max) return cleanText;
  const cut = cleanText.slice(0, max);
  const stop = Math.max(cut.lastIndexOf(' '), cut.lastIndexOf('.'));
  return `${(stop > 40 ? cut.slice(0, stop) : cut).replace(/[,\s]+$/, '')}.`;
}

function clean(value) {
  return String(value || '')
    .replace(/\bri\s*6\b/gi, '')
    .replace(/thần thánh|số 1/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.])/g, '$1')
    .trim();
}

export { HEADS };
