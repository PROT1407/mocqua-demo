// Lời chúc theo dịp cho bài tự động Fanpage. Chỉ cần sửa SEASONAL_WINDOWS.
// Tính cả ngày bắt đầu và ngày kết thúc, theo giờ Việt Nam.
import { createHash } from 'node:crypto';

export const SEASONAL_WINDOWS = [
  {
    id: 'newyear-2027',
    enabled: true,
    start: '2027-01-01',
    end: '2027-01-07',
    occasion: 'năm mới dương lịch 2027',
    marker: /2027/,
    fallback: [
      'Trang lịch mới vừa mở, Mộc Quả chúc anh chị và gia đình năm 2027 nhiều bình an và niềm vui.',
      'Gửi vào 2027 một lời chúc nhỏ: nhà mình luôn đủ đầy tiếng cười và thương nhau nhiều hơn.',
      'Năm mới 2027 đã tới, mong mỗi ngày của anh chị đều có một điều khiến mình mỉm cười.',
      'Mộc Quả chúc anh chị bước vào 2027 với thật nhiều cuộc hẹn đáng nhớ bên những người thân yêu.',
      'Chúc anh chị năm 2027 khởi đầu nhẹ nhàng, việc gì cũng thuận lòng và lúc nào cũng có người đồng hành.',
      'Nhờ ngọn gió đầu năm 2027 mang đến nhà mình lời chúc an yên và ấm áp.',
      'Nếu phải đặt tên cho 2027, Mộc Quả mong đó là một năm thật dịu dàng với anh chị và gia đình.',
      'Cảm ơn anh chị đã cùng Mộc Quả đi qua một năm, hẹn năm 2027 còn nhiều niềm vui để sẻ chia.',
      'Tháng Giêng mở lối, chúc năm 2027 của anh chị có những khoảng lặng bình yên giữa những ngày bận rộn.',
      'Mộc Quả gói lời chúc 2027 thật gọn: anh chị bình an, cả nhà vui vẻ, chuyện nhỏ nào cũng đáng mừng.',
      'Chúc những dự định anh chị ấp ủ sẽ nảy mầm đẹp đẽ trong năm 2027.',
      'Năm 2027, mong anh chị giữ được niềm vui từ những điều giản dị nhất bên gia đình.',
      'Món quà Mộc Quả muốn gửi anh chị đầu năm 2027 là một lời chúc: cả nhà luôn có nhau, luôn vui.',
      '2027 là một cuốn sổ còn trắng, mong anh chị viết vào đó thật nhiều ngày đáng nhớ.',
      'Thêm một lời chúc nhỏ cho năm 2027 của anh chị: lòng luôn nhẹ, nhà luôn ấm, bạn bè luôn gần.',
      'Mong 2027 dành cho anh chị nhiều chuyện vui không báo trước và ít đi những nỗi lo.',
      'Mở đầu năm 2027, Mộc Quả chúc anh chị đủ thong thả để tận hưởng từng khoảnh khắc bên gia đình.',
      'Dù anh chị ở đâu, Mộc Quả cũng gửi lời chúc năm 2027 đến: mọi nẻo đường đều đưa anh chị về bình an.',
      'Chúc 2027 mang đến cho nhà mình những buổi sum họp mà ai cũng muốn kéo dài thêm một chút.',
      'Năm 2027, anh chị cứ dành cho mình vài điều nhỏ dễ thương, Mộc Quả chúc anh chị thật an vui.',
      'Thay lời nhắn nhủ đầu năm 2027, Mộc Quả chúc anh chị và gia đình yêu thương nhau qua những việc thường ngày.',
    ],
  },
  {
    // Tết Nguyên Đán 2027: chưa bật. Điền start, end và lời chúc trước khi bật.
    id: 'tet-2027',
    enabled: false,
    start: null,
    end: null,
    occasion: 'Tết Nguyên Đán Đinh Mùi 2027',
    marker: /tết/iu,
    fallback: [],
  },
  // Các dịp lễ khác: bài chúc riêng (không kèm sản phẩm) được soạn vào ngày chính, xem fb-autopost-holiday.mjs.
  // Các khung dưới đây chỉ để ghi lịch dịp; không thêm lời chúc vào bài sản phẩm (enabled: false).
  ...[
    ['tet-duong', 'Tết Dương lịch', '12-31', '01-02'],
    ['phu-nu-8-3', 'Quốc tế Phụ nữ 8/3', '03-08', '03-08'],
    ['30-4', 'Giải phóng miền Nam 30/4 và Quốc tế Lao động 1/5', '04-30', '05-01'],
    ['quoc-khanh', 'Quốc khánh 2/9', '09-02', '09-02'],
    ['phu-nu-20-10', 'Phụ nữ Việt Nam 20/10', '10-20', '10-20'],
    ['giang-sinh', 'Giáng sinh', '12-24', '12-25'],
  ].flatMap(([key, occasion, start, end]) => [2027, 2028].map((y) => ({
    id: key + '-' + y,
    enabled: false,
    start: y + '-' + start,
    end: (end < start ? y + 1 : y) + '-' + end,
    occasion,
    marker: /.^/,
    fallback: [],
  }))),
  {
    id: 'tet-2028',
    enabled: false,
    start: '2028-01-26',
    end: '2028-01-29',
    occasion: 'Tết Nguyên Đán Mậu Thân 2028',
    marker: /tết/iu,
    fallback: [],
  },
];

