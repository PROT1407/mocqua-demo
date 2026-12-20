export function vnd(n) {
  const x = Math.round(Number(n) || 0);
  return x.toLocaleString('vi-VN') + 'đ';
}

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));
}

export function norm(s) {
  return String(s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ')
    .trim();
}

export function problem(status, message) {
  const err = new Error(message);
  err.status = status;
  err.expose = true;
  return err;
}

// Nhãn khuyến mãi đặc biệt: mặc định "Khuyến mãi đặc biệt"; mỗi mã có thể đặt nhãn riêng bằng promoLabel (vd. "Khuyến mãi đặc biệt dịp Tết").
export function specialPromoLabel(variant, price) {
  const name = typeof variant?.promoLabel === 'string' && variant.promoLabel.trim() ? variant.promoLabel.trim() : 'Khuyến mãi đặc biệt';
  return `${name} · Giảm ${vnd(variant.compareAt - price)}`;
}
