// Tự đăng bài lên Fanpage Mộc Quả – phần chọn chủ đề, chọn món, viết caption (không gọi mạng ngoài Gemini).
// Chạy trong GitHub Actions (scripts/fb-autopost.mjs). Không bịa giá: mọi giá lấy từ danh mục đang bán.

import { activeSeason, seasonalPrompt, splitSeasonal } from './fb-autopost-season.mjs';
import { storyFood, storyHashtags, storyPrompt, storyTemplate, storyProblem, storyTimeProblem } from './fb-autopost-story.mjs';

export const THEMES = ['qua-tet', 'san-pham', 'kien-thuc', 'binh-luan', 'tang-ai'];
export const THEME_LABELS = {
  'qua-tet': 'Quà Tết / combo',
  'san-pham': 'Giới thiệu một sản phẩm lẻ',
  'kien-thuc': 'Kiến thức vui',
  'binh-luan': 'Bài kéo bình luận',
  'tang-ai': 'Gợi ý tặng ai / dịp nào',
  landing: 'Trang bán sản phẩm / combo',
  'cau-chuyen': 'Câu chuyện Mộc Quả',
};
export const SITE = 'https://mocqua.com';
export const REPEAT_DAYS = 10;
const VN_OFFSET_MS = 7 * 3600 * 1000;

export function vnDate(now = new Date()) {
  return new Date(now.getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);
}

export function dayNumber(dateStr) {
  return Math.floor(Date.parse(dateStr + 'T00:00:00Z') / 86400000);
}

export function themeForDate(dateStr) {
  const n = dayNumber(dateStr);
  return THEMES[((n % THEMES.length) + THEMES.length) % THEMES.length];
}

export function vnd(n) {
  return Math.round(Number(n) || 0).toLocaleString('vi-VN') + 'đ';
}

export function isCombo(p) {
  return (Array.isArray(p.comboOf) && p.comboOf.length > 0) || p.mixed === true || /^combo\b/i.test(p.name || '') || p.cat === 'set';
}

function sellable(v) {
  return v && v.price > 0 && !v.oos;
}

// Quy cách đại diện: quy cách mặc định nếu còn bán, không thì quy cách còn bán rẻ nhất.
export function pickVariant(p) {
  const ok = (p.variants || []).filter(sellable);
  if (!ok.length || p.oos) return null;
  const def = ok.find((v) => v.sku === p.defaultSku);
  return def || ok.slice().sort((a, b) => a.price - b.price)[0];
}

function stripQuery(src) {
  return String(src || '').split('?')[0];
}

function isPhotoFormat(src) {
  return /\.(jpe?g|png|gif|bmp|tiff?)$/i.test(stripQuery(src));
}

// Ảnh đăng Facebook: đúng ảnh bìa đang hiện trên web (cardImg, đã tính ảnh chủ shop đổi trong admin).
// Facebook chỉ nhận .jpeg, .bmp, .png, .gif, .tiff nên ảnh bìa WebP sẽ được đổi sang JPEG trước khi tải lên.
export function pickImage(p) {
  const card = p.cardImg || '';
  if (!card) return null;
  return { path: card, convert: !isPhotoFormat(card) };
}

