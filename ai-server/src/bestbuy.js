import { fold } from './catalog.js';
import { isVizaItem } from './viza.js';

// Tóm tắt "cách mua lợi nhất" cho từng món khách hỏi. Mọi con số tính ở đây từ danh mục live,
// Gemini chỉ trình bày lại, không tự tính. Mỗi khối lượng là một dòng riêng, không suy giá giữa các khối lượng.

export function vnd(n) {
  if (!Number.isInteger(n)) return '';
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'đ';
}

function isRi6(item) {
  return /ri\s*6/i.test(String(item?.name || '') + ' ' + String(item?.id || ''));
}

function isCombo(item) {
  return fold(item?.line) === 'combo' || /^combo\b/i.test(String(item?.name || '')) || item?.category === 'Combo';
}

function linkOf(item) {
  return item?.landingUrl && isVizaItem(item) ? item.landingUrl : item?.url || '';
}

function label(item) {
  return [item.brand, item.name].filter(Boolean).join(' ') + (item.weight ? ' ' + item.weight : '');
}

function baseOf(item) {
  const base = Number.isInteger(item?.compareAt) ? item.compareAt : null;
  return base != null && Number.isInteger(item?.price) && base > item.price ? base : null;
}

function sameProduct(a, b) {
  return (a.id && a.id === b.id) || (a.shopId && a.shopId === b.shopId);
}

// Combo chứa món này (theo mã túi lẻ web gửi kèm), kèm mức tiết kiệm so với mua từng túi.
export function combosFor(item, items, combos) {
  const out = [];
  for (const combo of combos || []) {
    const parts = Array.isArray(combo?.parts) ? combo.parts : [];
    if (!parts.includes(item.sku)) continue;
    const row = (items || []).find((r) => r.sku === combo.sku);
    if (!row || row.oos || !(row.price > 0)) continue;
    const prices = parts.map((sku) => (items || []).find((r) => r.sku === sku));
    if (prices.some((p) => !p || !(p.price > 0) || p.oos)) continue;
    const singles = prices.reduce((t, p) => t + p.price, 0);
    const save = singles - row.price;
    const sameCount = parts.filter((sku) => sku === item.sku).length;
    out.push({
      row,
      parts: parts.length,
      singles,
      save,
      sameCount,
      perUnit: sameCount === parts.length ? Math.round(row.price / parts.length) : null,
    });
  }
  return out.sort((a, b) => b.save - a.save || a.row.price - b.row.price);
}

function shipLine(price, shipping) {
  const free = shipping?.freeShip;
  const fee = shipping?.shipFee;
  if (!Number.isInteger(free) || !(price > 0)) return '';
  if (price >= free) return 'đã đạt mốc miễn phí giao ' + vnd(free);
  return 'còn thiếu ' + vnd(free - price) + ' để được miễn phí giao (mốc ' + vnd(free) + ')'
    + (Number.isInteger(fee) ? ', phí giao ' + vnd(fee) : '');
}

function landingLine(item) {
  if (!item.landingUrl) return '';
  const shown = Number.isInteger(item.landingPrice) ? item.landingPrice : null;
  if (shown != null && shown !== item.price) {
    return 'Trang landing ' + item.landingUrl + ' ghi ' + vnd(shown) + ', nhưng giỏ hàng tính theo giá cửa hàng ' + vnd(item.price) + '.';
  }
  return 'Trang landing ' + item.landingUrl + ' bán cùng giá với cửa hàng (' + vnd(item.price) + '), không rẻ hơn.';
}

export function bestBuySummary(catalog, message, related, { now = new Date(), maxProducts = 3 } = {}) {
  const items = catalog?.items || [];
  const combos = catalog?.combos || [];
  const shipping = catalog?.shipping || null;
  const tiers = Array.isArray(catalog?.orderTiers) ? catalog.orderTiers.filter((t) => Number.isInteger(t?.min) && Number.isInteger(t?.pct)) : [];
  const picked = [];
  for (const item of related || []) {
    if (!item || item.oos || isRi6(item) || !(item.price > 0)) continue;
    if (picked.some((p) => sameProduct(p, item))) continue;
    picked.push(item);
    if (picked.length >= maxProducts) break;
  }
  if (!picked.length) return '';
  const blocks = [];
  for (const product of picked) {
    let variants = items.filter((r) => sameProduct(r, product) && !r.oos && r.price > 0);
    // Khách nêu khối lượng thì chỉ nói đúng khối lượng đó.
    const asked = [...fold(message).matchAll(/(\d+)\s*(g|gr|gram)\b/g)].map((m) => Number(m[1]));
    if (asked.length && variants.some((v) => asked.includes(v.grams))) variants = variants.filter((v) => asked.includes(v.grams));
    // Các mẫu bao bì cùng khối lượng, cùng giá gộp thành một dòng.
    const seen = new Set();
    variants = variants.filter((v) => {
      const key = (v.grams ?? v.weight) + '|' + v.price + '|' + (v.compareAt ?? '');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).slice(0, 4);
    const lines = ['• ' + [product.brand, product.name].filter(Boolean).join(' ') + (isVizaItem(product) ? ' (Viza Food)' : '') + (product.featured ? ' (nổi bật)' : '')];
    for (const v of variants.length ? variants : [product]) {
      const base = baseOf(v);
      const promo = base ? ', đang khuyến mãi, giá gốc ' + vnd(base) + ', tiết kiệm ' + vnd(base - v.price) : '';
      lines.push('  - ' + (v.weight || 'một đơn vị') + ': giá cửa hàng ' + vnd(v.price) + promo + '. Link: ' + (linkOf(v) || v.url || ''));
      const land = landingLine(v);
      if (land) lines.push('    ' + land);
      const ship = shipLine(v.price, shipping);
      if (ship) lines.push('    Mua 1: ' + ship + '.');
      for (const c of combosFor(v, items, combos).slice(0, 2)) {
        const saveText = c.save > 0
          ? 'mua từng túi hết ' + vnd(c.singles) + ', tiết kiệm ' + vnd(c.save)
          : 'không rẻ hơn mua từng túi (' + vnd(c.singles) + ')';
        const per = c.perUnit != null ? ', tính ra ' + vnd(c.perUnit) + '/túi so với ' + vnd(v.price) + '/túi mua lẻ' : '';
        lines.push('    Combo: ' + c.row.name + (c.row.weight ? ' (' + c.row.weight + ')' : '') + ' giá ' + vnd(c.row.price) + ', ' + saveText + per + '. Link: ' + linkOf(c.row));
      }
    }
    blocks.push(lines.join('\n'));
  }
  const tierText = tiers.length
    ? 'Giảm theo tổng đơn: ' + [...tiers].sort((a, b) => a.min - b.min).map((t) => 'từ ' + vnd(t.min) + ' giảm ' + t.pct + '%').join(', ') + '.'
    : '';
  return [
    'CÁCH MUA LỢI NHẤT (số liệu đã tính sẵn từ web, chỉ trình bày lại, không tự tính hay làm tròn khác). Tối đa khoảng 3 lựa chọn, nêu rõ lựa chọn rẻ nhất hoặc lợi nhất. Giá cửa hàng, giá landing, giá khuyến mãi và giá combo là các loại khác nhau: chỉ nói có chênh lệch khi số liệu dưới đây ghi rõ. Mỗi khối lượng có giá riêng.',
    ...blocks,
    tierText,
  ].filter(Boolean).join('\n');
}
