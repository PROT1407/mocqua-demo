// Nhắc khuyến mãi dịp lễ qua Telegram và bài chúc dịp lễ trên Fanpage.
// Chạy kèm lượt soạn nháp 07:45 (sáng) của fb-autopost; không có lịch chạy riêng.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CALENDAR, addDays, allOccurrences, occurrenceConfig, readHolidaySettings, vnDay,
} from '../server/holiday.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const GREETING_SLOT = 'greeting';

const dayDiff = (a, b) => Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 86400000);
const dmy = (d) => d.slice(8, 10) + '/' + d.slice(5, 7);

function configsAround(day, saved) {
  const y = Number(day.slice(0, 4));
  return allOccurrences(y - 1, y + 1).map((o) => occurrenceConfig(o, saved));
}

// Dịp cần nhắc hôm nay: còn từ 1 đến reminderDays ngày nữa là tới ngày bắt đầu chương trình, chưa nhắc lần nào.
export function remindersDue(day, saved = {}, state = {}) {
  const sent = state.holidayReminders && typeof state.holidayReminders === 'object' ? state.holidayReminders : {};
  const days = CALENDAR.reminderDays ?? 5;
  return configsAround(day, saved).filter((c) => {
    if (sent[c.id]) return false;
    const left = dayDiff(c.start, day);
    return left >= 1 && left <= days;
  });
}

export function reminderText(c, day) {
  const left = dayDiff(c.start, day);
  return 'Sắp tới ' + c.name + ' (còn ' + left + ' ngày tới ' + dmy(c.start) + '), chương trình giảm ' + c.pct
    + '% đã chuẩn bị, vào admin bật: https://mocqua.com/admin#holiday-promo'
    + (c.enabled ? '\nDịp này đang Bật, sẽ tự áp dụng từ ' + dmy(c.start) + ' đến hết ' + dmy(c.end) + '.' : '');
}

// Dịp có ngày chính là hôm nay thì soạn thêm bài chúc.
export function greetingDue(day, saved = {}) {
  return configsAround(day, saved).find((c) => c.mainDay === day) || null;
}

const GREETINGS = {
  'tet-duong': [
    'Năm mới đã về, Mộc Quả xin gửi đến anh chị và gia đình lời chúc một năm bình an, nhiều niềm vui và thật nhiều phút quây quần ấm áp bên nhau.',
    'Khởi đầu năm mới, Mộc Quả chúc anh chị mọi dự định đều thuận lòng, nhà luôn đầy tiếng cười và những người thương luôn ở gần.',
  ],
  tet: [
    'Xuân mới đã về, Mộc Quả kính chúc anh chị và gia đình năm mới an khang, vạn sự như ý, nhà luôn ấm và lòng luôn vui.',
    'Tết đến rồi, Mộc Quả chúc anh chị một mùa xuân sum vầy, bình an và ngọt lành như những ngày đoàn viên bên người thân.',
  ],
  'phu-nu-8-3': [
    'Nhân ngày Quốc tế Phụ nữ 8/3, Mộc Quả chúc những người phụ nữ thân yêu luôn được yêu thương, trân trọng và luôn rạng rỡ theo cách riêng của mình.',
  ],
  '30-4': [
    'Mừng ngày Giải phóng miền Nam 30/4 và Quốc tế Lao động 1/5, Mộc Quả chúc anh chị và gia đình một kỳ nghỉ thật thong thả, bình an và nhiều niềm vui.',
  ],
  'quoc-khanh': [
    'Mừng Quốc khánh 2/9, Mộc Quả chúc anh chị và gia đình những ngày nghỉ thật vui, bình an và nhiều khoảnh khắc đáng nhớ bên nhau.',
  ],
  'phu-nu-20-10': [
    'Nhân ngày Phụ nữ Việt Nam 20/10, Mộc Quả gửi lời chúc tới những người phụ nữ tuyệt vời: luôn được yêu thương, nâng niu và luôn hạnh phúc.',
  ],
  'giang-sinh': [
    'Giáng sinh đã về, Mộc Quả chúc anh chị và gia đình một mùa lễ an lành, ấm áp và thật nhiều khoảnh khắc sum vầy bên những người thân yêu.',
  ],
};