export function absoluteUrl(src) {
  const s = String(src || '');
  if (/^https?:\/\//i.test(s)) return s;
  return SITE + (s.startsWith('/') ? s : '/' + s);
}

export function productUrl(p) {
  return SITE + '/san-pham/' + encodeURIComponent(p.id);
}

export function recentProductIds(state, dateStr, days = REPEAT_DAYS) {
  const today = dayNumber(dateStr);
  const ids = new Set();
  for (const post of state?.posts || []) {
    // Bài kể chuyện không làm thay đổi việc chọn món và trang bán của các chủ đề cũ.
    if (post?.theme === 'cau-chuyen') continue;
    if (!post?.productId || !post?.date) continue;
    const age = today - dayNumber(post.date);
    if (age >= 0 && age < days) ids.add(post.productId);
  }
  return ids;
}

function featuredRank(p) {
  return Number.isInteger(p.featured) ? p.featured : 999;
}

function rotate(list, seed) {
  if (!list.length) return list;
  const k = ((seed % list.length) + list.length) % list.length;
  return [...list.slice(k), ...list.slice(0, k)];
}

function candidatesFor(theme, products) {
  const usable = products.filter((p) => pickVariant(p) && pickImage(p));
  const combos = usable.filter(isCombo);
  const singles = usable.filter((p) => !isCombo(p) && ['deo', 'thanghoa', 'gion', 'kho', 'omai', 'hat'].includes(p.cat));
  const promo = (p) => (pickVariant(p)?.compareAt > pickVariant(p)?.price ? 0 : 1);
  const byFeatured = (a, b) => promo(a) - promo(b) || featuredRank(a) - featuredRank(b) || a.name.localeCompare(b.name, 'vi');
  if (theme === 'qua-tet') return combos.slice().sort(byFeatured);
  if (theme === 'tang-ai') {
    const gifts = [...combos, ...usable.filter((p) => !isCombo(p) && p.cat === 'set')];
    return gifts.sort((a, b) => featuredRank(a) - featuredRank(b) || a.name.localeCompare(b.name, 'vi'));
  }
  if (theme === 'san-pham') return singles.slice().sort((a, b) => featuredRank(a) - featuredRank(b) || a.name.localeCompare(b.name, 'vi'));
  // kiến thức / kéo bình luận: món chủ lực còn bán, ảnh đẹp
  const pool = [...singles, ...combos].sort((a, b) => featuredRank(a) - featuredRank(b) || a.name.localeCompare(b.name, 'vi'));
  return pool;
}

function plainBrand(value) {
  return String(value || '').normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
}

const VIZA_LABEL = /(?:^|[^a-z0-9])(?:vizabox|viza(?:\s*food)?|good\s*good|cheers|yummy|fresh\s*(?:&|and)?\s*healthy|kita|psdd|premium\s+shrinking|(?:golden|royal)\s+durian)(?=$|[^a-z0-9])/u;
const VIZA_KEYS = new Set(['fh', 'gg', 'ym', 'kt', 'vz', 'ycnuts']);

export function isVizaFood(p) {
  if (!p) return false;
  const fields = [
    p.maker, p.makerName, p.brandKey, p.brandName, p.brand, p.label, p.supplier,
    ...(Array.isArray(p.lines) ? p.lines : []),
    ...(Array.isArray(p.lineNames) ? p.lineNames : []),
    ...(p.variants || []).flatMap((v) => [v.line, v.lineName]),
  ].filter((x) => typeof x === 'string' && x.trim());
  for (const field of fields) {
    const f = plainBrand(field).trim();
    if (VIZA_KEYS.has(f) || VIZA_LABEL.test(f)) return true;
  }
  // Danh mục ghi rõ là hàng riêng của Mộc Quả thì giữ theo danh mục.
  if (p.own === true || ['mocqua', 'mq'].includes(plainBrand(p.maker))) return false;
  if (VIZA_LABEL.test(plainBrand(p.name + ' ' + (p.catalogName || '')))) return true;
  const skus = [p.sku, p.defaultSku, ...(p.variants || []).map((v) => v.sku)].filter(Boolean).map((x) => String(x).toUpperCase());
  return skus.some((sku) => /^VZ-/.test(sku) || /^MQ-(?:[A-Z0-9]+-)*(?:GG|YM|FH[A-Z]?|CH[A-Z]?|KT|KITA|VZ|PS)$/.test(sku));
}

export function chooseProduct(theme, products, state, dateStr) {
  if (theme === 'cau-chuyen') {
    const list = products.filter((p) => !p.hidden && !isCombo(p) && pickVariant(p) && pickImage(p) &&
      ['deo', 'thanghoa', 'gion', 'kho', 'omai', 'hat'].includes(p.cat) && storyFood(p).supported);
    const viza = list.filter(isVizaFood);
    const preferred = viza.length ? viza : list;
    const nonFruit = new Set(['hạt sen', 'hạt điều', 'hạt dẻ cười', 'hạt mắc ca', 'hạt macca', 'khoai lang', 'khoai môn', 'gừng', 'cà chua bi', 'long nhãn']);
    const fruitsOnly = preferred.filter((p) => p.cat !== 'hat' && !nonFruit.has(storyFood(p).fruit));
    const pool = fruitsOnly.length ? fruitsOnly : preferred;
    const history = (state?.posts || []).filter((p) => p?.date && dayNumber(p.date) <= dayNumber(dateStr));
    const recent = new Set(history.filter((p) => dayNumber(dateStr) - dayNumber(p.date) < REPEAT_DAYS).map((p) => p.productId));
    const scored = pool.map((p) => {
      const fruit = storyFood(p).fruit;
      const used = history.filter((post) => post.theme === 'cau-chuyen' && post.storyFruit === fruit);
      const lastStory = used.length ? Math.max(...used.map((post) => dayNumber(post.date))) : -1;
      return { p, fruit, lastStory, recent: recent.has(p.id) ? 1 : 0 };
    });
    scored.sort((a, b) => a.lastStory - b.lastStory || a.recent - b.recent ||
      featuredRank(a.p) - featuredRank(b.p) || a.p.name.localeCompare(b.p.name, 'vi'));
    if (!scored.length) return null;
    const fruits = [...new Set(scored.map((x) => x.fruit))];
    const lastFruit = history.filter((p) => p.theme === 'cau-chuyen').at(-1)?.storyFruit;
    const eligibleFruits = fruits.length > 1 ? fruits.filter((x) => x !== lastFruit) : fruits;
    const oldest = scored.find((x) => x.fruit === eligibleFruits[0]).lastStory;
    const topFruits = eligibleFruits.filter((x) => scored.find((y) => y.fruit === x).lastStory === oldest);
    const seed = dayNumber(dateStr);
    const fruit = topFruits[((seed % topFruits.length) + topFruits.length) % topFruits.length];
    return scored.find((x) => x.fruit === fruit).p;
  }
  return chooseRegularProduct(theme, products, state, dateStr);
}

function chooseRegularProduct(theme, products, state, dateStr) {
  const recent = recentProductIds(state, dateStr);
  const list = candidatesFor(theme, products);
  const fresh = list.filter((p) => !recent.has(p.id));
  let pool = fresh.length ? fresh : list;
  if (['san-pham', 'qua-tet', 'tang-ai'].includes(theme)) {
    const viza = fresh.filter(isVizaFood);
    pool = viza.length ? viza : fresh;
  }
  if (!pool.length) return null;
  // Trong nhóm đầu (ưu tiên khuyến mãi / chủ lực) xoay theo ngày để không lặp một món.
  const top = pool.slice(0, Math.min(pool.length, 8));
  const seed = Math.floor(dayNumber(dateStr) / THEMES.length);
  return rotate(top, seed)[0];
}

export function productFacts(p) {
  const v = pickVariant(p);
  const img = pickImage(p);
  const others = (p.variants || []).filter((x) => sellable(x) && x.sku !== v.sku);
  const promoLabel = v.promo?.label ? String(v.promo.label).split(' · ')[0].trim() : '';
  return {
    id: p.id,
    name: p.name,
    combo: isCombo(p),
    cat: p.cat,
    catName: p.catName || '',
    sku: v.sku,
    weight: v.label || v.w || '',
    price: v.price,
    priceText: vnd(v.price),
    compareAt: v.compareAt && v.compareAt > v.price ? v.compareAt : null,
    compareText: v.compareAt && v.compareAt > v.price ? vnd(v.compareAt) : '',
    promoLabel,
    otherVariants: others.slice(0, 4).map((x) => ({ weight: x.label || x.w, priceText: vnd(x.price) })),
    short: String(p.short || '').replace(/\s+/g, ' ').trim().slice(0, 400),
    url: productUrl(p),
    image: img ? { url: absoluteUrl(img.path), path: img.path, convert: img.convert } : null,
  };
}

const KNOWLEDGE = [
  {
    key: 'cach-say',
    title: 'Sấy dẻo, sấy giòn và sấy thăng hoa khác nhau thế nào?',
    points: [
      'Sấy dẻo: mềm dẻo, giữ vị ngọt của quả chín.',
      'Sấy giòn: giòn rụm, thơm, hợp nhâm nhi.',
      'Sấy thăng hoa: giòn xốp, tan trong miệng.',
    ],
    question: '',
  },
  {
    key: 'an-vat-tet',
    title: 'Ăn vặt ngày Tết: đổi vị với trái cây sấy',
    points: [
      'Một đĩa trái cây sấy đặt cạnh bánh mứt để khách đổi vị.',
      'Mỗi người một gu: người thích dẻo, người mê giòn.',
    ],
    question: 'Nhà mình Tết nay bày món gì đãi khách?',
  },
  {
    key: 'deo-hay-gion',
    title: 'Dẻo hay giòn – chọn theo gu của mình',
    points: [
      'Thích mềm dẻo, ngọt dịu: chọn trái cây sấy dẻo.',
      'Thích giòn rụm: chọn sấy giòn hoặc sấy thăng hoa.',
    ],
    question: '',
  },
];

const ASK = [
  { key: 'chon-vi', q: 'Nếu chỉ chọn một: xoài sấy dẻo hay mít sấy giòn?' },
  { key: 'deo-gion', q: 'Bạn thuộc team dẻo hay team giòn?' },
  { key: 'doan-gia', q: 'Đố bạn: túi này giá bao nhiêu? Đoán thử rồi kéo xuống xem đáp án ở bình luận nhé!' },
  { key: 'tet-tang', q: 'Tết này bạn định mang gì về biếu ông bà, ba mẹ?' },
];

export function knowledgeForDate(dateStr) {
  const n = Math.floor(dayNumber(dateStr) / 2);
  return KNOWLEDGE[((n % KNOWLEDGE.length) + KNOWLEDGE.length) % KNOWLEDGE.length];
}

export function askForDate(dateStr) {
  const n = Math.floor(dayNumber(dateStr) / 2);
  return ASK[((n % ASK.length) + ASK.length) % ASK.length];
}

export function hashtagsFor(f) {
  const tag = String(f?.name || '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  const tags = ['#mocqua', '#traicaysay'];
  if (tag && !tags.includes('#' + tag)) tags.push('#' + tag);
  return tags.join(' ');
}

const HASHTAG = /(^|[^\p{L}\p{N}&/#])#[\p{L}\p{M}\p{N}_]+/gu;

export function stripHashtags(text) {
  return cleanCaption(cleanCaption(text)
    .split('\n')
    .map((line) => line.replace(HASHTAG, '$1').replace(/[ \t]{2,}/g, ' ').trim())
    .join('\n'));
}

// Cụm từ chỉ được dùng khi dữ liệu sản phẩm có ghi đúng như vậy.
const BANNED_CLAIMS = [
  'nhà làm', 'tự làm', 'thủ công', 'handmade', 'home-made', 'homemade',
  'organic', 'hữu cơ', 'không đường', 'không thêm đường', 'ít đường', 'giảm đường',
  'không chất bảo quản', 'không dùng chất bảo quản', 'không chứa chất bảo quản', 'không phụ gia',
  'xuất xứ', 'nguồn gốc', 'vùng trồng', 'nhập khẩu', 'đà lạt', 'miền tây',
  'chứng nhận', 'chứng chỉ', 'vietgap', 'globalgap', 'haccp', 'iso', 'fda', 'ocop', 'atvstp',
  'hạn sử dụng', 'hạn dùng', 'để được', 'bảo quản được',
];

// Không bịa lời khách hàng hay đánh giá của khách.
const BANNED_CUSTOMER = [
  'khách hỏi', 'khách hàng hỏi', 'khách nhắn', 'khách hàng nhắn', 'khách khen', 'khách hàng khen',
  'khách nói', 'khách hàng nói', 'khách review', 'khách phản hồi', 'khách mua lại', 'khách quay lại',
  'nhiều khách', 'khách quen', 'khách yêu thích', 'được khách', 'khách đặt', 'review của khách',
];

function hasPhrase(text, phrase) {
  const escaped = phrase.split('').map((c) => ('\\.^$|?*+()[]{}'.includes(c) ? '\\' + c : c)).join('');
  return new RegExp('(?<![\\p{L}\\p{N}])' + escaped + '(?![\\p{L}\\p{N}])', 'u').test(text);
}

export function bannedClaim(text, f) {
  const t = String(text || '').normalize('NFC').toLowerCase();
  const data = [f.name, f.short, f.catName, f.weight].filter(Boolean).join(' ').normalize('NFC').toLowerCase();
  for (const phrase of BANNED_CUSTOMER) {
    if (hasPhrase(t, phrase)) return phrase;
  }
  // Bắt cả biến thể như "khách hay hỏi", "khách hàng thường nhắn", "khách nào cũng khen".
  const customer = t.match(/(?<![\p{L}\p{N}])(?:khách(?: hàng)?|người mua)(?:[^\S\n]+[\p{L}]+){0,3}?[^\S\n]+(?:hỏi|nhắn|khen|nói|bảo|review|phản hồi|mua lại|quay lại)(?![\p{L}\p{N}])/u);
  if (customer && !data.includes(customer[0])) return customer[0];
  for (const phrase of BANNED_CLAIMS) {
    if (hasPhrase(t, phrase) && !hasPhrase(data, phrase)) return phrase;
  }
  return '';
}

function priceLine(f) {
  if (f.compareText) {
    const label = f.promoLabel || 'Khuyến mãi';
    return `${label}: ${f.priceText}${f.weight ? ' (' + f.weight + ')' : ''} – giá gốc ${f.compareText}`;
  }
  return `Giá ${f.priceText}${f.weight ? ' / ' + f.weight : ''}`;
}

export function templateCaption(theme, f, dateStr) {
  if (theme === 'cau-chuyen') return storyTemplate(f, dateStr);
  const tags = hashtagsFor(f);
  let lines;
  if (theme === 'qua-tet') {
    lines = [`🎁 Quà Tết Mộc Quả: ${f.name}`, priceLine(f), 'Gọn đẹp để biếu, dễ thương để tặng người thân.', `Xem chi tiết và đặt tại: ${f.url}`];
  } else if (theme === 'landing') {
    const intro = f.short && !bannedClaim(f.short, f) ? cleanDescriptionPrefix(f.short, f).split(/(?<=\.)\s/)[0] : '';
    lines = ['✨ ' + f.name, intro.toLowerCase().includes(f.name.toLowerCase()) ? '' : intro, priceLine(f), 'Anh chị xem chi tiết và đặt tại: ' + f.url];
  } else if (theme === 'san-pham') {
    lines = [`🥭 ${f.name}`, f.short ? f.short.split(/(?<=\.)\s/)[0] : `${f.catName} từ Mộc Quả.`, priceLine(f), `Mời bạn xem tại: ${f.url}`];
  } else if (theme === 'kien-thuc') {
    const k = knowledgeForDate(dateStr);
    lines = [`✨ ${k.title}`, ...k.points, k.question || `Xem các loại trái cây sấy tại: ${f.url}`];
    if (k.question) lines.push(`Xem thêm: ${f.url}`);
  } else if (theme === 'binh-luan') {
    const a = askForDate(dateStr);
    const extra = a.key === 'doan-gia' ? `${f.name}` : `Hôm nay Mộc Quả gợi ý ${f.name} (${f.priceText}).`;
    lines = [`💬 ${a.q}`, extra, 'Để lại bình luận cho Mộc Quả biết với nhé!', f.url];
  } else {
    lines = [`🎁 ${f.name} – một món quà nhỏ mà tinh tế`, priceLine(f), 'Hợp để biếu người thân, tặng đồng nghiệp hay mang về quê ngày Tết.', `Xem chi tiết: ${f.url}`];
  }
  return [...lines.filter(Boolean), tags].join('\n');
}

const SLOT_MOMENTS = {
  morning: 'buổi sáng (08:30)',
  noon: 'buổi trưa (11:30)',
  evening: 'buổi tối (20:00)',
};

export function slotCaptionProblem(caption, slot, f = {}, theme = '') {
  if (theme === 'cau-chuyen') {
    if (!slot || !SLOT_MOMENTS[slot]) return '';
    // Ký ức trong câu chuyện có thể diễn ra vào bất kỳ buổi nào; chỉ chặn lời nói sai về hiện tại.
    return storyTimeProblem(caption, slot);
  }
  if (!SLOT_MOMENTS[slot]) return '';
  let t = String(caption || '').normalize('NFC').replace(/https?:\/\/\S+/g, ' ').replace(/#[\p{L}\p{N}_]+/gu, ' ').toLowerCase();
  if (f.name) t = t.split(String(f.name).normalize('NFC').toLowerCase()).join(' ');
  // Bỏ các nghĩa không chỉ thời gian: sáng tạo, màu tối, tối ưu, chiều cao...
  t = t
    .replace(/(?:ánh|làm|tỏa|toả|lung linh|màu|tươi|trong|sắc)\s+sáng/gu, ' ')
    .replace(/sáng\s+(?:tạo|bóng|ngời|rực|sủa|lạn|màu|mắt|chói|loá|lóa|tinh)/gu, ' ')
    .replace(/tối\s+(?:ưu|đa|thiểu|cao|tân|quan trọng|màu)/gu, ' ')
    .replace(/màu\s+tối/gu, ' ')
    .replace(/chiều\s+(?:cao|dài|rộng|lòng|kích)/gu, ' ');

  const periods = [
    ['morning', /(?<![\p{L}\p{N}])(sáng|tinh mơ|ban mai|rạng sáng)(?![\p{L}\p{N}])/gu],
    ['noon', /(?<![\p{L}\p{N}])(trưa)(?![\p{L}\p{N}])/gu],
    ['afternoon', /(?<![\p{L}\p{N}])(chiều|hoàng hôn)(?![\p{L}\p{N}])/gu],
    ['evening', /(?<![\p{L}\p{N}])(tối|đêm|ban đêm)(?![\p{L}\p{N}])/gu],
  ];
  for (const [period, re] of periods) {
    if (period === slot) continue;
    const m = t.match(re);
    if (m) return 'nhắc thời điểm không khớp khung giờ ' + SLOT_MOMENTS[slot] + ': "' + m[0] + '"';
  }
  if (slot === 'morning') {
    // Câu hỏi đoán giá không phải lời chào bán; giá cụ thể vẫn bị chặn.
    t = t.replace(/giá bao nhiêu/gu, ' ');
    const sell = t.match(/(?<![\p{L}\p{N}])(đặt ngay|mua ngay|chốt đơn|chốt liền|đặt hàng|đặt mua|mua|đặt tại|nhắn đặt|săn|khuyến mãi|giảm giá|ưu đãi|giá|rẻ|sale|freeship|đừng bỏ lỡ|nhanh tay)(?![\p{L}\p{N}])|\d[\d.,]*\s*(?:đ|₫|vnđ|vnd|k)(?![\p{L}\p{N}])/u);
    if (sell) return 'bài sáng không nên bán hàng hoặc nêu giá: "' + sell[0] + '"';
  }
  return '';
}

export function geminiPrompt(theme, f, dateStr, { openerHint = '', recent = [], slot = '', retry = false } = {}) {
  if (theme === 'cau-chuyen') return storyPrompt(f, dateStr, { recent, slot, retry });
  const facts = {
    ten: f.name,
    quy_cach: f.weight,
    gia_ban: f.priceText,
    gia_goc_gach: f.compareText || null,
    nhan_khuyen_mai: f.promoLabel || null,
    quy_cach_khac: f.otherVariants,
    ...(/hũ/i.test(f.name + ' ' + f.weight) ? { dong_goi: 'hũ' } : {}),
    mo_ta_tren_web: cleanDescriptionPrefix(f.short, f),
    link: f.url,
  };
  let brief = '';
  if (theme === 'qua-tet') brief = 'Chủ đề: quà Tết / combo. Giới thiệu combo như một món quà Tết, nêu đúng giá bán (và giá gốc nếu có).';
  else if (theme === 'landing') brief = 'Chủ đề: giới thiệu trang bán của sản phẩm/combo này cho khách. Tả ngắn hương vị dựa trên mô tả trên web, bắt buộc nêu đúng giá bán hiện tại' + (f.compareText ? ', giá gốc ' + f.compareText : '') + (f.promoLabel ? ' và đúng nhãn "' + f.promoLabel + '"' : '') + '. Dẫn khách tới đúng link trang bán.';
  else if (theme === 'san-pham') brief = 'Chủ đề: giới thiệu một sản phẩm lẻ, tả hương vị dựa trên mô tả trên web, nêu đúng giá.';
  else if (theme === 'kien-thuc') {
    const k = knowledgeForDate(dateStr);
    brief = `Chủ đề: kiến thức vui "${k.title}". Ý chính: ${k.points.join(' ')}${k.question ? ' Câu hỏi: ' + k.question : ''} Không cần nêu giá. Link dẫn về trang sản phẩm minh hoạ.`;
  } else if (theme === 'binh-luan') {
    const a = askForDate(dateStr);
    brief = `Chủ đề: bài kéo bình luận. Có câu hỏi cùng ý: "${a.q}" Mời khách trả lời ở bình luận.${a.key === 'doan-gia' ? ' KHÔNG tiết lộ giá trong bài.' : ''}`;
  } else brief = 'Chủ đề: gợi ý tặng ai / dịp nào (biếu ông bà, ba mẹ, tặng đồng nghiệp, mang về quê ngày Tết). Nêu đúng giá.';
  return [
    'Bạn là người bán hàng của Mộc Quả (mocqua.com), cửa hàng trực tuyến chuyên trái cây sấy.',
    'Viết caption Facebook tiếng Việt tự nhiên, ấm áp như người bán hàng trò chuyện với khách.',
    'Xưng hô: cửa hàng tự xưng là "Mộc Quả", gọi khách là "anh chị" hoặc "nhà mình". Không dùng cách xưng hô khác.',
    brief,
    SLOT_MOMENTS[slot] ? 'Bài này đăng vào ' + SLOT_MOMENTS[slot] + '. Chỉ nhắc thời điểm trong ngày phù hợp với khung giờ này; không nhắc buổi khác trong ngày. Có thể dùng lời trung tính như "hôm nay".' : '',
    slot === 'morning' ? 'Bài sáng nói chuyện nhẹ nhàng, chia sẻ kiến thức ăn vặt hoặc mời cả nhà bình luận. Không bán hàng, không nêu giá, không khuyến mãi, không kêu gọi mua hay đặt hàng. Kết thúc bằng lời gợi ý nhẹ nhàng để xem thêm qua link, ví dụ "Anh chị thích vị nào thì có thể xem thêm ở ..." kèm link.' : '',
    'Quy tắc bắt buộc:',
    '- Viết 3 đến 5 dòng, mỗi dòng là một câu hoàn chỉnh, kết thúc bằng dấu câu. Không xuống dòng giữa câu. Tối đa 3 emoji.',
    '- Dùng đúng tên sản phẩm, không ghép thêm tên danh mục phía trước (sai: "Trái cây sấy dẻo Cóc sấy dẻo..."). Chỉ nhắc tên đầy đủ một lần trong bài.',
    '- Kiểm tra chính tả trước khi trả lời. Không mở đầu bằng lời chào hay từ lạ, sai chính tả như "Mạ".',
    '- Chỉ dùng thông tin trong dữ liệu dưới đây. Không bịa giá, nguồn gốc vùng trồng, chứng nhận, hạn sử dụng, thành phần.',
    '- Cấm mọi khẳng định về sản phẩm không có trong dữ liệu sản phẩm được cung cấp, ví dụ: "nhà làm", "tự làm", "handmade", "thủ công", "organic", "hữu cơ", "không đường", "không chất bảo quản", nguồn gốc, xuất xứ, vùng miền, chứng nhận, hạn sử dụng.',
    '- Không bịa lời nói, câu hỏi, đánh giá hay câu chuyện của khách hàng (ví dụ không viết "khách hỏi", "khách khen", "khách nhắn").',
    '- Giá phải chép đúng như dữ liệu (ví dụ 150.000đ). Không tự tính giá khác.',
    theme === 'qua-tet' || theme === 'tang-ai'
      ? '- Bài quà tặng: bắt buộc nêu đúng giá bán ' + f.priceText + (f.compareText ? ' và giá gốc ' + f.compareText : '') + (f.promoLabel ? ', dùng đúng nhãn "' + f.promoLabel + '"' : '') + '.'
      : '',
    '- Không đoán màu bao bì, kiểu đóng gói (túi/hũ/hộp) hay số lượng nếu dữ liệu không nói.',
    f.promoLabel ? `- Nếu nhắc tên khuyến mãi thì dùng đúng chữ "${f.promoLabel}".` : '- Không tự thêm chữ khuyến mãi.',
    `- Có lời mời nhẹ nhàng và đúng link: ${f.url}`,
    openerHint ? '- Cách mở đầu bài này: ' + openerHint : '',
    '- Đa dạng câu mở đầu. Không mặc định mở đầu bằng lời mời như "Mộc Quả mời anh chị…".',
    recent.length ? '- Không dùng lại 4 từ đầu của các bài gần đây: ' + recent.map((x) => '"' + x + '"').join(', ') + '.' : '',
    '- Không viết hashtag. Hệ thống sẽ tự thêm hashtag.',
    '- Không dùng Markdown, không tiêu đề in đậm, không ghi chú nội bộ.',
    'Dữ liệu sản phẩm (JSON): ' + JSON.stringify(facts),
    'Chỉ trả về caption, không giải thích.',
  ].filter(Boolean).join('\n');
}

const EMOJI = /\p{Extended_Pictographic}/gu;

export function cleanCaption(text) {
  return String(text || '')
    .replace(/```[a-z]*\n?|```/gi, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/^#+\s+/gm, '')
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .join('\n')
    .trim();
}

function escapeRe(value) {
  return [...String(value)].map((c) => ('\\^$.*+?()[]{}|'.includes(c) ? '\\' + c : c)).join('');
}

export function cleanDescriptionPrefix(text, f) {
  const original = String(text || '');
  let out = original;
  const prefixes = [...new Set([f?.catName, 'trái cây sấy thăng hoa', 'trái cây sấy dẻo', 'trái cây sấy giòn', 'trái cây sấy khô', 'trái cây sấy'].filter(Boolean))];
  const name = String(f?.name || '').trim();
  if (!name) return out;
  for (const prefix of prefixes.sort((a, b) => b.length - a.length)) {
    if (name.toLowerCase().startsWith(prefix.toLowerCase())) continue;
    const re = new RegExp('(?<![\\p{L}\\p{N}])' + escapeRe(prefix) + '[\\s:–-]+(?=' + escapeRe(name) + ')', 'giu');
    out = out.replace(re, '');
  }
  return out;
}

export function qualityProblem(text, f) {
  const t = cleanCaption(text).normalize('NFC');
  const lines = t.split('\n');
  if (/(?<![\p{L}\p{N}])mạ(?![\p{L}\p{N}])/iu.test(t)) return 'từ mở đầu hoặc chính tả lạ "Mạ"';
  if (/^(?:[\p{Extended_Pictographic}\s]*)(?:dạ|hello|hey|caption|tiêu đề|nội dung|đây là caption|chúng tôi|shop|tôi)(?![\p{L}\p{N}])/iu.test(lines[0] || '')) {
    return 'câu mở đầu không tự nhiên';
  }
  for (let i = 0; i < lines.length - 1; i++) {
    const cur = lines[i].trim();
    const next = lines[i + 1].trim();
    if (/^https?:\/\/\S+$/i.test(cur)) continue;
    const ended = /[^\p{L}\p{N}\s]$/u.test(cur);
    if ((!ended || /[,;]$/.test(cur)) && /^\p{Ll}/u.test(next)) return 'xuống dòng giữa câu';
  }
  const plain = lines.filter((l) => !/^#/.test(l)).join('\n').replace(/https?:\/\/\S+/g, '').toLowerCase();
  const name = String(f?.name || '').normalize('NFC').toLowerCase().trim();
  if (name) {
    if (plain.split(name).length - 1 > 1) return 'lặp tên sản phẩm';
    if (cleanDescriptionPrefix(plain, { ...f, name }) !== plain) return 'ghép danh mục trước tên sản phẩm';
  }
  return '';
}


export const OPENER_STYLES = [
  'Mở đầu bằng một câu hỏi gần gũi về sở thích ăn vặt.',
  'Mở đầu bằng cảm giác khi ăn, chỉ dựa trên độ giòn, độ dẻo hoặc hương vị có trong dữ liệu.',
  'Mở đầu bằng một khoảnh khắc trong ngày, như giờ nghỉ giữa buổi hoặc lúc cả nhà quây quần.',
  'Mở đầu bằng một lời khuyên nhỏ, thiết thực về cách chọn đồ ăn vặt theo sở thích.',
  'Mở đầu bằng một nhận xét ngắn, thú vị về chủ đề của bài.',
  'Mở đầu bằng hình ảnh một chiếc đĩa đồ ăn vặt đặt trên bàn.',
];

export function openerOf(caption) {
  const first = String(caption || '').normalize('NFC').split('\n').find((l) => l.trim()) || '';
  const words = first.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  if (words[0] === 'dạ') words.shift();
  return words.slice(0, 4).join(' ');
}

// Bài đăng đầu tiên chưa lưu câu mở đầu: "Dạ, Mộc Quả mời nhà mình…".
const LEGACY_OPENERS = {
  '1441431622387090_122120959737557522': 'mộc quả mời nhà',
};

export function recentOpeners(state) {
  return (state?.posts || []).slice(-5)
    .map((p) => openerOf(p.opener || p.caption || LEGACY_OPENERS[p.fbPostId] || ''))
    .filter(Boolean);
}

export function repeatedOpener(caption, recent = []) {
  const o = openerOf(caption);
  return !!o && recent.map(openerOf).includes(o);
}

export function variedTemplateCaption(theme, f, dateStr, recent = [], slot = '') {
  if (theme === 'cau-chuyen') return storyTemplate(f, dateStr, recent);
  let base = templateCaption(theme, f, dateStr);
  if (slot) {
    let lines = base.split('\n');
    if (slot === 'morning') {
      lines = lines.map((line, i) => {
        if (i === lines.length - 1) return line;
        if (line.includes(f.url)) {
          if (slotCaptionProblem(line, slot, f)) return 'Anh chị muốn xem thêm thì ghé: ' + f.url;
          return line;
        }
        if (slotCaptionProblem(line, slot, f)) return line.includes(f.name) ? 'Món minh hoạ hôm nay là ' + f.name + '.' : '';
        return line;
      }).filter(Boolean);
      if (lines.length < 3) {
        lines.splice(1, 0, 'Mỗi người một gu, đổi món đôi khi cũng vui.', 'Anh chị thích dẻo hay giòn thì kể Mộc Quả nghe nhé.');
        if (!lines.some((l) => l.includes(f.url))) lines.splice(lines.length - 1, 0, 'Xem thêm: ' + f.url);
      }
    } else {
      lines = lines.filter((line, i) => i === lines.length - 1 || line.includes(f.url) || !slotCaptionProblem(line, slot, f) || i === 0);
      if (slotCaptionProblem(lines[0], slot, f) && !lines[0].includes(f.url)) lines[0] = f.name;
    }
    base = lines.join('\n');
  }
  if (!repeatedOpener(base, recent)) return base;
  const alternatives = [
    'Giờ nghỉ giữa ngày có thêm chút đồ ăn vặt cũng vui.',
    'Trên bàn trà, một đĩa nhỏ cũng đủ làm câu chuyện rôm rả.',
    'Anh chị thuộc nhóm thích ngọt dịu hay thích chua cay?',
    'Khi chọn đồ ăn vặt, cứ chọn theo đúng sở thích của mình.',
    'Một chiếc đĩa nhỏ là bắt đầu được góc ăn vặt hôm nay.',
    'Mỗi khẩu vị một sở thích, đổi món đôi khi cũng thú vị.',
  ];
  for (const alt of alternatives) {
    const candidate = alt + '\n' + base;
    if (!repeatedOpener(candidate, recent)) return candidate;
  }
  return base;
}

// Kiểm tra caption Gemini: có link, không có giá lạ, không quá nhiều emoji, độ dài hợp lý.
export function validateCaption(text, theme, f, dateStr) {
  const t = cleanCaption(text);
  if (!t) return 'rỗng';
  if (theme === 'cau-chuyen') {
    const claim = bannedClaim(t, f);
    if (claim) return 'cụm không có trong dữ liệu "' + claim + '"';
    return storyProblem(t, f, dateStr);
  }
  const lines = t.split('\n');
  if (lines.length < 3 || lines.length > 8) return 'số dòng ' + lines.length;
  if (t.length > 900) return 'quá dài';
  if (!t.includes(f.url)) return 'thiếu link';
  const emoji = (t.match(EMOJI) || []).length;
  if (emoji > 3) return 'quá nhiều emoji';
  if (!/#mocqua\b/i.test(t)) return 'thiếu hashtag';
  const claim = bannedClaim(t, f);
  if (claim) return 'cụm không có trong dữ liệu "' + claim + '"';
  const quality = qualityProblem(t, f);
  if (quality) return quality;
  const allowed = new Set([f.priceText, f.compareText, ...f.otherVariants.map((x) => x.priceText)].filter(Boolean));
  const prices = t.match(/\d{1,3}(?:\.\d{3})+\s*(?:đ|₫|vnđ|vnd|k)?|\d+\s*(?:đ|₫|k)\b/gi) || [];
  const hidePrice = theme === 'binh-luan' && askForDate(dateStr).key === 'doan-gia';
  for (const raw of prices) {
    const norm = raw.replace(/\s+/g, '').replace(/(₫|vnđ|vnd)$/i, 'đ');
    if (hidePrice) return 'lộ giá ở bài đoán giá';
    if (!allowed.has(norm)) return 'giá lạ ' + raw;
  }
  if (theme === 'landing' || theme === 'qua-tet' || theme === 'tang-ai') {
    if (!t.includes(f.priceText)) return 'thiếu giá bán';
    if (f.compareText && !t.includes(f.compareText)) return 'thiếu giá gốc';
    if (f.promoLabel && !t.toLowerCase().includes(f.promoLabel.toLowerCase())) return 'thiếu hoặc sai nhãn khuyến mãi';
    for (const label of ['giá khuyến mãi', 'khuyến mãi đặc biệt', 'siêu tiết kiệm']) {
      if (t.toLowerCase().includes(label) && !(f.promoLabel || '').toLowerCase().includes(label)) return 'sai nhãn khuyến mãi';
    }
  }
  if (/ghi chú|lưu ý nội bộ|\[/i.test(t)) return 'có ghi chú';
  if (/hũ/i.test(t) && !/hũ/i.test(f.name + ' ' + f.weight)) return 'gọi nhầm là hũ';
  return '';
}

export async function writeWithGemini(options) {
  if (!options.apiKey) return { caption: '', reason: 'thiếu GEMINI_API_KEY' };
  let last = { caption: '', reason: '' };
  const random = options.random || Math.random;
  const hint = Math.min(OPENER_STYLES.length - 1, Math.max(0, Math.floor(random() * OPENER_STYLES.length)));
  for (let attempt = 0; attempt < 2; attempt++) {
    const current = { ...options, openerHint: OPENER_STYLES[(hint + attempt) % OPENER_STYLES.length] };
    last = await generateCaptionOnce({ ...current, retry: attempt > 0 }, attempt === 0 ? '' : last.reason);
    if (last.caption) return last;
  }
  return { caption: '', reason: last.reason + ' (đã thử lại 1 lần)' };
}

async function generateCaptionOnce({ apiKey, model, theme, facts, dateStr, fetchImpl = globalThis.fetch, timeoutMs = 25000, openerHint = '', recent = [], slot = '', retry = false, seasonal = false, seasonRecent = [] }, previousReason = '') {
  if (!apiKey) return { caption: '', reason: 'thiếu GEMINI_API_KEY' };
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  try {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: geminiPrompt(theme, facts, dateStr, { openerHint, recent, slot, retry }) + (previousReason ? '\nViết lại bài mới. Bài trước bị loại vì: ' + previousReason + '.' : '') + (seasonal && activeSeason(dateStr) ? '\n\n' + seasonalPrompt({ dateStr, slot, theme, recent: seasonRecent }) : '') }] }],
        generationConfig: theme === 'cau-chuyen' ? { temperature: 0.95, maxOutputTokens: 1400 } : { temperature: 0.7, maxOutputTokens: 600 },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return { caption: '', reason: 'Gemini HTTP ' + res.status };
    const data = await res.json();
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const rawText = parts.filter((p) => p && !p.thought && p.text).map((p) => p.text).join('\n');
    const separated = seasonal && activeSeason(dateStr) ? splitSeasonal(rawText) : { body: rawText, greeting: '' };
    const text = separated.body;
    const body = stripHashtags(text);
    // Kiểm tra cả hashtag gốc: cụm bị cấm vẫn bị loại dù Gemini đặt trong hashtag.
    const claim = bannedClaim(text, facts);
    if (claim) return { caption: '', reason: 'caption Gemini không đạt: cụm không có trong dữ liệu "' + claim + '"' };
    const bodyCount = body ? body.split('\n').length : 0;
    const maxLines = theme === 'cau-chuyen' ? (facts.story?.style === 'tho-ngan' ? 12 : 8) : 5;
    if (body && (bodyCount < 3 || bodyCount > maxLines)) return { caption: '', reason: 'caption Gemini không đạt: số dòng nội dung ' + bodyCount };
    const caption = body ? body + '\n' + (theme === 'cau-chuyen' ? storyHashtags(facts, dateStr) : hashtagsFor(facts)) : '';
    const bad = validateCaption(caption, theme, facts, dateStr) || (repeatedOpener(caption, recent) ? 'trùng 4 từ mở đầu với bài gần đây' : '') || slotCaptionProblem(caption, slot, facts, theme);
    if (bad) return { caption: '', reason: 'caption Gemini không đạt: ' + bad };
    return { caption, reason: '', ...(separated.greeting ? { greeting: separated.greeting } : {}) };
  } catch (error) {
    return { caption: '', reason: 'Gemini lỗi: ' + (error?.name || 'error') };
  }
}
