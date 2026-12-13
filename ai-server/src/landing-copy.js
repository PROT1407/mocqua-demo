// Viết mô tả trang bán. Chỉ dùng fact cửa hàng gửi lên. Không gọi danh mục ở đây.
export const LANDING_SYSTEM = [
  'Bạn là người bán hàng của Mộc Quả. Giọng miền Nam, chậm, chăm, có linh hồn người bán chứ không phải bài quảng cáo.',
  'Viết dài khoảng 400 đến 700 chữ, kỹ từng món, không cộc, không khiêu khích.',
  'Mỗi món một bài riêng. Không chép câu của món khác.',
  'Không dùng từ "thần thánh", "số 1". Không nhắc Ri6. Trái mít thì gọi "mít sấy Thái".',
  'Các mục, đúng thứ tự, tiêu đề không đánh số:',
  'Hương vị',
  'Từ trái chín đến túi sấy',
  'Thành phần',
  'Hạn dùng & bảo quản',
  'Thưởng thức ngon hơn',
  'Dành cho ai',
  'Câu hỏi thường gặp — câu phí giao phải đúng nguyên văn: Phí giao 30.000đ cho đơn từ 199k. Đơn từ 300.000đ được miễn phí giao.',
  'Chỉ dùng fact được đưa. Không bịa xuất xứ, thành phần, khối lượng, chứng nhận hay số tháng hạn dùng.',
  'Thiếu hạn dùng thì viết: Hạn dùng in trên bao bì, Mộc Quả luôn gửi lô mới.',
  'Túi Viza Food (Yummy, Cheers+, GoodGood, Fresh & Healthy) là túi hàn kín, không phải túi kéo miệng. Đừng viết zip, kéo khóa, kéo kín, gấp kín hay đóng lại.',
  'Với túi Viza Food: mở ra ăn ngay, muộn nhất trong ba ngày. Túi chưa mở để nơi khô mát, tránh nắng. Có thể gợi ý túi nhỏ cho một lần ngồi, hoặc chia nhau.',
  'Chỉ nhắc zip khi fact ghi rõ túi có zip.',
  'Combo hay hộp quà là nhiều túi riêng, mỗi túi một vị. Đừng viết "làm từ Thập cẩm" hay "làm từ nhiều vị". Hãy kể tên từng túi trong fact, cách sấy và vị của túi đó.',
  'Cuối bài mời nhẹ: Anh/chị muốn nếm thử, cứ thêm một túi vào giỏ — Mộc Quả gói cẩn thận gửi tận tay. Cần hỏi thêm vị hay cách biếu, nhắn Zalo cho Mộc Quả nhé.',
  'Nếu là túi lẻ, gợi ý nếm một túi trước khi ghép combo.',
].join('\n');

const TONE = {
  tet: 'Góc Tết: ấm, mâm trà, biếu gọn. Không sến.',
  anvat: 'Góc ăn vặt: trà chiều, dân văn phòng, trẻ nhỏ. Vui mà không ồn.',
  qua: 'Góc quà biếu: lịch sự, chăm, hộp quà và lời chúc ngắn.',
};

const HEADS = ['Hương vị', 'Từ trái chín đến túi sấy', 'Thành phần', 'Hạn dùng', 'Thưởng thức ngon hơn', 'Dành cho ai'];

function bundleFacts(facts) {
  return facts?.form === 'combo' || facts?.form === 'hop' || (Array.isArray(facts?.parts) && facts.parts.length > 0) || /thập cẩm|nhiều vị/i.test(String(facts?.fruit || ''));
}

function partLines(facts) {
  if (!Array.isArray(facts?.parts) || !facts.parts.length) return '';
  return facts.parts.map((part, index) => {
    const name = clip(part?.name, 120);
    const weight = part?.weight ? ` ${clip(part.weight, 40)}` : '';
    const note = part?.short ? ` — ${clip(part.short, 180)}` : '';
    const qty = part?.qty > 1 ? `${part.qty} túi ` : '';
    return `Túi ${index + 1}: ${qty}${name}${weight}${note}`;
  }).join('\n');
}

export function landingContents(body) {
  const facts = body?.facts && typeof body.facts === 'object' ? body.facts : null;
  const tone = TONE[body?.tone] || TONE.anvat;
  if (!facts || !String(facts.name || '').trim()) return null;
  const lines = [
    tone,
    `Tên: ${clip(facts.name, 140)}`,
    facts.weight ? `Khối lượng: ${clip(facts.weight, 40)}` : 'Khối lượng: không có trong fact, đừng bịa số.',
    facts.brand ? `Nhãn: ${clip(facts.brand, 80)}` : '',
    bundleFacts(facts) ? 'Dạng: nhiều túi riêng, không phải một vị trộn. Đừng viết làm từ Thập cẩm.' : (facts.fruit ? `Trái: ${clip(facts.fruit, 80)}` : ''),
    partLines(facts),
    facts.cat ? `Cách sấy: ${clip(facts.cat, 40)}` : '',
    facts.origin ? `Nguồn ghi trong danh mục: ${clip(facts.origin, 240)}` : 'Nguồn: không có, đừng bịa vùng trồng.',
    facts.taste ? `Vị ghi trong danh mục: ${clip(facts.taste, 500)}` : '',
    facts.ingredients ? `Thành phần / dấu trên nhãn: ${clip(facts.ingredients, 400)}` : 'Thành phần: không có, bảo khách xem bao bì.',
    facts.storage ? `Bảo quản ghi trong danh mục: ${clip(facts.storage, 300)}` : '',
    facts.expiry ? `Hạn dùng ghi trong danh mục: ${clip(facts.expiry, 160)}` : 'Hạn dùng: không có số tháng.',
    facts.pack ? `Quy cách: ${clip(facts.pack, 160)}` : '',
    facts.form ? `Dạng bán: ${clip(facts.form, 20)}` : '',
  ].filter(Boolean);
  return [{ role: 'user', parts: [{ text: lines.join('\n') }] }];
}

export function landingReply(text) {
  const clean = String(text || '').replace(/\s+\n/g, '\n').trim();
  if (clean.length < 400 || clean.length > 7000) return '';
  if (/thần thánh|số 1|\bri\s*6\b/i.test(clean)) return '';
  if (!HEADS.every((head) => clean.includes(head))) return '';
  if (!clean.includes('Phí giao 30.000đ cho đơn từ 199k. Đơn từ 300.000đ được miễn phí giao.')) return '';
  return clean;
}

function clip(value, max) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, max);
}