const HASHTAGS = {
  'tet-duong': '#MộcQuả #ChúcMừngNămMới #NămMớiAnLành',
  tet: '#MộcQuả #ChúcMừngNămMới #TếtAnKhang',
  'phu-nu-8-3': '#MộcQuả #QuốcTếPhụNữ #83',
  '30-4': '#MộcQuả #304 #ThongThaBênNhau',
  'quoc-khanh': '#MộcQuả #QuốcKhánh #29',
  'phu-nu-20-10': '#MộcQuả #PhụNữViệtNam #2010',
  'giang-sinh': '#MộcQuả #GiángSinhAnLành #MerryChristmas',
};

const CARD_TITLE = {
  'tet-duong': ['Chúc mừng', 'năm mới'],
  tet: ['Chúc mừng', 'năm mới'],
  'phu-nu-8-3': ['Mừng ngày', 'Quốc tế Phụ nữ 8/3'],
  '30-4': ['Mừng ngày', '30/4 – 1/5'],
  'quoc-khanh': ['Mừng', 'Quốc khánh 2/9'],
  'phu-nu-20-10': ['Mừng ngày', 'Phụ nữ Việt Nam 20/10'],
  'giang-sinh': ['Giáng sinh', 'an lành'],
};

export function greetingCaption(c) {
  const list = GREETINGS[c.key] || ['Mộc Quả chúc anh chị và gia đình một ngày thật bình an và nhiều niềm vui.'];
  const pick = list[c.year % list.length];
  const lines = [pick];
  if (c.enabled) {
    lines.push('', 'Những ngày này, Mộc Quả có chương trình ' + c.label.charAt(0).toLowerCase() + c.label.slice(1) + ' giảm ' + c.pct + '% đến hết ' + dmy(c.end) + ' tại mocqua.com.');
  }
  lines.push('', 'Thân thương,', 'Mộc Quả · mocqua.com', '', HASHTAGS[c.key] || '#MộcQuả');
  return lines.join('\n');
}

export function cardLines(c) {
  const [a, b] = CARD_TITLE[c.key] || ['Mộc Quả', 'kính chúc'];
  const year = c.key === 'tet-duong' ? c.mainDay.slice(0, 4) : '';
  return { top: a, main: b + (year ? ' ' + year : '') };
}

// Thiệp chúc: ảnh đồi chè story.jpg (không có sản phẩm) phủ lớp tối nhẹ, khung kem và chữ tiếng Việt vẽ bằng opentype.
export async function renderGreetingCard(c) {
  const sharp = (await import('sharp')).default;
  const opentype = (await import('opentype.js')).default;
  const font = opentype.loadSync(path.join(ROOT, 'server', 'fonts', 'NotoSans-Bold-vi.ttf'));
  const W = 1200;
  const H = 1200;
  const { top, main } = cardLines(c);
  const text = (str, size, y, fill, spacing = 0) => {
    const width = font.getAdvanceWidth(str, size) + spacing * Math.max(0, [...str].length - 1);
    const p = font.getPath(str, (W - width) / 2, y, size);
    p.fill = fill;
    return p.toSVG(2);
  };
  const fit = (str, size, max) => {
    let s = size;
    while (s > 30 && font.getAdvanceWidth(str, s) > max) s -= 2;
    return s;
  };
  const mainSize = fit(main, 104, 880);
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '">'
    + '<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f2419" stop-opacity="0.25"/><stop offset="1" stop-color="#0f2419" stop-opacity="0.6"/></linearGradient></defs>'
    + '<rect width="' + W + '" height="' + H + '" fill="url(#g)"/>'
    + '<rect x="150" y="330" width="900" height="540" rx="28" fill="#fbf6ec" fill-opacity="0.93"/>'
    + '<rect x="172" y="352" width="856" height="496" rx="20" fill="none" stroke="#c4a265" stroke-width="3"/>'
    + text('MỘC QUẢ', 34, 440, '#7a6232')
    + '<line x1="520" y1="465" x2="680" y2="465" stroke="#c4a265" stroke-width="2"/>'
    + text(top, 56, 555, '#1e3a2f')
    + text(main, mainSize, 690, '#1e3a2f')
    + text('Kính chúc anh chị và gia đình bình an, an vui', 34, 790, '#5a4a2a')
    + '</svg>';
  return sharp(path.join(ROOT, 'assets', 'img', 'story.jpg'))
    .resize(W, H, { fit: 'cover', position: 'centre' })
    .composite([{ input: Buffer.from(svg) }])
    .jpeg({ quality: 88 })
    .toBuffer();
}

export function greetingDraftId(day, version) {
  return day.replaceAll('-', '') + '-' + GREETING_SLOT + '-' + version;
}