const HINTS = [
  'hình ảnh trang lịch mới được lật mở',
  'một lời chúc dành cho bữa cơm và những phút quây quần gia đình',
  'lời cảm ơn anh chị đã đồng hành',
  'một câu hóm hỉnh nhẹ về những dự định đầu năm',
  'ước mong những niềm vui nhỏ mỗi ngày',
  'gửi lời chúc đến người đang xa nhà và người ở nhà',
  'hình ảnh một khởi đầu tươi mới',
];
const SLOT_INDEX = { morning: 0, noon: 1, evening: 2 };
const dayIndex = (d) => Math.floor(Date.parse(d + 'T00:00:00Z') / 86400000);

export function activeSeason(dateOrNow) {
  const date = dateOrNow instanceof Date || dateOrNow == null
    ? new Date((dateOrNow instanceof Date ? dateOrNow.getTime() : Date.now()) + 7 * 3600000).toISOString().slice(0, 10)
    : String(dateOrNow);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  return SEASONAL_WINDOWS.find((w) => w.enabled && w.start && w.end && date >= w.start && date <= w.end) || null;
}

function turn(dateStr, slot) {
  const n = dayIndex(dateStr) * 3 + (SLOT_INDEX[slot] ?? 0);
  return Number.isFinite(n) ? Math.abs(n) : 0;
}

export const SEASON_SEPARATOR = '---LOI-CHUC---';

export function recentSeasonal(state) {
  const items = [...(state?.posts || []), ...(state?.drafts || []).filter(Boolean)];
  return [...new Set(items.map((x) => x?.seasonalGreeting).filter(Boolean))].slice(-21);
}

export function seasonalPrompt({ dateStr, slot, theme, recent = [] }) {
  const w = activeSeason(dateStr);
  if (!w) return '';
  const n = turn(dateStr, slot);
  const opening = n % 2 === 0;
  return [
    'NGOẠI LỆ CHO LỜI CHÚC THEO DỊP:',
    'Viết caption chính như các quy tắc trên, không đưa lời chúc dịp này vào caption chính.',
    'Sau caption chính, viết một dòng riêng ' + SEASON_SEPARATOR + ' rồi thêm đúng một câu chúc mừng nhân dịp ' + w.occasion + '.',
    'Câu lời chúc dài 12 đến 25 chữ, tiếng Việt ấm áp, sáng tạo, tự nhiên như người bán hàng nói chuyện; không hô hào, không chào bán.',
    'Câu này phải có ' + (w.id === 'newyear-2027' ? 'chữ 2027' : 'nội dung về ' + w.occasion) + ' và phù hợp để đặt ở ' + (opening ? 'đầu bài.' : 'cuối bài, không làm mất ý câu kết của bài.'),
    'Gợi ý hình ảnh cho câu này: ' + HINTS[n % HINTS.length] + '.',
    'Không emoji, không hashtag, không link, không giá, không tên sản phẩm, không khẳng định về sản phẩm, không nêu buổi trong ngày, không dùng dấu hỏi.',
    theme === 'cau-chuyen' ? 'Câu lời chúc không nhắc đến trái cây hay món ăn; giữ nguyên câu hỏi cuối của câu chuyện.' : '',
    w.id === 'newyear-2027' ? 'Đây là năm mới dương lịch, không gọi là Tết Nguyên Đán.' : '',
    recent.length ? 'Viết khác hẳn các lời chúc trước: ' + recent.slice(-8).map((x) => JSON.stringify(x)).join(' ') : '',
  ].filter(Boolean).join('\n');
}

