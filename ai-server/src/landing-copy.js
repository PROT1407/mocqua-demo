// Viết mô tả trang bán. Chỉ dùng fact cửa hàng gửi lên. Không gọi danh mục ở đây.
export const LANDING_SYSTEM = [
  'Bạn là nhân viên content Mộc Quả.',
  'Viết lại mô tả sản phẩm này theo giọng miền Nam, ngắn gọn, thèm ăn.',
  'Không dùng từ "thần thánh, số 1". Không nhắc Ri6.',
  'Phải có 3 phần:',
  '1. Ăn vô vị gì',
  '2. Làm từ trái gì, ở đâu',
  '3. Cách bảo quản',
  'Thêm câu kêu gọi mua hàng cuối bài.',
  'Chỉ dùng fact được đưa. Không bịa xuất xứ, thành phần, khối lượng hay giá.',
  'Viết cho người bán và người mua cùng đọc: nhẹ, mời, không ép.',
].join('\n');

const TONE = {
  tet: 'Giọng Tết: ấm, sum họp, gọn. Không sến.',
  anvat: 'Giọng ăn vặt: vui, thèm, câu ngắn.',
  qua: 'Giọng quà biếu: lịch sự, nhẹ, hợp để tặng.',
};

export function landingContents(body) {
  const facts = body?.facts && typeof body.facts === 'object' ? body.facts : null;
  const tone = TONE[body?.tone] || TONE.anvat;
  if (!facts || !String(facts.name || '').trim()) return null;
  const lines = [
    tone,
    `Tên: ${clip(facts.name, 140)}`,
    facts.weight ? `Khối lượng: ${clip(facts.weight, 40)}` : '',
    facts.brand ? `Nhãn: ${clip(facts.brand, 80)}` : '',
    facts.fruit ? `Trái: ${clip(facts.fruit, 80)}` : '',
    facts.origin ? `Nguồn: ${clip(facts.origin, 240)}` : '',
    facts.taste ? `Vị: ${clip(facts.taste, 400)}` : '',
    facts.ingredients ? `Thành phần / ghi trên nhãn: ${clip(facts.ingredients, 400)}` : '',
    facts.storage ? `Bảo quản: ${clip(facts.storage, 300)}` : '',
    facts.pack ? `Quy cách: ${clip(facts.pack, 160)}` : '',
  ].filter(Boolean);
  return [{ role: 'user', parts: [{ text: lines.join('\n') }] }];
}

export function landingReply(text) {
  const clean = String(text || '').replace(/\s+\n/g, '\n').trim();
  if (clean.length < 40 || clean.length > 1800) return '';
  if (/thần thánh|số 1|\bri\s*6\b/i.test(clean)) return '';
  if (!/1\./.test(clean) || !/2\./.test(clean) || !/3\./.test(clean)) return '';
  return clean;
}

function clip(value, max) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, max);
}