export function splitSeasonal(text) {
  const s = String(text || '');
  const i = s.indexOf(SEASON_SEPARATOR);
  if (i < 0) return { body: s, greeting: '' };
  return { body: s.slice(0, i).trim(), greeting: s.slice(i + SEASON_SEPARATOR.length).replace(/\n/g, ' ').trim() };
}

const firstWords = (s) => (String(s || '').normalize('NFC').toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).slice(0, 4).join(' ');

function greetingOk(g, w, theme, f, recent) {
  if (!g || g.length > 220 || !w.marker.test(g)) return false;
  if (/[#?\[\]*]|https?:|www\.|mocqua\.com|\p{Extended_Pictographic}|\d[\d.,]*\s*(?:đ|k|vnđ)(?![\p{L}])/iu.test(g)) return false;
  if (/(?<![\p{L}\p{N}])(mua|đặt hàng|khuyến mãi|giảm giá|ưu đãi|sale|sáng nay|buổi sáng|buổi trưa|buổi chiều|buổi tối|tối nay|đêm nay)(?![\p{L}\p{N}])/iu.test(g)) return false;
  if (theme === 'cau-chuyen' && /sấy|thăng hoa|trái cây|món ăn|cửa hàng/iu.test(g)) return false;
  if (f?.name && g.toLowerCase().includes(String(f.name).toLowerCase())) return false;
  if (w.id === 'newyear-2027' && /tết/iu.test(g)) return false;
  if (!/[.!…]$/u.test(g)) return false;
  return !recent.some((r) => r === g || firstWords(r) === firstWords(g));
}

export function addSeasonalGreeting(caption, { dateStr, slot = '', theme = '', facts = {}, generated = '', recent = [], validate = () => '' }) {
  const w = activeSeason(dateStr);
  if (!w || !caption) return { caption, greeting: '' };
  const n = turn(dateStr, slot);
  const ok = (g) => greetingOk(g, w, theme, facts, recent) && !validate(g) && !caption.includes(g);
  let greeting = String(generated || '').normalize('NFC').trim();
  if (!ok(greeting)) {
    greeting = '';
    const list = w.fallback || [];
    for (let i = 0; i < list.length; i++) {
      const candidate = list[(n + i) % list.length];
      if (ok(candidate)) { greeting = candidate; break; }
    }
    if (!greeting && list.length) greeting = list[n % list.length];
  }
  if (!greeting) return { caption, greeting: '' };
  const lines = caption.split('\n');
  if (n % 2 === 0) {
    lines.unshift(greeting);
  } else {
    let end = lines.length;
    while (end > 0 && /^#/.test(lines[end - 1].trim())) end--;
    // Giữ câu hỏi cuối của bài kể chuyện và bài kéo bình luận.
    if (end > 0 && lines[end - 1].includes('?')) end--;
    // Bài kể chuyện có câu kết ngắn trước câu hỏi: đặt lời chúc trước câu kết đó.
    if (theme === 'cau-chuyen' && end > 1) end--;
    lines.splice(end, 0, greeting);
  }
  return { caption: lines.join('\n'), greeting };
}

export const NEWYEAR_MESSAGE = [
  'Năm 2027 đã gõ cửa rồi 🌿',
  'Mộc Quả xin gửi đến anh chị và gia đình lời chúc một năm mới bình an, rộn ràng tiếng cười và ngọt lành từ những điều giản dị nhất.',
  'Cảm ơn anh chị đã luôn dành tình cảm cho Mộc Quả, cho những món trái cây sấy được góp mặt trong những phút quây quần bên người thân.',
  'Mong rằng năm mới, dù nhịp sống có bận rộn, anh chị vẫn có những khoảng thời gian thong thả để sẻ chia và chăm sóc nhau 💛',
  'Chúc mừng năm mới 2027! ✨',
  '',
  '#MộcQuả #ChúcMừngNămMới2027 #NămMớiAnLành',
].join('\n');

export function messageKey(custom) {
  const text = String(custom || '').trim();
  if (!text) return 'newyear-2027';
  return 'custom-' + createHash('sha256').update(text).digest('hex').slice(0, 20);
}
